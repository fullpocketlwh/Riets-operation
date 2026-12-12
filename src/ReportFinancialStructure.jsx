import {FINANCIAL_REFERENCE_NOTE} from './domain.js';
import React from 'react';
import {ExternalLink} from 'lucide-react';
import {balanceAmount} from './amcPortfolio.js';
import FinancialMetrics from './FinancialMetrics.jsx';
import {FilingDate} from './ReitFinancialHistory.jsx';
import ExcelDownload, {excelNumber} from './ExcelDownload.jsx';

const cleanAccount = value => value.replace(/^(?:[0-9]+[.)]|[ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩ]+\.)\s*/, '').replace(/\s/g, '');
const formatAmount = value => balanceAmount(value)?.toLocaleString('ko-KR') ?? '미확인';
const formatRate = value => value == null || String(value).trim() === '' ? '미확인' : `${value}%`;
const balanceLabels = ['유동자산', '비유동자산', '현금및현금성자산', '유동부채', '비유동부채',
  '단기차입금', '유동성장기차입금', '자본금', '자본잉여금', '이익잉여금(결손금)'];
const incomeLabels = ['영업수익', '영업이익', '이자비용', '당기순이익(손실)'];

export function reportQuarterIncome(sample, reitNumber) {
  const doc = sample?.document;
  if (!doc || String(doc.source_listing_company_number) !== String(reitNumber)) return null;
  const statement = sample.structured?.financial_statements?.find(item => item.type === 'income_statement' && item.unit === 'KRW' &&
    item.date_context?.[0]?.replaceAll('.', '-') === doc.period_start &&
    item.date_context?.[1]?.replaceAll('.', '-') === doc.period_end &&
    item.raw_headers?.[2]?.[1] === '최근3개월');
  if (!statement) return null;
  const income = incomeLabels.flatMap(name => {
    const account = statement.accounts.find(item => cleanAccount(item.original_account) === name);
    const value = account?.cells.find(cell => cell.column_index === 1)?.value;
    return value === undefined ? [] : [{name, value, page: statement.page}];
  });
  return {income, start: statement.recent_three_month_starts?.[0] ?? doc.period_start, end: doc.period_end,
    publishedAt: doc.disclosure_date, url: doc.disclosure_url || doc.source_page};
}

function AccountTable({label, accounts, source}) {
  if (!accounts.length) return null;
  return <div className="table-wrap"><table aria-label={label}>
    <thead><tr><th scope="col">계정</th><th scope="col" className="num">금액 (원)</th><th scope="col">출처</th></tr></thead>
    <tbody>{accounts.map(({name, value, page}) => (
      <tr key={name}><th scope="row">{name}</th><td className="num">{formatAmount(value)}</td>
        <td><a className="text-button" href={source(page)} target="_blank" rel="noreferrer">{page}쪽 <ExternalLink size={12}/></a></td></tr>
    ))}</tbody>
  </table></div>;
}

export default function ReportFinancialStructure({record, sample, documents}) {
  const doc = sample?.document;
  const matches = String(doc?.source_listing_company_number) === String(record.reitsNo);
  const listing = `https://reits.molit.go.kr/pub/reits/pblntf/invtReprt/pblntfInvtReprtSearch?pmn=38&no=${record.reitsNo}`;
  const reportLink = matches ? doc.source_page : listing;

  if (!matches) return <section className="official-reit-financials" aria-label="투자보고서 재무구조">
    <header><h4>투자보고서 재무구조</h4>
      <a className="text-button" href={reportLink} target="_blank" rel="noreferrer">공식 투자보고서 목록 <ExternalLink size={13}/></a>
    </header>
    <p>이 리츠의 투자보고서에서 추출해 연결한 재무구조와 차입 조건이 아직 없습니다.</p>
  </section>;

  const pdf = `/api/research/documents/${doc.sha256}.pdf`;
  const pdfAvailable = documents?.some(document => document.sha256 === doc.sha256);
  const source = page => pdfAvailable ? `${pdf}#page=${page}` : reportLink;
  const {financial_facts, loans} = sample.structured;
  const currentFacts = financial_facts.filter(fact => fact.asof === doc.period_end && fact.unit === 'KRW');
  const balance = balanceLabels.flatMap(name => {
    const fact = currentFacts.find(item => cleanAccount(item.original_account) === name);
    return fact ? [{name, value: fact.value, page: fact.page}] : [];
  });
  const {income, start: incomeStart} = reportQuarterIncome(sample, record.reitsNo) ?? {income: []};
  const hasLoanTerms = loans.some(loan => loan.term_years);

  function exportReport() {
    return [
      {title: '투자보고서', headers: ['항목', '값'],
        rows: [['리츠명', record.reitsNm], ['보고 시작일', doc.period_start], ['보고 종료일', doc.period_end],
          ['공시일', doc.disclosure_date], ['공식 공시 원문', doc.disclosure_url], ['공식 투자보고서 목록', reportLink]]},
      ...[
        ['재무상태표', balance, doc.period_end],
        ['손익 최근 3개월', income, incomeStart + ' ~ ' + doc.period_end],
      ].filter(([, accounts]) => accounts.length).map(([title, accounts, period]) => ({
        title, headers: ['계정', '금액 (원)', '보고 기간·기준일', '원문 쪽'],
        rows: accounts.map(({name, value, page}) => [name, excelNumber(value), period, page]),
      })),
      ...(loans.length ? [{
        title: '차입 조건',
        headers: ['차입처', '보고액 (백만원)', '공시 금리 (%)', '공시 All-in 금리 (%)', '금리 조건', '대출 기간 (년)',
          '차입일', '만기일', '상환 구간', '담보제공자산', '담보 주석', '원문 쪽', '차입 주석 쪽', '담보 주석 쪽'],
        rows: loans.map(loan => [loan.lender, excelNumber(loan.reported_balance), excelNumber(loan.rate_percent),
          excelNumber(loan.all_in_rate_percent), [loan.rate_condition_raw, loan.rate_note].filter(Boolean).join(' · '),
          excelNumber(loan.term_years), loan.borrowed_at, loan.matures_at, loan.maturity_window,
          loan.collateral_raw, loan.collateral_note, loan.page, loan.notes_page, loan.collateral_note_page]),
      }] : []),
    ];
  }

  return <section className="official-reit-financials report-financial-structure" aria-label="투자보고서 재무구조">
    <header><div><h4>투자보고서 재무구조</h4><p>보고기간 {doc.period_start} ~ {doc.period_end}</p>
      {doc.disclosure_date && <p>공시일 <FilingDate row={{publishedAt: doc.disclosure_date, noticeUrl: doc.disclosure_url}}/></p>}
    </div>
      <div className="table-export">
        <ExcelDownload name={'투자보고서-재무차입-' + record.reitsNo + '-' + doc.period_end}
          label="보고서 수치 엑셀 다운로드" sheets={exportReport}/>
        <a className="text-button" href={pdfAvailable ? pdf : reportLink} target="_blank" rel="noreferrer">
        {pdfAvailable ? '원본 투자보고서 PDF' : '공식 투자보고서 목록'} <ExternalLink size={13}/>
        </a>
      </div>
    </header>
    <p className="reference-note">{FINANCIAL_REFERENCE_NOTE}</p>
    {income.length > 0 && <><h5>손익 · 최근 3개월</h5><p>{incomeStart} ~ {doc.period_end}</p>
      <FinancialMetrics items={income.map(({name, value}) => [name, value])}/>
    </>}
    <details className="report-detail-toggle">
      <summary>세부 계정 보기</summary>
      <div className="report-detail-content">
        <h5>주요 재무상태표 계정</h5>
        <AccountTable label="주요 재무상태표 계정" accounts={balance} source={source}/>
        {income.length > 0 && <><h5>손익 · 최근 3개월</h5><AccountTable label="최근 3개월 손익" accounts={income} source={source}/></>}
        <p>해당 투자보고서에서 추출한 항목입니다. 연결·별도 재무제표 구분은 추가 확인이 필요합니다.</p>
      </div>
    </details>
    {loans.length > 0 && <details className="report-detail-toggle">
      <summary>차입 조건 보기 · {loans.length}건</summary>
      <div className="report-detail-content">
        <div className="table-wrap" tabIndex={0} role="region" aria-label="차입 조건 표">
          <table className="report-loans" aria-label="차입처별 금융조건">
            <thead><tr><th scope="col">차입처</th><th scope="col" className="num">보고액 (백만원)</th>
              <th scope="col" className="num">공시 금리</th><th scope="col" className="num">공시 All-in 금리</th><th scope="col">금리 조건 원문</th>
              {hasLoanTerms && <th scope="col" className="num">대출 기간</th>}
              <th scope="col">차입일</th><th scope="col">{hasLoanTerms ? '만기일·상환 구간' : '만기일'}</th><th scope="col">담보제공자산</th><th scope="col">출처</th></tr></thead>
            <tbody>{loans.map(loan => (
              <tr key={`${loan.page}-${loan.table_index}-${loan.row_index}`}>
                <th scope="row">{loan.lender}</th>
                <td className="num">{loan.reported_unit === 'KRW_million' ? formatAmount(loan.reported_balance) : '미확인'}</td>
                <td className="num">{formatRate(loan.rate_percent)}</td><td className="num">{formatRate(loan.all_in_rate_percent)}</td>
                <td className="report-loan-condition">{loan.rate_condition_raw || '미확인'}
                  {loan.rate_note && <><br/><a href={source(loan.notes_page)} target="_blank" rel="noreferrer">{loan.rate_note}</a></>}
                </td>
                {hasLoanTerms && <td className="num">{loan.term_years ? loan.term_years + '년' : '미확인'}</td>}
                <td>{loan.borrowed_at || '미확인'}</td>
                <td>{loan.matures_at || (loan.maturity_window
                  ? <a href={source(loan.notes_page)} target="_blank" rel="noreferrer">{loan.maturity_window}</a>
                  : '미확인')}</td>
                <td className="public-content">{loan.collateral_raw || '미확인'}
                  {loan.collateral_note && <><br/><a href={source(loan.collateral_note_page)} target="_blank" rel="noreferrer">주석 · {loan.collateral_note}</a></>}
                </td>
                <td><a className="text-button" href={source(loan.page)} target="_blank" rel="noreferrer">{loan.page}쪽 <ExternalLink size={12}/></a></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        {hasLoanTerms && <p>상환 구간은 보고 기준일로부터의 범위입니다. 정확한 만기일은 보고서에서 확인되지 않았습니다.</p>}
        <p>금리와 All-in 금리는 보고서 표의 공시값입니다. 별도로 약정된 수수료와 실제 총 금융비용은 추가 확인이 필요합니다.</p>
      </div>
    </details>}
  </section>;
}
