import {dateKey} from './domain.js';
import {balanceAmount} from './amcPortfolio.js';

export const quarterReferenceNote = '공시일 미확인 · 참고용 · 최종 확인은 원문';

export function quarterReferencePeriod(quarterly) {
  return quarterly ? `${quarterly.start} ~ ${quarterly.end}` : '분기 재무 자료 미확인';
}

export function marketMonths(today = dateKey()) {
  const [year, month] = today.split('-').map(Number);
  return Array.from({length: 36}, (_, index) => (
    new Date(Date.UTC(year, month - 2 - index, 1)).toISOString().slice(0, 7)
  ));
}

export function monthlyMarketSnapshot(balances, month) {
  const [year, monthNumber] = month.split('-').map(Number);
  const end = new Date(Date.UTC(year, monthNumber, 0)).toISOString().slice(0, 10);
  const candidates = {};
  for (const row of balances ?? []) {
    const amount = balanceAmount(row.assetsSum);
    if (amount === null || amount < 0n || !row.noticeUrl ||
        !/^\d{4}-\d{2}-\d{2}$/.test(row.asof) || !/^\d{4}-\d{2}-\d{2}$/.test(row.publishedAt) ||
        row.asof > row.publishedAt || row.publishedAt > end) continue;
    const chosen = candidates[row.reitsNo];
    if (!chosen || row.asof > chosen.row.asof ||
        (row.asof === chosen.row.asof && row.publishedAt > chosen.row.publishedAt)) {
      candidates[row.reitsNo] = {row, conflict: false};
    } else if (row.asof === chosen.row.asof && row.publishedAt === chosen.row.publishedAt &&
        ['assetsSum', 'debtSum', 'caplSum'].some(key => row[key] !== chosen.row[key])) {
      chosen.conflict = true;
    }
  }
  const records = {};
  const conflicts = new Set();
  for (const [number, entry] of Object.entries(candidates)) {
    if (entry.conflict) conflicts.add(number);
    else records[number] = entry.row;
  }
  const start = Object.values(records).reduce((earliest, row) => row.asof < earliest ? row.asof : earliest, end);
  return {available: Array.isArray(balances), month, start, end, records, conflicts};
}

export function financialDateRange(rows) {
  if (!rows.length) return '미확인';
  const dates = rows.map(row => row.asof).sort();
  return dates[0] === dates.at(-1) ? dates[0] : dates[0] + ' ~ ' + dates.at(-1);
}
