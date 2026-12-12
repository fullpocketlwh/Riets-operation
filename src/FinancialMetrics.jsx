import React from 'react';
import {balanceAmount} from './amcPortfolio.js';

const hundredMillionWon = new Intl.NumberFormat('ko-KR', {maximumFractionDigits: 2});

export default function FinancialMetrics({items}) {
  return <dl className="financial-metrics">
    {items.map(([label, value]) => {
      const amount = balanceAmount(value);
      return <div key={label}>
        <dt>{label}</dt>
        <dd>{amount === null ? '미확인' : <>
          {hundredMillionWon.format(Number(amount) / 100_000_000)} <small>억 원</small>
          <span>{amount.toLocaleString('ko-KR')}원</span>
        </>}</dd>
      </div>;
    })}
  </dl>;
}
