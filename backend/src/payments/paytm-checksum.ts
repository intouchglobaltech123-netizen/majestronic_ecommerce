import crypto from 'node:crypto';

// Paytm's checksum ("signature"), same algorithm as the official `paytmchecksum` npm package:
//   hash     = sha256(<params> + "|" + salt) as hex + salt      (salt = 4 random chars)
//   checksum = base64( AES-128-CBC(key = merchant key, iv = "@@@@&&&&####$$$$", hash) )
// <params> is the JSON body string for JSON APIs, or the form values sorted by key and joined with "|".
// Reimplemented here (instead of the unmaintained package) with a constant-time comparison and no crashes
// on malformed input. test/paytm-checksum.spec.ts checks byte-for-byte compatibility with the official package.
const IV = Buffer.from('@@@@&&&&####$$$$');

const hashWithSalt = (params: string, salt: string) => crypto.createHash('sha256').update(`${params}|${salt}`).digest('hex') + salt;

export function paytmSign(params: string, key: string): string {
  const salt = crypto.randomBytes(3).toString('base64'); // 4 chars, like the official library
  const cipher = crypto.createCipheriv('aes-128-cbc', Buffer.from(key), IV);
  return Buffer.concat([cipher.update(hashWithSalt(params, salt), 'binary'), cipher.final()]).toString('base64');
}

export function paytmVerify(params: string, key: string, checksum: string | undefined | null): boolean {
  if (!checksum || typeof checksum !== 'string') return false;
  try {
    const decipher = crypto.createDecipheriv('aes-128-cbc', Buffer.from(key), IV);
    const plain = Buffer.concat([decipher.update(checksum, 'base64'), decipher.final()]).toString('binary');
    if (plain.length !== 68) return false; // 64 hex chars + 4-char salt
    const expected = hashWithSalt(params, plain.slice(-4));
    return crypto.timingSafeEqual(Buffer.from(plain), Buffer.from(expected));
  } catch {
    return false;
  }
}

/** Form-post parameters (callback / webhook) as Paytm signs them: values sorted by key, joined by "|". */
export function paytmFormString(params: Record<string, unknown>): string {
  return Object.keys(params)
    .filter((k) => k !== 'CHECKSUMHASH')
    .sort()
    .map((k) => (params[k] === null || params[k] === undefined ? '' : String(params[k])))
    .join('|');
}
