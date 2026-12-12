import assert from 'node:assert/strict';
import test from 'node:test';
import {marketMonths, monthlyMarketSnapshot} from '../src/monthlyMarket.js';

test('the previous month starts the rolling 36-month range across a year boundary', () => {
  const months = marketMonths('2027-01-01');
  assert.equal(months[0], '2026-12');
  assert.equal(months.at(-1), '2024-01');
  assert.equal(new Set(months).size, 36);
});

test('the newest accounting date and correction known by month end win for each REIT', () => {
  const report = {reitsNo: 1, asof: '2024-01-31', publishedAt: '2024-02-29', assetsSum: '100', noticeUrl: 'source'};
  const correction = {...report, publishedAt: '2024-03-02', assetsSum: '120'};
  const newerPeriod = {...report, asof: '2024-02-29', publishedAt: '2024-03-30', assetsSum: '190'};
  const olderCorrection = {...correction, publishedAt: '2024-03-31', assetsSum: '130'};
  const unknownDate = {...report, reitsNo: 2, publishedAt: null};
  const rows = [olderCorrection, correction, newerPeriod, unknownDate, report];
  assert.equal(monthlyMarketSnapshot(rows, '2024-02').end, '2024-02-29');
  assert.deepEqual(monthlyMarketSnapshot(rows, '2024-01').records, {});
  assert.deepEqual(monthlyMarketSnapshot(rows, '2024-02').records, {1: report});
  assert.deepEqual(monthlyMarketSnapshot(rows, '2024-03').records, {1: newerPeriod});
  const conflict = monthlyMarketSnapshot([report, {...report, assetsSum: '999'}, newerPeriod], '2024-02');
  assert.deepEqual(conflict.records, {});
  assert.deepEqual([...conflict.conflicts], ['1']);
  const resolved = monthlyMarketSnapshot([report, {...report, assetsSum: '999'}, newerPeriod], '2024-03');
  assert.deepEqual(resolved.records, {1: newerPeriod});
  assert.equal(resolved.conflicts.size, 0);
});
