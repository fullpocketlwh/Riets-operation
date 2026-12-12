// Rates arrive as decimal strings in annual %, so changes are computed in exact 1/10000 % units (0.01bp).
function rateUnits(value) {
  const negative = value.startsWith('-');
  const [whole, fraction = ''] = value.replace('-', '').split('.');
  if (fraction.length > 4) throw new RangeError('rate precision above 4 decimals');
  const units = BigInt(whole) * 10000n + BigInt((fraction + '0000').slice(0, 4));
  return negative ? -units : units;
}

export function bpLabel(units) {
  if (units === null) return '미확인';
  const bp = (Number(units) / 100).toFixed(1);
  return (units > 0n ? '+' : '') + bp + 'bp';
}

const dayNumber = day => Date.parse(day + 'T00:00:00Z') / 86_400_000;
// Comparison windows: the previous trading day within 10 calendar days (long holidays),
// and for one year the last trading day on or up to 7 days before the same date a year earlier.
const PREVIOUS_DAY_WINDOW = 10;
const YEAR_WINDOW = 7;

export function rateSummary(series = []) {
  return series.map(({item_code, name, observations}) => {
    const rows = [...observations].sort((a, b) => a.date.localeCompare(b.date));
    const latest = rows.at(-1);
    if (!latest) return {item_code, name, latest: null, previous: null, yearAgo: null, day: null, year: null};
    const candidate = rows.at(-2);
    const previous = candidate && dayNumber(latest.date) - dayNumber(candidate.date) <= PREVIOUS_DAY_WINDOW ? candidate : null;
    const target = String(Number(latest.date.slice(0, 4)) - 1) + latest.date.slice(4);
    const yearAgo = rows.findLast(row => row.date <= target && dayNumber(target) - dayNumber(row.date) <= YEAR_WINDOW) ?? null;
    const change = row => row ? rateUnits(latest.value) - rateUnits(row.value) : null;
    return {item_code, name, latest, previous, yearAgo, day: change(previous), year: change(yearAgo)};
  });
}

export function rateSpread(rows, higher, lower) {
  const a = rows.find(row => row.item_code === higher)?.latest;
  const b = rows.find(row => row.item_code === lower)?.latest;
  return a && b && a.date === b.date ? {date: a.date, units: rateUnits(a.value) - rateUnits(b.value)} : null;
}
