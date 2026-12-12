import {FINANCIAL_REFERENCE_NOTE} from './domain.js';
import React, {useEffect, useState} from 'react';
import {ExternalLink} from 'lucide-react';
import {balanceAmount, companySearchKey} from './amcPortfolio.js';
import {quarterBalance} from './OfficialReitFinancials.jsx';
import {FilingDate, HistoryMonth} from './ReitFinancialHistory.jsx';
import ExcelDownload from './ExcelDownload.jsx';
import {quarterReferenceNote, quarterReferencePeriod} from './monthlyMarket.js';
import {balanceFields, historyAmount, historyThroughMonth, incomeFields} from './reitHistory.js';

const noticeViews = [['all', '전체 수시공시'], ['board', '이사회'], ['shareholders', '주주총회'], ['reports', '투자보고서']];
const money = new Intl.NumberFormat('ko-KR', {maximumFractionDigits: 2});
const sectorName = reit => reit.invtTrgetNm?.trim() || '미분류';
const amountText = value => value === null ? '미확인' : money.format(Number(value) / 100_000_000);
const exportAmount = value => value === null ? '미확인' : Number(amountText(value).replaceAll(',', ''));
const eachValue = (records, field) => [...new Set(records.map(record => record[field]).filter(Boolean))];

function comparisonSheet(title, entries, rows) {
  return {
    title, headers: ['비교 항목', ...entries.map(entry => entry.name)],
    rows: rows.flatMap(([label, render, {exportValue = render} = {}]) => {
      const values = entries.map(entry => {
        const value = exportValue(entry);
        if (typeof value === 'string' || typeof value === 'number') return value;
        return null;
      });
      return values.some(value => value !== null) ? [[label, ...values]] : [];
    }),
  };
}

function ComparisonTable({entries, rows, title, context, referenceSheet, regionLabel = '비교 결과'}) {
  const headers = ['비교 항목', ...entries.map(entry => entry.name)];
  return <>
    {context && <ExcelDownload name={title} sheets={() => [comparisonSheet(title, entries, rows),
      ...(referenceSheet ? [referenceSheet] : []), {title: '조회 정보', headers: ['항목', '값'], rows: context}]}/>}
    <div className="table-wrap reit-compare-table" tabIndex={0} role="region" aria-label={regionLabel}>
      <table>
        <thead><tr>{headers.map((header, index) => <th scope="col" key={index}>{header}</th>)}</tr></thead>
        <tbody>{rows.map(([label, cell, {numeric} = {}]) => <tr key={label}>
          <th scope="row">{label}</th>{entries.map(entry => (
            <td key={entry.id} className={numeric ? 'num' : undefined}>{cell(entry)}</td>
          ))}
        </tr>)}</tbody>
      </table>
    </div>
  </>;
}

function sectorBalances(entries, financials) {
  return entries.map(entry => {
    const complete = entry.reits.map(reit => quarterBalance(reit, financials)).filter(row =>
      row && balanceFields.every(([key]) => balanceAmount(row[key]) !== null));
    const balance = Object.fromEntries(balanceFields.map(([key]) => [key, complete.length
      ? complete.reduce((sum, row) => sum + balanceAmount(row[key]), 0n).toString() : null]));
    const conflicted = entry.reits.filter(reit => financials?.conflicts?.has(String(reit.reitsNo))).length;
    return {...entry, balance, covered: complete.length, conflicted};
  });
}

const sectorBalanceRows = [
  ['집계 리츠 / 전체 리츠', entry => entry.covered + ' / ' + entry.reits.length + '개', {numeric: true}],
  ...balanceFields.map(([key, name]) => [name + ' (억 원)',
    entry => amountText(balanceAmount(entry.balance[key])), {numeric: true, exportValue: entry => exportAmount(balanceAmount(entry.balance[key]))}]),
];

function SectorFinancialComparison({entries, financials, quarterly}) {
  const balances = sectorBalances(entries, financials);
  const quarterBalances = sectorBalances(entries, quarterly);
  const monthlyRows = balances.some(entry => entry.conflicted > 0)
    ? [...sectorBalanceRows, ['금액 충돌로 제외된 리츠', entry => entry.conflicted, {numeric: true}]]
    : sectorBalanceRows;
  const context = [['기본 재무 기준', '월말 공시'], ['공시 마감일', financials.end],
    ['집계 범위', '자산·부채·자본이 모두 확인된 리츠']];
  if (quarterly) {
    context.push(['별도 재무 기준', '분기 참고'], ['분기 기간', quarterReferencePeriod(quarterly)], ['분기 유의사항', quarterReferenceNote]);
    if (quarterly.source_url) context.push(['분기 출처', quarterly.source_url]);
  }
  return <>
    <p>월말 공시 기준 · {financials.available ? `${financials.end}까지 공시된 리츠별 최신 재무` : '월말 공시 자료 확인 중'}
      {' · 자산·부채·자본이 모두 확인된 리츠의 소계입니다.'}</p>
    <ComparisonTable entries={balances} title="섹터 재무 비교" context={context} rows={monthlyRows}
      referenceSheet={quarterly && comparisonSheet('분기 참고', quarterBalances, sectorBalanceRows)}/>
    <section className="quarter-reference" aria-labelledby="sector-quarter-reference-title">
      <h5 id="sector-quarter-reference-title">분기 기준 참고</h5>
      <p>{quarterReferencePeriod(quarterly)} · {quarterReferenceNote}</p>
      {quarterly && <ComparisonTable entries={quarterBalances} rows={sectorBalanceRows} regionLabel="분기 참고 비교 결과"/>}
    </section>
  </>;
}

function ReitFinancialComparison({entries, onDetails}) {
  const [month, setMonth] = useState('');
  const [histories, setHistories] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const ids = entries.map(entry => entry.id).join(',');

  useEffect(() => {
    const controller = new AbortController();
    Promise.all(ids.split(',').map(async id => {
      try {
        const response = await fetch('/api/research/reits/' + id + '/financial-history', {signal: controller.signal});
        if (!response.ok) throw new Error('Financial history unavailable');
        const data = await response.json();
        return [id, data.records];
      } catch {
        return [id, null];
      }
    })).then(values => {if (!controller.signal.aborted) setHistories(Object.fromEntries(values));});
    return () => controller.abort();
  }, [ids, attempt]);

  const latest = entries.map(entry => ({...entry,
    failed: histories?.[entry.id] === null,
    financial: historyThroughMonth(histories?.[entry.id] ?? [], month).at(-1),
  }));

  return <>
    <HistoryMonth month={month} onChange={setMonth}/>
    <p>같은 월말을 기준으로 각 리츠의 최근 공시 자료를 비교합니다. 회사별 재무 기준일과 손익 대상 기간은 다를 수 있습니다.</p>
    {histories === null ? <p role="status">선택한 리츠의 재무 자료를 불러오는 중입니다.</p> : <>
      <ComparisonTable entries={latest} title="리츠 재무 비교" context={[['조회 월', month || '최신']]} rows={[
        ['재무 기준일', entry => entry.failed ? '조회 실패' : entry.financial?.asof ?? '확인 자료 없음'],
        ['공시일', entry => <FilingDate row={entry.financial}/>, {exportValue: entry => entry.financial?.publishedAt}],
        ...[...balanceFields, ...incomeFields].map(([key, name]) => [name + ' (억 원)',
          entry => amountText(balanceAmount(historyAmount(entry.financial, key))),
          {numeric: true, exportValue: entry => exportAmount(balanceAmount(historyAmount(entry.financial, key)))}]),
        ['재무 원문·시계열', entry => <button className="text-button" type="button"
          onClick={() => onDetails(entry.reit, 'financials')}>재무 상세</button>, {exportValue: entry => entry.financial?.noticeUrl}],
      ]}/>
      {latest.some(entry => entry.failed) && <button className="secondary" type="button"
        onClick={() => {setHistories(null); setAttempt(attempt + 1);}}>다시 조회</button>}
    </>}
  </>;
}

function NoticeComparison({entries, onDetails}) {
  const [type, setType] = useState('all');
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const ids = entries.map(entry => entry.id).join(',');
  useEffect(() => {
    if (!attempt) return;
    const controller = new AbortController();
    const reports = type === 'reports';
    const path = reports ? 'reports?page=1' : `disclosures?page=1${type === 'all' ? '' : `&type=${type}`}`;
    Promise.all(ids.split(',').map(async id => {
      try {
        const response = await fetch(`/api/research/reits/${id}/${path}`, {signal: controller.signal});
        if (!response.ok) throw new Error('Official disclosure list unavailable');
        return [id, await response.json()];
      } catch {
        return [id, null];
      }
    })).then(values => {if (!controller.signal.aborted) setResult(Object.fromEntries(values));});
    return () => controller.abort();
  }, [ids, type, attempt]);

  const reported = type === 'reports';
  return <>
    <div className="reit-compare-controls">
      <label>공시 종류<select value={type} onChange={event => {setType(event.target.value); setAttempt(0); setResult(null);}}>
        {noticeViews.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select></label>
      <button type="button" className="secondary" disabled={attempt > 0 && result === null}
        onClick={() => {setResult(null); setAttempt(attempt + 1);}}>공시 목록 조회</button>
    </div>
    {attempt > 0 && result === null && <p role="status">선택한 리츠의 공식 공시 목록을 조회하고 있습니다.</p>}
    {result && <ComparisonTable entries={entries} title="리츠 공시 비교"
      context={[['공시 종류', noticeViews.find(([id]) => id === type)[1]]]} rows={[
      ['공식 조회 건수', entry => result[entry.id]?.total != null ? `${result[entry.id].total}건` : '조회 실패', {numeric: true}],
      ['공식 목록 첫 항목', entry => {
        const row = result[entry.id]?.records[0];
        if (!row) return result[entry.id] ? '조회 결과 없음' : '미확인';
        return reported ? [row.listYear && `${row.listYear}년`, row.psacntNo, row.quNo].filter(Boolean).join(' · ')
          : [row.pblntfDe, row.matterNm].filter(Boolean).join(' · ');
      }],
      ['목록·원문', entry => <button className="text-button" type="button"
        onClick={() => onDetails(entry.reit, reported ? 'reports' : 'disclosures')}>목록 보기</button>, {exportValue: entry => result[entry.id]?.source_url}],
    ]}/>}
  </>;
}

function LoanComparison({entries, reports, onDetails}) {
  const compared = entries.map(entry => ({...entry, report: reports?.[entry.id]}));
  return <>
    <p>금리와 만기는 표시된 각 투자보고서의 조건입니다.</p>
    <ComparisonTable entries={compared} title="리츠 차입 조건 비교"
      context={[['비교 기준', '리츠별 연결된 투자보고서의 보고기간']]} rows={[
      ['보고기간', ({report}) => report
        ? report.document.period_start + ' ~ ' + report.document.period_end : '차입 자료 미확보'],
      ['공시일', ({report}) => <FilingDate row={{
        publishedAt: report?.document.disclosure_date, noticeUrl: report?.document.disclosure_url,
      }}/>, {exportValue: ({report}) => report?.document.disclosure_date}],
      ['확인한 차입', ({report}) => report ? report.structured.loans.length + '건' : '미확인', {numeric: true}],
      ['공시 대출금리', ({report}) => report
        ? eachValue(report.structured.loans, 'rate_percent').map(rate => rate + '%').join(' · ') || '미확인' : '미확인', {numeric: true}],
      ['공시 만기일·상환 구간', ({report}) => report
        ? [...new Set(report.structured.loans.map(loan => loan.matures_at || loan.maturity_window).filter(Boolean))]
          .sort().join(' · ') || '미확인' : '미확인'],
      ['차입처·담보·원문', entry => <button className="text-button" type="button"
        onClick={() => onDetails(entry.reit, 'financials')}>{entry.report ? '차입 조건 보기' : '재무 상세'}</button>, {exportValue: ({report}) => report?.document.source_page}],
    ]}/>
  </>;
}

export default function ReitComparison({records, financials, quarterly, reports, onDetails}) {
  const [scope, setScope] = useState('reit');
  const [intent, setIntent] = useState('financials');
  const [targets, setTargets] = useState(['', '', '']);
  const [query, setQuery] = useState('');
  const [sectorFilter, setSectorFilter] = useState('');
  const sectors = [...new Set(records.map(sectorName))].sort((a, b) => a.localeCompare(b, 'ko'));
  const bySector = scope === 'sector';
  const allEntries = bySector
    ? sectors.map(name => ({id: name, name, reits: records.filter(reit => sectorName(reit) === name)}))
    : records.map(reit => ({id: String(reit.reitsNo), name: reit.reitsNm, reit}))
      .sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  const chosen = targets.map(id => allEntries.find(entry => entry.id === id)).filter(Boolean);
  const term = companySearchKey(query);
  const available = bySector ? allEntries : allEntries.filter(entry =>
    (!sectorFilter || sectorName(entry.reit) === sectorFilter) &&
    (!term || companySearchKey(entry.name).includes(term) || entry.id === term));
  if (!records.length) return <p className="market-message" role="status">리츠 목록을 불러오는 중입니다.</p>;

  function changeScope(value) {
    setScope(value);
    setTargets(['', '', '']);
    setIntent('financials');
  }

  return <section className="official-reit-financials reit-compare" aria-label="리츠·섹터 비교">
    <header><h4>리츠·섹터 비교</h4></header>
    <p className="reference-note">{FINANCIAL_REFERENCE_NOTE}</p>
    <div className="market-financial-quick reit-compare-scope" role="group" aria-label="비교 범위">
      <button type="button" aria-pressed={!bySector} onClick={() => {if (bySector) changeScope('reit');}}>리츠별</button>
      <button type="button" aria-pressed={bySector} onClick={() => {if (!bySector) changeScope('sector');}}>섹터별</button>
    </div>
    {!bySector && <div className="reit-compare-controls">
      <label>비교 목적<select value={intent} onChange={event => setIntent(event.target.value)}>
        <option value="financials">재무 규모</option><option value="notices">공시·투자보고서</option><option value="loans">차입 조건</option>
      </select></label>
      <label>대표 자산 섹터<select value={sectorFilter} onChange={event => setSectorFilter(event.target.value)}>
        <option value="">전체 섹터</option>{sectors.map(name => <option key={name}>{name}</option>)}
      </select></label>
      <label>비교 리츠 검색<input type="search" value={query} placeholder="리츠명 또는 공식 번호"
        onChange={event => setQuery(event.target.value)}/></label>
    </div>}
    {bySector && <p>공식 목록의 ‘대표 자산유형’으로 묶어 재무 규모를 비교합니다.</p>}
    <div className="amc-comparison-pickers">
      {targets.map((id, index) => {
        const selected = chosen.find(entry => entry.id === id);
        const options = selected && !available.includes(selected) ? [selected, ...available] : available;
        return <label key={index}>비교 대상 {index + 1}
          <select value={selected ? id : ''} onChange={event =>
            setTargets(targets.map((value, slot) => slot === index ? event.target.value : value))}>
            <option value="">선택</option>
            {options.map(entry => <option key={entry.id} value={entry.id}
              disabled={entry.id !== id && targets.includes(entry.id)}>{entry.name}</option>)}
          </select>
        </label>;
      })}
    </div>
    {!available.length && <p role="status">검색 조건에 해당하는 리츠가 없습니다.</p>}
    {chosen.length < 2 ? <p>비교 대상을 2~3개 선택하세요.</p>
      : intent === 'notices' ? <NoticeComparison key={chosen.map(entry => entry.id).join(',')} entries={chosen} onDetails={onDetails}/>
        : intent === 'loans' ? <LoanComparison entries={chosen} reports={reports} onDetails={onDetails}/>
          : bySector ? <SectorFinancialComparison entries={chosen} financials={financials} quarterly={quarterly}/>
            : <ReitFinancialComparison key={chosen.map(entry => entry.id).join(',')} entries={chosen} onDetails={onDetails}/>}
  </section>;
}
