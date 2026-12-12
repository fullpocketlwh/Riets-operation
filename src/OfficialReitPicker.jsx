import React, {useEffect, useState} from 'react';
import {ExternalLink, Plus, Search} from 'lucide-react';
import {companySearchKey} from './amcPortfolio.js';

const PAGE_SIZE = 10;

export default function OfficialReitPicker({managed, onChoose}) {
  const [listing, setListing] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/research/status', {signal: controller.signal})
      .then(response => {
        if (!response.ok) throw new Error('Official catalog unavailable');
        return response.json();
      })
      .then(data => {
        const list = data.public_catalog?.lists.find(item => item.kind === 'reits');
        if (!Array.isArray(list?.records)) throw new Error('Official catalog unavailable');
        if (!controller.signal.aborted) setListing(list);
      })
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [attempt]);

  if (error) return <div role="alert" className="my-reit-picker">
    <p>공식 리츠 목록을 불러오지 못했습니다.</p>
    <button type="button" className="secondary" onClick={() => {setError(false); setAttempt(attempt + 1);}}>다시 조회</button>
  </div>;
  if (!listing) return <p role="status" className="my-reit-picker">공식 리츠 목록을 불러오는 중입니다.</p>;

  const search = companySearchKey(query);
  const results = listing.records.filter(record => [
    record.reitsNm, record.mberNm, String(record.reitsNo),
  ].some(value => companySearchKey(value).includes(search)));
  const pages = Math.ceil(results.length / PAGE_SIZE);
  const pagesAvailable = results.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return <div className="my-reit-picker">
    <div className="my-reit-search">
      <label className="amc-search">
        <Search size={16} aria-hidden="true"/>
        <input aria-label="공식 리츠 검색" type="search" value={query} placeholder="리츠명, 운용사, 공식 번호"
          onChange={event => {setQuery(event.target.value); setPage(1);}}/>
      </label>
      <a className="text-button" href={listing.source_url} target="_blank" rel="noreferrer">리츠정보시스템 목록 <ExternalLink size={13}/></a>
    </div>
    <p role="status">{listing.complete ? '공식 목록' : '확보한 목록'} {listing.records.length}개 · 검색 결과 {results.length}개</p>
    <ul className="my-reit-results">
      {pagesAvailable.map(record => {
        const existing = managed.find(reit => reit.reitsNo === record.reitsNo);
        return <li key={record.reitsNo}>
          <div><strong>{record.reitsNm}</strong><small>{[record.mberNm, record.invtTrgetNm, `공식 번호 ${record.reitsNo}`].filter(Boolean).join(' · ')}</small></div>
          <button className="secondary" type="button" onClick={() => onChoose(record)}
            aria-label={`${record.reitsNm} ${existing ? '열기' : '추가'}`}>
            {existing ? 'MY REITs 열기' : <><Plus size={14}/> 추가</>}
          </button>
        </li>;
      })}
    </ul>
    {!results.length && <p>검색 조건에 맞는 리츠가 없습니다.</p>}
    {pages > 1 && <nav className="catalog-pagination" aria-label="공식 리츠 검색 페이지">
      <button className="secondary" type="button" disabled={page === 1} onClick={() => setPage(page - 1)}>이전</button>
      <span>{page} / {pages}</span>
      <button className="secondary" type="button" disabled={page === pages} onClick={() => setPage(page + 1)}>다음</button>
    </nav>}
  </div>;
}
