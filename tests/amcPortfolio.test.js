import test from 'node:test';
import assert from 'node:assert/strict';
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
