import React, {useState} from 'react';
import {ExternalLink} from 'lucide-react';
import ExcelDownload from './ExcelDownload.jsx';

const columns = {
  reits: [['reitsNo', '번호'], ['reitsNm', '리츠명'], ['mberNm', '운용사'],
    ['invtTrgetNm', '대표 자산유형'], ['reitsTyNm', '리츠 유형'], ['confmDe', '인가일']],
  amc: [['mberNo', '번호'], ['mberNm', '회사명'],
    ['cnfmNm', '인가 구분'], ['cnfmDt', '인가일']],
};

const PAGE_SIZE = 20;
const assetType = record => record.invtTrgetNm?.trim() || '미분류';
const searchKey = value => value.normalize('NFKC').replace(/\s+/g, '').toLowerCase();

export function CatalogListing({listing, onSelect}) {
  const [query, setQuery] = useState('');
  const [type, setType] = useState('');
  const [page, setPage] = useState(1);
  const isReit = listing.kind === 'reits';
  const fields = columns[listing.kind];
  const counts = new Map();
  if (isReit) {
    for (const record of listing.records) {
      const name = assetType(record);
      counts.set(name, (counts.get(name) || 0) + 1);
    }
  }
  const assetTypes = [...counts.keys()].sort((a, b) => a.localeCompare(b, 'ko'));
  const distribution = [...counts].sort(([nameA, countA], [nameB, countB]) =>
    countB - countA || nameA.localeCompare(nameB, 'ko'));
  const changeType = value => { setType(value); setPage(1); };
  const needle = searchKey(query);
  const rows = isReit
    ? listing.records.filter(record =>
      (!type || assetType(record) === type) && searchKey(record.reitsNm).includes(needle))
    : listing.records;
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages);
  const displayed = rows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <article aria-label={listing.title}>
      <div className="section-heading">
        <h3>{listing.title} · {listing.records.length}건
          {listing.total != null && <small> / 원천 목록 {listing.total}건</small>}
        </h3>
        <a className="text-button" href={listing.source_url} target="_blank" rel="noreferrer">
          공식 목록 <ExternalLink size={13}/>
        </a>
      </div>
      {isReit && listing.complete && (
        <section className="market-summary" aria-label="전체 리츠 요약">
          <h4>전체 리츠 요약 <strong>{listing.records.length.toLocaleString('ko-KR')}개</strong></h4>
          <p>공식 개발·운영 리츠 목록 · 대표 자산유형별 집계</p>
          <ul>{distribution.map(([name, count]) => (
            <li key={name}>
              <button type="button" aria-pressed={type === name} onClick={() => changeType(type === name ? '' : name)}>
                <span>{name}</span>
                <strong>{count.toLocaleString('ko-KR')}개</strong>
                <span className="market-summary-bar" aria-hidden="true">
                  <span style={{width: `${count / distribution[0][1] * 100}%`}}/>
                </span>
              </button>
            </li>
          ))}</ul>
        </section>
      )}
      {isReit && (
        <div className="catalog-filters">
          <label>리츠명 검색
            <input type="search" value={query} onChange={event => {setQuery(event.target.value); setPage(1);}}
              placeholder="리츠명 일부 입력"/>
          </label>
          <label>대표 자산유형
            <select value={type} onChange={event => changeType(event.target.value)}>
              <option value="">전체 유형</option>
              {assetTypes.map(name => <option key={name}>{name}</option>)}
            </select>
          </label>
          {(query || type) && <button type="button" className="secondary"
            onClick={() => { setQuery(''); changeType(''); }}>초기화</button>}
          <span role="status">{listing.complete ? '전체' : '첫 페이지'} {listing.records.length}건 중 {rows.length}건</span>
        </div>
      )}
      <div className="catalog-filters">
        <ExcelDownload name={isReit ? '리츠-목록' : 'AMC-목록'} disabled={!rows.length}
          label={isReit ? '검색 결과 엑셀 다운로드' : '엑셀 다운로드'} sheets={() => [{
            title: isReit ? '리츠 목록' : 'AMC 목록',
            headers: fields.map(([, label]) => label),
            rows: rows.map(row => fields.map(([key]) => key === 'invtTrgetNm' ? assetType(row) : row[key])),
          }, {
            title: '조회 정보', headers: ['항목', '값'],
            rows: [['목록 범위', listing.complete ? '공식 전체 목록' : '공식 첫 페이지'],
              ['검색어', query || '전체'], ['대표 자산유형', type || '전체'], ['엑셀 행 수', rows.length],
              ['공식 출처', listing.source_url]],
          }]}/>
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr>{fields.map(([key, label]) => <th key={key}>{label}</th>)}</tr></thead>
          <tbody>
            {displayed.map(record => (
              <tr key={record[fields[0][0]]}>
                {fields.map(([key]) => (
                  <td key={key}>{key === 'reitsNm' && onSelect
                    ? <button className="text-button market-reit-name" onClick={() => onSelect(record)}>{record[key]}</button>
                    : key === 'invtTrgetNm' ? assetType(record) : record[key] ?? '미확인'}</td>
                ))}
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={fields.length}>조건에 맞는 리츠가 없습니다.</td></tr>}
          </tbody>
        </table>
      </div>
      {pages > 1 && <nav className="catalog-pagination" aria-label="리츠 목록 페이지">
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
