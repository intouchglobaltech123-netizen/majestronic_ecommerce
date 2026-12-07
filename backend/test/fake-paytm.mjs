// LOCAL DEVELOPMENT ONLY: a stand-in for Paytm's staging servers, so the full UPI payment flow can be clicked
// through in a browser without Paytm credentials. Never point production at this.
//   node test/fake-paytm.mjs   (port 4555; set PAYTM_HOST=http://localhost:4555 and PAYTM_MID/PAYTM_MERCHANT_KEY below in backend/.env)
import http from 'node:http';
import { createRequire } from 'node:module';
const PaytmChecksum = createRequire(import.meta.url)('paytmchecksum');
const MID = process.env.FAKE_MID ?? 'FAKEMID0001', KEY = process.env.FAKE_KEY ?? 'FakeMerchantKy16', PORT = Number(process.env.PORT ?? 4555);
const orders = new Map(); // orderId -> { amount, callbackUrl, status }

const json = async (res, body, code = 200) => {
  const signature = await PaytmChecksum.generateSignature(JSON.stringify(body), KEY);
  res.writeHead(code, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
  res.end(JSON.stringify({ head: { signature }, body }));
};

const checkoutJs = (origin) => `
window.Paytm = window.Paytm || {};
window.Paytm.CheckoutJS = {
  cfg: null,
  onLoad(cb) { cb(); },
  init(cfg) { this.cfg = cfg; return Promise.resolve(); },
  invoke() {
    const c = this.cfg, d = document.createElement('div');
    d.id = 'fake-paytm';
    d.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.55);display:grid;place-items:center;font:15px system-ui';
    d.innerHTML = '<div style="background:#fff;border-radius:16px;padding:26px;width:340px;text-align:center"><div style="color:#00baf2;font-weight:800;font-size:20px">Paytm (FAKE – local test)</div><p>Pay <b>₹' + c.data.amount + '</b> by UPI<br><small>Order ' + c.data.orderId + '</small></p><button id="fp-ok" style="width:100%;height:44px;border:0;border-radius:10px;background:#0a7c3a;color:#fff;font-weight:700;margin:6px 0">Pay (success)</button><button id="fp-fail" style="width:100%;height:44px;border:0;border-radius:10px;background:#b3261e;color:#fff;font-weight:700;margin:6px 0">Fail payment</button><button id="fp-x" style="width:100%;height:40px;border:1px solid #ccc;border-radius:10px;background:#fff;margin:6px 0">Close</button></div>';
    document.body.appendChild(d);
    const finish = async (result) => {
      const r = await fetch('${origin}/fake/pay?orderId=' + encodeURIComponent(c.data.orderId) + '&result=' + result).then((x) => x.json());
      const f = document.createElement('form'); f.method = 'POST'; f.action = r.callbackUrl;
      for (const [k, v] of Object.entries(r.fields)) { const i = document.createElement('input'); i.type = 'hidden'; i.name = k; i.value = v; f.appendChild(i); }
      document.body.appendChild(f); f.submit();
    };
    d.querySelector('#fp-ok').onclick = () => finish('success');
    d.querySelector('#fp-fail').onclick = () => finish('fail');
    d.querySelector('#fp-x').onclick = () => { d.remove(); c.handler && c.handler.notifyMerchant && c.handler.notifyMerchant('APP_CLOSED', {}); };
  },
  close() { document.getElementById('fake-paytm')?.remove(); },
};`;

http.createServer((req, res) => {
  let data = '';
  req.on('data', (c) => (data += c));
  req.on('end', async () => {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    if (req.method === 'GET' && url.pathname.startsWith('/merchantpgpui/checkoutjs/merchants/')) {
      res.writeHead(200, { 'content-type': 'application/javascript', 'access-control-allow-origin': '*' });
      return res.end(checkoutJs(`http://localhost:${PORT}`));
    }
    if (req.method === 'GET' && url.pathname === '/fake/pay') {
      const o = orders.get(url.searchParams.get('orderId'));
      if (!o) { res.writeHead(404); return res.end(); }
      o.status = url.searchParams.get('result') === 'success' ? 'TXN_SUCCESS' : 'TXN_FAILURE';
      const fields = { ORDERID: url.searchParams.get('orderId'), MID, TXNAMOUNT: o.amount, STATUS: o.status, TXNID: 'FAKETXN' + Date.now() };
      fields.CHECKSUMHASH = await PaytmChecksum.generateSignature({ ...fields }, KEY);
      res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
      return res.end(JSON.stringify({ callbackUrl: o.callbackUrl, fields }));
    }
    const j = JSON.parse(data || '{}');
    if (!PaytmChecksum.verifySignature(JSON.stringify(j.body), KEY, j.head?.signature)) console.log('!! bad signature on', url.pathname);
    if (url.pathname === '/theia/api/v1/initiateTransaction') {
      orders.set(j.body.orderId, { amount: j.body.txnAmount.value, callbackUrl: j.body.callbackUrl, status: 'PENDING' });
      console.log('initiate', j.body.orderId, j.body.txnAmount.value, JSON.stringify(j.body.enablePaymentMode));
      return json(res, { resultInfo: { resultStatus: 'S', resultCode: '0000', resultMsg: 'Success' }, txnToken: 'faketoken-' + j.body.orderId });
    }
    if (url.pathname === '/v3/order/status') {
      const o = orders.get(j.body.orderId);
      const st = o?.status ?? 'PENDING';
      return json(res, { resultInfo: { resultStatus: st, resultCode: st === 'TXN_SUCCESS' ? '01' : st === 'TXN_FAILURE' ? '227' : '402', resultMsg: st },
        txnId: 'FAKETXN-' + j.body.orderId, bankTxnId: '412345678901', orderId: j.body.orderId, txnAmount: o?.amount, mid: MID, paymentMode: 'UPI' });
    }
    res.writeHead(404); res.end();
  });
}).listen(PORT, () => console.log(`fake Paytm on http://localhost:${PORT} (MID ${MID})`));
