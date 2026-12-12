import React, {useRef, useState} from 'react';
import {ArrowUpRight, ChevronLeft, ChevronRight, ExternalLink, Search} from 'lucide-react';
import {balanceAmount, buildAmcPortfolio, companySearchKey} from './amcPortfolio.js';
import ExcelDownload, {excelNumber} from './ExcelDownload.jsx';
import {financialDateRange} from './monthlyMarket.js';

const amcHeaders = ['운용사', '확인 자산 합계 (원)', '운용 리츠 수', '자산 확인 리츠 수'];
const amcValues = amc => [amc.mberNm, excelNumber(amc.totalAssets), amc.reits.length, amc.covered];
const periodInfo = financials => ({
  title: '조회 정보', headers: ['항목', '값'],
  rows: financials?.mode === 'published-month'
    ? [['조회 기준월', financials.month], ['공시 마감일', financials.end],
      ['집계 범위', '현재 공식 목록에 연결된 리츠 중 월말까지 공시가 확인된 최신 재무'],
      ['합계 구분', '수탁 리츠 자산총계 자체 합산']]
    : [['분기 시작일', financials?.start], ['분기 종료일', financials?.end],
      ['집계 범위', '해당 분기 자산총계가 확인된 리츠'], ['공식 출처', financials?.source_url]],
});

const numberFormat = new Intl.NumberFormat('ko-KR', {maximumFractionDigits: 2});
const amountLabel = amount => amount == null ? '—' : numberFormat.format(Number(amount) / 100_000_000);
const snapshotFormat = new Intl.DateTimeFormat('ko-KR', {timeZone: 'Asia/Seoul', dateStyle: 'medium'});
const REIT_PAGE_SIZE = 8;
function compareAmounts(a, b) {
  if (a === b) return 0;
  if (b === null || (a !== null && a > b)) return -1;
  return 1;
}

const amcSort = {
  assets: (a, b) => compareAmounts(a.totalAssets, b.totalAssets),
  count: (a, b) => b.reits.length - a.reits.length,
  name: () => 0,
};

function periodLabel(row, financials) {
  if (!financials) return '분기 자료 수집 전';
  if (financials.mode === 'published-month') return row.inQuarter
    ? `재무 기준일 ${row.quarterReport.asof} · 공시일 ${row.quarterReport.publishedAt}`
    : '월말까지 공시가 확인된 재무 미확보';
  if (row.inQuarter) {
    const asof = row.quarterReport.asof;
    if (row.quarterReport.queryFailed) return `${asof} · 재조회 실패`;
    return row.assets === null ? `${asof} · 자산총계 미확인` : asof;
  }
  if (row.quarterReport?.queryFailed) return '재무 조회 실패';
  if (row.quarterReport?.chartChecked) return '공식 차트에 해당 분기 재무 없음';
  return '분기 재무 미조회';
}

function Pages({label, page, total, onChange}) {
  if (total < 2) return null;
  return <nav className="amc-pages" aria-label={label}>
    <button type="button" aria-label={`${label} 이전`} disabled={page === 1} onClick={() => onChange(page - 1)}><ChevronLeft size={16}/></button>
    <span>{page} / {total}</span>
    <button type="button" aria-label={`${label} 다음`} disabled={page === total} onClick={() => onChange(page + 1)}><ChevronRight size={16}/></button>
  </nav>;
}

function AmcComparison({portfolios, period, financials}) {
  const [selection, setSelection] = useState(['', '', '']);
  const options = [...portfolios].sort((a, b) => a.mberNm.localeCompare(b.mberNm, 'ko'));
  const chosen = selection.map(id => options.find(amc => String(amc.mberNo) === id)).filter(Boolean);

  return <details className="amc-comparison">
    <summary>운용사 비교</summary>
    <div className="amc-comparison-body">
      <div className="amc-comparison-pickers">
        {selection.map((id, index) => (
          <label key={index}>운용사 {index + 1}{index === 2 && ' (선택)'}
            <select value={options.some(amc => String(amc.mberNo) === id) ? id : ''}
              onChange={event => setSelection(selection.map((value, slot) => slot === index ? event.target.value : value))}>
              <option value="">운용사 선택</option>
              {options.map(amc => (
                <option key={amc.mberNo} value={amc.mberNo} disabled={id !== String(amc.mberNo) && selection.includes(String(amc.mberNo))}>{amc.mberNm}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {chosen.length < 2 ? <p className="amc-coverage" role="status">비교할 운용사를 2곳 이상 선택하세요.</p> : <>
        <p className="amc-coverage">{period ? `${period} · 자산총계가 확인된 리츠만 합산했습니다.` : '해당 분기의 재무 자료가 아직 없습니다.'}</p>
        <ExcelDownload name="AMC-비교" sheets={() => [{title: '운용사 비교', headers: amcHeaders,
          rows: chosen.map(amcValues)}, periodInfo(financials)]}/>
        <div className="amc-comparison-scroll" tabIndex={0} role="region" aria-label="운용사 비교 결과">
          <table>
            <thead><tr><th scope="col">비교 항목</th>{chosen.map(amc => <th scope="col" key={amc.mberNo}>{amc.mberNm}</th>)}</tr></thead>
            <tbody>
              <tr><th scope="row">확인 자산 합계</th>{chosen.map(amc => <td key={amc.mberNo} className="num">{amc.totalAssets === null ? '미확인' : <><strong>{amountLabel(amc.totalAssets)}</strong>억 원</>}</td>)}</tr>
              <tr><th scope="row">운용 리츠</th>{chosen.map(amc => <td key={amc.mberNo} className="num">{amc.reits.length}개</td>)}</tr>
              <tr><th scope="row">자산 확인 리츠</th>{chosen.map(amc => (
                <td key={amc.mberNo} className="num">
                  {amc.reits.length ? <>{amc.covered} / {amc.reits.length}개<meter aria-label={`${amc.mberNm} 자산 확인 범위`} max={amc.reits.length} value={amc.covered}/></> : '운용 리츠 없음'}
                </td>
              ))}</tr>
            </tbody>
          </table>
        </div>
      </>}
    </div>
  </details>;
}

export default function AmcDashboard({catalog, financials, onSelectReit, sync, onSync}) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('count');
  const directoryScroll = useRef(null);
  const [reitPage, setReitPage] = useState(1);
  const [selectedId, setSelectedId] = useState(null);
  const amcs = catalog?.lists.find(listing => listing.kind === 'amc');
  const reits = catalog?.lists.find(listing => listing.kind === 'reits');

  if (!amcs || !reits) return <p className="market-message" role="status">AMC와 리츠 목록을 불러오는 중입니다.</p>;

  const {portfolios, selfManaged, unmatched} = buildAmcPortfolio(amcs.records, reits.records, financials);
  let checked = 0;
  let failed = 0;
  for (const reit of reits.records) {
    const record = financials?.records[reit.reitsNo];
    if (record?.queryFailed) failed += 1;
    else if (record?.chartChecked || record?.asof) checked += 1;
  }
  const waiting = reits.records.length - checked - failed;
  const published = portfolios.reduce((sum, amc) => sum + amc.covered, 0);
  const monthly = financials?.mode === 'published-month';
  const quarter = financials && !monthly && `${financials.end.slice(0, 4)}년 ${Number(financials.end.slice(5, 7)) / 3}분기`;
  const period = monthly ? `${financials.end}까지 공시` : quarter;
  const rows = portfolios.filter(row => companySearchKey(row.mberNm).includes(companySearchKey(query)))
    .sort((a, b) => amcSort[sort](a, b) || a.mberNm.localeCompare(b.mberNm, 'ko'));
  const selected = rows.find(row => row.mberNo === selectedId) || rows[0];
  const portfolioRows = selected?.reits.slice().sort((a, b) =>
    compareAmounts(a.assets, b.assets) || a.reitsNm.localeCompare(b.reitsNm, 'ko'));
  const reitPages = Math.max(1, Math.ceil((portfolioRows?.length ?? 0) / REIT_PAGE_SIZE));
  const currentReitPage = Math.min(reitPage, reitPages);
  const visibleReits = portfolioRows?.slice((currentReitPage - 1) * REIT_PAGE_SIZE, currentReitPage * REIT_PAGE_SIZE);

  function selectAmc(row) {
    setReitPage(1);
    setSelectedId(row.mberNo);
  }

  return (
    <div className="amc-dashboard">
      <header className="amc-heading">
        <div>
          <h3>AMC별 운용 현황</h3>
          <p role="status">{monthly
            ? `공시 확인 재무 ${checked} / ${reits.records.length}개 · AMC 합계에 포함된 리츠 ${published}개`
            : `공식 재무 조회 ${checked} / ${reits.records.length}개 · 자산 합계에 포함된 리츠 ${published}개`}
            {!monthly && failed > 0 && ` · 조회 실패 ${failed}개`}{!monthly && waiting > 0 && ` · 미조회 ${waiting}개`}</p>
          {!monthly && sync?.running && <p>전체 분기 재무를 갱신 중입니다.</p>}
        </div>
        {period && <div className="amc-quarter"><strong>{period}</strong>
          <span>{monthly ? '리츠별 최신 재무 기준 · 자체 합산' : `${financials.start} ~ ${financials.end}`}</span>
        </div>}
      </header>
      <AmcComparison portfolios={portfolios} period={period} financials={financials}/>
      <div className="amc-workspace">
        <section className="amc-directory" aria-labelledby="amc-directory-title">
          <div className="amc-directory-header">
            <h4 id="amc-directory-title">운용사 목록</h4>
            <label className="amc-search"><Search size={16} aria-hidden="true"/><input aria-label="AMC 검색" type="search" placeholder="운용사명 검색" value={query} onChange={event => {
              directoryScroll.current?.scrollTo(0, 0);
              setReitPage(1);
              setQuery(event.target.value);
            }}/></label>
            <div className="amc-directory-sort">
              <span role="status">{rows.length}곳</span>
              <select aria-label="운용사 정렬" value={sort} onChange={event => {setSort(event.target.value); directoryScroll.current?.scrollTo(0, 0);}}>
                <option value="count">운용 리츠 많은 순</option>
                <option value="assets">확인 자산 합계순</option>
                <option value="name">가나다순</option>
              </select>
            </div>
            <ExcelDownload name="AMC-운용사-목록" label="운용사 목록 엑셀 다운로드" disabled={!rows.length}
              sheets={() => [{title: '운용사 목록', headers: amcHeaders, rows: rows.map(amcValues)}, periodInfo(financials)]}/>
          </div>
          {rows.length > 0 && <div className="amc-directory-scroll" ref={directoryScroll}
            tabIndex={0} role="region" aria-label="운용사 목록 스크롤">
            <ul className="amc-list">{rows.map(row => (
              <li key={row.mberNo}>
                <button type="button" aria-pressed={row === selected} aria-controls="amc-portfolio" onClick={() => selectAmc(row)}>
                  <strong>{row.mberNm}</strong><ChevronRight size={16} aria-hidden="true"/>
                  <span>리츠 {row.reits.length}개</span>
                  <span>{row.totalAssets === null ? '자산 미확인' : `${amountLabel(row.totalAssets)}억 원 · ${row.covered}개 확인`}</span>
                </button>
              </li>
            ))}</ul>
          </div>}
          {!rows.length && <p className="amc-empty">검색 조건에 맞는 운용사가 없습니다.</p>}
        </section>
        {selected && <section id="amc-portfolio" aria-labelledby="amc-portfolio-title">
          <div className="amc-detail-heading">
            <div><h4 id="amc-portfolio-title">{selected.mberNm}</h4>
              {selected.cnfmDt && <p>{selected.cnfmNm || '인가'} · {selected.cnfmDt}</p>}
            </div>
            <a className="text-button" href={`https://reits.molit.go.kr/pub/reits/cmpny/cmpnyAncprSearchTab?pmn=72&no=${encodeURIComponent(selected.mberNo)}`}
              target="_blank" rel="noreferrer">AMC 원문 <ExternalLink size={13}/></a>
          </div>
          <dl className="amc-metrics">
            <div className="amc-metric-primary"><dt>확인 자산 합계</dt><dd>{selected.totalAssets === null ? '미확인' : <>{amountLabel(selected.totalAssets)} <small>억 원</small></>}</dd></div>
            <div><dt>운용 리츠</dt><dd>{selected.reits.length}<small>개</small></dd></div>
            <div><dt>자산 확인 리츠</dt><dd>{selected.covered}<small> / {selected.reits.length}개</small></dd></div>
          </dl>
          <p className="amc-coverage">{monthly
            ? `재무 기준일: ${financialDateRange(portfolioRows.filter(row => row.assets !== null).map(row => row.quarterReport))} · 미포함 ${selected.reits.length - selected.covered}개`
            : quarter ? '이번 분기 자산총계가 확인된 리츠만 합계에 포함됩니다.' : '최신 분기 재무 자료를 불러오는 중입니다.'}</p>
          <div className="amc-reits-heading"><h5>운용 리츠별 재무</h5><span>단위 억 원</span></div>
          <ExcelDownload name={'AMC-' + selected.mberNo + '-운용리츠'} label="운용 리츠 엑셀 다운로드" disabled={!portfolioRows.length}
            sheets={() => [{
              title: '운용 리츠별 재무',
              headers: ['운용사', '리츠 번호', '리츠명', '자산유형', '재무 기준·조회 상태', '자산 (원)', '부채 (원)', '자본 (원)', ...(monthly ? ['공시 원문', '원문 쪽'] : [])],
              rows: portfolioRows.map(reit => [selected.mberNm, reit.reitsNo, reit.reitsNm, reit.invtTrgetNm,
                periodLabel(reit, financials), excelNumber(reit.assets), excelNumber(reit.inQuarter ? reit.quarterReport.debtSum : null),
                excelNumber(reit.inQuarter ? reit.quarterReport.caplSum : null),
                ...(monthly ? [reit.quarterReport?.noticeUrl, reit.quarterReport?.sourcePage] : [])]),
            }, periodInfo(financials)]}/>
          {visibleReits.length ? <ul className="amc-reits" aria-label="선택한 AMC의 운용 리츠">{visibleReits.map(reit => (
            <li key={reit.reitsNo}>
              <div className="amc-reit-identity">
                <button type="button" className="amc-reit-link" onClick={() => onSelectReit(reit)}>{reit.reitsNm}<ArrowUpRight size={14} aria-hidden="true"/></button>
                <p>{reit.invtTrgetNm?.trim() || '미분류'} · {periodLabel(reit, financials)}</p>
                {monthly && reit.quarterReport?.noticeUrl && <a className="text-button" href={reit.quarterReport.noticeUrl}
                  target="_blank" rel="noreferrer">공시 원문 <ExternalLink size={12}/></a>}
              </div>
              <dl className="amc-reit-numbers">
                <div><dt>자산</dt><dd>{amountLabel(reit.assets)}</dd></div>
                <div><dt>부채</dt><dd>{amountLabel(reit.inQuarter ? balanceAmount(reit.quarterReport.debtSum) : null)}</dd></div>
                <div><dt>자본</dt><dd>{amountLabel(reit.inQuarter ? balanceAmount(reit.quarterReport.caplSum) : null)}</dd></div>
              </dl>
            </li>
          ))}</ul> : <p className="amc-empty">공개 리츠 목록에서 연결된 리츠가 없습니다.</p>}
          <Pages label="운용 리츠 목록 페이지" page={currentReitPage} total={reitPages} onChange={setReitPage}/>
        </section>}
      </div>
      <details className="amc-method">
        <summary>집계 기준 및 공식 출처</summary>
        <p>{monthly
          ? '현재 공식 리츠·AMC 목록의 운용사 연결을 사용합니다. 월말까지 공시된 자료 중 리츠별 최신 자산총계를 자체 합산합니다. 결산일이 다를 수 있으며, 원문에서 연결·별도 범위가 미확인인 자료가 포함될 수 있습니다.'
          : '공식 목록의 전체 리츠에서 최근 종료된 달력 분기의 재무 차트를 조회합니다. 자산총계가 확인된 리츠를 운용사별로 합산합니다.'}
          {' '}AMC 집계에서는 자기관리리츠 {selfManaged}개{unmatched > 0 && `와 운용사 미연결 ${unmatched}개`}를 제외합니다.
          {financials?.checked_at && ` 최근 조회일 ${snapshotFormat.format(new Date(financials.checked_at))}.`}</p>
        <div className="amc-source-links">
          <a className="text-button" href={amcs.source_url} target="_blank" rel="noreferrer">공식 AMC 목록 <ExternalLink size={13}/></a>
          <a className="text-button" href={reits.source_url} target="_blank" rel="noreferrer">공식 리츠 목록 <ExternalLink size={13}/></a>
          {financials?.source_url && <a className="text-button" href={financials.source_url} target="_blank" rel="noreferrer">공식 투자보고서 <ExternalLink size={13}/></a>}
        </div>
        {!monthly && <p><button type="button" className="secondary" disabled={sync?.running} onClick={() => onSync(!waiting && !failed)}>
          {sync?.running ? '전체 재무 갱신 중' : waiting || failed ? '미조회·실패 자료 이어서 조회' : '전체 분기 재무 갱신'}
        </button></p>}
        {!monthly && (sync?.requestError || sync?.last_error) && <p className="amc-coverage" role="status">
          {sync.requestError || '재무 갱신이 중단됐습니다. 위 버튼에서 다시 실행할 수 있습니다.'}
        </p>}
      </details>
    </div>
  );
}
