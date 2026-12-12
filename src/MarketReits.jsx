import React, {useEffect, useRef, useState} from 'react';
import {ExternalLink} from 'lucide-react';
import {CatalogListing} from './PublicCatalog.jsx';
import MarketDashboard from './MarketDashboard.jsx';
import {marketMonths, monthlyMarketSnapshot} from './monthlyMarket.js';
import AmcDashboard from './AmcDashboard.jsx';
import ReitComparison from './ReitComparison.jsx';
import ReportFinancialStructure from './ReportFinancialStructure.jsx';
import ReitFinancialHistory from './ReitFinancialHistory.jsx';
import {companySearchKey} from './amcPortfolio.js';
import OfficialReitFinancials, {quarterBalance} from './OfficialReitFinancials.jsx';
import {officialReitUrl} from './domain.js';
import ExcelDownload from './ExcelDownload.jsx';

const tabs = [
  {id: 'companies', label: '리츠 목록'},
  {id: 'comparison', label: '비교'},
  {id: 'amc', label: 'AMC 대시보드'},
  {id: 'overview', label: '개요'},
  {id: 'financials', label: '재무'},
  {id: 'reports', label: '투자보고서'},
  {id: 'assets', label: '투자대상'},
  {id: 'disclosures', label: '공시사항'},
  {id: 'offerings', label: '공모현황'},
];
const marketTabs = tabs.slice(0, 3);
const detailTabs = tabs.slice(3);

const disclosureViews = [
  ['all', '전체 수시공시'], ['board', '이사회'], ['shareholders', '주주총회'], ['reports', '투자보고서'],
];
const disclosureCategories = {RT02100010: '이사회', RT02100017: '주주총회', RT02100025: '투자보고서 공시'};

const columns = {
  reports: [['listYear', '보고 연도', 'num'], ['endMt', '결산월', 'num'], ['psacntNo', '회기', 'num'], ['quNo', '분기', 'num'],
    ['updtSttusNm', '정정 상태']],
  assets: [['nm', '부동산·사업명'], ['invtTrget', '자산유형'], ['typeNm', '투자유형'],
    ['adres', '주소', 'public-content'], ['estatePlotAr', '대지면적 (㎡)', 'num'], ['estateGfa', '연면적 (㎡)', 'num'],
    ['estateCompetDe', '완공일'], ['ratio', '연환산배당률 (%)', 'num'], ['lstAtNm', '상장여부'],
    ['lstDe', '상장일'], ['cnfmAtDe', '인가일']],
  disclosures: [['pblntfDe', '공시일'], ['matterCode', '구분'], ['matterNm', '공시 제목'], ['progrsSttusNm', '진행상태'],
    ['pmUpdtAt', '기재정정'], ['changeCn', '공시 내용 및 사유', 'public-content'], ['notice_url', '원문']],
  offerings: [['pssrpSeNm', '공모구분'], ['subscrptDe', '청약일정'], ['stockRcritAmount', '주당 모집가액', 'num'],
    ['stockCo', '주식수', 'num'], ['rcritAmount', '모집가액', 'num'], ['rcritMth', '모집방법'], ['payDe', '납입일'],
    ['mngtCmpnyNm', '대표주관회사'], ['subscrptPlace', '청약장소'], ['hdofcLocplc', '본점소재지'],
    ['invtEstateNm', '투자부동산'], ['bsnsPlan', '사업계획', 'public-content']],
};

const companyFields = [['mberNm', '운용사'], ['reitsTyNm', '리츠 유형'], ['invtTrgetNm', '대표 자산유형'],
  ['cnfmAtNm', '인가 구분'], ['confmDe', '인가일'], ['fondDe', '설립일'],
  ['lstDe', '상장일'], ['pssrpNm', '공모여부'], ['cxfc', '대표이사'],
  ['telno', '회사 전화번호'], ['addr', '회사 주소'], ['ratio', '연환산배당률 (%)']];

const detailTitles = {reports: '투자보고서', assets: '투자대상', disclosures: '수시공시', offerings: '공모현황'};
const disclosureCategory = code => disclosureCategories[code] ?? '기타 수시공시';

const format = value => {
  if (value == null || String(value).trim() === '') return '미제공';
  return typeof value === 'number' ? new Intl.NumberFormat('ko-KR', {maximumFractionDigits: 10}).format(value) : value;
};

const financialFields = [
  ['totAssets', '자산총계 (원)'], ['cmpnyDebt', '부채총계 (원)'],
  ['cmpnyCaplSm', '자본총계 (원)'], ['cmpnyCapl', '자본금 (원)'],
];
const hasValue = value => value != null && String(value).trim() !== '';
const companyFallbackFields = new Set(['mberNm', 'reitsTyNm', 'invtTrgetNm', 'cnfmAtNm', 'confmDe', 'pssrpNm']);

function CompanyDetails({record, financials}) {
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/research/reits/${record.reitsNo}/companies`, {signal: controller.signal})
      .then(response => {
        if (!response.ok) throw new Error('Company details unavailable');
        return response.json();
      })
      .then(data => { if (!controller.signal.aborted) setDetail(data); })
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [record.reitsNo, attempt]);

  const projectReport = (detail?.prjctReitsAt ?? record.prjctReitsAt) === 'Y'
    && (detail?.bsnsReprtAt ?? record.bsnsReprtAt) === 'Y';
  const source = officialReitUrl({reitsNo: record.reitsNo, businessReport: (detail?.bsnsReprtAt ?? record.bsnsReprtAt) === 'Y'});
  function companyValue(key) {
    if (key === 'ratio' && projectReport) return null;
    if (!detail) return record[key];
    if (hasValue(detail[key])) return detail[key];
    return companyFallbackFields.has(key) ? record[key] : null;
  }
  const hasSupplement = !quarterBalance(record, financials)
    && detail && financialFields.some(([key]) => hasValue(detail[key]));

  return (
    <section className="market-company" aria-label="선택한 리츠 기본정보">
      <div className="market-company-title">
        <h3>{detail?.reitsNm || record.reitsNm}</h3>
        <a className="text-button" href={source} target="_blank" rel="noreferrer">
          리츠정보시스템 원문 <ExternalLink size={13}/>
        </a>
      </div>
      {error
        ? <p role="alert">공식 상세정보를 불러오지 못했습니다. 목록에서 확보한 기본정보를 표시합니다.{' '}
          <button type="button" className="secondary"
            onClick={() => {setError(false); setAttempt(value => value + 1);}}>다시 조회</button>
        </p>
        : detail
          ? <p className="market-detail-note">미제공은 공식 조회에서 값이 제공되지 않은 항목입니다.</p>
          : <p role="status">공식 상세정보 조회 중입니다.</p>}
      <dl>
        {companyFields.map(([key, label]) => (
          <div key={key}><dt>{label}</dt><dd>{format(companyValue(key))}</dd></div>
        ))}
      </dl>
      {hasSupplement && <details className="market-financial-reference">
        <summary>리츠 기본정보의 참고 재무</summary>
        <p className="market-detail-note">이 수치의 정확한 재무 기준일은 확인되지 않았습니다.{detail.baseYear && ` 공시 조회 기준 연도 ${detail.baseYear}년.`}</p>
        <dl>{financialFields.map(([key, label]) => (
          <div key={key}><dt>{label}</dt><dd>{format(detail[key]).replace(/^-?\d+$/, digits =>
            digits.replace(/\B(?=(\d{3})+(?!\d))/g, ','))}</dd></div>
        ))}</dl>
      </details>}
    </section>
  );
}

function reportPageSource(doc, documents, page) {
  return documents?.some(document => document.sha256 === doc.sha256)
    ? `/api/research/documents/${doc.sha256}.pdf#page=${page}` : doc.disclosure_url || doc.source_page;
}

function ShareholdersAndDividends({record, sample, documents}) {
  const doc = sample?.document;
  const verified = String(doc?.source_listing_company_number) === String(record.reitsNo)
    ? sample.shareholders_and_dividends : null;
  const source = page => reportPageSource(doc, documents, page);
  return <section className="official-reit-financials" aria-labelledby="shareholder-title">
    <header><h4 id="shareholder-title">주주와 배당률</h4></header>
    {verified ? <>
      <p>주주 기준일 {doc.period_end} · {doc.disclosure_date && `공시일 ${doc.disclosure_date} · `}투자보고서에 기재된 최대·주요주주</p>
      <div className="table-wrap"><table aria-label="최대·주요주주">
        <thead><tr><th scope="col">주주</th><th scope="col">구분</th><th scope="col" className="num">소유주식수</th>
          <th scope="col" className="num">지분율</th><th scope="col">원문</th></tr></thead>
        <tbody>{verified.shareholders.map(holder => <tr key={holder.name}>
          <th scope="row">{holder.name}</th><td>{holder.role}</td><td className="num">{BigInt(holder.shares).toLocaleString('ko-KR')}</td>
          <td className="num">{holder.stake}%</td><td><a href={source(holder.page)} target="_blank" rel="noreferrer">{holder.page}쪽</a></td>
        </tr>)}</tbody>
      </table></div>
      <p>{verified.dividend.term} 공시 배당수익률 <strong>{verified.dividend.yield}%</strong> · 연환산배당률 <strong>{verified.dividend.annualized}%</strong>{' '}
        <a href={source(verified.dividend.page)} target="_blank" rel="noreferrer">투자보고서 {verified.dividend.page}쪽</a></p>
      <p className="muted">배당수익률은 보고서의 납입자본금 기준 공시값입니다.</p>
    </> : <p>확인된 주주 자료와 회기별 배당 표본이 없습니다. 회사 기본정보의 연환산배당률은 제공된 경우에 표시합니다.{' '}
      <a href={`https://reits.molit.go.kr/pub/reits/pblntf/invtReprt/pblntfInvtReprtSearch?pmn=38&no=${record.reitsNo}`}
        target="_blank" rel="noreferrer">공식 투자보고서 목록</a></p>}
  </section>;
}

function ReportedTerms({record, sample, documents}) {
  const doc = sample?.document;
  const terms = String(doc?.source_listing_company_number) === String(record.reitsNo) ? sample.reported_terms : null;
  const amount = value => value == null ? '미기재' : BigInt(value).toLocaleString('ko-KR');
  return <section className="official-reit-financials" aria-labelledby="reported-terms-title">
    <header><h4 id="reported-terms-title">배당 조건과 자산관리보수</h4>
      <a className="text-button" href="https://reits.molit.go.kr/pub/reits/pblntf/cmpny/pblntfCmpnySearch?pmn=37"
        target="_blank" rel="noreferrer">공식 공시사항 목록 <ExternalLink size={13}/></a>
    </header>
    {terms ? <>
      <p>투자보고서 기재사항 · 기준일 {doc.period_end} · 공시일 {doc.disclosure_date}. 정관·위탁계약 원문은 미확인입니다.</p>
      <h5>종류주별 최저배당률</h5>
      <div className="table-wrap"><table aria-label="종류주별 배당 조건">
        <thead><tr><th scope="col">종류주</th><th scope="col" className="num">연 최저배당률</th>
          <th scope="col">기준</th><th scope="col">조건</th></tr></thead>
        <tbody>{terms.preferred_dividends.map(row => <tr key={row.share_class}><th scope="row">{row.share_class}</th>
          <td className="num">{row.minimum_rate}%</td><td>{row.basis}</td><td className="public-content">{row.condition}</td></tr>)}</tbody>
      </table></div>
      <p><a href={reportPageSource(doc, documents, terms.preferred_dividend_page)} target="_blank" rel="noreferrer">
        투자보고서 {terms.preferred_dividend_page}쪽 · 자본금 주석
      </a></p>
      <h5>자산관리보수 · {terms.manager}</h5>
      <div className="table-wrap"><table aria-label="자산관리보수">
        <thead><tr><th scope="col">보수 구분</th><th scope="col">산정 기준</th><th scope="col" className="num">요율</th>
          <th scope="col" className="num">당분기 위탁비용 (원)</th><th scope="col" className="num">연환산 위탁비용 (원)</th></tr></thead>
        <tbody>{terms.fees.map(row => <tr key={row.name}><th scope="row">{row.name}</th><td>{row.basis}</td>
          <td className="num">{row.rate == null ? '미기재' : row.rate + '%'}</td>
          <td className="num">{amount(row.quarter_expense)}</td><td className="num">{amount(row.annualized_expense)}</td></tr>)}</tbody>
      </table></div>
      <p><a href={reportPageSource(doc, documents, terms.fee_page)} target="_blank" rel="noreferrer">
        투자보고서 {terms.fee_page}쪽 · 업무위탁비용
      </a></p>
    </> : <p>이 리츠에서 확인된 정관·자산관리위탁계약 조건 자료가 없습니다.</p>}
  </section>;
}

function DetailResults({record, kind, noticeType, investmentReport, documents}) {
  const {reitsNo: reitNumber, reitsNm} = record;
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(false);
  const [page, setPage] = useState(1);
  const [showReport, setShowReport] = useState(false);
  const reports = kind === 'reports';
  const paginate = reports || kind === 'disclosures';
  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (paginate) params.set('page', String(page));
    if (noticeType) params.set('type', noticeType);
    const queryString = params.size ? `?${params}` : '';
    fetch(`/api/research/reits/${reitNumber}/${kind}${queryString}`, {signal: controller.signal})
      .then(response => {
        if (!response.ok) throw new Error('Detail request failed');
        return response.json();
      })
      .then(data => { if (!controller.signal.aborted) setResult(data); })
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [reitNumber, kind, attempt, paginate, page, noticeType]);

  if (error) return (
    <div className="market-message" role="alert">
      공식 목록을 불러오지 못했습니다.
      <button type="button" className="secondary" onClick={() => { setError(false); setAttempt(count => count + 1); }}>
        다시 조회
      </button>
    </div>
  );
  if (!result) return <p className="market-message" role="status">공식 자료를 조회하는 중입니다.</p>;

  const fields = columns[kind];
  const detailTitle = noticeType ? disclosureViews.find(([key]) => key === noticeType)[1] : detailTitles[kind];
  const archived = investmentReport?.document;
  const archivedOnPage = reports && archived?.report_number && result.records.some(row => String(row.reprtNo) === archived.report_number);
  const pdfAvailable = archivedOnPage && documents?.some(document => document.sha256 === archived.sha256);
  const totalPages = paginate ? Math.max(1, Math.ceil(result.total / 10)) : 1;
  function changePage(value) {
    setResult(null);
    setShowReport(false);
    setPage(value);
  }
  return (
    <>
      <div className="market-result-info">
        <span role="status">{reports ? '공식 투자보고서 ' : ''}{paginate ? `${page}페이지` : '첫 페이지'} {result.records.length}건{result.total != null && ` / 원천 목록 ${result.total}건`}</span>
        <ExcelDownload name={detailTitle + '-' + reitNumber + '-' + page + '페이지'} disabled={!result.records.length}
          label={paginate ? '이 페이지 엑셀 다운로드' : '엑셀 다운로드'} sheets={() => [{
            title: detailTitle, headers: fields.map(([, label]) => label),
            rows: result.records.map(row => fields.map(([key]) => key === 'matterCode' ? disclosureCategory(row[key]) : row[key])),
          }, {
            title: '조회 정보', headers: ['항목', '값'],
            rows: [['리츠명', reitsNm], ['리츠 번호', reitNumber], ['공시 유형', detailTitle],
              ['페이지', page], ['원천 목록 건수', result.total], ['조회 시각', result.checked_at], ['공식 출처', result.source_url]],
          }]}/>
        <a className="text-button" href={result.source_url} target="_blank" rel="noreferrer">
          리츠정보시스템 원문 <ExternalLink size={13}/>
        </a>
      </div>
      {result.records.length === 0
        ? <p className="market-message">{reports ? '리츠정보시스템에서 이 리츠의 투자보고서가 조회되지 않았습니다. (0건)'
          : '선택한 리츠의 공식 조회 결과가 0건입니다.'}</p>
        : <div className="table-wrap"><table aria-label={kind === 'disclosures' ? '리츠 수시공시 목록' : reports ? '리츠 투자보고서 목록' : undefined}>
          <thead><tr>{fields.map(([key, label, className]) => <th key={key} className={className === 'num' ? className : undefined}>{label}</th>)}
            {reports && <th scope="col">보고서 보기</th>}</tr></thead>
          <tbody>{result.records.map((row, index) => (
            <tr key={index}>{fields.map(([key, , className]) => (
              <td key={key} className={className}>
                {key === 'notice_url' && row[key] ? <a className="text-button" href={row[key]} target="_blank" rel="noreferrer"
                  aria-label={`${row.pblntfDe || ''} ${row.matterNm || '공시'} 원문`}>공시 원문 <ExternalLink size={12}/></a>
                  : key === 'matterCode' ? disclosureCategory(row[key]) : format(row[key])}
              </td>
            ))}
              {reports && <td>{archivedOnPage && String(row.reprtNo) === archived.report_number ? <div className="table-export">
                <button type="button" className="secondary small-button" aria-expanded={showReport}
                  onClick={() => setShowReport(value => !value)}>{showReport ? '요약 닫기' : '보고서 요약 보기'}</button>
                {pdfAvailable && <a className="text-button" href={'/api/research/documents/' + archived.sha256 + '.pdf'}
                  target="_blank" rel="noreferrer">PDF 원문 <ExternalLink size={12}/></a>}
              </div> : <a className="text-button" href={result.source_url} target="_blank" rel="noreferrer">
                공식 목록에서 원문 찾기 <ExternalLink size={12}/>
              </a>}</td>}
            </tr>
          ))}</tbody>
        </table></div>}
      {reports && result.records.length > 0 && <p className="market-message">
        확보한 PDF는 요약과 원문을 열 수 있습니다. 다른 보고서는 공식 목록에서 연도와 회기로 찾을 수 있습니다.
      </p>}
      {showReport && archivedOnPage && <ReportFinancialStructure record={record} sample={investmentReport} documents={documents}/>}
      {paginate && totalPages > 1 && <nav className="catalog-pagination" aria-label={reports ? '투자보고서 목록 페이지' : '수시공시 목록 페이지'}>
        <button type="button" className="secondary" disabled={page === 1} onClick={() => changePage(page - 1)}>이전</button>
        <span>{page} / {totalPages}</span>
        <button type="button" className="secondary" disabled={page >= totalPages} onClick={() => changePage(page + 1)}>다음</button>
      </nav>}
    </>
  );
}

function ReitDisclosures({record, investmentReport, documents}) {
  const [view, setView] = useState('all');
  return <>
    <div className="market-financial-quick" role="group" aria-label="공시 유형">
      {disclosureViews.map(([key, label]) => <button key={key} type="button" aria-pressed={view === key}
        onClick={() => setView(key)}>{label}</button>)}
    </div>
    {view === 'reports' && <p className="market-message">투자보고서는 공시일 대신 공식 목록의 회기·분기를 표시합니다.</p>}
    <DetailResults key={view} record={record} kind={view === 'reports' ? 'reports' : 'disclosures'}
      investmentReport={investmentReport} documents={documents}
      noticeType={view === 'board' || view === 'shareholders' ? view : undefined}/>
  </>;
}

export default function MarketReits({catalog, financials, publishedBalances, dartAssets, onDartSync, investmentReports, documents, managed = []}) {
  const [active, setActive] = useState(0);
  const [month, setMonth] = useState('');
  const months = marketMonths();
  const selectedMonth = months.includes(month) ? month : months[0];
  const marketFinancials = monthlyMarketSnapshot(publishedBalances, selectedMonth);
  const [assetFilter, setAssetFilter] = useState('');
  const [selected, setSelected] = useState('');
  const [financialSearch, setFinancialSearch] = useState('');
  const marketPageButton = useRef(null);
  const pageHeading = useRef(null);
  const listing = catalog?.lists.find(item => item.kind === 'reits');
  const amcs = catalog?.lists.find(item => item.kind === 'amc');
  const records = listing?.records || [];
  const choices = [...new Map([...records, ...(catalog?.examples || [])]
    .map(row => [String(row.reitsNo), row])).values()];
  const {id} = tabs[active];
  const inMarket = active < marketTabs.length;
  const currentTabs = inMarket ? marketTabs : detailTabs;
  const searchable = ['overview', 'financials', 'reports', 'disclosures'].includes(id);
  const search = companySearchKey(financialSearch);
  const filtered = searchable && search
    ? choices.filter(row => companySearchKey(row.reitsNm).includes(search) || String(row.reitsNo) === search)
    : choices;
  const selectFrom = id === 'reports' && search ? filtered : choices;
  const automaticReport = id === 'reports' && search && filtered.length === 1 ? filtered[0] : undefined;
  const record = selectFrom.find(row => String(row.reitsNo) === selected) ?? automaticReport;
  const options = record && !filtered.includes(record) ? [record, ...filtered] : filtered;
  const quickReits = managed.filter(reit => choices.some(choice => choice.reitsNo === reit.reitsNo));

  function openDetail(row, target = 'overview') {
    setSelected(String(row.reitsNo));
    setFinancialSearch('');
    showPage(target);
  }

  function showPage(target, showList = false) {
    setActive(tabs.findIndex(tab => tab.id === target));
    requestAnimationFrame(() => {
      const heading = target === 'companies' && !showList ? marketPageButton.current : pageHeading.current;
      heading?.focus({preventScroll: true});
      heading?.scrollIntoView({block: 'start'});
    });
  }

  function moveTab(event) {
    const movement = {ArrowLeft: -1, ArrowRight: 1};
    const current = currentTabs.findIndex(tab => tab.id === id);
    let next = (current + (movement[event.key] || 0) + currentTabs.length) % currentTabs.length;
    if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = currentTabs.length - 1;
    else if (!(event.key in movement)) return;
    event.preventDefault();
    setActive(tabs.indexOf(currentTabs[next]));
    event.currentTarget.querySelectorAll('[role="tab"]')[next].focus();
  }

  return (
    <>
    <nav className="market-page-nav" aria-label="공시 데이터 페이지">
      <button type="button" ref={marketPageButton} aria-current={inMarket ? 'page' : undefined} onClick={() => showPage('companies')}>리츠 시장정보 (공시 기준)</button>
      <button type="button" aria-current={!inMarket ? 'page' : undefined} onClick={() => showPage('overview')}>리츠 세부정보</button>
    </nav>
    {inMarket && <MarketDashboard listing={listing} amcs={amcs} financials={marketFinancials} quarterly={financials}
      assetFilter={assetFilter} onSelectReit={openDetail}
      onAssetFilter={value => {setAssetFilter(value); showPage('companies', true);}}>
      <div className="market-period-controls">
        <label>조회 기준월
          <select aria-label="조회 기준월" value={selectedMonth} onChange={event => setMonth(event.target.value)}>
            {months.map((value, index) => <option key={value} value={value}>
              {value.slice(0, 4)}년 {Number(value.slice(5))}월{index === 0 ? ' (최신·전월)' : ''}
            </option>)}
          </select>
        </label>
      </div>
    </MarketDashboard>}
    <section className="panel actual-data-panel market-reits" aria-labelledby="market-reits-title">
      <div className="section-heading">
        <div><h2 id="market-reits-title" tabIndex={-1} ref={pageHeading}>{inMarket ? '리츠 시장 조회' : '리츠 세부정보'}</h2>
          {inMarket && <p>리츠정보시스템 공개 조회 · {listing?.complete ? '개발·운영 리츠 전체 목록' : '목록 첫 페이지'}</p>}
        </div>
        {!inMarket && <button type="button" className="text-button" onClick={() => showPage('companies', true)}>리츠 목록으로</button>}
      </div>
      <div className="research-tabs" role="tablist" aria-label={inMarket ? '리츠 시장 조회 항목' : '리츠 세부정보 항목'} onKeyDown={moveTab}>
        {currentTabs.map(({id: key, label}) => (
          <button key={key} type="button" role="tab" id={`market-tab-${key}`}
            aria-selected={key === id} aria-controls="market-tab-panel" tabIndex={key === id ? 0 : -1}
            className={key === id ? 'selected' : ''} onClick={() => setActive(tabs.findIndex(tab => tab.id === key))}>{label}</button>
        ))}
      </div>
      <div id="market-tab-panel" role="tabpanel" aria-labelledby={`market-tab-${id}`}>
        <div hidden={id !== 'companies'}>
          {listing ? <CatalogListing market reports={investmentReports} listing={listing} financials={financials} dartAssets={dartAssets}
            onDartSync={onDartSync} assetFilter={assetFilter} onAssetFilter={setAssetFilter} onSelect={openDetail}/>
            : <p className="market-message" role="status">리츠 목록을 불러오는 중입니다.</p>}
        </div>
        {id === 'amc' ? <AmcDashboard catalog={catalog} financials={marketFinancials} quarterly={financials} onSelectReit={openDetail}/> : id === 'comparison'
          ? <ReitComparison records={records} financials={marketFinancials} quarterly={financials} reports={investmentReports}
            onDetails={openDetail}/> : !inMarket && <>
        <div className="market-controls">
          {searchable && <label>리츠명 검색
            <input type="search" value={financialSearch} placeholder="이름 일부 또는 공식 번호"
              onChange={event => {
                setFinancialSearch(event.target.value);
                if (id === 'reports') setSelected('');
              }}/>
          </label>}
          <label>조회할 리츠
            <select value={record?.reitsNo ?? ''} onChange={event => setSelected(event.target.value)}>
              <option value="">리츠 선택</option>
              {options.map(row => (
                <option key={row.reitsNo} value={row.reitsNo}>{row.reitsNm}</option>
              ))}
            </select>
          </label>

        </div>
        {searchable && search && <p className="market-message" role="status">리츠 검색 결과 {filtered.length}개</p>}
        {searchable && quickReits.length > 0 && <div className="market-financial-quick">
          <span>MY REITs</span>
          {quickReits.map(reit => <button type="button" key={reit.id} aria-pressed={reit.reitsNo === record?.reitsNo}
            onClick={() => {setFinancialSearch(''); setSelected(String(reit.reitsNo));}}>{reit.short}</button>)}
        </div>}
        {id === 'overview' && (record ? <>
          <CompanyDetails key={record.reitsNo} record={record} financials={financials}/>
          <OfficialReitFinancials record={record} financials={financials}/>
          <ReportFinancialStructure key={record.reitsNo + '-report'} record={record} sample={investmentReports?.[record.reitsNo]} documents={documents}/>
          <ShareholdersAndDividends record={record} sample={investmentReports?.[record.reitsNo]} documents={documents}/>
          <ReportedTerms record={record} sample={investmentReports?.[record.reitsNo]} documents={documents}/>
        </> : <p className="market-basic-hint">리츠명을 검색하거나 목록에서 리츠를 선택하세요.</p>)}
        {id === 'financials' && record && <>
          <OfficialReitFinancials record={record} financials={financials}/>
          <ReitFinancialHistory key={record.reitsNo} record={record}/>
          <ReportFinancialStructure key={record.reitsNo + '-report'} record={record} sample={investmentReports?.[record.reitsNo]} documents={documents}/>
        </>}
        {columns[id] && (record
          ? id === 'disclosures'
            ? <ReitDisclosures key={record.reitsNo} record={record} investmentReport={investmentReports?.[record.reitsNo]} documents={documents}/>
            : <DetailResults key={record.reitsNo + ':' + id} record={record} kind={id}
              investmentReport={investmentReports?.[record.reitsNo]} documents={documents}/>
          : <p className="market-message">{id === 'reports' && search && !filtered.length
            ? '검색어와 일치하는 리츠가 없습니다.' : '위에서 리츠를 선택하세요.'}</p>)}
        </>}
      </div>
    </section>
    </>
  );
}
