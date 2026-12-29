// Every number in our text must be in the source. Compared by value, so "1.5 billion", "15亿" and "1,5 mld" agree.
const UNITS: [RegExp, number][] = [
  [/^\s?万亿/, 1e12], [/^\s?亿/, 1e8], [/^\s?万/, 1e4], [/^\s?千/, 1e3], [/^\s?百万/, 1e6],
  [/^[\s-]?(trillion|bilion\p{L}*|bln)(?!\p{L})/iu, 1e12], [/^[\s-]?(billion|bn|miliard\p{L}*|mld)(?!\p{L})/iu, 1e9],
  [/^[\s-]?(million|milion\p{L}*|mln|mn|m)(?!\p{L})/iu, 1e6], [/^[\s-]?(thousand|tysi\p{L}*|tys|k)(?!\p{L})/iu, 1e3],
];
const WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, twenty: 20, thirty: 30, fifty: 50, hundred: 100,
  first: 1, second: 2, third: 3, dozen: 12,
  january: 1, february: 2, march: 3, april: 4, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
  一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10,
};

/** "10 000", "10,000" and "10.000" are one number; "1,5" and "1.5" too. */
function value(raw: string): number {
  let t = raw.replace(/[\s\u00a0\u202f]/g, "");
  if (/^\d{1,3}([.,]\d{3})+$/.test(t)) t = t.replace(/[.,]/g, "");
  else if (/^\d{1,3}(,\d{3})+\.\d+$/.test(t)) t = t.replace(/,/g, "");
  else t = t.replace(",", ".");
  return Number(t);
}

export function numbersIn(text: string): { raw: string; values: number[] }[] {
  const out: { raw: string; values: number[] }[] = [];
  const normal = text.normalize("NFKC");
  for (const m of normal.matchAll(/\d+(?:[.,]\d+|[ \u00a0\u202f]\d{3}(?!\d))*/g)) {
    const n = value(m[0]);
    const after = normal.slice(m.index + m[0].length, m.index + m[0].length + 12);
    const unit = UNITS.find(([re]) => re.test(after));
    const values = Number.isFinite(n) ? [n] : m[0].split(/[.,]/).map(Number);
    if (unit && Number.isFinite(n)) values.push(n * unit[1]);
    out.push({ raw: m[0], values });
  }
  return out;
}

const close = (a: number, b: number) => Math.abs(a - b) <= Math.abs(b) * 1e-9;

/** Numbers of `written` that `source` does not contain. */
export function inventedNumbers(written: string, source: string): string[] {
  const known = numbersIn(source).flatMap((n) => n.values);
  const lower = source.toLowerCase();
  for (const [word, n] of Object.entries(WORDS)) {
    if (/^[a-z]/.test(word) ? new RegExp(`\\b${word}\\b`).test(lower) : lower.includes(word)) known.push(n);
  }
  // A year or a date written as 2026-12-05 in the source is also its parts, without leading zeros.
  return numbersIn(written)
    .filter((n) => {
      // With a unit ("1,5 mld") the multiplied value is what counts; without one the figure itself.
      const wanted = n.values.length > 1 ? n.values[n.values.length - 1]! : n.values[0]!;
      return !known.some((k) => close(wanted, k));
    })
    .map((n) => n.raw);
}
