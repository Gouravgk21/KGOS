import { PDFDocument, PDFPage, PDFFont, StandardFonts, degrees, rgb } from 'pdf-lib';
import type { PredictiveDocumentModel, PredictionRow } from '@/lib/predictiveDocuments';

export type PredictiveDocumentType = 'predictive-coa' | 'predictive-pds';

const A4 = { width: 595.28, height: 841.89 };
const LANDSCAPE_A4 = { width: 841.89, height: 595.28 };
const green = rgb(0.06, 0.55, 0.42);
const dark = rgb(0.11, 0.12, 0.14);
const muted = rgb(0.38, 0.41, 0.45);
const light = rgb(0.94, 0.95, 0.95);
const border = rgb(0.78, 0.8, 0.82);
const amber = rgb(0.78, 0.48, 0.04);

function safeText(value: unknown): string {
  return String(value ?? '')
    .replaceAll('<=', 'MAX ')
    .replaceAll('>=', 'MIN ')
    .replace(/[≤]/g, 'MAX ')
    .replace(/[≥]/g, 'MIN ')
    .replace(/[²]/g, '2')
    .replace(/[–—]/g, '-')
    .replace(/[^ -~]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = safeText(text).split(' ').filter(Boolean);
  if (!words.length) return [''];
  const lines: string[] = [];
  let current = words[0];
  for (const word of words.slice(1)) {
    const candidate = `${current} ${word}`;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) current = candidate;
    else {
      lines.push(current);
      current = word;
    }
  }
  lines.push(current);
  return lines;
}

function dateLabel(value: string) {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('en-GB');
}

export async function renderPredictivePdf(model: PredictiveDocumentModel, type: PredictiveDocumentType): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  const regular = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);
  const italic = await document.embedFont(StandardFonts.HelveticaOblique);
  const sourceLabel = model.product.sourceKind === 'product' ? 'Product' : 'Formulation';
  document.setTitle(type === 'predictive-coa' ? `Predictive Quality Analysis - ${model.product.productName}` : `Predictive ${sourceLabel} Data Sheet - ${model.product.productName}`);
  document.setAuthor('KAFS HUB - Aqua Colloids');
  document.setSubject('Predictive technical document - not a laboratory certificate');
  document.setKeywords(['predictive', 'quality', 'product data sheet', model.product.productCode]);

  if (type === 'predictive-coa') {
    drawPredictiveQualityAnalysis(document, model, regular, bold, italic);
  } else {
    drawPredictiveProductDataSheet(document, model, regular, bold, italic);
  }

  return document.save();
}

function drawBrandHeader(page: PDFPage, width: number, height: number, regular: PDFFont, bold: PDFFont, label: string) {
  page.drawText('AQUA COLLOIDS', { x: 36, y: height - 42, size: 19, font: bold, color: green });
  page.drawText('KAFS HUB', { x: 37, y: height - 56, size: 7.5, font: bold, color: muted });
  page.drawText(label, { x: width - 36 - bold.widthOfTextAtSize(label, 8), y: height - 47, size: 8, font: bold, color: muted });
  page.drawLine({ start: { x: 36, y: height - 67 }, end: { x: width - 36, y: height - 67 }, thickness: 1.5, color: green });
}

function drawFooter(page: PDFPage, width: number, pageNumber: number, regular: PDFFont, bold: PDFFont) {
  page.drawLine({ start: { x: 36, y: 32 }, end: { x: width - 36, y: 32 }, thickness: 0.6, color: border });
  page.drawText('PREDICTIVE DOCUMENT - NOT FOR BATCH RELEASE', { x: 36, y: 18, size: 7, font: bold, color: amber });
  const pageText = `Page ${pageNumber}`;
  page.drawText(pageText, { x: width - 36 - regular.widthOfTextAtSize(pageText, 7), y: 18, size: 7, font: regular, color: muted });
}

function drawWatermark(page: PDFPage, width: number, height: number, bold: PDFFont) {
  const label = 'PREDICTIVE - NOT A COA';
  page.drawText(label, {
    x: width / 2 - bold.widthOfTextAtSize(label, 36) / 2,
    y: height / 2,
    size: 36,
    font: bold,
    color: rgb(0.92, 0.92, 0.92),
    rotate: degrees(28),
    opacity: 0.38,
  });
}

function drawPredictiveQualityAnalysis(document: PDFDocument, model: PredictiveDocumentModel, regular: PDFFont, bold: PDFFont, italic: PDFFont) {
  const { width, height } = LANDSCAPE_A4;
  const page = document.addPage([width, height]);
  drawWatermark(page, width, height, bold);
  drawBrandHeader(page, width, height, regular, bold, 'QUALITY PREDICTION');

  const title = 'PREDICTIVE QUALITY ANALYSIS';
  page.drawText(title, { x: width / 2 - bold.widthOfTextAtSize(title, 19) / 2, y: height - 99, size: 19, font: bold, color: dark });
  const subtitle = 'COA-style forecast renamed to distinguish modeled values from laboratory test results';
  page.drawText(subtitle, { x: width / 2 - regular.widthOfTextAtSize(subtitle, 8.5) / 2, y: height - 114, size: 8.5, font: regular, color: muted });

  const sourceLabel = model.product.sourceKind === 'product' ? 'Product' : 'Formulation';
  const left = [
    ['Prediction report no.', model.reportReference],
    [`${sourceLabel} code`, model.product.productCode],
    ['Modeled quantity', model.modeledQuantity],
    ['Intended manufacture date', dateLabel(model.intendedManufactureDate)],
  ];
  const right = [
    [`${sourceLabel} name`, model.product.productName],
    ['Projected batch reference', model.projectedBatch],
    ['Simulation date', dateLabel(model.generatedOn)],
    ['Model / scenario', `${model.modelVersion} / ${model.predictionMode}`],
  ];
  drawKeyValueGrid(page, left, 44, height - 142, 350, regular, bold);
  drawKeyValueGrid(page, right, 435, height - 142, 360, regular, bold);

  const columns = [
    { label: 'Predicted parameter', width: 145 },
    { label: 'Unit', width: 55 },
    { label: 'Proposed specification', width: 135 },
    { label: 'Simulation basis', width: 185 },
    { label: 'Predicted result', width: 115 },
    { label: 'Confidence', width: 75 },
  ];
  drawPredictionTable(page, model.qualityRows.slice(0, 12), 44, height - 228, columns, regular, bold);

  const notice = 'No physical sample was tested. Predicted results require laboratory verification before any quality, compliance, customer or release decision.';
  const noticeLines = wrapText(notice, bold, 8, width - 96);
  page.drawRectangle({ x: 44, y: 51, width: width - 88, height: 28, color: rgb(1, 0.96, 0.88), borderColor: rgb(0.9, 0.7, 0.25), borderWidth: 0.6 });
  noticeLines.slice(0, 2).forEach((line, index) => page.drawText(line, { x: 52, y: 67 - index * 10, size: 8, font: bold, color: amber }));
  drawFooter(page, width, 1, regular, bold);
}

function drawKeyValueGrid(page: PDFPage, rows: string[][], x: number, y: number, width: number, regular: PDFFont, bold: PDFFont) {
  rows.forEach(([label, value], index) => {
    const rowY = y - index * 20;
    page.drawText(`${safeText(label)}:`, { x, y: rowY, size: 8, font: bold, color: muted });
    page.drawText(safeText(value), { x: x + width * 0.43, y: rowY, size: 8.5, font: regular, color: dark });
  });
}

function drawPredictionTable(page: PDFPage, rows: PredictionRow[], x: number, topY: number, columns: Array<{ label: string; width: number }>, regular: PDFFont, bold: PDFFont) {
  const headerHeight = 22;
  const fontSize = 6.8;
  let cursorX = x;
  for (const column of columns) {
    page.drawRectangle({ x: cursorX, y: topY - headerHeight, width: column.width, height: headerHeight, color: light, borderColor: border, borderWidth: 0.5 });
    page.drawText(column.label, { x: cursorX + 5, y: topY - 14, size: 6.9, font: bold, color: dark });
    cursorX += column.width;
  }

  let y = topY - headerHeight;
  rows.forEach((row, index) => {
    const values = [row.parameter, row.unit, row.proposedSpecification, row.simulationBasis, row.predictedResult, `${row.confidence}%`];
    const wrapped = values.map((value, columnIndex) => wrapText(value, regular, fontSize, columns[columnIndex].width - 10));
    const rowHeight = Math.max(19, Math.max(...wrapped.map((lines) => lines.length)) * 8 + 6);
    cursorX = x;
    columns.forEach((column, columnIndex) => {
      page.drawRectangle({ x: cursorX, y: y - rowHeight, width: column.width, height: rowHeight, color: index % 2 ? rgb(0.985, 0.985, 0.985) : rgb(1, 1, 1), borderColor: border, borderWidth: 0.45 });
      wrapped[columnIndex].slice(0, 4).forEach((line, lineIndex) => page.drawText(line, { x: cursorX + 5, y: y - 10.5 - lineIndex * 8, size: fontSize, font: columnIndex === 4 ? bold : regular, color: columnIndex === 4 ? green : dark }));
      cursorX += column.width;
    });
    y -= rowHeight;
  });
}

function drawPredictiveProductDataSheet(document: PDFDocument, model: PredictiveDocumentModel, regular: PDFFont, bold: PDFFont, italic: PDFFont) {
  const { width, height } = A4;
  let pageNumber = 0;
  let page = document.addPage([width, height]);
  pageNumber += 1;
  drawBrandHeader(page, width, height, regular, bold, 'PREDICTIVE DATA SHEET');
  let y = height - 102;

  const isFormulation = model.product.sourceKind !== undefined && model.product.sourceKind !== 'product';
  const title = isFormulation ? 'PREDICTIVE FORMULATION DATA SHEET' : 'PREDICTIVE PRODUCT DATA SHEET';
  page.drawText(title, { x: width / 2 - bold.widthOfTextAtSize(title, 18) / 2, y, size: 18, font: bold, color: dark });
  y -= 30;
  const productName = safeText(model.product.productName).toUpperCase();
  page.drawText(productName, { x: width / 2 - bold.widthOfTextAtSize(productName, 15) / 2, y, size: 15, font: bold, color: green });
  y -= 24;
  const intro = model.product.description || `${model.product.productName} is a ${model.product.productType || model.product.category} intended for ${model.product.applications?.join(', ') || 'validated food applications'}.`;
  for (const line of wrapText(intro, regular, 9.5, width - 84)) {
    page.drawText(line, { x: 42, y, size: 9.5, font: regular, color: dark });
    y -= 13;
  }
  y -= 10;

  y = drawSectionTitle(page, 'GENERAL INFORMATION', 42, y, bold);
  const metadata = model.product.metadata ?? {};
  const generalRows = [
    [isFormulation ? 'Formulation name' : 'Product name', model.product.productName],
    [isFormulation ? 'Formulation code' : 'Product code', model.product.productCode],
    ['Source type', model.product.sourceKind ?? 'product'],
    [isFormulation ? 'Potential product type' : 'Product type', model.product.productType || model.product.category],
    ['Commercial name', model.product.commercialName || 'Not assigned'],
    ['E/INS code (proposed identity)', String(metadata.eInsCode ?? metadata.insCode ?? 'Review required')],
    ['EINECS / CAS reference', String(metadata.einecsNumber ?? metadata.casNumber ?? 'Review required')],
    ['Prediction model', `${model.modelVersion} - ${model.predictionMode} scenario`],
  ];
  y = drawTwoColumnTable(page, generalRows, 42, y, width - 84, regular, bold);
  y -= 18;

  y = drawSectionTitle(page, 'PHYSICAL AND CHEMICAL CHARACTERISTICS', 42, y, bold);
  y = drawPdsPredictionTable(page, model.physicalRows, 42, y, width - 84, regular, bold);
  drawFooter(page, width, pageNumber, regular, bold);

  if (model.product.composition?.length) {
    page = document.addPage([width, height]);
    pageNumber += 1;
    drawBrandHeader(page, width, height, regular, bold, 'FORMULATION COMPOSITION');
    y = height - 95;
    y = drawSectionTitle(page, 'RECORDED FORMULATION COMPOSITION', 42, y, bold);
    y = drawParagraph(page, 'Ingredient percentages and cost contributions come from the saved formulation recipe. They are planning inputs; ingredient specifications are not treated as finished-formulation laboratory results.', 42, y, width - 84, regular, 9);
    y -= 12;
    y = drawCompositionTable(page, model.product.composition, 42, y, width - 84, regular, bold);
    y -= 18;
    y = drawSectionTitle(page, 'COMPOSITION COST BASIS', 42, y, bold);
    y = drawParagraph(page, `Calculated ingredient cost for 1 kg: INR ${(model.product.formulationCostPerKg ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}. This excludes processing, packaging, testing, logistics, overhead and commercial margin.`, 42, y, width - 84, regular, 9.5);
    drawFooter(page, width, pageNumber, regular, bold);
  }

  page = document.addPage([width, height]);
  pageNumber += 1;
  drawBrandHeader(page, width, height, regular, bold, 'PREDICTIVE DATA SHEET');
  y = height - 92;
  y = drawSectionTitle(page, 'MICROBIOLOGICAL CHARACTERISTICS', 42, y, bold);
  y = drawPdsPredictionTable(page, model.microbiologyRows, 42, y, width - 84, regular, bold);
  y -= 20;
  y = drawSectionTitle(page, 'HEAVY METALS / CONTAMINANTS', 42, y, bold);
  y = drawPdsPredictionTable(page, model.contaminantRows, 42, y, width - 84, regular, bold);
  y -= 20;

  y = drawSectionTitle(page, 'PACKAGING', 42, y, bold);
  y = drawParagraph(page, model.product.packaging || 'Packaging configuration requires confirmation.', 42, y, width - 84, regular, 9.5);
  y -= 12;
  y = drawSectionTitle(page, 'STORAGE CONDITIONS AND PREDICTED SHELF LIFE', 42, y, bold);
  y = drawParagraph(page, `${model.product.storageCondition || 'Store sealed in a cool, dry and well-ventilated area.'} Proposed shelf life: ${model.product.shelfLifeMonths ?? 'review required'} months in original packaging, subject to stability validation.`, 42, y, width - 84, regular, 9.5);
  drawFooter(page, width, pageNumber, regular, bold);

  page = document.addPage([width, height]);
  pageNumber += 1;
  drawBrandHeader(page, width, height, regular, bold, 'MODEL DISCLOSURE');
  y = height - 95;
  y = drawSectionTitle(page, 'PREDICTION DISCLOSURE', 42, y, bold);
  y = drawParagraph(page, 'This predictive data sheet proposes expected product characteristics using bounded estimates centred on product-master specifications and selected regulatory fallback limits. It is a technical planning document, not evidence of laboratory conformity.', 42, y, width - 84, regular, 10);
  y -= 16;
  y = drawSectionTitle(page, 'REGULATORY AND CERTIFICATION TARGETS', 42, y, bold);
  const targets = [
    ...(model.product.regulatoryReferences?.length ? model.product.regulatoryReferences : ['FSSAI identity and purity review required']),
    ...(model.product.certificationNames?.length ? model.product.certificationNames.map((name) => `${name} - verify active certificate`) : ['No certification claim should be made until supporting evidence is linked']),
  ];
  for (const item of targets.slice(0, 7)) {
    page.drawCircle({ x: 48, y: y + 2, size: 1.5, color: green });
    y = drawParagraph(page, item, 56, y + 5, width - 100, regular, 8.5) - 3;
  }
  y -= 12;
  y = drawSectionTitle(page, 'LIMITATIONS', 42, y, bold);
  for (const limitation of model.limitations) {
    page.drawCircle({ x: 48, y: y + 2, size: 1.5, color: amber });
    y = drawParagraph(page, limitation, 56, y + 5, width - 100, regular, 9) - 5;
  }
  y -= 12;
  y = drawSectionTitle(page, 'SOURCE REFERENCES', 42, y, bold);
  for (const source of model.sourceReferences) {
    y = drawParagraph(page, source, 42, y, width - 84, regular, 8) - 7;
  }
  y -= 12;
  page.drawRectangle({ x: 42, y: Math.max(72, y - 58), width: width - 84, height: 58, color: rgb(1, 0.96, 0.88), borderColor: rgb(0.9, 0.7, 0.25), borderWidth: 0.7 });
  page.drawText('VALIDATION STATUS', { x: 52, y: Math.max(116, y - 14), size: 8, font: bold, color: amber });
  page.drawText('Draft predictive model - laboratory verification and authorised QA review pending.', { x: 52, y: Math.max(98, y - 30), size: 9, font: bold, color: dark });
  page.drawText(`Generated ${dateLabel(model.generatedOn)} | ${model.reportReference}`, { x: 52, y: Math.max(83, y - 44), size: 8, font: italic, color: muted });
  drawFooter(page, width, pageNumber, regular, bold);
}

function drawCompositionTable(page: PDFPage, rows: NonNullable<PredictiveDocumentModel['product']['composition']>, x: number, topY: number, width: number, regular: PDFFont, bold: PDFFont) {
  const columns = [width * 0.12, width * 0.30, width * 0.23, width * 0.15, width * 0.20];
  const labels = ['Seq.', 'Ingredient', 'Function', 'Percentage', 'Cost / kg'];
  let cursorX = x;
  labels.forEach((label, index) => {
    page.drawRectangle({ x: cursorX, y: topY - 25, width: columns[index], height: 25, color: light, borderColor: border, borderWidth: 0.5 });
    page.drawText(label, { x: cursorX + 6, y: topY - 16, size: 8, font: bold, color: dark });
    cursorX += columns[index];
  });
  let y = topY - 25;
  rows.slice(0, 22).forEach((row, index) => {
    const values = [String(index + 1), `${row.ingredientName} (${row.ingredientCode})`, row.functionName || 'Not assigned', `${row.percentage.toFixed(4)}%`, `INR ${row.costContributionPerKg.toFixed(2)}`];
    const wrapped = values.map((value, columnIndex) => wrapText(value, regular, 7.5, columns[columnIndex] - 10));
    const rowHeight = Math.max(23, Math.max(...wrapped.map((lines) => lines.length)) * 9 + 7);
    cursorX = x;
    columns.forEach((column, columnIndex) => {
      page.drawRectangle({ x: cursorX, y: y - rowHeight, width: column, height: rowHeight, color: index % 2 ? rgb(0.985, 0.985, 0.985) : rgb(1, 1, 1), borderColor: border, borderWidth: 0.45 });
      wrapped[columnIndex].slice(0, 3).forEach((line, lineIndex) => page.drawText(line, { x: cursorX + 5, y: y - 13 - lineIndex * 9, size: 7.5, font: columnIndex === 4 ? bold : regular, color: columnIndex === 4 ? green : dark }));
      cursorX += column;
    });
    y -= rowHeight;
  });
  return y;
}

function drawSectionTitle(page: PDFPage, title: string, x: number, y: number, bold: PDFFont) {
  page.drawText(title, { x, y, size: 12, font: bold, color: green });
  page.drawLine({ start: { x, y: y - 5 }, end: { x: x + 511, y: y - 5 }, thickness: 0.7, color: rgb(0.75, 0.86, 0.82) });
  return y - 22;
}

function drawParagraph(page: PDFPage, text: string, x: number, y: number, width: number, font: PDFFont, size: number) {
  for (const line of wrapText(text, font, size, width)) {
    page.drawText(line, { x, y, size, font, color: dark });
    y -= size + 4;
  }
  return y;
}

function drawTwoColumnTable(page: PDFPage, rows: string[][], x: number, topY: number, width: number, regular: PDFFont, bold: PDFFont) {
  const leftWidth = width * 0.43;
  const rowHeight = 22;
  let y = topY;
  rows.forEach(([label, value], index) => {
    page.drawRectangle({ x, y: y - rowHeight, width: leftWidth, height: rowHeight, color: index % 2 ? rgb(0.98, 0.98, 0.98) : light, borderColor: border, borderWidth: 0.45 });
    page.drawRectangle({ x: x + leftWidth, y: y - rowHeight, width: width - leftWidth, height: rowHeight, color: index % 2 ? rgb(0.98, 0.98, 0.98) : light, borderColor: border, borderWidth: 0.45 });
    page.drawText(safeText(label), { x: x + 7, y: y - 14, size: 8.5, font: regular, color: dark });
    page.drawText(safeText(value).slice(0, 70), { x: x + leftWidth + 7, y: y - 14, size: 8.5, font: bold, color: dark });
    y -= rowHeight;
  });
  return y;
}

function drawPdsPredictionTable(page: PDFPage, rows: PredictionRow[], x: number, topY: number, width: number, regular: PDFFont, bold: PDFFont) {
  const columns = [width * 0.34, width * 0.28, width * 0.25, width * 0.13];
  const labels = ['Property', 'Proposed specification', 'Expected value', 'Confidence'];
  let cursorX = x;
  labels.forEach((label, index) => {
    page.drawRectangle({ x: cursorX, y: topY - 25, width: columns[index], height: 25, color: light, borderColor: border, borderWidth: 0.5 });
    page.drawText(label, { x: cursorX + 6, y: topY - 16, size: 8, font: bold, color: dark });
    cursorX += columns[index];
  });
  let y = topY - 25;
  rows.forEach((row, rowIndex) => {
    const values = [row.parameter, row.proposedSpecification, row.predictedResult, `${row.confidence}%`];
    const wrapped = values.map((value, index) => wrapText(value, regular, 8, columns[index] - 12));
    const rowHeight = Math.max(24, Math.max(...wrapped.map((lines) => lines.length)) * 10 + 8);
    cursorX = x;
    columns.forEach((column, index) => {
      page.drawRectangle({ x: cursorX, y: y - rowHeight, width: column, height: rowHeight, color: rowIndex % 2 ? rgb(0.985, 0.985, 0.985) : rgb(1, 1, 1), borderColor: border, borderWidth: 0.45 });
      wrapped[index].slice(0, 4).forEach((line, lineIndex) => page.drawText(line, { x: cursorX + 6, y: y - 14 - lineIndex * 10, size: 8, font: index === 2 ? bold : regular, color: index === 2 ? green : dark }));
      cursorX += column;
    });
    y -= rowHeight;
  });
  return y;
}
