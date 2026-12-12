import React, {useEffect, useState} from 'react';
import {ExternalLink} from 'lucide-react';
import {balanceAmount} from './amcPortfolio.js';
import {FINANCIAL_REFERENCE_NOTE, officialReitUrl} from './domain.js';
import ExcelDownload, {excelNumber} from './ExcelDownload.jsx';
import {balanceFields, extraIncomeFields, historyAmount, historyThroughMonth, incomeFields} from './reitHistory.js';

const hundredMillion = new Intl.NumberFormat('ko-KR', {maximumFractionDigits: 2});
const format = amount => amount === null ? '미확인' : amount.toLocaleString('ko-KR');
const amountInWon = (row, key) => format(balanceAmount(historyAmount(row, key)));

export function HistoryMonth({month, onChange}) {
  return <div className="reit-history-controls reit-history-month">
    <label>조회 월 <input type="month" value={month} onChange={event => onChange(event.target.value)}/></label>
    <button type="button" className="secondary" aria-pressed={!month} onClick={() => onChange('')}>최신</button>
  </div>;
}

export function FilingDate({row}) {
  if (!row?.publishedAt) return '미확인';
  const date = <time dateTime={row.publishedAt}>{row.publishedAt}</time>;
  return row.noticeUrl ? <a href={row.noticeUrl} target="_blank" rel="noreferrer">{date}</a> : date;
}

function FinancialChart({rows, fields, metric, onMetricChange}) {
  const values = rows.map(row => balanceAmount(historyAmount(row, metric)));
  const lower = values.reduce((lowest, amount) => amount !== null && amount < lowest ? amount : lowest, 0n);
  const upper = values.reduce((highest, amount) => amount !== null && amount > highest ? amount : highest, 0n);
  const range = Number(upper - lower);
  const zero = range ? Number(-lower) / range * 100 : 0;

  return <>
    <div className="reit-history-controls" role="group" aria-label="그래프 지표">
      {fields.map(([key, label]) => <button className="secondary" type="button" key={key}
        aria-pressed={key === metric} onClick={() => onMetricChange(key)}>{label}</button>)}
      <span>억 원</span>
    </div>
    <ol className="reit-history-chart" aria-label={fields.find(([key]) => key === metric)[1] + ' 추이'}>
      {rows.map((row, index) => {
        const amount = values[index];
        const width = amount === null || !range ? 0 : Math.abs(Number(amount)) / range * 100;
        return <li key={row.asof}>
          <time dateTime={row.asof}>{row.asof}</time>
          <span className="reit-history-track" aria-hidden="true">
            <i className="reit-history-zero" style={{left: zero + '%'}}/>
            <i className={amount < 0n ? 'reit-history-loss' : undefined}
              style={{left: (amount < 0n ? zero - width : zero) + '%', width: width + '%'}}/>
          </span>
          <strong>{amount === null ? '미확인' : hundredMillion.format(Number(amount) / 100_000_000)}</strong>
        </li>;
      })}
    </ol>
  </>;
}

export default function ReitFinancialHistory({record}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [month, setMonth] = useState('');
  const [income, setIncome] = useState(false);
  const [metric, setMetric] = useState(balanceFields[0][0]);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/research/reits/' + record.reitsNo + '/financial-history', {signal: controller.signal})
      .then(response => {
        if (!response.ok) throw new Error('Financial history unavailable');
        return response.json();
      })
      .then(result => {if (!controller.signal.aborted) setData(result);})
      .catch(() => {if (!controller.signal.aborted) setError(true);});
    return () => controller.abort();
  }, [record.reitsNo, attempt]);

  const rows = historyThroughMonth(data?.records ?? [], month);
  const latest = rows.at(-1);
  const fields = income ? incomeFields : balanceFields;
  const chartFields = income ? [...fields, ...extraIncomeFields.filter(([key]) =>
    rows.some(row => balanceAmount(historyAmount(row, key)) !== null))] : fields;
  const activeMetric = chartFields.some(([key]) => key === metric) ? metric : fields[0][0];
  const reportFields = income && rows.some(row => row.reportIncome);
  const statementTitle = income ? '손익계산서' : '재무상태표';
  const source = officialReitUrl({reitsNo: record.reitsNo, businessReport: record.bsnsReprtAt === 'Y'});
  const failures = (data?.failed ?? []).map(key => ({balance: '재무상태표', income: '손익 차트', filings: '공시일'}[key]));
  const missingDates = data?.records.some(row => !row.publishedAt);

  return <section className="official-reit-financials reit-history" aria-label="공시 재무 흐름">
    <header><div><h4>월별 재무 조회</h4><p>선택 월 말까지 공시된 자료 중 가장 최근 재무 기준일을 보여줍니다.</p></div>
      <a className="text-button" href={source}
        target="_blank" rel="noreferrer">공식 재무 차트 <ExternalLink size={13}/></a>
    </header>
    <p className="reference-note">{FINANCIAL_REFERENCE_NOTE}</p>
    <HistoryMonth month={month} onChange={setMonth}/>
    {error ? <div role="status">재무 시계열을 불러오지 못했습니다.{' '}
      <button type="button" className="secondary" onClick={() => {setError(false); setAttempt(attempt + 1);}}>다시 조회</button>
    </div> : data === null ? <p role="status">재무 시계열을 불러오는 중입니다.</p> : <>
      {!!failures.length && <p role="status">{failures.join('·')} 조회에 실패했습니다.</p>}
      {!latest ? <p role="status">{month ? '선택한 월까지 공시일이 확인된 재무 자료가 없습니다.' : '공식 재무 차트에 공개된 재무 이력이 없습니다.'}</p> : <>
        <div className="reit-history-controls" role="group" aria-label="재무제표">
          <button type="button" className="secondary" aria-pressed={!income}
            onClick={() => {setIncome(false); setMetric(balanceFields[0][0]);}}>재무상태표</button>
          <button type="button" className="secondary" aria-pressed={income}
            onClick={() => {setIncome(true); setMetric('profitSum');}}>손익계산서</button>
        </div>
        <section className="reit-history-summary" aria-label="월별 최근 재무">
          <div><strong>최근 자료</strong><p>재무 기준일 <time dateTime={latest.asof}>{latest.asof}</time> · 공시일 <FilingDate row={latest}/></p></div>
          <dl>{fields.map(([key, label]) => <div key={key}><dt>{label} (원)</dt><dd>{amountInWon(latest, key)}</dd></div>)}</dl>
        </section>
        {income && <p>영업수익·영업이익은 공식 차트 기준입니다. 당기순이익과 세부 항목은 확인된 투자보고서에서 표시합니다. 회기별 손익 대상 기간이 다를 수 있습니다.</p>}
        <FinancialChart rows={rows} fields={chartFields} metric={activeMetric} onMetricChange={setMetric}/>
        <ExcelDownload name={statementTitle + '-' + record.reitsNo + '-' + (month || '최신')} sheets={() => [{
          title: statementTitle,
          headers: ['재무 기준일', '공시일', ...chartFields.map(([, label]) => label + ' (원)'), '공시 원문',
            ...(reportFields ? ['보고서 손익 시작일', '보고서 공시일', '투자보고서 출처', '원문 쪽'] : [])],
          rows: [...rows].reverse().map(row => [row.asof, row.publishedAt, ...chartFields.map(([key]) => excelNumber(historyAmount(row, key))),
            row.noticeUrl, ...(reportFields ? [row.reportIncome?.periodStart, row.reportIncome?.publishedAt,
              row.reportIncome?.sourceUrl, row.reportIncome?.page] : [])]),
        }, {
          title: '조회 정보', headers: ['항목', '값'],
          rows: [['리츠명', record.reitsNm], ['리츠 번호', record.reitsNo], ['조회 월', month || '최신'],
            ['공식 차트', source], ['조회 시각', data.checkedAt], ['조회 실패 항목', failures.join('·') || null]],
        }]}/>
        <div className="table-wrap" tabIndex={0} role="region" aria-label="재무 시계열 표">
          <table aria-label={income ? '기준일별 손익계산서 (원)' : '기준일별 자산·부채·자본 (원)'}>
            <thead><tr><th scope="col">재무 기준일</th><th scope="col">공시일</th>
              {chartFields.map(([key, label]) => <th key={key} scope="col" className="num">{label} (원)</th>)}
              {reportFields && <th scope="col">보고서 손익기간·출처</th>}
            </tr></thead>
            <tbody>{[...rows].reverse().map(row => <tr key={row.asof}>
              <th scope="row">{row.asof}</th><td><FilingDate row={row}/></td>
              {chartFields.map(([key]) => <td key={key} className="num">{amountInWon(row, key)}</td>)}
              {reportFields && <td>{row.reportIncome ? <>
                {row.reportIncome.periodStart} ~ {row.asof}<br/>
                <a href={row.reportIncome.sourceUrl} target="_blank" rel="noreferrer">투자보고서 {row.reportIncome.page}쪽</a>
                {' · '}{row.reportIncome.publishedAt ?? '공시일 미확인'}
              </> : '미확인'}</td>}
            </tr>)}</tbody>
          </table>
        </div>
      </>}
      <p>공식 차트의 최근 보고 기준일을 조회합니다. 금액은 현재 공개된 값이며 월별 조회는 확인된 공시일로 범위를 좁힙니다.
        {missingDates && ' 공시일 미확인 자료는 최신 보기에서 확인할 수 있습니다.'}</p>
    </>}
  </section>;
}
