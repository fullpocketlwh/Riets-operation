import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildAmcPortfolio, validateAmcAum} from '../src/amcPortfolio.js';

test('AMC assets follow published company names and exclude unconfirmed amounts', () => {
  const companies = [
    {mberNo: '1', mberNm: '주식회사 가온자산운용'},
    {mberNo: '2', mberNm: '한빛신탁'},
    {mberNo: '3', mberNm: '주식회사 한빛신탁'},
  ];
  const reits = [
    {reitsNo: 1, mberNm: '가온자산운용㈜'},
    {reitsNo: 2, mberNm: '가온자산운용'},
    {reitsNo: 3, mberNm: '주식회사 가온자산운용', totAssets: '10'},
    {reitsNo: 4, mberNm: '한빛신탁'},
    {reitsNo: 5, mberNm: '한빛신탁(주)'},
    {reitsNo: 6, mberNm: '한빛신탁', reitsTyNm: '자기관리리츠'},
    {reitsNo: 7, mberNm: '주식회사 한빛신탁'},
  ];
  const financials = {start: '2026-07-01', end: '2026-09-30', records: {
    1: {asof: '2026-09-30', assetsSum: '126226017312'},
    2: {asof: '2026-06-30', assetsSum: '127757150472'},
    4: {asof: '2026-07-31', assetsSum: '30'},
    5: {asof: '2026-08-31', assetsSum: '50'},
    6: {asof: '2026-08-31', assetsSum: '100'},
    7: {asof: '2026-09-30', assetsSum: '0'},
  }};

  const {portfolios, selfManaged, unmatched} = buildAmcPortfolio(companies, reits, financials);
  assert.deepEqual(portfolios.map(row => [row.reits.length, row.covered, row.totalAssets]), [
    [3, 1, 126226017312n], [1, 1, 30n], [1, 1, 0n],
  ]);
  assert.equal(selfManaged, 1);
  assert.equal(unmatched, 1);
});

test('KB부동산신탁 합계는 공개 목록의 해당 분기 리츠 자산 합계와 일치한다', () => {
  const catalog = JSON.parse(readFileSync(new URL('../research/evidence/public-catalog.json', import.meta.url)));
  const financials = JSON.parse(readFileSync(new URL('../research/evidence/quarterly-financials.json', import.meta.url)));
  const reits = catalog.lists.find(list => list.kind === 'reits').records;
  const amcs = catalog.lists.find(list => list.kind === 'amc').records;
  const kb = amcs.find(amc => amc.mberNo === '144');
  const managed = reits.filter(reit => reit.mberNm === kb.mberNm);
  const published = managed.filter(reit => {
    const row = financials.records[reit.reitsNo];
    return row?.asof >= financials.start && row.asof <= financials.end && /^\d+$/.test(row.assetsSum);
  });
  const {portfolios} = buildAmcPortfolio(amcs, reits, financials);
  const portfolio = portfolios.find(amc => amc.mberNo === kb.mberNo);

  assert.ok(published.length > 1);
  assert.deepEqual(portfolio.reits.map(reit => reit.reitsNo), managed.map(reit => reit.reitsNo));
  assert.equal(portfolio.covered, published.length);
  assert.equal(portfolio.totalAssets, published.reduce((sum, reit) =>
    sum + BigInt(financials.records[reit.reitsNo].assetsSum), 0n));
});

const sourceUrl = 'https://reits.molit.go.kr/';
const validationAmcs = [{mberNo: '1', mberNm: '가온'}, {mberNo: '2', mberNm: '한빛'}];
const validationReits = [
  {reitsNo: 1, mberNo: '1', mberNm: '한빛'},
  {reitsNo: 2, mberNm: '가온'},
  {reitsNo: 3, mberNm: '가온'},
  {reitsNo: 4, mberNm: '가온'},
  {reitsNo: 5, mberNo: '1', mberNm: '가온', reitsTyNm: '자기관리리츠'},
  {reitsNo: 6, mberNo: '999', mberNm: '가온'},
  {reitsNo: 7, mberNo: '1', mberNm: '가온'},
];
const validationQuarter = {
  start: '2026-07-01', end: '2026-09-30', records: {
    1: {asof: '2026-08-31', assetsSum: '9007199254740993', fs_scope: 'CONSOLIDATED'},
    2: {asof: '2026-09-30', assetsSum: '0', fs_scope: 'SEPARATE'},
    3: {queryFailed: true},
    4: {chartChecked: true},
    5: {asof: '2026-09-30', assetsSum: '600'},
    6: {asof: '2026-09-30', assetsSum: '500'},
    7: {asof: '2026-09-30', assetsSum: '7'},
  },
};

function aumCase(financials = validationQuarter) {
  const result = buildAmcPortfolio(validationAmcs, validationReits, financials);
  const portfolio = result.portfolios[0];
  return {...result, portfolio, checks: validateAmcAum(portfolio, financials)};
}

test('AUM-01 reports source-linked ownership overlap and keeps the reported sum', () => {
  const link = {parentReitNo: 1, childReitNo: 2, sourceUrl};
  const {portfolio, checks} = aumCase({...validationQuarter, ownership: [link,
    {...link, childReitNo: 5}, {...link, childReitNo: 7, sourceUrl: ''}]});
  assert.deepEqual(checks.overlap, [link]);
  assert.equal(portfolio.totalAssets, 9007199254741000n);
});

test('AUM-02 includes the distinct accounting dates of confirmed assets only', () => {
  assert.deepEqual(aumCase().checks.dates, ['2026-08-31', '2026-09-30']);
});

test('AUM-03 flags mixed financial scopes and counts unknown scopes', () => {
  assert.equal(aumCase().checks.mixedScope, true);
  assert.equal(aumCase().checks.unknownScope, 1);
});

test('AUM-04 distinguishes missing causes from a confirmed zero', () => {
  const {portfolio, checks} = aumCase();
  assert.deepEqual(checks.missing, {'자료 조회 실패': 1, '해당 분기 재무 없음': 1});
  assert.equal(portfolio.covered, 3);
  assert.equal(portfolio.reits.find(reit => reit.reitsNo === 2).assets, 0n);
});

test('AUM-05 prefers an official AMC identifier, flags name matches, and rejects unknown identifiers', () => {
  const {portfolio, checks, unmatched} = aumCase();
  assert.equal(portfolio.reits.find(reit => reit.reitsNo === 1).matchedBy, 'id');
  assert.equal(checks.nameMatches, 3);
  assert.equal(unmatched, 1);
});

test('AUM-06 compares matching-period official amounts without filling missing figures', () => {
  const official = {start: validationQuarter.start, end: validationQuarter.end, amount: '9007199254740999', sourceUrl};
  assert.equal(aumCase().checks.official, null);
  assert.equal(aumCase({...validationQuarter, officialAum: {1: {...official, start: '2026-06-01'}}}).checks.difference, null);
  const {checks} = aumCase({...validationQuarter, officialAum: {1: official}});
  assert.equal(checks.official.amount, 9007199254740999n);
  assert.equal(checks.difference, 1n);
});

test('AUM-07 keeps self-managed REITs out of AMC portfolios and available to list separately', () => {
  const {portfolio, selfManagedReits, selfManaged} = aumCase();
  assert.equal(selfManaged, 1);
  assert.equal(selfManagedReits[0].reitsNo, 5);
  assert.ok(portfolio.reits.every(reit => reit.reitsNo !== 5));
});
