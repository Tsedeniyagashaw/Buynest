import { show } from "./reportTypes";

const NOTICE = "Test shop: no real money was received.";
const lines = (table) => [...table.rows, ...(table.total ? [table.total] : [])];
const numeric = (column) => column.kind !== "text";

// The libraries are large, so they are loaded only when a download is asked for.
export async function buildPdf(table) {
  const { jsPDF } = await import("jspdf");
  const { autoTable } = await import("jspdf-autotable");
  const doc = new jsPDF({ orientation: table.columns.length > 5 ? "landscape" : "portrait" });
  doc.setFontSize(16).text(`BuyNest: ${table.title}`, 14, 16);
  doc.setFontSize(9).setTextColor(100).text([table.note, NOTICE], 14, 23);
  autoTable(doc, {
    startY: 33,
    head: [table.columns.map((c) => c.head)],
    body: lines(table).map((row) => table.columns.map((c) => show(row[c.key], c.kind))),
    styles: { fontSize: 8.5, cellPadding: 2.2 },
    headStyles: { fillColor: [64, 64, 64] },
    alternateRowStyles: { fillColor: [247, 247, 247] },
    didParseCell: ({ cell, column, row, section }) => {
      if (numeric(table.columns[column.index])) cell.styles.halign = "right";
      if (table.total && section === "body" && row.index === table.rows.length) cell.styles.fontStyle = "bold";
    },
  });
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc.text(`Page ${page} of ${pages}`, 14, doc.internal.pageSize.getHeight() - 8);
  }
  return doc.output("arraybuffer");
}

export async function buildExcel(table) {
  const { default: ExcelJS } = await import("exceljs");
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet(table.title, {
    views: [{ state: "frozen", ySplit: 4 }],
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: "4:4" },
  });
  sheet.addRow([`BuyNest: ${table.title}`]).font = { bold: true, size: 14 };
  sheet.addRow([table.note]);
  sheet.addRow([NOTICE]).font = { italic: true, color: { argb: "FF666666" } };
  const head = sheet.addRow(table.columns.map((c) => c.head));
  head.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF404040" } };
  });
  // Numbers stay numbers, so they can be added up. Text is never read as a formula.
  for (const row of lines(table)) sheet.addRow(table.columns.map((c) => row[c.key] ?? null));
  if (table.total) sheet.lastRow.font = { bold: true };
  table.columns.forEach((c, i) => {
    const column = sheet.getColumn(i + 1);
    column.width = Math.min(45, Math.max(c.head.length, ...lines(table).map((r) => show(r[c.key], c.kind).length)) + 3);
    if (c.kind === "money") column.numFmt = "#,##0.00";
  });
  if (table.rows.length) sheet.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4 + table.rows.length, column: table.columns.length } };
  return book.xlsx.writeBuffer();
}

// Quote every cell, and stop spreadsheet programs running text that looks like a formula.
export function buildCsv(table) {
  const cell = (value = "") => {
    const text = typeof value === "string" && /^[=+\-@\t\r]/.test(value) ? `'${value}` : String(value);
    return `"${text.replace(/"/g, '""')}"`;
  };
  const rows = [table.columns.map((c) => c.head), ...lines(table).map((row) => table.columns.map((c) => row[c.key]))];
  // The first character tells Excel the file is UTF-8.
  return "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
}

export async function download(table, format, name) {
  const [build, type] = {
    pdf: [buildPdf, "application/pdf"],
    xlsx: [buildExcel, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
    csv: [buildCsv, "text/csv;charset=utf-8"],
  }[format];
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([await build(table)], { type }));
  link.download = `${name}.${format}`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
