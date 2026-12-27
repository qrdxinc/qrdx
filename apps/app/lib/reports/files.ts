/** CSV and a small PDF for scheduled scan summaries. */

const MAX_PDF_LINES = 80;
const MAX_LINE_CHARS = 90;

export interface ReportNumbers {
  workspaceName: string;
  periodLabel: string;
  scans: number;
  uniqueVisitors: number;
  newCodes: number;
  formResponses: number;
  topCodes: { label: string; scans: number }[];
  topCountries: { country: string; scans: number }[];
}

function csvCell(value: string | number): string {
  const text = String(value);
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function reportCsv(report: ReportNumbers): string {
  const rows: string[][] = [
    ["metric", "value"],
    ["workspace", report.workspaceName],
    ["period", report.periodLabel],
    ["scans", String(report.scans)],
    ["unique_visitors", String(report.uniqueVisitors)],
    ["new_codes", String(report.newCodes)],
    ["form_responses", String(report.formResponses)],
  ];
  for (const code of report.topCodes) {
    rows.push([`code:${code.label}`, String(code.scans)]);
  }
  for (const country of report.topCountries) {
    rows.push([`country:${country.country}`, String(country.scans)]);
  }
  return `${rows.map((row) => row.map(csvCell).join(",")).join("\n")}\n`;
}

function pdfEscape(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function reportLines(report: ReportNumbers): string[] {
  const lines = [
    `QRdx scan report: ${report.workspaceName}`,
    report.periodLabel,
    `Scans: ${report.scans}`,
    `Unique visitors: ${report.uniqueVisitors}`,
    `New codes: ${report.newCodes}`,
    `Form responses: ${report.formResponses}`,
    "Top codes",
  ];
  for (const code of report.topCodes) {
    lines.push(`  ${code.label}: ${code.scans}`);
  }
  lines.push("Top countries");
  for (const country of report.topCountries) {
    lines.push(`  ${country.country}: ${country.scans}`);
  }
  return lines
    .slice(0, MAX_PDF_LINES)
    .map((line) =>
      line.length <= MAX_LINE_CHARS ? line : line.slice(0, MAX_LINE_CHARS),
    );
}

/** A one-page PDF 1.4 with Helvetica text. */
export function reportPdf(report: ReportNumbers): Buffer {
  const lines = reportLines(report);
  const commands = ["BT", "/F1 12 Tf", "50 760 Td", "16 TL"];
  for (const line of lines) {
    commands.push(`(${pdfEscape(line)}) '`);
  }
  commands.push("ET");
  const stream = commands.join("\n");
  const objects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n",
    `4 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj\n`,
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
  ];
  let body = "%PDF-1.4\n";
  const offsets = [0];
  for (const object of objects) {
    offsets.push(body.length);
    body += object;
  }
  const xrefAt = body.length;
  body += `xref\n0 ${objects.length + 1}\n`;
  body += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i++) {
    body += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  body += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\n`;
  body += `startxref\n${xrefAt}\n%%EOF\n`;
  return Buffer.from(body, "utf8");
}
