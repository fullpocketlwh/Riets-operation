import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildAmcPortfolio} from '../src/amcPortfolio.js';

const readEvidence = name => JSON.parse(readFileSync(new URL(`./evidence/${name}.json`, import.meta.url)));
const catalog = readEvidence('public-catalog');
const quarter = readEvidence('quarterly-financials');
const amcList = catalog.lists.find(list => list.kind === 'amc');
const reitList = catalog.lists.find(list => list.kind === 'reits');
for (const list of [amcList, reitList]) {
  assert.ok(list.complete, `${list.kind}: 불완전한 공개 목록`);
  assert.equal(list.records.length, list.total);
}
const amcs = amcList.records;
const reits = reitList.records;
assert.equal(new Set(amcs.map(amc => amc.mberNo)).size, amcs.length);
assert.equal(new Set(amcs.map(amc => amc.mberNm)).size, amcs.length, '공시 목록에 중복 운용사명이 있음');
assert.equal(new Set(reits.map(reit => reit.reitsNo)).size, reits.length);
assert.deepEqual(new Set(Object.keys(quarter.records)), new Set(reits.map(reit => String(reit.reitsNo))));

const dashboard = buildAmcPortfolio(amcs, reits, quarter);
const displayed = new Map(dashboard.portfolios.map(amc => [amc.mberNo, amc]));
assert.equal(displayed.size, amcs.length);
const amcNames = new Set(amcs.map(amc => amc.mberNm));
const selfManaged = reits.filter(reit => reit.reitsTyNm === '자기관리리츠');
const delegated = reits.filter(reit => reit.reitsTyNm !== '자기관리리츠');
const unmatched = delegated.filter(reit => !amcNames.has(reit.mberNm));
assert.equal(unmatched.length, 0, '공시 명칭으로 직접 연결되지 않는 리츠가 있음');
assert.equal(dashboard.selfManaged, selfManaged.length);
assert.equal(dashboard.unmatched, unmatched.length);

// Compare by exact names in the two official catalogs, independent of the dashboard's name normalization.
const start = Date.parse(quarter.start);
const end = Date.parse(quarter.end);
const results = amcs.map(amc => {
  const managed = delegated.filter(reit => reit.mberNm === amc.mberNm);
  const assets = new Map();
  let noData = 0;
  let failed = 0;
  let unchecked = 0;
  for (const reit of managed) {
    const record = quarter.records[reit.reitsNo];
    const date = Date.parse(record.asof);
    const inQuarter = date >= start && date <= end;
    const amount = typeof record.assetsSum === 'string' && /^\d+$/.test(record.assetsSum)
      ? BigInt(record.assetsSum) : null;
    if (inQuarter && amount !== null) assets.set(reit.reitsNo, amount);
    else if (record.queryFailed) failed += 1;
    else if (record.chartChecked) noData += 1;
    else unchecked += 1;
  }

  const total = assets.size ? [...assets.values()].reduce((sum, amount) => sum + amount, 0n) : null;
  const actual = displayed.get(amc.mberNo);
  const actualAssets = new Map(actual.reits.map(reit => [reit.reitsNo, reit.assets]));
  const matches = managed.length === actual.reits.length &&
    managed.every(reit => actualAssets.get(reit.reitsNo) === (assets.get(reit.reitsNo) ?? null)) &&
    actual.covered === assets.size && actual.totalAssets === total;
  return {name: amc.mberNm, managed: managed.length, covered: assets.size, noData, failed, unchecked, total, matches};
});

const sum = key => results.reduce((total, row) => total + row[key], 0);
const matched = results.filter(row => row.matches).length;
const korean = new Intl.NumberFormat('ko-KR');
const formatWon = value => value === null ? '—' : korean.format(value);
const table = [...results].sort((a, b) => b.managed - a.managed || a.name.localeCompare(b.name, 'ko'));
const [year, month] = quarter.end.split('-');
console.log([
  `# ${year}년 ${Math.ceil(Number(month) / 3)}분기 AMC 집계 전수 대조`,
  '',
  `- 재무 기준일 범위: ${quarter.start} ~ ${quarter.end}`,
  `- 보관 자료: [공식 리츠·AMC 목록](../../research/evidence/public-catalog.json) · [공식 분기 재무 스냅샷](../../research/evidence/quarterly-financials.json)`,
  `- 운용사 ${matched}/${amcs.length}곳의 소속 리츠, 자산 확인 건수, 원 단위 자산 합계가 대시보드 집계와 일치했습니다.`,
  `- 전체 리츠 ${reits.length}개 중 자기관리리츠 ${selfManaged.length}개를 제외했습니다. AMC 소속 리츠 ${sum('managed')}개 중 자산 확인 ${sum('covered')}개, 해당 분기 자산 없음 ${sum('noData')}개, 조회 실패 ${sum('failed')}개, 미조회 ${sum('unchecked')}개입니다.`,
  '',
  '공식 목록의 운용사명을 정확히 일치시켜 소속 리츠를 연결하고, 분기 안에 있는 자산총계를 원 단위 정수로 다시 합산했습니다. 자료 없음은 보관된 공식 재무 차트에 해당 분기 자산총계가 없다는 뜻입니다. 공시 PDF 개별 수치와 대조하는 검증은 별도 범위입니다.',
  '',
  '| 운용사 | 운용 리츠 | 자산 확인 | 자료 없음 | 조회 실패 | 미조회 | 확인 자산 합계 (원) | 대조 |',
  '|---|---:|---:|---:|---:|---:|---:|---|',
  ...table.map(row => `| ${row.name.replaceAll('|', '\\|')} | ${row.managed} | ${row.covered} | ${row.noData} | ${row.failed} | ${row.unchecked} | ${formatWon(row.total)} | ${row.matches ? '일치' : '불일치'} |`),
  '',
  '재실행: `node research/audit-amc-quarter.mjs`',
].join('\n'));
assert.equal(matched, amcs.length, '대시보드 집계와 독립 재계산 불일치');
