import { createRequire } from 'node:module';
import { paytmFormString, paytmSign, paytmVerify } from './paytm-checksum.js';

// Compatibility with Paytm's official library (dev dependency, used only here).
const PaytmChecksum = createRequire(import.meta.url)('paytmchecksum');
const KEY = 'TestMerchantKy16'; // merchant keys are 16 characters

describe('paytm checksum', () => {
  const body = JSON.stringify({ mid: 'TESTMID01', orderId: 'MZ26112212345P1' });

  it('our signatures verify with the official library', async () => {
    const sig = paytmSign(body, KEY);
    expect(PaytmChecksum.verifySignature(body, KEY, sig)).toBe(true);
  });

  it('official signatures verify with ours', async () => {
    const sig = await PaytmChecksum.generateSignature(body, KEY);
    expect(paytmVerify(body, KEY, sig)).toBe(true);
  });

  it('form posts: same parameter string as the official library', async () => {
    const form = { ORDERID: 'MZ1P1', MID: 'TESTMID01', TXNAMOUNT: '1908.00', STATUS: 'TXN_SUCCESS', BANKNAME: '' };
    const sig = await PaytmChecksum.generateSignature({ ...form }, KEY);
    expect(paytmVerify(paytmFormString({ ...form, CHECKSUMHASH: sig }), KEY, sig)).toBe(true);
  });

  it('rejects tampering, wrong keys and garbage', async () => {
    const sig = paytmSign(body, KEY);
    expect(paytmVerify(body.replace('P1', 'P2'), KEY, sig)).toBe(false);
    expect(paytmVerify(body, 'OtherMerchantKy1', sig)).toBe(false);
    expect(paytmVerify(body, KEY, 'not-base64!!')).toBe(false);
    expect(paytmVerify(body, KEY, '')).toBe(false);
    expect(paytmVerify(body, KEY, undefined)).toBe(false);
  });
});
