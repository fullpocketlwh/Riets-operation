import React, {useRef, useState} from 'react';
import {ArrowUpRight, ChevronLeft, ChevronRight, ExternalLink, Search} from 'lucide-react';
import {balanceAmount, buildAmcPortfolio, companySearchKey, validateAmcAum} from './amcPortfolio.js';
import ExcelDownload, {excelNumber} from './ExcelDownload.jsx';
import {financialDateRange, quarterReferenceNote, quarterReferencePeriod} from './monthlyMarket.js';

const calculatedLabel = '수탁 리츠 자산총계 합계(자체 산출)';
const officialLabel = '운용규모(공식)';
function amcSheet(title, portfolios, financials) {
  return {title, headers: ['운용사', calculatedLabel + ' (원)', officialLabel + ' (원)', '공식 출처', '운용 리츠 수', '자산 확인 리츠 수'],
    rows: portfolios.map(amc => {
      const {official} = validateAmcAum(amc, financials);
      return [amc.mberNm, excelNumber(amc.totalAssets), excelNumber(official?.amount), official?.sourceUrl, amc.reits.length, amc.covered];
    })};
}
const periodInfo = (financials, quarterly) => ({
  title: '조회 정보', headers: ['항목', '값'],
  rows: [['기본 재무 기준', '월말 공시'], ['조회 기준월', financials.month], ['공시 마감일', financials.end],
    ['집계 범위', '현재 공식 목록에 연결된 리츠 중 월말까지 공시가 확인된 최신 재무'],
    ['합계 구분', '수탁 리츠 자산총계 자체 합산'],
    ...(quarterly ? [['별도 재무 기준', '분기 참고'], ['분기 기간', quarterReferencePeriod(quarterly)],
      ['분기 유의사항', quarterReferenceNote], ...(quarterly.source_url ? [['분기 출처', quarterly.source_url]] : [])] : [])],
});

const numberFormat = new Intl.NumberFormat('ko-KR', {maximumFractionDigits: 2});
const amountLabel = amount => amount == null ? '—' : numberFormat.format(Number(amount) / 100_000_000);
function OfficialAumValue({entry}) {
  return entry ? <a href={entry.sourceUrl} target="_blank" rel="noreferrer">{amountLabel(entry.amount)}억 원</a>
    : '공식 통계 미확보';
}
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

function periodLabel(row) {
  return row.missingReason ?? `재무 기준일 ${row.quarterReport.asof} · 공시일 ${row.quarterReport.publishedAt}`;
}

function AumChecks({portfolio, financials}) {
  const checks = validateAmcAum(portfolio, financials);
  const missing = Object.entries(checks.missing).map(([reason, count]) => `${reason} ${count}개`);
  const names = new Map(portfolio.reits.map(reit => [String(reit.reitsNo), reit.reitsNm]));
  return <>
    <p className="amc-coverage"><strong>{officialLabel}</strong>{' '}
      <OfficialAumValue entry={checks.official}/></p>
    <details className="amc-method">
      <summary>집계 검증</summary>
      <ul>
        <li>모자 리츠 이중계상 가능성{' '}
          {checks.overlap.length ? checks.overlap.map(link => (
            <a key={link.parentReitNo + ':' + link.childReitNo} href={link.sourceUrl} target="_blank" rel="noreferrer">
              {names.get(String(link.parentReitNo))} → {names.get(String(link.childReitNo))}
            </a>
          )) : '지분관계 전수 미검증'}
          {checks.overlap.length > 0 && ' · 합계에 두 리츠 모두 포함'}</li>
        <li>재무 기준일 {financialDateRange(portfolio.reits.filter(reit => reit.assets !== null).map(reit => reit.quarterReport))}
          {checks.dates.length > 1 && ' · 결산일이 다른 자료 포함'}</li>
        <li>연결·별도 미확인 {portfolio.covered ? `${checks.unknownScope} / ${portfolio.covered}개` : '확인 자료 없음'}
          {checks.mixedScope && ' · 연결과 별도 재무 혼재'}</li>
        <li>자산 미포함 {portfolio.reits.length - portfolio.covered}개{missing.length > 0 && ` · ${missing.join(' · ')}`}</li>
        <li>운용사명으로 연결 {checks.nameMatches}개{checks.nameMatches > 0 && ' · AMC 번호 수동 대조 필요'}</li>
        {checks.difference !== null && <li>공식값과 차이 (자체 산출 − 공식) {checks.difference.toLocaleString('ko-KR')}원
          {checks.difference !== 0n && ` · ${checks.official.differenceReason || '차이 원인 미확인'}`}</li>}
      </ul>
    </details>
  </>;
}

function Pages({label, page, total, onChange}) {
  if (total < 2) return null;
  return <nav className="amc-pages" aria-label={label}>
    <button type="button" aria-label={`${label} 이전`} disabled={page === 1} onClick={() => onChange(page - 1)}><ChevronLeft size={16}/></button>
    <span>{page} / {total}</span>
    <button type="button" aria-label={`${label} 다음`} disabled={page === total} onClick={() => onChange(page + 1)}><ChevronRight size={16}/></button>
  </nav>;
}

function AmcComparison({portfolios, period, financials, quarterly, quarterById}) {
  const [selection, setSelection] = useState(['', '', '']);
  const options = [...portfolios].sort((a, b) => a.mberNm.localeCompare(b.mberNm, 'ko'));
  const chosen = selection.map(id => options.find(amc => String(amc.mberNo) === id)).filter(Boolean);
  const quarterRows = quarterly ? chosen.map(amc => quarterById.get(amc.mberNo)) : [];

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
        <p className="amc-coverage">{period} · 자산총계가 확인된 리츠만 합산했습니다.</p>
        <ExcelDownload name="AMC-비교" sheets={() => [amcSheet('운용사 비교', chosen, financials),
          ...(quarterly ? [amcSheet('분기 참고', quarterRows, quarterly)] : []), periodInfo(financials, quarterly)]}/>
        <div className="amc-comparison-scroll" tabIndex={0} role="region" aria-label="운용사 비교 결과">
          <table>
            <thead><tr><th scope="col">비교 항목</th>{chosen.map(amc => <th scope="col" key={amc.mberNo}>{amc.mberNm}</th>)}</tr></thead>
            <tbody>
              <tr><th scope="row">{calculatedLabel}</th>{chosen.map(amc => <td key={amc.mberNo} className="num">{amc.totalAssets === null ? '미확인' : <><strong>{amountLabel(amc.totalAssets)}</strong>억 원</>}</td>)}</tr>
              <tr><th scope="row">{officialLabel}</th>{chosen.map(amc => <td key={amc.mberNo} className="num">
                <OfficialAumValue entry={validateAmcAum(amc, financials).official}/>
              </td>)}</tr>
              <tr><th scope="row">운용 리츠</th>{chosen.map(amc => <td key={amc.mberNo} className="num">{amc.reits.length}개</td>)}</tr>
              <tr><th scope="row">자산 확인 리츠</th>{chosen.map(amc => (
                <td key={amc.mberNo} className="num">
                  {amc.reits.length ? <>{amc.covered} / {amc.reits.length}개<meter aria-label={`${amc.mberNm} 자산 확인 범위`} max={amc.reits.length} value={amc.covered}/></> : '운용 리츠 없음'}
                </td>
              ))}</tr>
            </tbody>
            {quarterly && <tbody>
              <tr><th scope="rowgroup" colSpan={chosen.length + 1}>분기 기준 참고 · {quarterReferencePeriod(quarterly)} · {quarterReferenceNote}</th></tr>
              <tr><th scope="row">분기 {calculatedLabel} (억 원)</th>{quarterRows.map(amc => <td key={amc.mberNo} className="num">{amountLabel(amc.totalAssets)}</td>)}</tr>
              <tr><th scope="row">분기 {officialLabel}</th>{quarterRows.map(amc => <td key={amc.mberNo} className="num">
                <OfficialAumValue entry={validateAmcAum(amc, quarterly).official}/>
              </td>)}</tr>
              <tr><th scope="row">분기 확인 리츠</th>{quarterRows.map(amc => <td key={amc.mberNo} className="num">{amc.covered} / {amc.reits.length}개</td>)}</tr>
            </tbody>}
          </table>
        </div>
      </>}
    </div>
  </details>;
}

export default function AmcDashboard({catalog, financials, quarterly, onSelectReit}) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('count');
  const directoryScroll = useRef(null);
  const [reitPage, setReitPage] = useState(1);
  const [selectedId, setSelectedId] = useState(null);
  const amcs = catalog?.lists.find(listing => listing.kind === 'amc');
  const reits = catalog?.lists.find(listing => listing.kind === 'reits');

  if (!amcs || !reits) return <p className="market-message" role="status">AMC와 리츠 목록을 불러오는 중입니다.</p>;

  const {portfolios, selfManaged, selfManagedReits, unmatched} = buildAmcPortfolio(amcs.records, reits.records, financials);
  const quarterPortfolios = quarterly ? buildAmcPortfolio(amcs.records, reits.records, quarterly).portfolios : [];
  const quarterById = new Map(quarterPortfolios.map(amc => [amc.mberNo, amc]));
  const checked = reits.records.filter(reit => financials.records[reit.reitsNo]).length;
  const published = portfolios.reduce((sum, amc) => sum + amc.covered, 0);
  const period = `월말 공시 기준 · ${financials.end}까지 공시`;
  const rows = portfolios.filter(row => companySearchKey(row.mberNm).includes(companySearchKey(query)))
    .sort((a, b) => amcSort[sort](a, b) || a.mberNm.localeCompare(b.mberNm, 'ko'));
  const selected = rows.find(row => row.mberNo === selectedId) || rows[0];
  const selectedQuarter = quarterById.get(selected?.mberNo);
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
          <p role="status">{financials.available ? `공시 확인 재무 ${checked} / ${reits.records.length}개 · AMC 합계에 포함된 리츠 ${published}개` : '월말 공시 자료 확인 중'}</p>
        </div>
        <div className="amc-quarter"><strong>{period}</strong>
          <span>리츠별 최신 재무 기준 · 자체 합산</span>
        </div>
      </header>
      <AmcComparison portfolios={portfolios} period={period} financials={financials} quarterly={quarterly} quarterById={quarterById}/>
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
                <option value="assets">자체 산출 자산 합계순</option>
                <option value="name">가나다순</option>
              </select>
            </div>
            <ExcelDownload name="AMC-운용사-목록" label="운용사 목록 엑셀 다운로드" disabled={!rows.length}
              sheets={() => [amcSheet('운용사 목록', rows, financials),
                ...(quarterly ? [amcSheet('분기 참고', rows.map(row => quarterById.get(row.mberNo)), quarterly)] : []), periodInfo(financials, quarterly)]}/>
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
            <div className="amc-metric-primary"><dt>{calculatedLabel}</dt><dd>{selected.totalAssets === null ? '미확인' : <>{amountLabel(selected.totalAssets)} <small>억 원</small></>}</dd></div>
            <div><dt>운용 리츠</dt><dd>{selected.reits.length}<small>개</small></dd></div>
            <div><dt>자산 확인 리츠</dt><dd>{selected.covered}<small> / {selected.reits.length}개</small></dd></div>
          </dl>
          <AumChecks portfolio={selected} financials={financials}/>
          {selectedQuarter && <section className="quarter-reference" aria-labelledby="amc-quarter-reference-title">
            <h5 id="amc-quarter-reference-title">분기 기준 참고</h5>
            <p>{quarterReferencePeriod(quarterly)} · {quarterReferenceNote}</p>
            <dl>
              <div><dt>{calculatedLabel}</dt><dd>{selectedQuarter.totalAssets === null ? '미확인' : `${amountLabel(selectedQuarter.totalAssets)}억 원`}</dd></div>
              <div><dt>자산 확인 리츠</dt><dd>{selectedQuarter.covered} / {selectedQuarter.reits.length}개</dd></div>
            </dl>
            <AumChecks portfolio={selectedQuarter} financials={quarterly}/>
          </section>}
          <div className="amc-reits-heading"><h5>운용 리츠별 재무</h5><span>단위 억 원</span></div>
          <ExcelDownload name={'AMC-' + selected.mberNo + '-운용리츠'} label="운용 리츠 엑셀 다운로드" disabled={!portfolioRows.length}
            sheets={() => [{
              title: '운용 리츠별 재무',
              headers: ['운용사', '리츠 번호', '리츠명', '자산유형', '재무 기준·조회 상태', '자산 (원)', '부채 (원)', '자본 (원)', '공시 원문', '원문 쪽'],
              rows: portfolioRows.map(reit => [selected.mberNm, reit.reitsNo, reit.reitsNm, reit.invtTrgetNm,
                periodLabel(reit), excelNumber(reit.assets), excelNumber(reit.inQuarter ? reit.quarterReport.debtSum : null),
                excelNumber(reit.inQuarter ? reit.quarterReport.caplSum : null),
                reit.quarterReport?.noticeUrl, reit.quarterReport?.sourcePage]),
            }, ...(selectedQuarter ? [amcSheet('분기 참고', [selectedQuarter], quarterly)] : []), periodInfo(financials, quarterly)]}/>
          {visibleReits.length ? <ul className="amc-reits" aria-label="선택한 AMC의 운용 리츠">{visibleReits.map(reit => (
            <li key={reit.reitsNo}>
              <div className="amc-reit-identity">
                <button type="button" className="amc-reit-link" onClick={() => onSelectReit(reit)}>{reit.reitsNm}<ArrowUpRight size={14} aria-hidden="true"/></button>
                <p>{reit.invtTrgetNm?.trim() || '미분류'} · {periodLabel(reit)}{reit.matchedBy === 'name' && ' · 운용사명으로 연결'}</p>
                {reit.quarterReport?.noticeUrl && <a className="text-button" href={reit.quarterReport.noticeUrl}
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
        <p>AMC 번호를 우선 사용합니다. 번호가 없으면 운용사명을 대조합니다. 월말까지 공시된 자료 중 리츠별 최신 자산총계를 자체 합산합니다.
          {' '}AMC 집계에서는 자기관리리츠 {selfManaged}개{unmatched > 0 && `와 운용사 미연결 ${unmatched}개`}를 제외합니다.</p>
        {selfManaged > 0 && <ul aria-label="자기관리리츠">{selfManagedReits.map(reit => <li key={reit.reitsNo}>{reit.reitsNm}</li>)}</ul>}
        <div className="amc-source-links">
          <a className="text-button" href={amcs.source_url} target="_blank" rel="noreferrer">공식 AMC 목록 <ExternalLink size={13}/></a>
          <a className="text-button" href={reits.source_url} target="_blank" rel="noreferrer">공식 리츠 목록 <ExternalLink size={13}/></a>
        </div>
      </details>
    </div>
  );
}
