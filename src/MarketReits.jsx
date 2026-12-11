import React, {useEffect, useRef, useState} from 'react';
import {ExternalLink} from 'lucide-react';
import {CatalogListing} from './PublicCatalog.jsx';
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
  {id: 'financials', label: '재무'},
  {id: 'reports', label: '투자보고서'},
  {id: 'assets', label: '투자대상'},
  {id: 'disclosures', label: '공시사항'},
  {id: 'offerings', label: '공모현황'},
  {id: 'comparison', label: '비교'},
  {id: 'amc', label: 'AMC 대시보드'},
];

const disclosureViews = [
  ['all', '전체 수시공시'], ['board', '이사회'], ['shareholders', '주주총회'], ['reports', '투자보고서'],
];
const disclosureCategories = {RT02100010: '이사회', RT02100017: '주주총회', RT02100025: '투자보고서 공시'};

const columns = {
  reports: [['listYear', '보고 연도'], ['endMt', '결산월'], ['psacntNo', '회기'], ['quNo', '분기'],
    ['updtSttusNm', '정정 상태']],
  assets: [['nm', '부동산·사업명'], ['invtTrget', '자산유형'], ['typeNm', '투자유형'],
    ['adres', '주소'], ['estatePlotAr', '대지면적 (㎡)'], ['estateGfa', '연면적 (㎡)'],
    ['estateCompetDe', '완공일'], ['ratio', '연환산배당률 (%)'], ['lstAtNm', '상장여부'],
    ['lstDe', '상장일'], ['cnfmAtDe', '인가일']],
  disclosures: [['pblntfDe', '공시일'], ['matterCode', '구분'], ['matterNm', '공시 제목'], ['progrsSttusNm', '진행상태'],
    ['pmUpdtAt', '기재정정'], ['changeCn', '공시 내용 및 사유'], ['notice_url', '원문']],
  offerings: [['pssrpSeNm', '공모구분'], ['subscrptDe', '청약일정'], ['stockRcritAmount', '주당 모집가액'],
    ['stockCo', '주식수'], ['rcritAmount', '모집가액'], ['rcritMth', '모집방법'], ['payDe', '납입일'],
    ['mngtCmpnyNm', '대표주관회사'], ['subscrptPlace', '청약장소'], ['hdofcLocplc', '본점소재지'],
    ['invtEstateNm', '투자부동산'], ['bsnsPlan', '사업계획']],
};

const companyFields = [['mberNm', '운용사'], ['reitsTyNm', '리츠 유형'], ['invtTrgetNm', '대표 자산유형'],
  ['cnfmAtNm', '인가 구분'], ['confmDe', '인가일'], ['fondDe', '설립일'],
  ['lstDe', '상장일'], ['pssrpNm', '공모여부'], ['cxfc', '대표이사'],
  ['telno', '회사 전화번호'], ['addr', '회사 주소'], ['ratio', '연환산배당률 (%)']];

const detailTitles = {reports: '투자보고서', assets: '투자대상', disclosures: '수시공시', offerings: '공모현황'};
const disclosureCategory = code => disclosureCategories[code] ?? '기타 수시공시';

const format = value => {
  if (value == null || String(value).trim() === '') return '—';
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
          ? <p className="market-detail-note">—는 공식 조회에서 값이 제공되지 않은 항목입니다.</p>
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

function DetailResults({record, kind, noticeType}) {
  const {reitsNo: reitNumber, reitsNm} = record;
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(false);
  const [page, setPage] = useState(1);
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
  const totalPages = paginate ? Math.max(1, Math.ceil(result.total / 10)) : 1;
  function changePage(value) {
    setResult(null);
    setPage(value);
  }
  return (
    <>
      <div className="market-result-info">
        <span role="status">{paginate ? `${page}페이지` : '첫 페이지'} {result.records.length}건{result.total != null && ` / 원천 목록 ${result.total}건`}</span>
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
        ? <p className="market-message">선택한 리츠의 공식 조회 결과가 0건입니다.</p>
        : <div className="table-wrap"><table aria-label={kind === 'disclosures' ? '리츠 수시공시 목록' : reports ? '리츠 투자보고서 목록' : undefined}>
          <thead><tr>{fields.map(([key, label]) => <th key={key}>{label}</th>)}</tr></thead>
          <tbody>{result.records.map((row, index) => (
            <tr key={index}>{fields.map(([key]) => (
              <td key={key} className={['changeCn', 'bsnsPlan', 'adres'].includes(key) ? 'public-content' : undefined}>
                {key === 'notice_url' && row[key] ? <a className="text-button" href={row[key]} target="_blank" rel="noreferrer"
                  aria-label={`${row.pblntfDe || ''} ${row.matterNm || '공시'} 원문`}>공시 원문 <ExternalLink size={12}/></a>
                  : key === 'matterCode' ? disclosureCategory(row[key]) : format(row[key])}
              </td>
            ))}</tr>
          ))}</tbody>
        </table></div>}
      {paginate && totalPages > 1 && <nav className="catalog-pagination" aria-label={reports ? '투자보고서 목록 페이지' : '수시공시 목록 페이지'}>
        <button type="button" className="secondary" disabled={page === 1} onClick={() => changePage(page - 1)}>이전</button>
        <span>{page} / {totalPages}</span>
        <button type="button" className="secondary" disabled={page >= totalPages} onClick={() => changePage(page + 1)}>다음</button>
      </nav>}
    </>
  );
}

function ReitDisclosures({record}) {
  const [view, setView] = useState('all');
  return <>
    <div className="market-financial-quick" role="group" aria-label="공시 유형">
      {disclosureViews.map(([key, label]) => <button key={key} type="button" aria-pressed={view === key}
        onClick={() => setView(key)}>{label}</button>)}
    </div>
    {view === 'reports' && <p className="market-message">투자보고서는 공시일 대신 공식 목록의 회기·분기를 표시합니다.</p>}
    <DetailResults key={view} record={record} kind={view === 'reports' ? 'reports' : 'disclosures'}
      noticeType={view === 'board' || view === 'shareholders' ? view : undefined}/>
  </>;
}

export default function MarketReits({catalog, financials, quarterlySync, onQuarterlySync, dartAssets, onDartSync, investmentReports, documents, managed = []}) {
  const [active, setActive] = useState(0);
  const [selected, setSelected] = useState('');
  const [financialSearch, setFinancialSearch] = useState('');
  const companyTab = useRef(null);
  const basicHeading = useRef(null);
  const listing = catalog?.lists.find(item => item.kind === 'reits');
  const records = listing?.records || [];
  const choices = [...new Map([...records, ...(catalog?.examples || [])]
    .map(row => [String(row.reitsNo), row])).values()];
  const record = choices.find(row => String(row.reitsNo) === selected);
  const {id} = tabs[active];
  const searchable = ['financials', 'reports', 'disclosures'].includes(id);
  const search = companySearchKey(financialSearch);
  const filtered = searchable && search
    ? choices.filter(row => companySearchKey(row.reitsNm).includes(search) || String(row.reitsNo) === search)
    : choices;
  const options = record && !filtered.includes(record) ? [record, ...filtered] : filtered;
  const quickReits = managed.filter(reit => choices.some(choice => choice.reitsNo === reit.reitsNo));

  function openAmcReit(row) {
    setSelected(String(row.reitsNo));
    setActive(0);
    companyTab.current?.focus();
  }

  function moveTab(event) {
    const movement = {ArrowLeft: -1, ArrowRight: 1};
    let next = (active + (movement[event.key] || 0) + tabs.length) % tabs.length;
    if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = tabs.length - 1;
    else if (!(event.key in movement)) return;
    event.preventDefault();
    setActive(next);
    event.currentTarget.querySelectorAll('[role="tab"]')[next].focus();
  }

  return (
    <section className="panel actual-data-panel market-reits" aria-labelledby="market-reits-title">
      <div className="section-heading">
        <div><h2 id="market-reits-title">리츠 시장 조회</h2>
          <p>리츠정보시스템 공개 조회 · {listing?.complete ? '개발·운영 리츠 전체 목록' : '목록 첫 페이지'}</p>
        </div>
      </div>
      <div className="research-tabs" role="tablist" aria-label="리츠 시장 조회 항목" onKeyDown={moveTab}>
        {tabs.map(({id: key, label}, index) => (
          <button key={key} type="button" role="tab" id={`market-tab-${key}`}
            ref={index === 0 ? companyTab : undefined}
            aria-selected={index === active} aria-controls="market-tab-panel" tabIndex={index === active ? 0 : -1}
            className={index === active ? 'selected' : ''} onClick={() => setActive(index)}>{label}</button>
        ))}
      </div>
      <div id="market-tab-panel" role="tabpanel" aria-labelledby={`market-tab-${id}`}>
        {id === 'amc' ? <AmcDashboard catalog={catalog} financials={financials} onSelectReit={openAmcReit}
          sync={quarterlySync} onSync={onQuarterlySync}/> : id === 'comparison'
          ? <ReitComparison records={records} financials={financials} reports={investmentReports}
            onDetails={(reit, target) => {
              setSelected(String(reit.reitsNo));
              const index = tabs.findIndex(tab => tab.id === target);
              setActive(index);
              document.getElementById(`market-tab-${target}`)?.focus();
            }}/> : <>
        {id === 'companies' && listing &&
          <CatalogListing listing={listing} financials={financials} dartAssets={dartAssets} onDartSync={onDartSync} onSelect={row => {
            setSelected(String(row.reitsNo));
            basicHeading.current?.focus();
          }}/>}
        {id === 'companies' && <h3 ref={basicHeading} tabIndex={-1} className="market-basic-heading">리츠 기본정보</h3>}
        <div className="market-controls">
          {searchable && <label>리츠명 검색
            <input type="search" value={financialSearch} placeholder="이름 일부 또는 공식 번호"
              onChange={event => setFinancialSearch(event.target.value)}/>
          </label>}
          <label>조회할 리츠
            <select value={selected} onChange={event => setSelected(event.target.value)}>
              <option value="">리츠 선택</option>
              {options.map(row => (
                <option key={row.reitsNo} value={row.reitsNo}>{row.reitsNm}</option>
              ))}
            </select>
          </label>

        </div>
        {searchable && search && <p className="market-message" role="status">검색 결과 {filtered.length}개</p>}
        {searchable && quickReits.length > 0 && <div className="market-financial-quick">
          <span>MY REITs</span>
          {quickReits.map(reit => <button type="button" key={reit.id} aria-pressed={String(reit.reitsNo) === selected}
            onClick={() => {setFinancialSearch(''); setSelected(String(reit.reitsNo));}}>{reit.short}</button>)}
        </div>}
        {id === 'companies' && (record ? <>
          <CompanyDetails key={record.reitsNo} record={record} financials={financials}/>
          <OfficialReitFinancials record={record} financials={financials}/>
        </> : <p className="market-basic-hint">리츠를 선택하면 운용사, 인가 현황, 회사 정보를 볼 수 있습니다.</p>)}
        {id === 'financials' && record && <>
          <ReitFinancialHistory key={record.reitsNo} record={record}/>
          <ReportFinancialStructure key={record.reitsNo + '-report'} record={record} sample={investmentReports?.[record.reitsNo]} documents={documents}/>
        </>}
        {columns[id] && (record
          ? id === 'disclosures'
            ? <ReitDisclosures key={selected} record={record}/>
            : <DetailResults key={`${selected}:${id}`} record={record} kind={id}/>
          : <p className="market-message">위에서 리츠를 선택하세요.</p>)}
        </>}
      </div>
    </section>
  );
}
