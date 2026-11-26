/**
 * Format a paise integer as a human-readable ₹ string.
 * Example: 150000 paise → "₹1,500.00"
 * Never call this in business logic — only in UI/display layer.
 */
export function formatRupees(paise: number): string {
  const rupees = paise / 100;
  return rupees.toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Format a date string (ISO) or Date object as dd/mm/yyyy (Indian convention).
 */
export function formatDate(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

/**
 * Convert a rupee string entered by user (like "1500" or "1500.50") to paise integer.
 * Returns NaN if the input is not a valid number.
 */
export function rupeesToPaise(rupeesStr: string): number {
  const val = parseFloat(rupeesStr.replace(/,/g, ''));
  if (isNaN(val)) return NaN;
  return Math.round(val * 100);
}

/**
 * Today's date as ISO string (YYYY-MM-DD).
 */
export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}
