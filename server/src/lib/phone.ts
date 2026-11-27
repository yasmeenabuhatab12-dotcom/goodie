/** Normalise Jordanian mobile numbers to +9627XXXXXXXX. Accepts 07XXXXXXXX, 7XXXXXXXX, 9627..., +9627... */
export function normalisePhone(input: string): string | null {
  let d = input.replace(/[\s\-()]/g, '');
  // Arabic-Indic digits → ASCII
  d = d.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660));
  if (d.startsWith('+')) d = d.slice(1);
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('962')) d = d.slice(3);
  if (d.startsWith('0')) d = d.slice(1);
  return /^7[789]\d{7}$/.test(d) ? `+962${d}` : null;
}
