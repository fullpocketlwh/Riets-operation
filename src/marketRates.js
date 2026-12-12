// Rates arrive as decimal strings in annual %, so changes are computed in exact 1/10000 % units (0.01bp).
function rateUnits(value) {
  const negative = value.startsWith('-');
  const [whole, fraction = ''] = value.replace('-', '').split('.');
  const units = BigInt(whole) * 10000n + BigInt((fraction + '0000').slice(0, 4));
  return negative ? -units : units;
}

export function bpLabel(units) {
  if (units === null) return '미확인';
  const bp = (Number(units) / 100).toFixed(1);
  return (units > 0n ? '+' : '') + bp + 'bp';
}

function yearBefore(day) {
  return String(Number(day.slice(0, 4)) - 1) + day.slice(4);
}

export function rateSummary(series = []) {
  return series.map(({item_code, name, observations}) => {
    const latest = observations.at(-1);
    if (!latest) return {item_code, name, latest: null, day: null, year: null};
    const previous = observations.at(-2);
    const yearAgo = observations.findLast(row => row.date <= yearBefore(latest.date));
    const change = row => row ? rateUnits(latest.value) - rateUnits(row.value) : null;
    return {item_code, name, latest, day: change(previous), year: change(yearAgo)};
  });
}

export function rateSpread(rows, higher, lower) {
  const a = rows.find(row => row.item_code === higher)?.latest;
  const b = rows.find(row => row.item_code === lower)?.latest;
  return a && b && a.date === b.date ? {date: a.date, units: rateUnits(a.value) - rateUnits(b.value)} : null;
}
