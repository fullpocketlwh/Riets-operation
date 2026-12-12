import React, {useState} from 'react';
import {FileSpreadsheet} from 'lucide-react';
import {dateKey} from './domain.js';

export function excelNumber(value) {
  if (value == null || value === '') return null;
  const text = String(value);
  // Excel keeps 15 significant digits. Keep longer values verbatim.
  if (/^-?[0-9]+(?:\.[0-9]+)?$/.test(text) && text.replace(/[-.]/g, '').length <= 15) {
    return Number(text);
  }
  return text;
}

export default function ExcelDownload({name, sheets, disabled, label = '엑셀 다운로드'}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function download() {
    setBusy(true);
    setError(false);
    try {
      const workbook = sheets().map(({title, headers, rows}) => ({
        sheet: title,
        columns: headers.map(header => ({width: Math.max(16, Math.min(42, header.length * 2 + 6))})),
        data: [
          headers.map(value => ({value, fontWeight: 'bold', color: '#FFFFFF', backgroundColor: '#205A41'})),
          ...rows.map(row => row.map(value => typeof value === 'string'
            ? value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').slice(0, 32767) : value ?? null)),
        ],
      }));
      const {default: writeExcelFile} = await import('write-excel-file/browser');
      await writeExcelFile(workbook).toFile(name + '-' + dateKey() + '.xlsx');
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return <span className="excel-action">
    <button type="button" className="secondary small-button" disabled={disabled || busy} onClick={download}>
      <FileSpreadsheet size={15} aria-hidden="true"/>{busy ? '엑셀 만드는 중' : label}
    </button>
    {error && <span role="alert">엑셀 파일을 만들지 못했습니다. 다시 시도해 주세요.</span>}
  </span>;
}
