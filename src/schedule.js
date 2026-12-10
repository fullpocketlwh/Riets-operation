const fixed = (year, month, day) =>
  `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

function addDays(date, days) {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}

export function defaultSchedule(year, reitId, {closingDate, frequency}) {
  const rows = [];
  const add = (key, category, title, due, note) => rows.push({
    id: `schedule:${reitId}:${key}`, reitId, category, title, due, note,
    cycle: 'once', owner: '', done: false,
  });

  for (const month of [1, 4, 7, 10]) {
    const due = fixed(year, month, 25);
    add(`vat:${due}`, '부가세', `부가세 신고·납부 확인 (${month}월)`, due,
      '분기별 25일 기본값. 예정·확정 신고 대상 여부와 실제 신고 기한 확인.');
  }
  for (const month of [7, 9]) {
    const due = fixed(year, month, month === 7 ? 31 : 30);
    add(`property-tax:${due}`, '재산세', `재산세 고지·납부 확인 (${month}월)`, due,
      '월말 기본값. 물건별 과세 여부, 분납 회차와 고지서 납부기한 확인.');
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(closingDate || '')) {
    const [anchorYear, anchorMonth, anchorDay] = closingDate.split('-').map(Number);
    const anchorIsMonthEnd = new Date(Date.UTC(anchorYear, anchorMonth, 0)).getUTCDate() === anchorDay;
    const cycleMonths = frequency === 'semiannual' ? 6 : 12;

    // Include prior-year period ends when their deadline falls in the selected year.
    for (const periodYear of [year - 1, year]) {
      for (let month = 1; month <= 12; month++) {
        const monthsFromAnchor = (periodYear - anchorYear) * 12 + month - anchorMonth;
        if (monthsFromAnchor % 3 !== 0) continue;
        const lastDay = new Date(Date.UTC(periodYear, month, 0)).getUTCDate();
        const periodEnd = fixed(periodYear, month, anchorIsMonthEnd ? lastDay : Math.min(anchorDay, lastDay));
        const closing = monthsFromAnchor % cycleMonths === 0;
        const days = closing ? 90 : 45;
        const due = addDays(periodEnd, days);
        if (!due.startsWith(`${year}-`)) continue;
        add(`report:${periodEnd}`, '투자보고서',
          `${closing ? '결산' : '분기'} 투자보고서 (${periodEnd} 기준)`,
          due, `${periodEnd} + ${days}일 기본값. 실제 제출 기한 확인.`);
      }
    }
  }

  return rows.sort((a, b) => a.due.localeCompare(b.due) || a.title.localeCompare(b.title));
}
