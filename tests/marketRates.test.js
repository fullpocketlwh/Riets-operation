import assert from 'node:assert/strict';
import test from 'node:test';
import {bpLabel, rateSpread, rateSummary} from '../src/marketRates.js';

test('daily and one-year changes use exact decimal units', () => {
  const [row] = rateSummary([{item_code: 'A', name: '국고채(3년)', observations: [
    {date: '2025-12-10', value: '3.1'}, {date: '2025-12-12', value: '3.101'},
    {date: '2026-12-10', value: '3.628'}, {date: '2026-12-11', value: '3.555'},
  ]}]);
  assert.equal(bpLabel(row.day), '-7.3bp');
  // 2025-12-12 is after the one-year mark, so 2025-12-10 is the comparison point.
  assert.equal(bpLabel(row.year), '+45.5bp');
  assert.equal(row.yearAgo.date, '2025-12-10');
  assert.equal(row.previous.date, '2026-12-10');
});

test('out-of-order input is sorted and stale comparison points are not used', () => {
  const [row] = rateSummary([{item_code: 'A', name: 'A', observations: [
    {date: '2026-12-11', value: '3.42'}, {date: '2025-12-01', value: '3.0'}, {date: '2026-11-20', value: '3.5'},
  ]}]);
  assert.equal(row.latest.date, '2026-12-11');
  assert.equal(row.previous, null);  // 21 days earlier
  assert.equal(row.yearAgo, null);   // 10 days before the one-year mark
  assert.throws(() => rateSummary([{item_code: 'B', name: 'B', observations: [
    {date: '2026-12-10', value: '1.0'}, {date: '2026-12-11', value: '1.00001'}]}]), RangeError);
});

test('missing history and mismatched dates stay unconfirmed', () => {
  const rows = rateSummary([
    {item_code: 'CP', name: 'CP', observations: [{date: '2026-12-11', value: '3.97'}]},
    {item_code: 'CD', name: 'CD', observations: [{date: '2026-12-10', value: '3.42'}]},
    {item_code: 'X', name: 'X', observations: []},
  ]);
  assert.equal(bpLabel(rows[0].day), '미확인');
  assert.equal(bpLabel(rows[0].year), '미확인');
  assert.equal(rows[2].latest, null);
  assert.equal(rateSpread(rows, 'CP', 'CD'), null);
  rows[1].latest = {date: '2026-12-11', value: '3.42'};
  assert.equal(bpLabel(rateSpread(rows, 'CP', 'CD').units), '+55.0bp');
});
