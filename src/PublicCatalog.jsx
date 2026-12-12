import React, {useEffect, useState} from 'react';
import {ExternalLink} from 'lucide-react';
import ExcelDownload, {excelNumber} from './ExcelDownload.jsx';
import {balanceAmount, catalogAssetType, companySearchKey} from './amcPortfolio.js';
import {quarterBalance} from './OfficialReitFinancials.jsx';
import {reportQuarterIncome} from './ReportFinancialStructure.jsx';
import {officialReitUrl} from './domain.js';
import publicOperatingIncome from '../research/evidence/public-operating-income.json';

const columns = {
  reits: [['reitsNo', '번호', 'num'], ['reitsNm', '리츠명'], ['mberNm', '운용사'],
    ['invtTrgetNm', '대표 자산유형'], ['reitsTyNm', '리츠 유형'], ['cnfmAtNm', '인가 구분'],
    ['confmDe', '인가·등록·신고일'], ['assets', '자산총계 (억 원)', 'num'], ['assetsAsOf', '재무 기준일'], ['assetsSource', '자산 출처']],
  amc: [['mberNo', '번호', 'num'], ['mberNm', '회사명'],
    ['cnfmNm', '인가 구분'], ['cnfmDt', '인가일']],
};

const PAGE_SIZE = 20;
const marketColumns = [['reitsNm', '리츠명'], ['mberNm', '자산관리회사'], ['invtTrgetNm', '자산유형'],
  ['assets', '자산총계 (억 원)', 'num'], ['profit', '영업이익 (억 원)', 'num']];
const WON_PER_EOK = 100_000_000n;
const wonFormat = new Intl.NumberFormat('ko-KR', {maximumFractionDigits: 2});
const emptyFilters = {query: '', invtTrgetNm: '', approval: '', mberNm: '', assets: '', sort: ''};
const assetRanges = [
  ['500억 원 미만', 500n], ['500억 ~ 1,000억 원 미만', 1_000n],
  ['1,000억 ~ 5,000억 원 미만', 5_000n], ['5,000억 ~ 1조 원 미만', 10_000n],
  ['1조 원 이상', null],
];
const approvalLabel = key => /^\d{4}$/.test(key) ? key + '년' : key;
const sortOptions = [['', '공식 목록순'], ['desc', '자산총계 높은 순'], ['asc', '자산총계 낮은 순']];

function assetRange(amount) {
  if (amount === null) return '자산 미확인';
  return assetRanges.find(([, upper]) => upper === null || amount < upper * WON_PER_EOK)[0];
}

function catalogIncome(record, financials, report) {
  if (!financials) return null;
  const income = reportQuarterIncome(report, record.reitsNo);
  if (income && financials.start <= income.end && income.end <= financials.end) {
    const profit = balanceAmount(income.income.find(item => item.name === '영업이익')?.value);
    if (profit !== null) return {...income, profit, source: '투자보고서'};
  }
  const chart = publicOperatingIncome.records[record.reitsNo];
  if (!chart || chart.asof < financials.start || chart.asof > financials.end) return null;
  const profit = balanceAmount(chart.profitSum);
  return profit === null ? null : {profit, start: chart.periodStart, end: chart.asof,
    publishedAt: chart.publishedAt, url: chart.sourceUrl, checkedAt: chart.checkedAt, source: '공개 재무 차트'};
}

function catalogReit(record, financials, dartRecord, report) {
  const balance = quarterBalance(record, financials);
  const amount = balanceAmount(balance?.assetsSum);
  const hasOfficialAssets = amount !== null && amount >= 0n;
  const useDart = !hasOfficialAssets && dartRecord?.status === 'VERIFIED';
  const assets = hasOfficialAssets ? amount : useDart ? balanceAmount(dartRecord.assetsSum) : null;
  const assetsAsOf = hasOfficialAssets ? balance.asof : useDart ? dartRecord.asof : null;
  const assetsSource = hasOfficialAssets ? '리츠정보시스템' : useDart ? 'OpenDART · 별도' : null;
  const assetsSourceUrl = hasOfficialAssets ? officialReitUrl({reitsNo: record.reitsNo, businessReport: record.bsnsReprtAt === 'Y'})
    : useDart ? dartRecord.sourceUrl : null;
  const year = /^\d{4}(?=-\d{2}-\d{2}$)/.exec(record.confmDe ?? '')?.[0];
  const income = catalogIncome(record, financials, report);
  return {...record, invtTrgetNm: catalogAssetType(record), mberNm: record.mberNm?.trim() || '미확인',
    approval: record.cnfmAtNm === '인가' ? year || '인가연도 미확인' : record.cnfmAtNm || '인가 구분 미확인',
    assets, assetsAsOf, assetsSource, assetsSourceUrl, assetRange: assetRange(assets), profit: income?.profit ?? null, income};
}

function compareAssets(left, right, direction) {
  if (left === right) return 0;
  if (left === null) return 1;
  if (right === null) return -1;
  return (left < right ? 1 : -1) * (direction === 'desc' ? 1 : -1);
}

function CatalogFilter({label, value, options, onChange}) {
  return <label>{label}
    <select value={value} onChange={event => onChange(event.target.value)}>
      {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
    </select>
  </label>;
}

function DartAssetStatus({data, count, onSync}) {
  const messages = {
    DART_HTTP_ERROR: 'OpenDART 서버가 응답하지 않았습니다.',
    DART_CONNECTION_FAILED: 'OpenDART에 연결하지 못했습니다.',
    DART_RATE_LIMITED: 'OpenDART 호출 한도에 도달했습니다.',
    DART_KEY_REJECTED: 'OpenDART에서 이 API 키를 사용할 수 없습니다.',
    DART_ACCESS_DENIED: 'OpenDART의 API 접근이 제한됐습니다.',
  };
  if (!data.configured) return <p className="catalog-assets-note">OpenDART 보완 조회는 API 키 설정 후 사용할 수 있습니다.</p>;
  return <div className="catalog-dart">
    <button type="button" className="secondary small-button" disabled={data.running} onClick={onSync}>
      {data.running ? 'OpenDART 조회 중…' : 'OpenDART 보완 조회'}
    </button>
    {data.requestError || data.last_error
      ? <p role="status">{data.requestError || messages[data.last_error] || 'OpenDART 재무 자료를 확인하지 못했습니다.'}
        {data.http_status && ' (HTTP ' + data.http_status + ')'}</p>
      : data.checked_at && <p role="status">OpenDART에서 {count}개 리츠의 별도 자산총계를 보완했습니다.</p>}
  </div>;
}

export function CatalogListing({listing, financials, dartAssets, onDartSync, onSelect, assetFilter, onAssetFilter, market, reports}) {
  const [localFilters, setFilters] = useState(emptyFilters);
  const filters = {...localFilters, invtTrgetNm: assetFilter ?? localFilters.invtTrgetNm};
  const [page, setPage] = useState(1);
  const isReit = listing.kind === 'reits';
  const fields = market ? marketColumns : columns[listing.kind];
  const dartRecords = dartAssets?.start === financials?.start && dartAssets?.end === financials?.end ? dartAssets?.records : undefined;
  const reits = isReit ? listing.records.map(record => catalogReit(record, financials, dartRecords?.[record.reitsNo], reports?.[record.reitsNo])) : [];
  useEffect(() => setPage(1), [assetFilter]);
  const assetTypes = [...new Set(reits.map(row => row.invtTrgetNm))].sort((a, b) => a.localeCompare(b, 'ko'));
  const years = [...new Set(reits.map(row => row.approval))].sort((a, b) =>
    Number(/^\d{4}$/.test(b)) - Number(/^\d{4}$/.test(a)) || b.localeCompare(a, 'ko'));
  const amcs = [...new Set(reits.map(row => row.mberNm))].sort((a, b) => a.localeCompare(b, 'ko'));
  const assetCoverage = reits.filter(row => row.assets !== null).length;
  const dartCoverage = reits.filter(row => row.assetsSource === 'OpenDART · 별도').length;
  const needle = companySearchKey(filters.query);
  const rows = isReit ? reits.filter(row =>
    (!filters.invtTrgetNm || row.invtTrgetNm === filters.invtTrgetNm)
    && (!filters.approval || row.approval === filters.approval)
    && (!filters.mberNm || row.mberNm === filters.mberNm)
    && (!filters.assets || row.assetRange === filters.assets)
    && (companySearchKey(row.reitsNm).includes(needle) || String(row.reitsNo) === needle))
    : listing.records;
  if (isReit && filters.sort) rows.sort((a, b) => compareAssets(a.assets, b.assets, filters.sort));

  function changeFilter(key, value) {
    if (key === 'invtTrgetNm' && onAssetFilter) onAssetFilter(value);
    else setFilters(current => ({...current, [key]: value}));
    setPage(1);
  }

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages);
  const displayed = market ? rows : rows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <article aria-label={listing.title}>
      <div className="section-heading">
        <h3>{isReit ? '리츠 목록' : listing.title} · {listing.records.length}건
          {listing.total != null && listing.total !== listing.records.length && <small> / 원천 목록 {listing.total}건</small>}
        </h3>
        <a className="text-button" href={listing.source_url} target="_blank" rel="noreferrer">
          공식 목록 <ExternalLink size={13}/>
        </a>
      </div>
      {isReit && (
        <div className="catalog-search-panel">
          <div className="catalog-search-grid">
            <label>리츠명 검색
              <input type="search" value={filters.query} onChange={event => changeFilter('query', event.target.value)}
                placeholder="이름 일부 또는 공식 번호"/>
            </label>
            <CatalogFilter label="대표 자산유형" value={filters.invtTrgetNm}
              options={[['', '전체 유형'], ...assetTypes.map(name => [name, name])]}
              onChange={value => changeFilter('invtTrgetNm', value)}/>
            <CatalogFilter label="인가연도" value={filters.approval}
              options={[['', '전체 연도'], ...years.map(key => [key, approvalLabel(key)])]}
              onChange={value => changeFilter('approval', value)}/>
            <CatalogFilter label="AMC" value={filters.mberNm}
              options={[['', '전체 운용사'], ...amcs.map(name => [name, name])]}
              onChange={value => changeFilter('mberNm', value)}/>
            <CatalogFilter label="운용자산 규모" value={filters.assets}
              options={[['', '전체 규모'], ...assetRanges.map(([name]) => [name, name]), ['자산 미확인', '자산 미확인']]}
              onChange={value => changeFilter('assets', value)}/>
            <CatalogFilter label="정렬" value={filters.sort} options={sortOptions}
              onChange={value => changeFilter('sort', value)}/>
          </div>
          <p className="catalog-assets-note">
            {financials ? <>분기 기준 · {financials.start} ~ {financials.end} 재무상태표의 자산총계입니다.{' '}
              {assetCoverage.toLocaleString('ko-KR')}개 리츠의 자산이 확인됐습니다.</>
              : '운용자산 규모는 최근 종료 분기의 자산총계 기준입니다. 분기 재무 자료가 아직 없습니다.'}
            {market && ' 영업이익은 해당 분기의 투자보고서 최근 3개월 자료 또는 리츠정보시스템 공개 재무 차트를 출처와 함께 표시합니다.'}
          </p>
          {dartAssets && <DartAssetStatus data={dartAssets} count={dartCoverage} onSync={onDartSync}/>}
        </div>
      )}
      <div className="catalog-filters">
        {isReit && <>
          <span role="status">{listing.records.length.toLocaleString('ko-KR')}건 중 {rows.length.toLocaleString('ko-KR')}건</span>
          {Object.values(filters).some(Boolean) && <button type="button" className="secondary"
            onClick={() => {setFilters(emptyFilters); onAssetFilter?.(''); setPage(1);}}>초기화</button>}
        </>}
        <ExcelDownload name={isReit ? '리츠-목록' : 'AMC-목록'} disabled={!rows.length}
          label={isReit ? '검색 결과 엑셀 다운로드' : '엑셀 다운로드'} sheets={() => [{
            title: isReit ? '리츠 목록' : 'AMC 목록',
            headers: [...fields.map(([key, label]) => ['assets', 'profit'].includes(key) ? label.replace('억 원', '원') : label),
              ...(isReit ? ['자산 원문'] : []), ...(market ? ['자산 기준일', '손익 출처', '손익 시작일', '손익 기준일', '손익 공시일', '손익 확인 시각', '손익 원문'] : [])],
            rows: rows.map(row => [...fields.map(([key]) => ['assets', 'profit'].includes(key) ? excelNumber(row[key]) : row[key]),
              ...(isReit ? [row.assetsSourceUrl] : []), ...(market ? [row.assetsAsOf, row.income?.source, row.income?.start,
                row.income?.end, row.income?.publishedAt, row.income?.checkedAt, row.income?.url] : [])]),
          }, {
            title: '조회 정보', headers: ['항목', '값'],
            rows: [['목록 범위', listing.complete ? '공식 전체 목록' : '공식 첫 페이지'],
              ...(isReit ? [
                ['검색어', filters.query || '전체'], ['대표 자산유형', filters.invtTrgetNm || '전체'],
                ['인가연도', filters.approval ? approvalLabel(filters.approval) : '전체'],
                ['AMC', filters.mberNm || '전체'], ['운용자산 규모', filters.assets || '전체'],
                ['정렬', sortOptions.find(([key]) => key === filters.sort)[1]],
                ['재무 기준', '분기 기준'], ['분기 시작일', financials?.start], ['분기 종료일', financials?.end],
                ['재무 출처', financials?.source_url],
              ] : []), ['엑셀 행 수', rows.length], ['공식 출처', listing.source_url]],
          }]}/>
      </div>
      <div className={market ? 'table-wrap market-list-scroll' : 'table-wrap'}
        role={market ? 'region' : undefined} aria-label={market ? '전체 리츠 목록 스크롤' : undefined} tabIndex={market ? 0 : undefined}>
        <table>
          <thead><tr>{fields.map(([key, label, className]) => <th key={key} className={className}>{label}</th>)}</tr></thead>
          <tbody>
            {displayed.map(record => (
              <tr key={isReit ? record.reitsNo : record.mberNo}>
                {fields.map(([key, , className]) => (
                  <td key={key} className={className}>{key === 'reitsNm' && onSelect
                    ? <button className="text-button market-reit-name" onClick={() => onSelect(record)}>{record[key]}</button>
                    : key === 'assets' && record.assets !== null ? <>
                      {wonFormat.format(Number(record.assets) / Number(WON_PER_EOK))}
                      {market && <small>{record.assetsAsOf}{' · '}<a href={record.assetsSourceUrl} target="_blank" rel="noreferrer">{record.assetsSource}</a></small>}
                    </>
                    : key === 'profit' && record.profit !== null ? <>
                      {wonFormat.format(Number(record.profit) / Number(WON_PER_EOK))}
                      <small><a href={record.income.url} target="_blank" rel="noreferrer">
                        {record.income.source === '투자보고서' ? `보고기간 ${record.income.start}~${record.income.end}`
                          : `공개 차트 · ${record.income.end}`}
                      </a>{record.income.source !== '투자보고서' && !record.income.publishedAt && ' · 공시일 미확인'}</small>
                    </>
                    : key === 'assetsSource' && record.assetsSourceUrl ? <a className="text-button"
                      href={record.assetsSourceUrl} target="_blank" rel="noreferrer">{record.assetsSource} <ExternalLink size={12}/></a>
                    : record[key] ?? '미확인'}</td>
                ))}
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={fields.length}>조건에 맞는 리츠가 없습니다.</td></tr>}
          </tbody>
        </table>
      </div>
      {!market && pages > 1 && <nav className="catalog-pagination" aria-label="리츠 목록 페이지">
        <button type="button" className="secondary" disabled={currentPage === 1}
          onClick={() => setPage(currentPage - 1)}>이전</button>
        <label>페이지
          <select aria-label="리츠 목록 페이지 번호" value={currentPage} onChange={event => setPage(Number(event.target.value))}>
            {Array.from({length: pages}, (_, index) => index + 1).map(number =>
              <option key={number} value={number}>{number} / {pages}</option>)}
          </select>
        </label>
        <button type="button" className="secondary" disabled={currentPage === pages}
          onClick={() => setPage(currentPage + 1)}>다음</button>
      </nav>}
    </article>
  );
}

export default function PublicCatalog({catalog, kinds = ['reits', 'amc'], onSelect}) {
  if (!catalog) return null;
  const date = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul', dateStyle: 'medium', timeStyle: 'short',
  }).format(new Date(catalog.checked_at));

  return (
    <section className="panel actual-data-panel" aria-labelledby="public-catalog-title">
      <div className="section-heading">
        <div>
          <h2 id="public-catalog-title">리츠정보시스템 공개 목록</h2>
          <p>{date} 조회 · 첫 페이지</p>
        </div>
      </div>
      {catalog.lists.filter(listing => kinds.includes(listing.kind)).map(listing =>
        <CatalogListing key={listing.kind} listing={listing} onSelect={onSelect}/>)}
    </section>
  );
}
