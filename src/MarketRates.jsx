import React from 'react';
import {ExternalLink} from 'lucide-react';
import {bpLabel, rateSpread, rateSummary} from './marketRates.js';

const collected = new Intl.DateTimeFormat('ko-KR', {timeZone: 'Asia/Seoul', dateStyle: 'medium', timeStyle: 'short'});

export default function MarketRates({rates}) {
  if (!rates) return null;
  const rows = rateSummary(rates.series);
  const failed = rates.errors.map(error => error.name);
  const spreads = [['CP 91일 − CD 91일', rateSpread(rows, '010503000', '010502000')],
    ['회사채 3년 AA- − 국고채 3년', rateSpread(rows, '010300000', '010200000')]];
  return <section className="panel market-rates" aria-labelledby="market-rates-title">
    <div className="section-heading">
      <div><h2 id="market-rates-title">시장금리 (일별)</h2>
        <p>한국은행 경제통계시스템 시장금리(일별) · 수집 {collected.format(new Date(rates.collected_at))}</p></div>
      <a className="text-button" href={rates.source_page} target="_blank" rel="noreferrer">한국은행 ECOS <ExternalLink size={13}/></a>
    </div>
    <div className="table-wrap"><table>
      <thead><tr><th scope="col">항목</th><th scope="col">기준일</th><th scope="col" className="num">금리 (연%)</th>
        <th scope="col" className="num">전일 대비</th><th scope="col" className="num">1년 대비</th></tr></thead>
      <tbody>{rows.map(row => <tr key={row.item_code}>
        <th scope="row">{row.name}</th>
        <td>{row.latest?.date ?? '미확인'}</td>
        <td className="num">{row.latest?.value ?? '미확인'}</td>
        <td className="num">{bpLabel(row.day)}{row.previous && <small>{row.previous.date} 대비</small>}</td>
        <td className="num">{bpLabel(row.year)}{row.yearAgo && <small>{row.yearAgo.date} 대비</small>}</td>
      </tr>)}</tbody>
    </table></div>
    <p className="market-period-note">{spreads.map(([label, spread]) =>
      `${label} ${spread ? bpLabel(spread.units) + ' (' + spread.date + ')' : '미확인'}`).join(' · ')}</p>
    {failed.length > 0 && <p className="market-period-note" role="status">수집 실패: {failed.join(', ')}</p>}
    {rates.key_type === 'sample' && <p className="market-period-note">한국은행 시험용 인증키로 최근 10영업일만 수집했습니다. 1년 대비는 개인 인증키를 설정한 뒤 표시됩니다.</p>}
    <p className="market-period-note">전일 대비는 10일 안의 직전 거래일, 1년 대비는 1년 전 같은 날짜 또는 그 이전 7일 안의 가장 가까운 거래일과 비교합니다. 범위 안에 자료가 없으면 미확인으로 둡니다.</p>
    <p className="market-period-note">참고용 정보입니다. 리츠 차입금리와의 비교는 투자보고서 대출 조건 자료가 준비되면 연결합니다. 최종 확인은 한국은행 원문에서 하세요.</p>
  </section>;
}
