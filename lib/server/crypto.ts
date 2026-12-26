import crypto from 'node:crypto';

const key = () => (process.env.DATA_KEY ? crypto.createHash('sha256').update('lifeos-data:' + process.env.DATA_KEY).digest() : null);
export const encryptionOn = () => !!process.env.DATA_KEY;

/** AES-256-GCM. The record id is authenticated, so ciphertext cannot be moved to another record. */
export function seal(text: string, id: string) {
  const k = key();
  if (!k) return 'p:' + text;
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', k, iv);
  c.setAAD(Buffer.from(id));
  const body = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return 'e:' + Buffer.concat([iv, c.getAuthTag(), body]).toString('base64');
}

export function open(stored: string, id: string) {
  if (stored.startsWith('p:')) return stored.slice(2);
  const k = key();
  if (!k) throw new Error('DATA_KEY is missing');
  const b = Buffer.from(stored.slice(2), 'base64');
  const d = crypto.createDecipheriv('aes-256-gcm', k, b.subarray(0, 12));
  d.setAAD(Buffer.from(id));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
}
