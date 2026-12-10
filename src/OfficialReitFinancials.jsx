import React from 'react';
import {ExternalLink} from 'lucide-react';
import {balanceAmount} from './amcPortfolio.js';
import {officialReitUrl} from './domain.js';

const fields = [['assetsSum', '자산총계'], ['debtSum', '부채총계'], ['caplSum', '자본총계']];

export function quarterBalance(record, financials) {
  const row = financials?.records?.[record.reitsNo];
  return row?.asof && financials.start <= row.asof && row.asof <= financials.end ? row : null;
}

export default function OfficialReitFinancials({record, financials}) {
  const snapshot = financials?.records?.[record.reitsNo];
  const balance = quarterBalance(record, financials);
  const period = financials && `${financials.end.slice(0, 4)}년 ${Number(financials.end.slice(5, 7)) / 3}분기`;
  const source = officialReitUrl({reitsNo: record.reitsNo, businessReport: record.bsnsReprtAt === 'Y'});
  let note;
  if (snapshot?.queryFailed) {
    note = balance ? '최근 재조회에 실패했습니다. 이전에 확인한 공식 재무를 표시합니다.'
      : '공식 재무 조회에 실패했습니다.';
  } else if (!financials || (!snapshot?.chartChecked && !balance)) {
    note = '해당 분기의 공식 재무를 아직 조회하지 않았습니다.';
  } else if (!balance) {
    note = '공식 재무 차트에서 해당 분기의 재무를 확인할 수 없습니다.';
  }

  return (
    <section className="official-reit-financials" aria-label="공식 분기 재무">
      <header>
        <div>
          <h4>공식 분기 재무</h4>
          <p>{record.reitsNm}</p>
        </div>
        <a className="text-button" href={source} target="_blank" rel="noreferrer">
          리츠정보시스템 재무 출처 <ExternalLink size={13}/>
        </a>
      </header>
      {period && <p>{period}{balance && <> · 재무 기준일 <time dateTime={balance.asof}>{balance.asof}</time></>}</p>}
      {note && <p role="status">{note}</p>}
      {balance && <dl>
        {fields.map(([field, label]) => {
          const amount = balanceAmount(balance[field]);
          return <div key={field}><dt>{label} (원)</dt><dd>{amount === null ? '미확인' : amount.toLocaleString('ko-KR')}</dd></div>;
        })}
      </dl>}
    </section>
  );
}
