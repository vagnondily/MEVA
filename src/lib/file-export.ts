import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import html2canvas from "html2canvas";
import {
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
  AlignmentType,
} from "docx";

function parseMdSections(md: string): Array<{ heading: string; lines: string[] }> {
  const sections: Array<{ heading: string; lines: string[] }> = [];
  let current: { heading: string; lines: string[] } = { heading: "", lines: [] };
  for (const raw of md.split(/\r?\n/)) {
    const m = raw.match(/^##\s+(.*)/);
    if (m) {
      if (current.heading || current.lines.length) sections.push(current);
      current = { heading: m[1].trim(), lines: [] };
    } else {
      current.lines.push(raw);
    }
  }
  if (current.heading || current.lines.length) sections.push(current);
  return sections.filter((s) => s.heading);
}

function stripMd(line: string): string {
  return line
    .replace(/^[-*]\s+/, "• ")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/`(.+?)`/g, "$1")
    .replace(/\[(.+?)\]\(.+?\)/g, "$1");
}

function parseMdTable(lines: string[]): { headers: string[]; rows: string[][] } | null {
  const tableLines = lines.filter((l) => /^\s*\|.+\|\s*$/.test(l));
  if (tableLines.length < 2) return null;
  const [head, sep, ...body] = tableLines;
  if (!/-{3,}/.test(sep)) return null;
  const headers = head.split("|").map((c) => c.trim()).filter(Boolean);
  const rows = body.map((r) =>
    r.split("|").map((c) => c.trim()).filter((_, i, a) => i > 0 && i < a.length - 1)
  );
  return { headers, rows };
}

export function downloadPdfFromMarkdown(title: string, md: string, filename: string) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 48;
  let y = margin;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text(title, margin, y);
  y += 28;
  doc.setDrawColor(15, 118, 110);
  doc.setLineWidth(1.2);
  doc.line(margin, y - 8, pageW - margin, y - 8);

  for (const section of parseMdSections(md)) {
    if (y > 750) { doc.addPage(); y = margin; }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(15, 118, 110);
    doc.text(section.heading, margin, y);
    y += 18;
    doc.setTextColor(20, 20, 20);

    const table = parseMdTable(section.lines);
    if (table) {
      autoTable(doc, {
        head: [table.headers],
        body: table.rows,
        startY: y,
        styles: { fontSize: 9, cellPadding: 4 },
        headStyles: { fillColor: [15, 118, 110] },
        margin: { left: margin, right: margin },
      });
      const last = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable;
      y = (last?.finalY ?? y) + 14;
      continue;
    }

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    for (const raw of section.lines) {
      const line = stripMd(raw);
      if (!line.trim()) { y += 6; continue; }
      const wrapped = doc.splitTextToSize(line, pageW - margin * 2);
      for (const w of wrapped) {
        if (y > 780) { doc.addPage(); y = margin; }
        doc.text(w, margin, y);
        y += 14;
      }
    }
    y += 8;
  }

  doc.save(filename);
}

/** Save a plain text or HTML string as a downloadable file. */
export function downloadTextFile(filename: string, content: string, mime = "text/plain") {
  const blob = new Blob([content], { type: mime + ";charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Render a live DOM node to a multi-page A4 PDF with high fidelity. */
export async function downloadPdfFromElement(node: HTMLElement, filename: string) {
  // Render at 2x for crispness
  const canvas = await html2canvas(node, {
    scale: 2,
    useCORS: true,
    backgroundColor: "#ffffff",
    windowWidth: node.scrollWidth,
  });
  const imgW = 595.28; // A4 width pt
  const pageH = 841.89; // A4 height pt
  const ratio = imgW / canvas.width;
  const imgH = canvas.height * ratio;

  const pdf = new jsPDF({ unit: "pt", format: "a4" });
  const dataUrl = canvas.toDataURL("image/jpeg", 0.92);

  if (imgH <= pageH) {
    pdf.addImage(dataUrl, "JPEG", 0, 0, imgW, imgH);
  } else {
    // Slice the long image across multiple pages
    let position = 0;
    while (position < imgH) {
      pdf.addImage(dataUrl, "JPEG", 0, -position, imgW, imgH);
      position += pageH;
      if (position < imgH) pdf.addPage();
    }
  }
  pdf.save(filename);
}

/** Download an HTML document as a .html file. */
export function downloadHtmlFile(filename: string, html: string) {
  downloadTextFile(filename, html, "text/html");
}

export async function downloadDocxFromMarkdown(title: string, md: string, filename: string) {
  const children: (Paragraph | Table)[] = [];
  children.push(
    new Paragraph({
      heading: HeadingLevel.TITLE,
      alignment: AlignmentType.LEFT,
      children: [new TextRun({ text: title, bold: true, size: 36 })],
    })
  );

  for (const section of parseMdSections(md)) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 240, after: 120 },
        children: [new TextRun({ text: section.heading, bold: true, color: "0F766E" })],
      })
    );
    const tbl = parseMdTable(section.lines);
    if (tbl) {
      const cellBorder = { style: BorderStyle.SINGLE, size: 1, color: "CCCCCC" };
      const borders = { top: cellBorder, bottom: cellBorder, left: cellBorder, right: cellBorder };
      const col = Math.floor(9360 / tbl.headers.length);
      children.push(
        new Table({
          width: { size: 9360, type: WidthType.DXA },
          columnWidths: Array.from({ length: tbl.headers.length }, () => col),
          rows: [
            new TableRow({
              children: tbl.headers.map(
                (h) =>
                  new TableCell({
                    borders,
                    width: { size: col, type: WidthType.DXA },
                    children: [new Paragraph({ children: [new TextRun({ text: h, bold: true })] })],
                  })
              ),
            }),
            ...tbl.rows.map(
              (r) =>
                new TableRow({
                  children: r.map(
                    (c) =>
                      new TableCell({
                        borders,
                        width: { size: col, type: WidthType.DXA },
                        children: [new Paragraph({ children: [new TextRun(c || "")] })],
                      })
                  ),
                })
            ),
          ],
        })
      );
      continue;
    }

    for (const raw of section.lines) {
      const line = stripMd(raw);
      if (!line.trim()) continue;
      children.push(
        new Paragraph({
          spacing: { after: 80 },
          children: [new TextRun({ text: line, size: 22 })],
        })
      );
    }
  }

  const doc = new Document({
    styles: { default: { document: { run: { font: "Calibri", size: 22 } } } },
    sections: [{ children }],
  });
  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.append(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}