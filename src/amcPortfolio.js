import {validUrl} from './domain.js';

export function companySearchKey(name) {
  return (name || '').normalize('NFKC').replace(/\s+/g, '').toLowerCase();
}

function companyMatchKey(name) {
  return companySearchKey(name).replace(/^(주식회사|\(주\))|(주식회사|\(주\))$/g, '');
}

export function balanceAmount(value) {
  if (typeof value !== 'string' || !/^-?\d+$/.test(value)) return null;
  return BigInt(value);
}

export function buildAmcPortfolio(amcRecords, reitRecords, financials) {
  const portfolios = amcRecords.map(amc => ({...amc, reits: [], totalAssets: null, covered: 0}));
  const byId = new Map(portfolios.map(portfolio => [String(portfolio.mberNo), portfolio]));
  const byName = new Map();
  for (const portfolio of portfolios) {
    const key = companyMatchKey(portfolio.mberNm);
    if (!byName.has(key)) byName.set(key, []);
    byName.get(key).push(portfolio);
  }

  let unmatched = 0;
  const selfManagedReits = [];
  for (const reit of reitRecords) {
    if (reit.reitsTyNm === '자기관리리츠') {
      selfManagedReits.push(reit);
      continue;
    }
    const registryId = String(reit.mberNo ?? '').trim();
    const name = companyMatchKey(reit.mberNm);
    const candidates = name ? byName.get(name) || [] : [];
    const exact = candidates.filter(amc => companySearchKey(amc.mberNm) === companySearchKey(reit.mberNm));
    const portfolio = registryId ? byId.get(registryId)
      : candidates.length === 1 ? candidates[0] : exact.length === 1 ? exact[0] : null;
    if (!portfolio) {
      unmatched += 1;
      continue;
    }
    const row = financials?.records?.[reit.reitsNo];
    const inQuarter = row?.asof && financials.start <= row.asof && row.asof <= financials.end;
    const amount = inQuarter ? balanceAmount(row.assetsSum) : null;
    const assets = amount !== null && amount >= 0n ? amount : null;
    const missingReason = assets !== null ? null
      : financials?.conflicts?.has(String(reit.reitsNo)) ? '동일 기준일·공시일의 금액 충돌로 제외'
      : row?.queryFailed ? '자료 조회 실패'
      : row?.asof && !inQuarter ? '재무 기준일이 집계 기간 밖'
      : inQuarter ? '자산총계 누락 또는 형식 오류'
      : financials?.month ? '월말까지 공시가 확인된 재무 미확보'
      : row?.chartChecked ? '해당 분기 재무 없음' : '분기 재무 미조회';
    portfolio.reits.push({...reit, quarterReport: row, inQuarter, assets, missingReason, matchedBy: registryId ? 'id' : 'name'});
    if (assets !== null) {
      portfolio.totalAssets = (portfolio.totalAssets ?? 0n) + assets;
      portfolio.covered += 1;
    }
  }
  return {portfolios, selfManaged: selfManagedReits.length, selfManagedReits, unmatched};
}

export function validateAmcAum(portfolio, financials) {
  const included = portfolio.reits.filter(reit => reit.assets !== null);
  const includedIds = new Set(included.map(reit => String(reit.reitsNo)));
  const overlap = financials?.ownership?.filter(link =>
    String(link.parentReitNo) !== String(link.childReitNo) &&
    includedIds.has(String(link.parentReitNo)) && includedIds.has(String(link.childReitNo)) &&
    validUrl(link.sourceUrl)) ?? [];
  const dates = [...new Set(included.map(reit => reit.quarterReport.asof))].sort();
  const scopes = included.map(reit => reit.quarterReport.fs_scope);
  const knownScopes = scopes.filter(scope => scope === 'CONSOLIDATED' || scope === 'SEPARATE');
  const missing = {};
  for (const reit of portfolio.reits) {
    if (reit.missingReason) missing[reit.missingReason] = (missing[reit.missingReason] ?? 0) + 1;
  }

  const published = financials?.officialAum?.[portfolio.mberNo];
  const officialAmount = balanceAmount(published?.amount);
  const official = published && officialAmount !== null && officialAmount >= 0n &&
    published.start === financials.start && published.end === financials.end && validUrl(published.sourceUrl)
    ? {...published, amount: officialAmount} : null;
  const difference = official && portfolio.totalAssets !== null ? portfolio.totalAssets - official.amount : null;
  return {overlap, dates, mixedScope: new Set(knownScopes).size > 1,
    unknownScope: included.length - knownScopes.length, missing,
    nameMatches: portfolio.reits.filter(reit => reit.matchedBy === 'name').length, official, difference};
}


export function catalogAssetType(record) {
  return record.invtTrgetNm?.trim() || '미분류';
}
