import React,{useEffect,useState} from 'react';
import OfficialApiSample from './OfficialApiSample.jsx';
import MarketRates from './MarketRates.jsx';
import MarketReits from './MarketReits.jsx';
import {Database,ExternalLink,RefreshCw,FileText,ShieldCheck,AlertCircle,CheckCircle2,ArrowDownToLine} from 'lucide-react';
const labels={VERIFIED:'확인 완료',PARTIAL:'일부 확인',UNVERIFIED:'미검증',FAILED:'요청 실패'};
const errors={NETWORK_DENIED:'환경의 외부 접속 정책에서 차단됐습니다.',HTTP_DENIED:'제공기관이 접근을 거부했습니다.',TLS_VERIFICATION_FAILED:'인증서 검증에 실패했습니다. 검증을 끄지 않고 확인이 필요합니다.',TIMEOUT:'응답 대기 시간이 초과됐습니다.',PROXY_CONNECTION_FAILED:'네트워크 프록시에 연결할 수 없습니다.',RATE_LIMITED:'제공기관의 호출 제한에 도달했습니다.'};
const eventTypes={ASSET_ACQUISITION:'자산 취득',ASSET_DISPOSAL:'자산 처분',LOAN_NEW:'신규 차입',LOAN_REFINANCE:'차입 재조달',CAPITAL_INCREASE:'증자',CAPITAL_DECREASE:'감자',DIVIDEND:'배당',CONTRACT_CHANGE:'계약 변경',AMC_CHANGE:'AMC 변경',ARTICLES_AMENDMENT:'정관 변경',OFFICER_CHANGE:'임원 변경',OTHER:'기타'};
const eventStages={RESOLVED:'결의됨',EXECUTED:'실행 확인',CANCELLED:'취소',UNCONFIRMED:'결의 여부 미확인'};
function eventStatus(event){
 if(!event) return '이벤트 구조화 전 · 거래 실행 여부 미확인';
 return [eventTypes[event.event_type],eventStages[event.stage],event.stage==='EXECUTED'?`실행일 ${event.executed_on}`:'실행 여부 미확인',
  ...(event.verification_status==='RAW'?['공식 상세 응답 기준 · 의사록 원문 미대조']:[])].join(' · ');
}
export default function Research({managed}){
 const [resultTab,setResultTab]=useState('investment_reports');
 const [startingQuarterly,setStartingQuarterly]=useState(false),[quarterlyError,setQuarterlyError]=useState('');
 const [startingDart,setStartingDart]=useState(false),[dartError,setDartError]=useState('');
 const [data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[tab,setTab]=useState('reports');
 async function refresh(){try{const r=await fetch('/api/research/status',{cache:'no-store'});if(!r.ok||!r.headers.get('content-type')?.includes('application/json'))throw Error('수집 서버가 연결되지 않았습니다.');const s=await r.json();setData(s);setError('');setBusy(s.job?.running||false);}catch(e){setError('수집 서버가 연결되지 않았습니다. 현재 화면에서는 실제 수집 결과를 불러올 수 없습니다.');}}
 useEffect(()=>{refresh();const t=setInterval(refresh,4000);return()=>clearInterval(t);},[]);
 async function probe(){setBusy(true);try{const r=await fetch('/api/research/probe',{method:'POST',headers:{'Content-Type':'application/json','X-REIT-Action':'probe'},body:'{}'});if(!r.ok)throw Error(r.status===429?'확인을 다시 실행하려면 1분 기다려 주세요.':'접속 확인 작업을 시작하지 못했습니다.');await refresh();}catch(e){setError(e.message);setBusy(false);}}
 async function syncQuarterly(recheck){
  setStartingQuarterly(true);setQuarterlyError('');
  try{
   const action=recheck?'quarterly-refresh':'quarterly-sync';
   const response=await fetch(`/api/research/${action}`,{method:'POST',headers:{'X-REIT-Action':action}});
   if(!response.ok)throw Error(response.status===409?'진행 중인 조회가 끝난 뒤 다시 실행해 주세요.':'분기 재무 조회를 시작하지 못했습니다.');
   await refresh();
  }catch(e){setQuarterlyError(e.message);}finally{setStartingQuarterly(false);}
 }
 async function syncDartAssets(){
  setStartingDart(true);setDartError('');
  try {
   const response=await fetch('/api/research/dart-assets',{method:'POST',headers:{'X-REIT-Action':'dart-assets'}});
   if(!response.ok) {
    const result=await response.json();
    if(result.error==='DART_KEY_MISSING') throw Error('OpenDART API 키를 환경에 설정해 주세요.');
    throw Error(response.status===409?'진행 중인 조회가 끝난 뒤 다시 실행해 주세요.':'OpenDART 조회를 시작하지 못했습니다.');
   }
   await refresh();
  } catch(e){setDartError(e.message);} finally{setStartingDart(false);}
 }
 const quarterly=data?.quarterly_financials;
 const quarterlyRunning=startingQuarterly||data?.quarterly_job?.running;
 const quarterlyPending=quarterly && (data?.public_catalog?.lists.find(list=>list.kind==='reits')?.records ?? [])
  .some(reit=>{const row=quarterly.records[reit.reitsNo];return !row || row.queryFailed || !(row.chartChecked || row.asof);});
 const events=Object.fromEntries((data?.disclosure_events||[]).map(event=>[event.event_id,event]));
 const sources=data?.sources||[], failed=sources.filter(s=>s.status==='FAILED').length,verified=sources.filter(s=>s.status==='VERIFIED').length;
 const groups={reports:['investment_reports','amc_reports','investment_report_dataset'],disclosures:['disclosures'],apis:['reits_api_docs','amc_api_docs','dart_home','reits_home']};
 return <div className="research-page">
 {error&&<div className="error-banner" role="alert">{error}</div>}
 <MarketReits managed={managed} investmentReports={data?.investment_reports ?? {697: data?.retail_sample}} documents={data?.documents} catalog={data?.public_catalog} financials={data?.quarterly_financials} publishedBalances={data?.published_balances}
  dartAssets={data?.dart_assets && {...data.dart_assets,running:startingDart||data.dart_assets.running,requestError:dartError}}
  onDartSync={syncDartAssets}/>
 <MarketRates rates={data?.market_rates}/>
 <details className="panel research-diagnostics">
 <summary>데이터 출처와 수집 점검</summary>
 <div className="research-diagnostics-body"><div className="summary-grid"><div className="summary-card"><div>공식 자료 확인<FileText size={18}/></div><strong>{verified}<em>/ {sources.length||'—'}</em></strong><small>웹페이지 접속 성공 · 데이터 수집 성공과 구분</small></div><div className="summary-card"><div>확보한 원본 보고서<ArrowDownToLine size={18}/></div><strong>{data?.real_documents_downloaded??'—'}<em>개</em></strong><small>실제 다운로드 결과</small></div><div className="summary-card"><div>분석한 실제 문서<CheckCircle2 size={18}/></div><strong>{data?.real_documents_parsed??'—'}<em>개</em></strong><small>테스트용 문서는 집계하지 않습니다</small></div><div className="summary-card"><div>확인이 필요한 출처<AlertCircle size={18}/></div><strong>{data?failed:'—'}<em>곳</em></strong><small>{failed?'접속 실패 사유를 아래에서 확인하세요':'출처별 수집 상태'}</small></div></div>
 {data&&<p><button type="button" className="secondary" disabled={quarterlyRunning} onClick={()=>syncQuarterly(Boolean(quarterly && !quarterlyPending))}>
  {quarterlyRunning?'리츠 목록의 분기 재무 갱신 중…':quarterlyPending?'리츠 목록의 미조회·실패 분기 재무 이어서 조회':'리츠 목록의 분기 재무 갱신'}
 </button></p>}
 {(quarterlyError||data?.quarterly_job?.last_error)&&<p role="status">{quarterlyError||'리츠 목록의 분기 재무 갱신이 중단됐습니다.'}</p>}
 <OfficialApiSample report={data?.official_api_sample}/>
 {data?.public_snapshot&&<section className="panel actual-data-panel"><div className="section-heading"><div><h2>실제로 조회한 공개자료</h2><p>공식 공개 웹 요청으로 조회한 표본입니다. API 키를 이용한 전체 수집 결과와 구분합니다.</p></div><span className="tag">공개 웹 · 실제 응답</span></div><div className="research-tabs">{[['investment_reports','투자보고서'],['amc_reports','AMC 영업보고서'],['disclosures','수시공시'],['events','안건별 기록']].map(([id,title])=><button key={id} className={resultTab===id?'selected':''} onClick={()=>setResultTab(id)}>{title} <b>{data.public_snapshot[id]?.length||0}</b></button>)}</div><div className="table-wrap"><table><thead><tr><th>회사명</th><th>{resultTab==='events'?'안건 내용':resultTab==='disclosures'?'공시 내용':'회기 · 분기'}</th><th className={resultTab==='investment_reports'||resultTab==='amc_reports'? 'num' : undefined}>{resultTab==='events'?'원문 결의 결과':resultTab==='disclosures'?'공시일':'검색년도'}</th><th>출처</th></tr></thead><tbody>{(data.public_snapshot[resultTab]||[]).map((r,i)=><tr key={i}><td><strong>{r.company}</strong></td><td className="public-content">{resultTab==='events'?r.agenda_title:resultTab==='disclosures'?r.title:`${r.period||'미확인'} · ${r.quarter||'미확인'}`}{resultTab==='events'&&<small>공시 #{r.disclosure_number} · {eventStatus(events[`${r.disclosure_number}-${r.source_item_index}`])}</small>}</td><td className={resultTab==='investment_reports'||resultTab==='amc_reports'? 'num' : undefined}>{resultTab==='events'?r.original_decision||'미확인':resultTab==='disclosures'?r.published_at:r.year}</td><td><a className="text-button" href={r.source_url} target="_blank" rel="noreferrer">원문 목록 <ExternalLink size={12}/></a></td></tr>)}</tbody></table></div><div className="source-explanation"><ShieldCheck size={17}/><p>{resultTab==='events'?'공식 상세 응답의 각 항목을 분리했습니다. 첨부 의사록은 내려받아 OCR을 수행했습니다. 원문 대사 범위는 표본에 한정하며, 결의 사실을 거래 실행·완료로 처리하지 않습니다.':'투자보고서는 케이비용인아산리테일 검색 결과 3건이며, AMC 보고서와 수시공시는 각각 첫 10건만 조회했습니다. 원본 PDF는 표본 3건을 확보했습니다. 전체 문서·모든 수치의 정확성 검증은 진행 중입니다.'}</p></div></section>}
 <section className="panel source-panel"><div className="section-heading"><div><h2>보고서 · 공시 자료실</h2><p>{data?.finished_at?`최근 확인 ${new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'medium',timeStyle:'short'}).format(new Date(data.finished_at))}`:'아직 확인 기록이 없습니다.'}</p></div><button className="secondary" disabled={busy||!data} onClick={probe}><RefreshCw size={15} className={busy?'spin':''}/>{busy?'공식 출처 확인 중…':'공식 출처 접속 확인'}</button></div><div className="research-tabs">{[['reports','투자·영업보고서'],['disclosures','수시공시'],['apis','리츠·AMC 데이터']].map(([id,title])=><button key={id} className={tab===id?'selected':''} onClick={()=>setTab(id)}>{title}</button>)}</div>
 <div className="source-list">{sources.filter(s=>groups[tab].includes(s.id)).map(s=><article className="source-item" key={s.id}><span className="source-icon"><FileText size={21}/></span><div className="source-description"><h3>{s.name}<span className={'research-status '+s.status.toLowerCase()}>{labels[s.status]}</span></h3><p>{s.status==='VERIFIED'?'공식 페이지 응답을 확인했습니다. 목록·다운로드와 추출 정확성은 별도 검증이 필요합니다.':s.status==='FAILED'?(errors[s.error_code]||'요청이 실패했습니다. 기술검증 기록을 확인해 주세요.'):'실제 응답을 아직 확인하지 못했습니다.'}</p><small>{s.error_code?`${s.error_code}${s.transport_status?' · 프록시 '+s.transport_status:''}`:s.http_status?'HTTP '+s.http_status:'검증 대기'}</small></div><a href={s.url} target="_blank" rel="noreferrer">공식 출처 <ExternalLink size={13}/></a></article>)}</div>
 {!sources.length&&<div className="empty"><Database size={30}/><h3>수집 결과를 기다리고 있습니다</h3><p>서버가 연결되면 실제 확인한 자료만 표시됩니다.</p></div>}
 <div className="source-explanation"><ShieldCheck size={18}/><p>현재 버튼은 요청서의 공개 페이지 8곳에 접속해 응답을 확인합니다. 보고서 전체 수집이나 재무 데이터 분석을 실행하는 버튼이 아닙니다. 수집하지 못한 자료는 생성하지 않습니다.</p></div></section>
 <section className="panel capability-panel"><div className="section-heading"><div><h2>실제 데이터 검증 현황</h2><p>페이지 접속, 파일 확보, 내용 추출을 각각 확인합니다. 일부 분석과 전체 검증 완료는 구분합니다.</p></div><a href="/api/research/status" target="_blank" rel="noreferrer" className="text-button">검증 기록 JSON <ExternalLink size={13}/></a></div>{(data?.capabilities||[]).map(c=><div className="capability" key={c.id}><span>{c.name}</span><span className={'research-status '+c.status.toLowerCase()}>{labels[c.status]}</span></div>)}<div className="research-next"><strong>연결된 투자보고서의 재무·차입금은 공시 데이터의 재무 탭에서 확인할 수 있습니다.</strong><p>원문 기준일, 회기, 단위와 정정 이력을 함께 보관하고, 확인되지 않은 수치는 ‘미확인’으로 남깁니다. API 명세와 실제 응답을 확인하기 전에는 데이터가 연결된 것으로 표시하지 않습니다.</p></div></section>
 </div></details>
 </div>;
}
