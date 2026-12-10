import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildAmcPortfolio} from '../src/amcPortfolio.js';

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
