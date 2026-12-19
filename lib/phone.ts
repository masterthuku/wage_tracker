// lib/phone.ts

/**
 * Turns what someone typed into a stored number like +254712345678.
 * Returns null if it does not look like a valid number.
 */
export function normalizePhone(input: string): string | null {
  const raw = input.trim().replace(/[\s().-]/g, "");
  if (!raw) return null;

  // Kenya: 07XXXXXXXX, 01XXXXXXXX, 7XXXXXXXX, 2547XXXXXXXX, +2547XXXXXXXX
  const kenyan = /^(?:\+?254|0)?([17]\d{8})$/.exec(raw);
  if (kenyan) return `+254${kenyan[1]}`;

  // Other countries: must start with + and have 8 to 15 digits
  if (/^\+[1-9]\d{7,14}$/.test(raw)) return raw;

  return null;
}

/** +254712345678 -> "+254 712 345 678". Other numbers are shown as stored. */
export function formatPhone(stored: string): string {
  const m = /^\+254(\d{3})(\d{3})(\d{3})$/.exec(stored);
  return m ? `+254 ${m[1]} ${m[2]} ${m[3]}` : stored;
}