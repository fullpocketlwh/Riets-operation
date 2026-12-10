import assert from 'node:assert/strict';
import test from 'node:test';
import {defaultSchedule} from '../src/schedule.js';

test('tax defaults cover four VAT due dates and two property tax payments', () => {
  const schedule = defaultSchedule(2027, 'retail', {});
  assert.deepEqual(schedule.filter(task => task.category === '부가세').map(task => task.due),
    ['2027-01-25', '2027-04-25', '2027-07-25', '2027-10-25']);
  assert.deepEqual(schedule.filter(task => task.category === '재산세').map(task => task.due),
    ['2027-07-31', '2027-09-30']);
  assert.ok(schedule.every(task => task.reitId === 'retail' && task.cycle === 'once'));
});

test('report due dates cross year boundaries and use the selected closing cycle', () => {
  const reports = frequency => defaultSchedule(2024, 'goyang', {
    closingDate: '2023-12-31', frequency,
  }).filter(task => task.category === '투자보고서');
  assert.deepEqual(reports('annual').map(task => task.due),
    ['2024-03-30', '2024-05-15', '2024-08-14', '2024-11-14']);
  assert.deepEqual(reports('semiannual').map(task => task.due),
    ['2024-03-30', '2024-05-15', '2024-09-28', '2024-11-14']);
  assert.equal(reports('annual')[2].id, reports('semiannual')[2].id);
});

test('a February month-end closing keeps later period ends at month end', () => {
  const schedule = defaultSchedule(2024, 'retail', {closingDate: '2024-02-29', frequency: 'annual'});
  assert.ok(schedule.some(task => task.id.endsWith('report:2024-05-31') && task.due === '2024-07-15'));
});
