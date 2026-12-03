// Small text helpers shared by every module. No DOM here.
const DIGITS = '٠١٢٣٤٥٦٧٨٩';

/** Arabic-Indic digits. */
export const ar = n => String(n).replace(/\d/g, d => DIGITS[d]);

/** Two-digit Arabic-Indic number. */
export const pad = n => ar(String(n).padStart(2, '0'));

/** Escape text for insertion into HTML. */
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Fold Arabic text for matching: no tashkeel, one alef, ة→ه, ى→ي. */
export const norm = s => String(s)
  .replace(/[ً-ٰٟۖ-ۭـ]/g, '')
  .replace(/[إأآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
