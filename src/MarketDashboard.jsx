import React from 'react';
import {Building2, CircleCheck, Landmark, Wallet} from 'lucide-react';
import {balanceAmount, catalogAssetType} from './amcPortfolio.js';
import {quarterBalance} from './OfficialReitFinancials.jsx';
import {financialDateRange} from './monthlyMarket.js';

const number = new Intl.NumberFormat('ko-KR');
const amount = new Intl.NumberFormat('ko-KR', {maximumFractionDigits: 2});

export default function MarketDashboard({listing, amcs, financials, assetFilter, onAssetFilter, children}) {
  const reits = listing?.records ?? [];
  const sectors = new Map();
  const matched = [];
  const monthly = financials?.mode === 'published-month';
  let total = 0n;

  for (const reit of reits) {
    const sector = catalogAssetType(reit);
    sectors.set(sector, (sectors.get(sector) ?? 0) + 1);
    const balance = quarterBalance(reit, financials);
    const assets = balanceAmount(balance?.assetsSum);
    if (assets !== null && assets >= 0n) {
      matched.push(balance);
      total += assets;
    }
  }
  const distribution = [...sectors].sort(([nameA, countA], [nameB, countB]) =>
    countB - countA || nameA.localeCompare(nameB, 'ko'));
  const confirmed = matched.length;
  const completeMarketTotal = Boolean(listing?.complete && confirmed > 0 && confirmed === reits.length);
  const missing = reits.length - confirmed;
  const totalLabel = confirmed ? amount.format(Number(total) / 100_000_000) : null;
  const cards = [
    [Building2, '공식 목록 리츠', listing ? number.format(reits.length) : '—', '개', listing?.complete ? '개발·운영 리츠' : '공개 목록 조회 범위'],
    [Landmark, '공식 목록 AMC', amcs ? number.format(amcs.records.length) : '—', '곳', '리츠정보시스템 운용사 목록'],
    [Wallet, '시장 전체 자산총계', completeMarketTotal ? totalLabel : '—', '억 원',
      completeMarketTotal ? '공식 목록의 모든 리츠 자산총계 자체 합산'
        : !listing || !financials ? '자료 확인 중'
        : listing.complete ? `자료 부족 · ${number.format(missing)}개 리츠 자산총계 미확인` : '전체 리츠 목록 미확보'],
    [CircleCheck, '자산 확인 리츠', listing && financials ? number.format(confirmed) + ' / ' + number.format(reits.length) : '—', '개', monthly ? '월말까지 공시일과 자산총계가 확인된 리츠' : '같은 분기에 자산총계가 확인된 리츠'],
  ];

  return <section className="panel market-overview" aria-labelledby="market-overview-title">
    <div className="section-heading">
      <div><h2 id="market-overview-title">전체 리츠 시장 대시보드</h2>
        <p>{monthly ? `${financials.end}까지 공시된 재무자료 중 리츠별 최신 자료로 집계`
          : financials ? `공통 분기 참고 · ${financials.start} ~ ${financials.end}` : '분기 재무 자료 조회 중'}</p>
      </div>
    </div>
    {children}
    {monthly && <p className="market-period-note">최신 조회월은 전월입니다. 최근 36개월 조회를 지원하며, 현재 공식 목록에 연결된 확보 자료만 합산합니다.
      {confirmed > 0 ? ` 포함된 재무 기준일: ${financialDateRange(matched)}.` : ' 선택한 월까지 공시가 확인된 재무자료가 없습니다.'}</p>}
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
    {distribution.length > 0 && <section className="market-summary" aria-label="대표 자산유형별 리츠">
      <h3>대표 자산유형별 리츠</h3>
      <ul>{distribution.map(([name, count]) => <li key={name}>
        <button type="button" aria-pressed={assetFilter === name} onClick={() => onAssetFilter(assetFilter === name ? '' : name)}>
          <span>{name}</span><strong>{number.format(count)}개</strong>
          <span className="market-summary-bar" aria-hidden="true">
            <span style={{width: count / distribution[0][1] * 100 + '%'}}/>
          </span>
        </button>
      </li>)}</ul>
    </section>}
  </section>;
}
