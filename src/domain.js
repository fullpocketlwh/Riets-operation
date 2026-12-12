export const reits = [
  {id:'goyang', reitsNo:1193, short:'계룡케이비고양제7호', name:'주식회사 계룡케이비고양제7호위탁관리부동산투자회사', color:'green', type:'위탁관리리츠'},
  {id:'homaesil', reitsNo:141, short:'힐스테이트호매실뉴스테이', name:'주식회사 힐스테이트호매실뉴스테이위탁관리부동산투자회사', color:'blue', type:'위탁관리리츠'},
  {id:'retail', reitsNo:697, short:'케이비용인아산리테일', name:'주식회사 케이비용인아산리테일위탁관리부동산투자회사', color:'orange', type:'위탁관리리츠'},
];

export function managedReits(state) {
  return [...reits, ...(state.addedReits ?? [])];
}

export function addManagedReit(state, record) {
  const {reitsNo, reitsNm, reitsTyNm, bsnsReprtAt} = record;
  if (!Number.isSafeInteger(reitsNo) || reitsNo < 1 || typeof reitsNm !== 'string' || !reitsNm.trim()) {
    throw new Error('공식 리츠 번호와 회사명을 확인할 수 없습니다.');
  }
  if (managedReits(state).some(reit => reit.reitsNo === reitsNo)) return state;
  const short = reitsNm.trim().replace(/^(?:주식회사|\(주\)|㈜)\s*/, '')
    .replace(/(?:위탁관리|기업구조조정|자기관리)?부동산투자회사\s*$/, '').trim() || reitsNm;
  return {...state, addedReits: [...(state.addedReits ?? []), {
    id:`official-${reitsNo}`, reitsNo, name:reitsNm, short, color:'green',
    type:reitsTyNm, businessReport:bsnsReprtAt === 'Y',
  }]};
}

export function officialReitUrl(reit) {
  return `https://reits.molit.go.kr/pub/reits/prmpc/prmpcOperSearchTab?pmn=31&no=${reit.reitsNo}&type=${reit.businessReport ? 'Y' : 'N'}`;
}
export const FINANCIAL_REFERENCE_NOTE = '참고용 정보입니다. 최종 확인은 공시 원문에서 하세요.';
export const DEADLINE_REFERENCE_NOTE = '마감일은 참고용입니다. 최종 기한은 고지서와 공시 의무 원문에서 확인하세요.';
export const categories = ['투자보고서','자금집행','부가세','재산세','교통유발부담금','기타'];
export const cycles = {'once':'반복 없음','monthly':'매월','quarterly':'3개월마다','semiannual':'6개월마다','yearly':'매년'};
export const defaultSettings = {email:'', weekly:true, weekday:'1', hour:'09:00', offsets:[7,3,1,0], events:true};
export const initialState = () => ({version:1,tasks:[],records:[],settings:{...defaultSettings},history:[]});
export function dateKey(date = new Date()) { return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(date); }
export function dayDiff(due, today = dateKey()) {return Math.round((Date.parse(due+'T00:00:00Z')-Date.parse(today+'T00:00:00Z'))/86400000);}
export function dday(due,today) { const n=dayDiff(due,today); return n<0?`${-n}일 초과`:n===0?'D-day':`D-${n}`; }
export function nextDue(due,cycle,anchorDay=Number(due.slice(8))) {
  const months={monthly:1,quarterly:3,semiannual:6,yearly:12}[cycle];
  if(!months)return null;
  const [y,m]=due.split('-').map(Number); const d=new Date(Date.UTC(y,m-1+months,1));
  const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();
  d.setUTCDate(Math.min(anchorDay,last)); return d.toISOString().slice(0,10);
}
export function completeTask(state,id,now=new Date().toISOString()) {
  const task=state.tasks.find(t=>t.id===id); if(!task||task.done)return state;
  const next=nextDue(task.due,task.cycle,task.anchorDay);
  return {...state,tasks:[...state.tasks.map(t=>t.id===id?{...t,done:true,completedAt:now}:t),...(next?[{...task,id:crypto.randomUUID(),due:next,done:false,completedAt:undefined}]:[])],history:[{id:crypto.randomUUID(),text:`${task.title} 완료${next?' · 다음 일정 생성':''}`,at:now},...state.history].slice(0,100)};
}
export function digest(tasks,today=dateKey()) { return tasks.filter(t=>!t.done&&dayDiff(t.due,today)<=28).sort((a,b)=>a.due.localeCompare(b.due)); }
export function validUrl(value) {try {return ['https:','http:'].includes(new URL(value).protocol);}catch{return false;}}
export function loadState(storage) { const raw=storage.getItem('reit-workspace-v1'); if(!raw)return initialState(); const s=JSON.parse(raw); if(s.version!==1||!Array.isArray(s.tasks)||!Array.isArray(s.records)||!Array.isArray(s.history)||!s.settings)throw new Error('저장 데이터 형식을 확인할 수 없습니다.'); return s; }
