import {FINANCIAL_REFERENCE_NOTE} from './domain.js';
import React from 'react';
import {Building2, CircleCheck, Landmark, Wallet} from 'lucide-react';
import {balanceAmount, catalogAssetType} from './amcPortfolio.js';
import {quarterBalance} from './OfficialReitFinancials.jsx';
import {financialDateRange, quarterReferenceNote, quarterReferencePeriod} from './monthlyMarket.js';

const number = new Intl.NumberFormat('ko-KR');
const amount = new Intl.NumberFormat('ko-KR', {maximumFractionDigits: 2});

function confirmedAssets(reits, financials) {
  const matched = [];
  let total = 0n;
  for (const reit of reits) {
    const balance = quarterBalance(reit, financials);
    const assets = balanceAmount(balance?.assetsSum);
    if (assets !== null && assets >= 0n) {
      matched.push(balance);
      total += assets;
    }
  }
  return {matched, subtotal: matched.length ? amount.format(Number(total) / 100_000_000) : null};
}

export default function MarketDashboard({listing, amcs, financials, quarterly, assetFilter, onAssetFilter, onSelectReit, children}) {
  const reits = listing?.records ?? [];
  const sectors = new Map();
  for (const reit of reits) {
    const sector = catalogAssetType(reit);
    if (!sectors.has(sector)) sectors.set(sector, []);
    sectors.get(sector).push(reit);
  }
  const distribution = [...sectors].sort(([nameA, rowsA], [nameB, rowsB]) =>
    rowsB.length - rowsA.length || nameA.localeCompare(nameB, 'ko'));
  const recentApprovals = reits.filter(reit => reit.cnfmAtNm === '인가' && /^\d{4}-\d{2}-\d{2}$/.test(reit.confmDe))
    .sort((a, b) => b.confmDe.localeCompare(a.confmDe) || a.reitsNm.localeCompare(b.reitsNm, 'ko')).slice(0, 5);
  const {matched, subtotal: totalLabel} = confirmedAssets(reits, financials);
  const reference = confirmedAssets(reits, quarterly);
  const confirmed = matched.length;
  const conflicts = reits.filter(reit => financials.conflicts.has(String(reit.reitsNo))).length;
  const completeMarketTotal = Boolean(listing?.complete && confirmed > 0 && confirmed === reits.length);
  const missing = reits.length - confirmed;
  const cards = [
    [Building2, '공식 목록 리츠', listing ? number.format(reits.length) : '—', '개', listing?.complete ? '개발·운영 리츠' : '공개 목록 조회 범위'],
    [Landmark, '공식 목록 AMC', amcs ? number.format(amcs.records.length) : '—', '곳', '리츠정보시스템 운용사 목록'],
    [Wallet, '시장 전체 자산총계', completeMarketTotal ? totalLabel : '—', '억 원',
      completeMarketTotal ? '공식 목록의 모든 리츠 자산총계 자체 합산'
        : !listing || !financials.available ? '자료 확인 중'
        : listing.complete ? `자료 부족 · ${number.format(missing)}개 리츠 자산총계 미확인` : '전체 리츠 목록 미확보'],
    [CircleCheck, '자산 확인 리츠', listing && financials.available ? number.format(confirmed) + ' / ' + number.format(reits.length) : '—', '개', '월말까지 공시일과 자산총계가 확인된 리츠'],
  ];

  return <section className="panel market-overview" aria-labelledby="market-overview-title">
    <div className="section-heading">
      <div><h2 id="market-overview-title">전체 리츠 시장 대시보드</h2>
        <p>월말 공시 기준 · {financials.end}까지 공시된 재무자료 중 리츠별 최신 자료로 집계</p>
        <p className="reference-note">{FINANCIAL_REFERENCE_NOTE}</p>
      </div>
    </div>
    {children}
    <p className="market-period-note">최신 조회월은 전월입니다. 최근 36개월의 재무를 조회할 수 있습니다. 집계 대상 리츠는 현재 공식 목록을 기준으로 합니다.
      {confirmed > 0 ? ` 포함된 재무 기준일 ${financialDateRange(matched)}.` : financials.available && ' 선택한 월까지 공시가 확인된 재무자료가 없습니다.'}</p>
    <dl className="market-overview-metrics">
      {cards.map(([Icon, label, value, unit, description]) => <div key={label}>
        <dt>{label}<Icon size={16} aria-hidden="true"/></dt>
        <dd>{value}<small>{value !== '—' && unit}</small><span>{description}</span></dd>
      </div>)}
    </dl>
    {!completeMarketTotal && totalLabel !== null && <p className="market-period-note">
      <strong>확인된 {number.format(confirmed)}개 리츠 자산 소계</strong>{' '}
      {totalLabel}억 원
    </p>}
    {conflicts > 0 && <p className="market-period-note">같은 재무 기준일·공시일에 금액이 다른 리츠 {number.format(conflicts)}개를 월말 집계에서 제외했습니다.</p>}
    <section className="quarter-reference market-quarter-reference" aria-labelledby="market-quarter-reference-title">
      <h3 id="market-quarter-reference-title">분기 기준 참고</h3>
      <p>{quarterReferencePeriod(quarterly)} · {quarterReferenceNote}</p>
      {listing && quarterly && <dl>
        <div><dt>자산 확인 리츠</dt><dd>{number.format(reference.matched.length)} / {number.format(reits.length)}개</dd></div>
        <div><dt>확인된 리츠 자산 소계</dt><dd>{reference.subtotal === null ? '미확인' : `${reference.subtotal}억 원`}</dd></div>
      </dl>}
    </section>
    {distribution.length > 0 && <section className="market-summary" aria-label="대표 자산유형별 리츠">
      <h3>대표 자산유형별 리츠</h3>
      <ul>{distribution.map(([name, rows]) => {
        const month = confirmedAssets(rows, financials);
        const quarter = confirmedAssets(rows, quarterly);
        return <li key={name}>
          <button type="button" aria-pressed={assetFilter === name} onClick={() => onAssetFilter(assetFilter === name ? '' : name)}>
            <span>{name}</span><strong>{number.format(rows.length)}개</strong>
            <span className="market-sector-amount">월말 공시 소계 {month.subtotal === null ? '미확인' : `${month.subtotal}억 원 · ${month.matched.length}개`}</span>
            {quarterly && <span className="market-sector-amount">분기 참고 소계 {quarter.subtotal === null ? '미확인' : `${quarter.subtotal}억 원 · ${quarter.matched.length}개`}</span>}
          </button>
        </li>;
      })}</ul>
    </section>}
    <section className="market-summary" aria-labelledby="recent-approvals-title">
      <h3 id="recent-approvals-title">최근 영업인가 리츠</h3>
      <p className="muted">현재 공식 목록의 인가일 기준 · 최근 5개</p>
      {recentApprovals.length ? <ol className="market-approvals">{recentApprovals.map(reit => <li key={reit.reitsNo}>
        <button className="text-button" type="button" onClick={() => onSelectReit(reit)}>{reit.reitsNm}</button>
        <time dateTime={reit.confmDe}>{reit.confmDe}</time>
      </li>)}</ol> : <p className="muted">확인된 영업인가 자료가 없습니다.</p>}
    </section>
  </section>;
}
