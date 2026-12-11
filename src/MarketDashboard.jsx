import React from 'react';
import {Building2, CircleCheck, Landmark, Wallet} from 'lucide-react';
import {balanceAmount, catalogAssetType} from './amcPortfolio.js';
import {quarterBalance} from './OfficialReitFinancials.jsx';

const number = new Intl.NumberFormat('ko-KR');
const amount = new Intl.NumberFormat('ko-KR', {maximumFractionDigits: 2});

export default function MarketDashboard({listing, amcs, financials, assetFilter, onAssetFilter}) {
  const reits = listing?.records ?? [];
  const sectors = new Map();
  let confirmed = 0;
  let total = 0n;

  for (const reit of reits) {
    const sector = catalogAssetType(reit);
    sectors.set(sector, (sectors.get(sector) ?? 0) + 1);
    const assets = balanceAmount(quarterBalance(reit, financials)?.assetsSum);
    if (assets !== null && assets >= 0n) {
      confirmed += 1;
      total += assets;
    }
  }
  const distribution = [...sectors].sort(([nameA, countA], [nameB, countB]) =>
    countB - countA || nameA.localeCompare(nameB, 'ko'));
  const cards = [
    [Building2, '공식 목록 리츠', listing ? number.format(reits.length) : '—', '개', listing?.complete ? '개발·운영 리츠' : '공개 목록 조회 범위'],
    [Landmark, '공식 목록 AMC', amcs ? number.format(amcs.records.length) : '—', '곳', '리츠정보시스템 운용사 목록'],
    [Wallet, '확인 자산총계 합계', confirmed ? amount.format(Number(total) / 100_000_000) : '—', '억 원', '리츠정보시스템 분기 재무'],
    [CircleCheck, '자산 확인 리츠', listing && financials ? number.format(confirmed) + ' / ' + number.format(reits.length) : '—', '개', '같은 분기에 자산총계가 확인된 리츠'],
  ];

  return <section className="panel market-overview" aria-labelledby="market-overview-title">
    <div className="section-heading">
      <div><h2 id="market-overview-title">전체 리츠 시장 대시보드</h2>
        <p>{financials ? '재무 기준 ' + financials.start + ' ~ ' + financials.end : '분기 재무 자료 조회 중'}</p>
      </div>
    </div>
    <dl className="market-overview-metrics">
      {cards.map(([Icon, label, value, unit, description]) => <div key={label}>
        <dt>{label}<Icon size={16} aria-hidden="true"/></dt>
        <dd>{value}<small>{value !== '—' && unit}</small><span>{description}</span></dd>
      </div>)}
    </dl>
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
