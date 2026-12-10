import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState,nextDue,completeTask,digest,dayDiff,dday,dateKey,validUrl,loadState} from '../src/domain.js';
test('recurrence preserves original month-end anchor across February and leap years',()=>{
 assert.equal(nextDue('2026-01-31','monthly',31),'2026-02-28');
 assert.equal(nextDue('2026-02-28','monthly',31),'2026-03-31');
 assert.equal(nextDue('2024-02-29','yearly',29),'2025-02-28');
 assert.equal(nextDue('2026-11-30','quarterly',30),'2027-02-28');
 assert.equal(nextDue('2026-11-30','once'),null);
});
test('completion creates exactly one next occurrence and preserves original',()=>{
 const state=initialState();state.tasks=[{id:'t',title:'부가세 납부',due:'2026-01-31',cycle:'monthly',anchorDay:31,done:false}];
 const next=completeTask(state,'t','2026-01-31T00:00:00Z');
 assert.equal(state.tasks[0].done,false);assert.equal(next.tasks.length,2);assert.equal(next.tasks[0].done,true);assert.equal(next.tasks[1].due,'2026-02-28');assert.equal(next.history.length,1);
 assert.equal(completeTask(next,'t'),next);assert.equal(completeTask(next,'missing'),next);
});
test('one-time completion never creates a new task',()=>{
 const state=initialState();state.tasks=[{id:'t',title:'자금집행',due:'2026-12-10',cycle:'once',done:false}];
 assert.equal(completeTask(state,'t').tasks.length,1);
});
test('digest includes overdue, today and next 28 days, excludes completed and later items',()=>{
 const tasks=[{due:'2026-12-08'},{due:'2026-12-09'},{due:'2027-01-06'},{due:'2027-01-07'},{due:'2026-12-10',done:true}];
 assert.deepEqual(digest(tasks,'2026-12-09').map(t=>t.due),['2026-12-08','2026-12-09','2027-01-06']);
 assert.equal(dday('2026-12-08','2026-12-09'),'1일 초과');assert.equal(dday('2026-12-09','2026-12-09'),'D-day');assert.equal(dayDiff('2027-01-01','2026-12-31'),1);
});
test('business day uses Korean time independently of host timezone',()=>assert.equal(dateKey(new Date('2026-12-09T15:00:00Z')),'2026-12-10'));
test('source URLs reject executable schemes',()=>{assert.equal(validUrl('https://example.com/report'),true);assert.equal(validUrl('javascript:alert(1)'),false);assert.equal(validUrl('not a link'),false);});
test('storage errors do not silently replace existing data',()=>{assert.equal(loadState({getItem:()=>null}).tasks.length,0);assert.throws(()=>loadState({getItem:()=>'{broken'}));assert.throws(()=>loadState({getItem:()=>'{"version":2}'}));});
