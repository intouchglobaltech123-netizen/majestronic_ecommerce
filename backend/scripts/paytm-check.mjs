// Checks your Paytm keys and account against Paytm's servers (no money moves).
//   npm run paytm:check
// Reads PAYTM_MID / PAYTM_MERCHANT_KEY / PAYTM_HOST / PAYTM_WEBSITE from backend/.env.
import 'dotenv/config';
import crypto from 'node:crypto';

const MID = process.env.PAYTM_MID ?? '', KEY = process.env.PAYTM_MERCHANT_KEY ?? '';
const HOST = (process.env.PAYTM_HOST ?? 'https://securestage.paytmpayments.com').replace(/\/$/, '');
const WEBSITE = process.env.PAYTM_WEBSITE ?? 'WEBSTAGING';
const IV = Buffer.from('@@@@&&&&####$$$$');
const sign = (s) => {
  const salt = crypto.randomBytes(3).toString('base64');
  const hash = crypto.createHash('sha256').update(`${s}|${salt}`).digest('hex') + salt;
  const c = crypto.createCipheriv('aes-128-cbc', Buffer.from(KEY), IV);
  return Buffer.concat([c.update(hash, 'binary'), c.final()]).toString('base64');
};
const post = async (path, body) => {
  const s = JSON.stringify(body);
  const r = await fetch(HOST + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: `{"body":${s},"head":{"signature":"${sign(s)}"}}` });
  return (await r.json()).body?.resultInfo ?? {};
};

if (!MID || KEY.length !== 16) {
  console.log('✗ PAYTM_MID / PAYTM_MERCHANT_KEY missing or the key is not 16 characters.');
  process.exit(1);
}
console.log(`Paytm host ${HOST}, website ${WEBSITE}, MID ${MID.slice(0, 4)}…${MID.slice(-4)}`);
const st = await post('/v3/order/status', { mid: MID, orderId: 'CHECK' + Date.now() });
const keysOk = st.resultCode !== '330' && st.resultCode !== '2005';
console.log(keysOk ? '✓ Keys accepted by Paytm' : `✗ Keys rejected: ${st.resultCode} ${st.resultMsg}`);
const orderId = 'CHECK' + Date.now();
const ini = await post(`/theia/api/v1/initiateTransaction?mid=${MID}&orderId=${orderId}`, {
  requestType: 'Payment', mid: MID, websiteName: WEBSITE, orderId, txnAmount: { value: '1.00', currency: 'INR' }, userInfo: { custId: 'CHECK' },
  enablePaymentMode: [{ mode: 'UPI', channels: ['UPI', 'UPIPUSH', 'UPIPUSHEXPRESS'] }],
});
if (ini.resultStatus === 'S') console.log('✓ Payments can be started (UPI only). Paytm is ready.');
else console.log(`✗ Starting a payment failed: ${ini.resultCode} ${ini.resultMsg}\n  → Keys work, but Paytm has not enabled payments on this account yet. Check the dashboard for pending steps or contact Paytm support with this code.`);
process.exit(ini.resultStatus === 'S' && keysOk ? 0 : 1);
