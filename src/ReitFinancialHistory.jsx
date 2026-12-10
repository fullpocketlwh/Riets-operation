import React, {useEffect, useState} from 'react';
import {ExternalLink} from 'lucide-react';
import {balanceAmount} from './amcPortfolio.js';
import {officialReitUrl} from './domain.js';

const fields = [['assetsSum', '자산총계'], ['debtSum', '부채총계'], ['caplSum', '자본총계']];
const hundredMillion = new Intl.NumberFormat('ko-KR', {maximumFractionDigits: 2});
const format = amount => amount === null ? '미확인' : amount.toLocaleString('ko-KR');

export default function ReitFinancialHistory({record}) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [metric, setMetric] = useState(fields[0][0]);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/research/reits/${record.reitsNo}/financial-history`, {signal: controller.signal})
      .then(response => {
        if (!response.ok) throw new Error('Financial history unavailable');
        return response.json();
      })
      .then(data => {if (!controller.signal.aborted) setRows(data.records);})
      .catch(() => {if (!controller.signal.aborted) setError(true);});
    return () => controller.abort();
  }, [record.reitsNo, attempt]);

  const values = (rows ?? []).map(row => balanceAmount(row[metric]));
  const lower = values.reduce((lowest, amount) => amount !== null && amount < lowest ? amount : lowest, 0n);
  const upper = values.reduce((highest, amount) => amount !== null && amount > highest ? amount : highest, 0n);
  const range = Number(upper - lower);
  const zero = range ? Number(-lower) / range * 100 : 0;

  return <section className="official-reit-financials reit-history" aria-label="공시 재무 흐름">
    <header><div><h4>공시 재무 흐름</h4><p>리츠정보시스템 재무 차트에 공개된 최근 보고 기준일, 최대 6건</p></div>
      <a className="text-button" href={officialReitUrl({reitsNo: record.reitsNo, businessReport: record.bsnsReprtAt === 'Y'})}
        target="_blank" rel="noreferrer">공식 재무 차트 <ExternalLink size={13}/></a>
    </header>
    {error ? <div role="status">재무 시계열을 불러오지 못했습니다.{' '}
      <button type="button" className="secondary" onClick={() => {setError(false); setAttempt(attempt + 1);}}>다시 조회</button>
    </div> : rows === null ? <p role="status">재무 시계열을 불러오는 중입니다.</p>
      : !rows.length ? <p role="status">공식 재무 차트에 공개된 재무 이력이 없습니다.</p> : <>
        <div className="reit-history-controls" aria-label="그래프 지표">
          {fields.map(([key, label]) => <button className="secondary" type="button" key={key}
            aria-pressed={key === metric} onClick={() => setMetric(key)}>{label}</button>)}
          <span>억 원</span>
        </div>
        <ol className="reit-history-chart">
          {rows.map((row, index) => {
            const amount = values[index];
            const width = amount === null || !range ? 0 : Math.abs(Number(amount)) / range * 100;
            return <li key={row.asof}>
              <time dateTime={row.asof}>{row.asof}</time>
              <span className="reit-history-track" aria-hidden="true">
                <i style={{left: `${amount < 0n ? zero - width : zero}%`, width: `${width}%`}}/>
              </span>
              <strong>{amount === null ? '미확인' : hundredMillion.format(Number(amount) / 100_000_000)}</strong>
            </li>;
          })}
        </ol>
        <div className="table-wrap"><table aria-label="기준일별 자산·부채·자본 (원)">
          <thead><tr><th scope="col">재무 기준일</th>{fields.map(([key, label]) => <th key={key} scope="col">{label} (원)</th>)}</tr></thead>
          <tbody>{[...rows].reverse().map(row => <tr key={row.asof}>
            <th scope="row">{row.asof}</th>{fields.map(([key]) => <td key={key}>{format(balanceAmount(row[key]))}</td>)}
          </tr>)}</tbody>
        </table></div>
      </>}
  </section>;
}
