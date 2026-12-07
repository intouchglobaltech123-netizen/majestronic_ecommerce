/** 10-digit Indian mobile from user input ("+91 98765-43210" -> "9876543210"), or null. */
export function normPhone(v: string) {
  const p = v.trim().replace(/[\s\-()]/g, '').replace(/^\+?91(?=\d{10}$)/, '').replace(/^0(?=\d{10}$)/, '');
  return /^[6-9]\d{9}$/.test(p) ? p : null;
}
