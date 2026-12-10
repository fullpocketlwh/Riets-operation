export const balanceFields = [['assetsSum', '자산총계'], ['debtSum', '부채총계'], ['caplSum', '자본총계']];
export const incomeFields = [
  ['ernSum', '영업수익'], ['operatingCosts', '영업비용'], ['profitSum', '영업이익'],
  ['netIncome', '당기순이익'],
];
export const extraIncomeFields = [
  ['nonOperatingRevenue', '영업외수익'], ['nonOperatingCosts', '영업외비용'],
  ['interestCosts', '이자비용'], ['pretaxIncome', '법인세차감전순이익'],
];

export function historyThroughMonth(records, month) {
  if (!month) return records;
  return records.flatMap(row => {
    const filing = (row.filings ?? [row]).find(item => item.publishedAt?.slice(0, 7) <= month);
    if (!filing) return [];
    const report = row.reportIncome;
    return [{...row, publishedAt: filing.publishedAt, noticeUrl: filing.noticeUrl,
      reportIncome: report?.publishedAt?.slice(0, 7) <= month ? report : undefined}];
  });
}

export function historyAmount(row, key) {
  return row?.[key] ?? row?.reportIncome?.values[key];
}
