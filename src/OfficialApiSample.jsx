import React from 'react';
import {ExternalLink} from 'lucide-react';

const columns = {
  getReitsCmpnyList: [
    ['reitsNo', '리츠 번호', 'num'], ['reitsNm', '리츠명'], ['amcNm', '운용사'],
    ['reitsTyNm', '유형'], ['assetsTotalAmount', '자산총계 (억원)', 'num'], ['ratio', '배당수익률 (%)', 'num'],
  ],
  getAmcCmpnyList: [
    ['amcNo', 'AMC 번호', 'num'], ['amcNm', '회사명'], ['confmCodeNm', '인가 구분'],
    ['confmDe', '인가일'], ['caplAmount', '자본금 (원)', 'num'],
  ],
};

const docs = {
  getReitsCmpnyList: 'https://www.data.go.kr/data/15139797/openapi.do#/',
  getAmcCmpnyList: 'https://www.data.go.kr/data/15139942/openapi.do#/',
};

export default function OfficialApiSample({report}) {
  if (!report) return null;
  const checkedAt = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul', dateStyle: 'medium', timeStyle: 'short',
  }).format(new Date(report.checked_at));

  return (
    <section className="panel actual-data-panel" aria-labelledby="api-sample-title">
      <div className="section-heading">
        <div>
          <h2 id="api-sample-title">공공데이터포털 API</h2>
          <p>최근 표본 조회 {checkedAt} · 서비스별 첫 페이지 {report.rows_per_service}건 요청</p>
        </div>
      </div>
      {report.services.map(service => {
        const fields = columns[service.operation];
        const success = service.status === 'VERIFIED';
        return (
          <article key={service.operation}>
            <div className="source-item">
              <div className="source-description">
                <h3>{service.name}
                  <span className={`research-status ${success ? 'verified' : 'failed'}`}>
                    {success ? '응답 확인' : '요청 실패'}
                  </span>
                </h3>
                <p>{success
                  ? `${service.records.length}건 조회`
                  : service.result_code === '10'
                    ? '제공기관이 요청 파라미터 오류를 반환했습니다.'
                    : service.error_code === 'MISSING_DATA_GO_KR_SERVICE_KEY'
                      ? '서버에 서비스키를 연결해야 합니다.'
                      : 'API 응답을 확인하지 못했습니다.'}
                </p>
                <small>{[
                  service.http_status && `HTTP ${service.http_status}`,
                  service.result_code && `제공기관 코드 ${service.result_code}`,
                ].filter(Boolean).join(' · ')}</small>
              </div>
              <a href={docs[service.operation]} target="_blank" rel="noreferrer">
                공식 명세 <ExternalLink size={13}/>
              </a>
            </div>
            {success && service.records.length > 0 &&
              <div className="table-wrap">
                <table>
                  <thead><tr>{fields.map(([key, label, className]) => <th key={key} className={className}>{label}</th>)}</tr></thead>
                  <tbody>{service.records.map(record => (
                    <tr key={record[fields[0][0]]}>
                      {fields.map(([key, , className]) => <td key={key} className={className}>{record[key] ?? '미확인'}</td>)}
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            }
          </article>
        );
      })}
    </section>
  );
}
