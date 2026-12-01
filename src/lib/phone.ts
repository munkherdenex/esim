/**
 * Normalizes a Mongolian mobile number to its 8 local digits.
 * Accepts spaces, dashes, dots, parentheses and an optional +976 / 976 prefix.
 * Returns undefined when the input is not a plausible Mongolian mobile number.
 */
export function normalizeMongolianPhone(input: string): string | undefined {
  let digits = input.replace(/[\s\-().]/g, '');
  if (digits.startsWith('+')) digits = digits.slice(1);
  if (!/^\d+$/.test(digits)) return undefined;
  if (digits.length === 11 && digits.startsWith('976')) digits = digits.slice(3);
  if (!/^[6-9]\d{7}$/.test(digits)) return undefined;
  return digits;
}

export function formatMongolianPhone(phone: string): string {
  return /^\d{8}$/.test(phone) ? `${phone.slice(0, 4)} ${phone.slice(4)}` : phone;
}

/** Masks a phone for display to someone who has not proven they own it: 9911 **33 */
export function maskPhone(phone: string): string {
  return /^\d{8}$/.test(phone) ? `${phone.slice(0, 4)} **${phone.slice(6)}` : '****';
}
