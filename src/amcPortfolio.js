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
  const byName = new Map();
  for (const portfolio of portfolios) {
    const key = companyMatchKey(portfolio.mberNm);
    if (!byName.has(key)) byName.set(key, []);
    byName.get(key).push(portfolio);
  }

  let unmatched = 0;
  let selfManaged = 0;
  for (const reit of reitRecords) {
    if (reit.reitsTyNm === '자기관리리츠') {
      selfManaged += 1;
      continue;
    }
    const candidates = byName.get(companyMatchKey(reit.mberNm)) || [];
    const exact = candidates.filter(amc => companySearchKey(amc.mberNm) === companySearchKey(reit.mberNm));
    const portfolio = candidates.length === 1 ? candidates[0] : exact.length === 1 ? exact[0] : null;
    if (!portfolio) {
      unmatched += 1;
      continue;
    }
    const row = financials?.records[reit.reitsNo];
    const inQuarter = row?.asof && financials.start <= row.asof && row.asof <= financials.end;
    const amount = inQuarter ? balanceAmount(row.assetsSum) : null;
    const assets = amount !== null && amount >= 0n ? amount : null;
    portfolio.reits.push({...reit, quarterReport: row, inQuarter, assets});
    if (assets !== null) {
      portfolio.totalAssets = (portfolio.totalAssets ?? 0n) + assets;
      portfolio.covered += 1;
    }
  }
  return {portfolios, selfManaged, unmatched};
}


export function catalogAssetType(record) {
  return record.invtTrgetNm?.trim() || '미분류';
}
