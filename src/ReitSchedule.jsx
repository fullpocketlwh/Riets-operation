import React, {useState} from 'react';
import {dateKey} from './domain.js';
import {defaultSchedule} from './schedule.js';

export default function ReitSchedule({reitId, settings, tasks, onSave}) {
  const today = dateKey();
  const thisYear = Number(today.slice(0, 4));
  const [year, setYear] = useState(thisYear);
  const [closingDate, setClosingDate] = useState(settings?.closingDate || '');
  const [frequency, setFrequency] = useState(settings?.frequency || 'annual');
  const [drafts, setDrafts] = useState({});
  const rows = defaultSchedule(year, reitId, {closingDate, frequency});
  const registered = new Set(tasks.map(task => task.id));
  const edit = (id, changes) => setDrafts(previous => ({
    ...previous, [id]: {...previous[id], ...changes},
  }));

  function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const selected = new Set(form.getAll('schedule-row'));
    const additions = rows.filter(row => selected.has(row.id) && !registered.has(row.id))
      .map(row => ({...row, due: drafts[row.id]?.due ?? row.due}));
    onSave({closingDate, frequency}, additions);
  }

  return (
    <details className="schedule-builder">
      <summary>기본 일정 만들기</summary>
      <form onSubmit={submit}>
        <div className="schedule-fields">
          <label>마감 연도
            <select value={year} onChange={event => setYear(Number(event.target.value))}>
              {[thisYear - 1, thisYear, thisYear + 1].map(value =>
                <option key={value} value={value}>{value}년</option>)}
            </select>
          </label>
          <label>기준 결산일
            <input type="date" value={closingDate} min="1900-01-01" max="2199-12-31"
              onChange={event => {setClosingDate(event.target.value); setDrafts({});}}/>
          </label>
          <label>결산 주기
            <select value={frequency} onChange={event => {setFrequency(event.target.value); setDrafts({});}}>
              <option value="annual">연 1회</option>
              <option value="semiannual">반기마다</option>
            </select>
          </label>
        </div>
        <p className="schedule-note">
          {closingDate ? '결산 후 90일과 중간 분기말 후 45일을 계산합니다.'
            : '기준 결산일을 입력하면 투자보고서 일정을 추가할 수 있습니다.'}
          {' '}부가세는 1·4·7·10월 25일, 재산세는 7·9월 말일이 기본값입니다.
          신고 대상, 공휴일과 고지서에 따라 실제 기한이 달라질 수 있으니 등록 전 확인하세요.
        </p>
        <div className="table-wrap">
          <table>
            <thead><tr><th>등록</th><th>업무</th><th>마감일</th></tr></thead>
            <tbody>{rows.map(row => {
              const saved = registered.has(row.id);
              const checked = !saved && (drafts[row.id]?.checked ?? row.due >= today);
              return (
                <tr key={row.id}>
                  <td>{saved ? '등록됨' : <input type="checkbox" name="schedule-row" value={row.id}
                    aria-label={`${row.title} 선택`} checked={checked}
                    onChange={event => edit(row.id, {checked: event.target.checked})}/>}</td>
                  <td>{row.title}</td>
                  <td>{saved ? tasks.find(task => task.id === row.id).due : <input type="date"
                    aria-label={`${row.title} 마감일`} required={checked} min="1900-01-01" max="2199-12-31"
                    value={drafts[row.id]?.due ?? row.due}
                    onChange={event => edit(row.id, {due: event.target.value})}/>}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
        <button className="primary" type="submit">설정 저장 및 선택 일정 등록</button>
      </form>
    </details>
  );
}
