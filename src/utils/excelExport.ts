import ExcelJS from 'exceljs';
import type {
  ComputedBroadsheet,
  SchoolClass,
  Student,
  Subject,
} from '../types/school';
import {
  computeBroadsheet,
  formatOrdinal,
  getGrade,
  getRemark,
  isFailingGrade,
  isFailingScore,
} from './calculations';
import { createBlankStudent } from '../data/sampleData';

const RED_ARGB = 'FFDC2626';
const INK_ARGB = 'FF0F172A';
const HEADER_BG = 'FF1E293B';
const SUBHEADER_BG = 'FFF1F5F9';
const COMPOSITE_BG = 'FF475569';
const BORDER_COLOR = 'FF334155';
const LIGHT_BORDER = 'FFCBD5E1';

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: BORDER_COLOR } },
  left: { style: 'thin', color: { argb: BORDER_COLOR } },
  bottom: { style: 'thin', color: { argb: BORDER_COLOR } },
  right: { style: 'thin', color: { argb: BORDER_COLOR } },
};

const LIGHT_CELL_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: LIGHT_BORDER } },
  left: { style: 'thin', color: { argb: LIGHT_BORDER } },
  bottom: { style: 'thin', color: { argb: LIGHT_BORDER } },
  right: { style: 'thin', color: { argb: LIGHT_BORDER } },
};

/** Convert 1-based column index to Excel column letters (e.g. 1 -> A, 27 -> AA). */
export function colLetter(colNum: number): string {
  let n = colNum;
  let result = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result;
}

/** Universal Excel formula for standard competition rank with ordinal suffix (1st, 2nd, 3rd...). */
function ordinalRankFormula(cellRef: string, rangeRef: string): string {
  const r = `RANK(${cellRef},${rangeRef},0)`;
  return `IF(${cellRef}="","",${r}&IF(AND(MOD(${r},100)>=11,MOD(${r},100)<=13),"th",IF(MOD(${r},10)=1,"st",IF(MOD(${r},10)=2,"nd",IF(MOD(${r},10)=3,"rd","th")))))`;
}

function sanitizeSheetName(raw: string, used: Set<string>): string {
  const cleaned = raw.replace(/[\\/*?:[\]]/g, '').trim().slice(0, 28) || 'Student';
  let candidate = cleaned;
  let suffix = 2;
  while (used.has(candidate.toLowerCase())) {
    const tag = ` (${suffix++})`;
    candidate = cleaned.slice(0, 31 - tag.length) + tag;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

export interface ExportOptions {
  includeAllStudentTabs?: boolean;
  blankTemplateRows?: number;
}

interface SubjectColMap {
  subject: Subject;
  startCol: number;
  t1: string;
  t2: string;
  tot1: string;
  exam: string;
  tot2: string;
  grade: string;
  pos: string;
}

const DATA_START_ROW = 6;

function buildBroadsheetTab(
  wb: ExcelJS.Workbook,
  schoolClass: SchoolClass,
  computed: ComputedBroadsheet,
  isBlankTemplate: boolean,
  rowCount: number
): {
  ws: ExcelJS.Worksheet;
  subjectCols: SubjectColMap[];
  totalCol: string;
  perCol: string;
  posCol: string;
  lastRow: number;
} {
  const ws = wb.addWorksheet('Broadsheet', {
    views: [{ state: 'frozen', xSplit: 2, ySplit: 5 }],
    pageSetup: {
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      paperSize: 9, // A4
      margins: { left: 0.25, right: 0.25, top: 0.35, bottom: 0.35, header: 0.15, footer: 0.15 },
    },
  });

  const activeSubjects = schoolClass.subjects.filter((s) => s.active);
  const lastRow = DATA_START_ROW + rowCount - 1;
  const totalCols = 2 + activeSubjects.length * 7 + 3;
  const lastColLetter = colLetter(totalCols);

  // Column widths
  ws.getColumn(1).width = 5;
  ws.getColumn(2).width = 28;

  const subjectCols: SubjectColMap[] = [];
  activeSubjects.forEach((subject, idx) => {
    const startCol = 3 + idx * 7;
    subjectCols.push({
      subject,
      startCol,
      t1: colLetter(startCol),
      t2: colLetter(startCol + 1),
      tot1: colLetter(startCol + 2),
      exam: colLetter(startCol + 3),
      tot2: colLetter(startCol + 4),
      grade: colLetter(startCol + 5),
      pos: colLetter(startCol + 6),
    });
    ws.getColumn(startCol).width = 5.2;
    ws.getColumn(startCol + 1).width = 5.2;
    ws.getColumn(startCol + 2).width = 5.8;
    ws.getColumn(startCol + 3).width = 5.6;
    ws.getColumn(startCol + 4).width = 6;
    ws.getColumn(startCol + 5).width = 5.6;
    ws.getColumn(startCol + 6).width = 6;
  });

  const endStart = 3 + activeSubjects.length * 7;
  const totalCol = colLetter(endStart);
  const perCol = colLetter(endStart + 1);
  const posCol = colLetter(endStart + 2);
  ws.getColumn(endStart).width = 8;
  ws.getColumn(endStart + 1).width = 7.5;
  ws.getColumn(endStart + 2).width = 8.5;

  // Row 1: School banner
  ws.mergeCells(`A1:${lastColLetter}1`);
  const titleCell = ws.getCell('A1');
  titleCell.value = 'STAR DIAMOND COLLEGE, ONDO — AUTOMATED CLASS BROADSHEET';
  titleCell.font = { name: 'Calibri', size: 13, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HEADER_BG } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'center' };
  ws.getRow(1).height = 24;

  // Row 2: Class info strip
  ws.mergeCells(`A2:${lastColLetter}2`);
  const metaCell = ws.getCell('A2');
  metaCell.value = `CLASS: ${schoolClass.name}   |   SESSION: ${schoolClass.metadata.session}   |   TERM: ${schoolClass.metadata.term}   |   GRADING: A=70-100, B=60-69, C=50-59, D=45-49, E=0-44 (49 & below in RED)`;
  metaCell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: INK_ARGB } };
  metaCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SUBHEADER_BG } };
  metaCell.alignment = { vertical: 'middle', horizontal: 'center' };
  ws.getRow(2).height = 18;

  // Row 3-5: Fixed left headers
  ws.mergeCells('A3:A5');
  ws.getCell('A3').value = 'S/N';
  ws.getCell('A3').font = { name: 'Calibri', size: 9, bold: true };
  ws.getCell('A3').alignment = { vertical: 'middle', horizontal: 'center' };
  ws.getCell('A3').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SUBHEADER_BG } };
  ws.getCell('A3').border = THIN_BORDER;

  ws.mergeCells('B3:B5');
  ws.getCell('B3').value = 'NAMES OF STUDENTS';
  ws.getCell('B3').font = { name: 'Calibri', size: 9.5, bold: true };
  ws.getCell('B3').alignment = { vertical: 'middle', horizontal: 'left' };
  ws.getCell('B3').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SUBHEADER_BG } };
  ws.getCell('B3').border = THIN_BORDER;

  ws.getRow(3).height = 20;
  ws.getRow(4).height = 18;
  ws.getRow(5).height = 15;

  // Subject group headers (Rows 3-5)
  const subLabels = ['1st', '2nd', 'Total', 'Exam', 'Total', 'Grade', 'Pos'];
  const maxLabels = [20, 20, 40, 60, 100, 'A-E', 'Rank'];

  subjectCols.forEach((sc, idx) => {
    const shade = idx % 2 === 0 ? 'FFE2E8F0' : 'FFF1F5F9';
    ws.mergeCells(`${sc.t1}3:${sc.tot2}3`);
    const nameCell = ws.getCell(`${sc.t1}3`);
    nameCell.value = sc.subject.name.toUpperCase();
    nameCell.font = { name: 'Calibri', size: 8.5, bold: true, color: { argb: INK_ARGB } };
    nameCell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    nameCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: shade } };

    const caLabel = ws.getCell(`${sc.grade}3`);
    caLabel.value = 'C/A';
    caLabel.font = { name: 'Calibri', size: 8, bold: true, color: { argb: 'FF475569' } };
    caLabel.alignment = { vertical: 'middle', horizontal: 'center' };
    caLabel.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: shade } };

    const caCell = ws.getCell(`${sc.pos}3`);
    const tot2Range = `${sc.tot2}$${DATA_START_ROW}:${sc.tot2}$${lastRow}`;
    const caFormula =
      schoolClass.metadata.caMode === 'allStudents'
        ? `IF(COUNT(${tot2Range})=0,"",ROUND(SUM(${tot2Range})/COUNTA($B$${DATA_START_ROW}:$B$${lastRow}),0))`
        : `IF(COUNT(${tot2Range})=0,"",ROUND(AVERAGE(${tot2Range}),0))`;
    const cachedCA = isBlankTemplate
      ? undefined
      : computed.subjectSummaries[sc.subject.id]?.classAverage ?? undefined;
    caCell.value = cachedCA !== undefined ? { formula: caFormula, result: cachedCA } : { formula: caFormula };
    caCell.font = { name: 'Calibri', size: 8.5, bold: true, color: { argb: INK_ARGB } };
    caCell.alignment = { vertical: 'middle', horizontal: 'center' };
    caCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };

    for (let k = 0; k < 7; k++) {
      const c = sc.startCol + k;
      ws.getCell(3, c).border = {
        top: { style: 'medium', color: { argb: BORDER_COLOR } },
        bottom: { style: 'thin', color: { argb: BORDER_COLOR } },
        left: { style: k === 0 ? 'medium' : 'thin', color: { argb: BORDER_COLOR } },
        right: { style: k === 6 ? 'medium' : 'thin', color: { argb: BORDER_COLOR } },
      };

      const r4 = ws.getCell(4, c);
      r4.value = subLabels[k];
      r4.font = { name: 'Calibri', size: 8, bold: true };
      r4.alignment = { vertical: 'middle', horizontal: 'center' };
      r4.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SUBHEADER_BG } };
      r4.border = {
        top: { style: 'thin', color: { argb: BORDER_COLOR } },
        bottom: { style: 'thin', color: { argb: BORDER_COLOR } },
        left: { style: k === 0 ? 'medium' : 'thin', color: { argb: BORDER_COLOR } },
        right: { style: k === 6 ? 'medium' : 'thin', color: { argb: BORDER_COLOR } },
      };

      const r5 = ws.getCell(5, c);
      r5.value = maxLabels[k];
      r5.font = { name: 'Calibri', size: 7.5, italic: true, color: { argb: 'FF475569' } };
      r5.alignment = { vertical: 'middle', horizontal: 'center' };
      r5.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
      r5.border = {
        top: { style: 'thin', color: { argb: BORDER_COLOR } },
        bottom: { style: 'medium', color: { argb: BORDER_COLOR } },
        left: { style: k === 0 ? 'medium' : 'thin', color: { argb: BORDER_COLOR } },
        right: { style: k === 6 ? 'medium' : 'thin', color: { argb: BORDER_COLOR } },
      };
    }
  });

  // Summary end headers (TOTAL, PER, POSITION)
  const endLabels = ['TOTAL', 'PER', 'POSITION'];
  endLabels.forEach((lbl, idx) => {
    const c = endStart + idx;
    ws.mergeCells(3, c, 5, c);
    const cell = ws.getCell(3, c);
    cell.value = lbl;
    cell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HEADER_BG } };
    cell.border = {
      top: { style: 'medium', color: { argb: BORDER_COLOR } },
      bottom: { style: 'medium', color: { argb: BORDER_COLOR } },
      left: { style: idx === 0 ? 'medium' : 'thin', color: { argb: BORDER_COLOR } },
      right: { style: idx === 2 ? 'medium' : 'thin', color: { argb: BORDER_COLOR } },
    };
  });

  // Data rows
  for (let i = 0; i < rowCount; i++) {
    const r = DATA_START_ROW + i;
    const student: Student | undefined = isBlankTemplate ? undefined : schoolClass.students[i];
    const compRow = student ? computed.rows[student.id] : undefined;
    ws.getRow(r).height = 17;

    const snCell = ws.getCell(r, 1);
    snCell.value = { formula: `IF(B${r}="","",ROW()-${DATA_START_ROW - 1})`, result: student ? i + 1 : undefined };
    snCell.font = { name: 'Calibri', size: 9 };
    snCell.alignment = { vertical: 'middle', horizontal: 'center' };
    snCell.border = LIGHT_CELL_BORDER;

    const nameCell = ws.getCell(r, 2);
    nameCell.value = student ? student.name : '';
    nameCell.font = { name: 'Calibri', size: 9, bold: false };
    nameCell.alignment = { vertical: 'middle', horizontal: 'left' };
    nameCell.border = { ...LIGHT_CELL_BORDER, right: { style: 'medium', color: { argb: BORDER_COLOR } } };

    const tot2Refs: string[] = [];

    subjectCols.forEach((sc) => {
      const entry = student?.scores[sc.subject.id];
      const comp = compRow?.subjects[sc.subject.id];
      tot2Refs.push(`${sc.tot2}${r}`);

      // 1st test (input)
      const c1 = ws.getCell(r, sc.startCol);
      if (entry?.test1 !== null && entry?.test1 !== undefined) c1.value = entry.test1;
      c1.dataValidation = {
        type: 'decimal',
        operator: 'between',
        allowBlank: true,
        formulae: [0, 20],
        showErrorMessage: true,
        errorTitle: 'Invalid 1st Test Score',
        error: 'Enter a number between 0 and 20.',
      };

      // 2nd test (input)
      const c2 = ws.getCell(r, sc.startCol + 1);
      if (entry?.test2 !== null && entry?.test2 !== undefined) c2.value = entry.test2;
      c2.dataValidation = {
        type: 'decimal',
        operator: 'between',
        allowBlank: true,
        formulae: [0, 20],
        showErrorMessage: true,
        errorTitle: 'Invalid 2nd Test Score',
        error: 'Enter a number between 0 and 20.',
      };

      // Total 1 = 1st + 2nd
      const ct1 = ws.getCell(r, sc.startCol + 2);
      const t1Formula = `IF(COUNT(${sc.t1}${r}:${sc.t2}${r})=0,"",SUM(${sc.t1}${r}:${sc.t2}${r}))`;
      ct1.value =
        comp?.total1 !== null && comp?.total1 !== undefined
          ? { formula: t1Formula, result: comp.total1 }
          : { formula: t1Formula };
      ct1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };

      // Exam (input)
      const cex = ws.getCell(r, sc.startCol + 3);
      if (entry?.exam !== null && entry?.exam !== undefined) cex.value = entry.exam;
      cex.dataValidation = {
        type: 'decimal',
        operator: 'between',
        allowBlank: true,
        formulae: [0, 60],
        showErrorMessage: true,
        errorTitle: 'Invalid Exam Score',
        error: 'Enter a number between 0 and 60.',
      };

      // Total 2 = Total 1 + Exam
      const ct2 = ws.getCell(r, sc.startCol + 4);
      const t2Formula = `IF(AND(${sc.tot1}${r}="",${sc.exam}${r}=""),"",IF(ISNUMBER(${sc.tot1}${r}),${sc.tot1}${r},0)+IF(ISNUMBER(${sc.exam}${r}),${sc.exam}${r},0))`;
      ct2.value =
        comp?.total2 !== null && comp?.total2 !== undefined
          ? { formula: t2Formula, result: comp.total2 }
          : { formula: t2Formula };
      ct2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };

      // Grade
      const cg = ws.getCell(r, sc.startCol + 5);
      const gFormula = `IF(${sc.tot2}${r}="","",IF(${sc.tot2}${r}>=70,"A",IF(${sc.tot2}${r}>=60,"B",IF(${sc.tot2}${r}>=50,"C",IF(${sc.tot2}${r}>=45,"D","E")))))`;
      cg.value = comp?.grade ? { formula: gFormula, result: comp.grade } : { formula: gFormula };

      // Position
      const cp = ws.getCell(r, sc.startCol + 6);
      const pFormula = ordinalRankFormula(
        `${sc.tot2}${r}`,
        `$${sc.tot2}$${DATA_START_ROW}:$${sc.tot2}$${lastRow}`
      );
      cp.value = comp?.positionText
        ? { formula: pFormula, result: comp.positionText }
        : { formula: pFormula };

      const failT1 = entry?.test1 !== null && entry?.test1 !== undefined && entry.test1 < 10;
      const failT2 = entry?.test2 !== null && entry?.test2 !== undefined && entry.test2 < 10;
      const failExam = entry?.exam !== null && entry?.exam !== undefined && entry.exam < 30;
      const failScore = Boolean(comp && isFailingScore(comp.total2));
      const failGrade = Boolean(comp && isFailingGrade(comp.grade));

      [c1, c2, ct1, cex, ct2, cg, cp].forEach((cell, k) => {
        const isRed =
          (k === 0 && failT1) ||
          (k === 1 && failT2) ||
          (k === 3 && failExam) ||
          (k === 4 && failScore) ||
          (k === 5 && failGrade);
        cell.font = {
          name: 'Calibri',
          size: 8.5,
          bold: k === 2 || k === 4 || k === 5 || isRed,
          color: { argb: isRed ? RED_ARGB : INK_ARGB },
        };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
        cell.border = {
          top: { style: 'thin', color: { argb: LIGHT_BORDER } },
          bottom: { style: 'thin', color: { argb: LIGHT_BORDER } },
          left: { style: k === 0 ? 'medium' : 'thin', color: { argb: k === 0 ? BORDER_COLOR : LIGHT_BORDER } },
          right: { style: k === 6 ? 'medium' : 'thin', color: { argb: k === 6 ? BORDER_COLOR : LIGHT_BORDER } },
        };
      });
    });

    // End summary columns
    const refsList = tot2Refs.join(',');
    const gtCell = ws.getCell(r, endStart);
    const gtFormula =
      refsList.length > 0 ? `IF(COUNT(${refsList})=0,"",SUM(${refsList}))` : '""';
    gtCell.value =
      compRow && compRow.subjectsOffered > 0
        ? { formula: gtFormula, result: compRow.grandTotal }
        : { formula: gtFormula };
    gtCell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: INK_ARGB } };
    gtCell.alignment = { vertical: 'middle', horizontal: 'center' };
    gtCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
    gtCell.border = {
      ...LIGHT_CELL_BORDER,
      left: { style: 'medium', color: { argb: BORDER_COLOR } },
    };

    const perCell = ws.getCell(r, endStart + 1);
    const perFormula =
      refsList.length > 0
        ? `IF(COUNT(${refsList})=0,"",${totalCol}${r}/COUNT(${refsList}))`
        : '""';
    perCell.value =
      compRow && compRow.percentageExact !== null
        ? { formula: perFormula, result: compRow.percentageExact }
        : { formula: perFormula };
    perCell.numFmt = schoolClass.level === 'JSS' ? '0.0"%"' : '0"%"';
    perCell.font = {
      name: 'Calibri',
      size: 9,
      bold: true,
      color: {
        argb:
          compRow && compRow.percentageExact !== null && compRow.percentageExact <= 49
            ? RED_ARGB
            : INK_ARGB,
      },
    };
    perCell.alignment = { vertical: 'middle', horizontal: 'center' };
    perCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
    perCell.border = LIGHT_CELL_BORDER;

    const opCell = ws.getCell(r, endStart + 2);
    const opFormula = ordinalRankFormula(
      `${perCol}${r}`,
      `$${perCol}$${DATA_START_ROW}:$${perCol}$${lastRow}`
    );
    opCell.value = compRow?.overallPositionText
      ? { formula: opFormula, result: compRow.overallPositionText }
      : { formula: opFormula };
    opCell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: INK_ARGB } };
    opCell.alignment = { vertical: 'middle', horizontal: 'center' };
    opCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
    opCell.border = {
      ...LIGHT_CELL_BORDER,
      right: { style: 'medium', color: { argb: BORDER_COLOR } },
    };
  }

  // Bottom C.A. footer row
  const footRow = lastRow + 1;
  ws.getRow(footRow).height = 19;
  ws.mergeCells(`A${footRow}:B${footRow}`);
  const footLabel = ws.getCell(`A${footRow}`);
  footLabel.value = 'CLASS AVERAGE (C.A.)';
  footLabel.font = { name: 'Calibri', size: 9, bold: true, color: { argb: INK_ARGB } };
  footLabel.alignment = { vertical: 'middle', horizontal: 'right' };
  footLabel.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SUBHEADER_BG } };
  footLabel.border = THIN_BORDER;

  subjectCols.forEach((sc) => {
    const tot2Range = `${sc.tot2}$${DATA_START_ROW}:${sc.tot2}$${lastRow}`;
    ws.mergeCells(`${sc.t1}${footRow}:${sc.exam}${footRow}`);
    const sumCell = ws.getCell(`${sc.t1}${footRow}`);
    sumCell.value = { formula: `IF(COUNT(${tot2Range})=0,"",SUM(${tot2Range}))` };
    sumCell.font = { name: 'Calibri', size: 8, italic: true, color: { argb: 'FF475569' } };
    sumCell.alignment = { vertical: 'middle', horizontal: 'center' };
    sumCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SUBHEADER_BG } };

    ws.mergeCells(`${sc.tot2}${footRow}:${sc.pos}${footRow}`);
    const avgCell = ws.getCell(`${sc.tot2}${footRow}`);
    avgCell.value = { formula: `${sc.pos}3` };
    avgCell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: INK_ARGB } };
    avgCell.alignment = { vertical: 'middle', horizontal: 'center' };
    avgCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SUBHEADER_BG } };

    for (let k = 0; k < 7; k++) {
      ws.getCell(footRow, sc.startCol + k).border = {
        top: { style: 'medium', color: { argb: BORDER_COLOR } },
        bottom: { style: 'medium', color: { argb: BORDER_COLOR } },
        left: { style: k === 0 ? 'medium' : 'thin', color: { argb: BORDER_COLOR } },
        right: { style: k === 6 ? 'medium' : 'thin', color: { argb: BORDER_COLOR } },
      };
    }
  });

  ws.mergeCells(footRow, endStart, footRow, endStart + 2);
  const classAvgEnd = ws.getCell(footRow, endStart);
  classAvgEnd.value = {
    formula: `IF(COUNT(${perCol}${DATA_START_ROW}:${perCol}${lastRow})=0,"",ROUND(AVERAGE(${perCol}${DATA_START_ROW}:${perCol}${lastRow}),1))`,
  };
  classAvgEnd.numFmt = '0.0"%"';
  classAvgEnd.font = { name: 'Calibri', size: 9, bold: true };
  classAvgEnd.alignment = { vertical: 'middle', horizontal: 'center' };
  classAvgEnd.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SUBHEADER_BG } };
  classAvgEnd.border = THIN_BORDER;

  // Live Excel Conditional Formatting: test < 10, exam < 30, total 2 < 50, and grade D/E in RED
  subjectCols.forEach((sc) => {
    ws.addConditionalFormatting({
      ref: `${sc.t1}${DATA_START_ROW}:${sc.t1}${lastRow}`,
      rules: [
        {
          type: 'expression',
          priority: 1,
          formulae: [`AND(ISNUMBER(${sc.t1}${DATA_START_ROW}),${sc.t1}${DATA_START_ROW}<10)`],
          style: { font: { color: { argb: RED_ARGB }, bold: true } },
        },
      ],
    });
    ws.addConditionalFormatting({
      ref: `${sc.t2}${DATA_START_ROW}:${sc.t2}${lastRow}`,
      rules: [
        {
          type: 'expression',
          priority: 2,
          formulae: [`AND(ISNUMBER(${sc.t2}${DATA_START_ROW}),${sc.t2}${DATA_START_ROW}<10)`],
          style: { font: { color: { argb: RED_ARGB }, bold: true } },
        },
      ],
    });
    ws.addConditionalFormatting({
      ref: `${sc.exam}${DATA_START_ROW}:${sc.exam}${lastRow}`,
      rules: [
        {
          type: 'expression',
          priority: 3,
          formulae: [`AND(ISNUMBER(${sc.exam}${DATA_START_ROW}),${sc.exam}${DATA_START_ROW}<30)`],
          style: { font: { color: { argb: RED_ARGB }, bold: true } },
        },
      ],
    });
    ws.addConditionalFormatting({
      ref: `${sc.tot2}${DATA_START_ROW}:${sc.tot2}${lastRow}`,
      rules: [
        {
          type: 'expression',
          priority: 4,
          formulae: [`AND(ISNUMBER(${sc.tot2}${DATA_START_ROW}),${sc.tot2}${DATA_START_ROW}<50)`],
          style: { font: { color: { argb: RED_ARGB }, bold: true } },
        },
      ],
    });
    ws.addConditionalFormatting({
      ref: `${sc.grade}${DATA_START_ROW}:${sc.grade}${lastRow}`,
      rules: [
        {
          type: 'expression',
          priority: 5,
          formulae: [`OR(${sc.grade}${DATA_START_ROW}="D",${sc.grade}${DATA_START_ROW}="E")`],
          style: { font: { color: { argb: RED_ARGB }, bold: true } },
        },
      ],
    });
  });

  ws.addConditionalFormatting({
    ref: `${perCol}${DATA_START_ROW}:${perCol}${lastRow}`,
    rules: [
      {
        type: 'expression',
        priority: 6,
        formulae: [`AND(ISNUMBER(${perCol}${DATA_START_ROW}),${perCol}${DATA_START_ROW}<50)`],
        style: { font: { color: { argb: RED_ARGB }, bold: true } },
      },
    ],
  });

  ws.pageSetup.printTitlesRow = '1:5';
  ws.pageSetup.printTitlesColumn = 'A:B';

  return { ws, subjectCols, totalCol, perCol, posCol, lastRow };
}

function buildStudentDetailsTab(
  wb: ExcelJS.Workbook,
  schoolClass: SchoolClass,
  isBlankTemplate: boolean,
  rowCount: number
): void {
  const ws = wb.addWorksheet('Student Details', {
    views: [{ state: 'frozen', xSplit: 2, ySplit: 2 }],
  });

  const headers = [
    'S/N', 'Student Name', 'Admission No', 'Report No', 'House',
    'Times Present', 'Times Punctual', 'Times Absent',
    'Char: Attendance', 'Char: Attentiveness', 'Char: Punctuality', 'Char: Neatness',
    'Char: Politeness', 'Char: Self Control', 'Char: Relationship',
    'Skill: Handwriting', 'Skill: Drama', 'Skill: Music', 'Skill: Crafts',
    'Skill: Clubs', 'Skill: Hobbies', 'Skill: Sports',
    'Class Teacher Remark', 'Class Teacher Sign',
    'Guidance Counsellor', 'Housemaster Remark',
    'Principal Remark', 'Date',
  ];

  ws.mergeCells(`A1:${colLetter(headers.length)}1`);
  const banner = ws.getCell('A1');
  banner.value = `${schoolClass.name} — STUDENT ATTENDANCE, CHARACTER, PRACTICAL SKILLS & REMARKS (LINKED TO RESULT SHEET)`;
  banner.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
  banner.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HEADER_BG } };
  banner.alignment = { vertical: 'middle', horizontal: 'left' };
  ws.getRow(1).height = 22;

  ws.getRow(2).height = 24;
  headers.forEach((h, idx) => {
    const cell = ws.getCell(2, idx + 1);
    cell.value = h;
    cell.font = { name: 'Calibri', size: 8.5, bold: true };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SUBHEADER_BG } };
    cell.border = THIN_BORDER;
    ws.getColumn(idx + 1).width = idx === 1 ? 26 : idx >= 22 && idx <= 26 ? 24 : idx === 0 ? 5 : 11;
  });

  for (let i = 0; i < rowCount; i++) {
    const r = 3 + i;
    const bsRow = DATA_START_ROW + i;
    const st = isBlankTemplate ? undefined : schoolClass.students[i];

    ws.getCell(r, 1).value = { formula: `Broadsheet!A${bsRow}` };
    ws.getCell(r, 2).value = { formula: `Broadsheet!B${bsRow}` };
    ws.getCell(r, 3).value = st?.admissionNo ?? '';
    ws.getCell(r, 4).value = st?.reportNo ?? '';
    ws.getCell(r, 5).value = st?.house ?? '';
    if (st?.attendance.present !== null && st?.attendance.present !== undefined) {
      ws.getCell(r, 6).value = st.attendance.present;
    }
    if (st?.attendance.punctual !== null && st?.attendance.punctual !== undefined) {
      ws.getCell(r, 7).value = st.attendance.punctual;
    }
    ws.getCell(r, 8).value = {
      formula: `IF(F${r}="","",${schoolClass.metadata.schoolOpened}-F${r})`,
    };

    const ch = st?.character;
    const pr = st?.practical;
    const ratings = [
      ch?.attendance, ch?.attentiveness, ch?.punctuality, ch?.neatness,
      ch?.politeness, ch?.selfControl, ch?.relationship,
      pr?.handwriting, pr?.drama, pr?.music, pr?.crafts,
      pr?.clubs, pr?.hobbies, pr?.sports,
    ];
    ratings.forEach((val, idx) => {
      ws.getCell(r, 9 + idx).value = val ?? '';
    });

    ws.getCell(r, 23).value = st?.remarks.classTeacher ?? '';
    ws.getCell(r, 24).value = st?.remarks.classTeacherSign ?? '';
    ws.getCell(r, 25).value = st?.remarks.guidanceCounsellor ?? '';
    ws.getCell(r, 26).value = st?.remarks.housemaster ?? '';
    ws.getCell(r, 27).value = st?.remarks.principal ?? '';
    ws.getCell(r, 28).value = st?.remarks.date ?? '';

    for (let c = 1; c <= headers.length; c++) {
      const cell = ws.getCell(r, c);
      cell.font = { name: 'Calibri', size: 8.5 };
      cell.border = LIGHT_CELL_BORDER;
      if (c >= 6 && c <= 22) {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      }
    }
  }
}

function buildJSSResultTab(
  wb: ExcelJS.Workbook,
  tabName: string,
  schoolClass: SchoolClass,
  subjectCols: SubjectColMap[],
  perCol: string,
  posCol: string,
  lastRow: number,
  fixedStudentName?: string
): void {
  const ws = wb.addWorksheet(tabName, {
    views: [{ showGridLines: false }],
    pageSetup: {
      orientation: 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 1,
      paperSize: 9,
      margins: { left: 0.3, right: 0.3, top: 0.25, bottom: 0.25, header: 0.1, footer: 0.1 },
    },
  });

  // Columns A..M (13 columns: SUBJECT + (a)..(l))
  const widths = [28, 5.5, 5.5, 5, 5.5, 5.5, 5.8, 5.5, 5.5, 5.8, 6.2, 5.2, 7.5];
  widths.forEach((w, idx) => {
    ws.getColumn(idx + 1).width = w;
  });

  const detLastRow = 3 + (lastRow - DATA_START_ROW);
  const nameRef = fixedStudentName ? `$B$1` : `$B$1`;
  const matchBS = `MATCH(${nameRef},Broadsheet!$B$${DATA_START_ROW}:$B$${lastRow},0)`;
  const matchDet = `MATCH(${nameRef},'Student Details'!$B$3:$B$${detLastRow},0)`;

  // Row 1: Selector bar (excluded from print area)
  if (!fixedStudentName) {
    ws.getCell('A1').value = 'SELECT STUDENT (NOT PRINTED):';
    ws.getCell('A1').font = { name: 'Calibri', size: 8.5, bold: true, color: { argb: 'FF475569' } };
    ws.mergeCells('B1:G1');
    const sel = ws.getCell('B1');
    sel.value = schoolClass.students[0]?.name ?? '';
    sel.font = { name: 'Calibri', size: 9.5, bold: true };
    sel.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF9C3' } };
    sel.border = THIN_BORDER;
    sel.dataValidation = {
      type: 'list',
      allowBlank: false,
      formulae: [`Broadsheet!$B$${DATA_START_ROW}:$B$${lastRow}`],
    };
  } else {
    ws.getCell('B1').value = fixedStudentName;
    ws.getRow(1).hidden = true;
  }

  // Row 2: Spacer
  ws.getRow(2).height = 6;

  // Rows 3-5: School Header
  ws.mergeCells('A3:M3');
  const h1 = ws.getCell('A3');
  h1.value = 'STAR DIAMOND COLLEGE, ONDO.';
  h1.font = { name: 'Arial Black', size: 17, bold: true, color: { argb: INK_ARGB } };
  h1.alignment = { vertical: 'middle', horizontal: 'center' };
  ws.getRow(3).height = 25;

  ws.mergeCells('A4:M4');
  const h2 = ws.getCell('A4');
  h2.value = 'Road 8, Akinnawonu Street, Ade-Super Ondo City, Ondo State.';
  h2.font = { name: 'Arial', size: 9.5, color: { argb: INK_ARGB } };
  h2.alignment = { vertical: 'middle', horizontal: 'center' };
  ws.getRow(4).height = 15;

  ws.mergeCells('D5:J5');
  const motto = ws.getCell('D5');
  motto.value = 'MOTTO: DIAMOND FOREVER';
  motto.font = { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FFFFFFFF' } };
  motto.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COMPOSITE_BG } };
  motto.alignment = { vertical: 'middle', horizontal: 'center' };
  ws.getRow(5).height = 17;

  // Metadata rows 7-10
  ws.getRow(6).height = 6;
  const setMeta = (range: string, label: string, valRange: string, value: ExcelJS.CellValue) => {
    if (range.includes(':')) ws.mergeCells(range);
    const lc = ws.getCell(range.split(':')[0]);
    lc.value = label;
    lc.font = { name: 'Arial', size: 8.5, bold: true };
    lc.alignment = { vertical: 'bottom', horizontal: 'left' };

    if (valRange.includes(':')) ws.mergeCells(valRange);
    const vc = ws.getCell(valRange.split(':')[0]);
    vc.value = value;
    vc.font = { name: 'Arial', size: 9, bold: true };
    vc.alignment = { vertical: 'bottom', horizontal: 'left' };
    vc.border = { bottom: { style: 'dotted', color: { argb: BORDER_COLOR } } };
  };

  setMeta('A7', 'REPORT FOR:', 'B7:E7', schoolClass.metadata.session);
  setMeta('F7:G7', 'TERM:', 'H7:J7', schoolClass.metadata.term);
  setMeta('K7', 'No.', 'L7:M7', { formula: `IFERROR(INDEX('Student Details'!$D$3:$D$${detLastRow},${matchDet}),"")` });

  setMeta('A8', 'NAME:', 'B8:G8', { formula: `IFERROR(${nameRef},"")` });
  setMeta('H8:I8', 'CLASS:', 'J8:M8', schoolClass.displayClassName);

  setMeta('A9', 'ADMISSION NO.:', 'B9:G9', { formula: `IFERROR(INDEX('Student Details'!$C$3:$C$${detLastRow},${matchDet}),"")` });
  setMeta('H9:I9', 'POSITION:', 'J9:M9', { formula: `IFERROR(INDEX(Broadsheet!$${posCol}$${DATA_START_ROW}:$${posCol}$${lastRow},${matchBS}),"")` });

  setMeta('A10', 'NO IN CLASS:', 'B10:G10', { formula: `COUNTA(Broadsheet!$B$${DATA_START_ROW}:$B$${lastRow})` });
  setMeta('H10:I10', 'AVERAGE:', 'J10:M10', { formula: `IFERROR(ROUND(INDEX(Broadsheet!$${perCol}$${DATA_START_ROW}:$${perCol}$${lastRow},${matchBS}),1),"")` });

  [7, 8, 9, 10].forEach((r) => (ws.getRow(r).height = 16));

  // Attendance box (rows 12-14)
  ws.getRow(11).height = 5;
  const attRows: Array<[number, string, ExcelJS.CellValue]> = [
    [12, 'No of Times School Opened', schoolClass.metadata.schoolOpened],
    [13, 'No of Time Present', { formula: `IFERROR(INDEX('Student Details'!$F$3:$F$${detLastRow},${matchDet}),"")` }],
    [14, 'No of Time Absent', { formula: `IFERROR(INDEX('Student Details'!$H$3:$H$${detLastRow},${matchDet}),"")` }],
  ];
  attRows.forEach(([r, lbl, val]) => {
    ws.getRow(r).height = 15;
    ws.mergeCells(`B${r}:E${r}`);
    const lc = ws.getCell(`B${r}`);
    lc.value = lbl;
    lc.font = { name: 'Arial', size: 8.5, bold: true };
    ws.mergeCells(`F${r}:G${r}`);
    const vc = ws.getCell(`F${r}`);
    vc.value = val;
    vc.font = { name: 'Arial', size: 9, bold: true };
    vc.alignment = { horizontal: 'center' };
    vc.border = { bottom: { style: 'dotted', color: { argb: BORDER_COLOR } } };
    ws.getCell(r, 1).border = { left: { style: 'thin', color: { argb: BORDER_COLOR } } };
    ws.getCell(r, 13).border = { right: { style: 'thin', color: { argb: BORDER_COLOR } } };
  });
  for (let c = 1; c <= 13; c++) {
    ws.getCell(12, c).border = { ...ws.getCell(12, c).border, top: { style: 'thin', color: { argb: BORDER_COLOR } } };
    ws.getCell(14, c).border = { ...ws.getCell(14, c).border, bottom: { style: 'thin', color: { argb: BORDER_COLOR } } };
  }

  // Subject table headers (rows 15-16)
  ws.mergeCells('A15:A16');
  const subjHdr = ws.getCell('A15');
  subjHdr.value = 'SUBJECT';
  subjHdr.font = { name: 'Arial', size: 12, bold: true };
  subjHdr.alignment = { vertical: 'middle', horizontal: 'center' };
  subjHdr.border = THIN_BORDER;

  const colLettersRow = ['(a)', '(b)', '(c)', '(d)', '(e)', '(f)', '(g)', '(h)', '(i)', '(j)', '(k)', '(l)'];
  const colTitlesRow = [
    'Periodic Test 1',
    'Periodic Test 2',
    'Periodic Test 3',
    'Overall Test',
    "End of Term Test's score",
    "Overall End of Term's Score",
    "Last Term's Cum. Score",
    'Cumulative Score for this Term',
    'Class Average',
    'Position',
    'Grade',
    "Teacher's Signature",
  ];
  ws.getRow(15).height = 14;
  ws.getRow(16).height = 68;
  colLettersRow.forEach((ltr, idx) => {
    const c = 2 + idx;
    const c15 = ws.getCell(15, c);
    c15.value = ltr;
    c15.font = { name: 'Arial', size: 8, bold: true };
    c15.alignment = { vertical: 'middle', horizontal: 'center' };
    c15.border = THIN_BORDER;

    const c16 = ws.getCell(16, c);
    c16.value = colTitlesRow[idx];
    c16.font = { name: 'Arial', size: 7.5, bold: true };
    c16.alignment = { vertical: 'bottom', horizontal: 'center', textRotation: 90, wrapText: true };
    c16.border = THIN_BORDER;
  });

  // Subject rows (with composite shading & sub-subjects)
  let curRow = 17;
  const scoreRows: number[] = [];

  subjectCols.forEach((sc) => {
    const r = curRow++;
    scoreRows.push(r);
    ws.getRow(r).height = 14.5;

    const labelCell = ws.getCell(r, 1);
    labelCell.value = sc.subject.name;
    labelCell.font = {
      name: 'Arial',
      size: 7.5,
      bold: true,
      italic: Boolean(sc.subject.isComposite),
      color: { argb: sc.subject.isComposite ? 'FFFFFFFF' : INK_ARGB },
    };
    if (sc.subject.isComposite) {
      labelCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COMPOSITE_BG } };
    }
    labelCell.alignment = { vertical: 'middle', horizontal: 'left' };
    labelCell.border = THIN_BORDER;

    const idxBS = (col: string) =>
      `IFERROR(INDEX(Broadsheet!$${col}$${DATA_START_ROW}:$${col}$${lastRow},${matchBS}),"")`;

    const formulas: Array<ExcelJS.CellValue> = [
      { formula: `IF(${idxBS(sc.t1)}="","",${idxBS(sc.t1)})` },          // (a) test1
      { formula: `IF(${idxBS(sc.t2)}="","",${idxBS(sc.t2)})` },          // (b) test2
      '',                                                                  // (c) test3
      { formula: `IF(${idxBS(sc.tot1)}="","",${idxBS(sc.tot1)})` },      // (d) total1
      { formula: `IF(${idxBS(sc.exam)}="","",${idxBS(sc.exam)})` },      // (e) exam
      { formula: `IF(${idxBS(sc.tot2)}="","",${idxBS(sc.tot2)})` },      // (f) total2
      '',                                                                  // (g) last term
      '',                                                                  // (h) cum this term
      { formula: `IF(${idxBS(sc.tot2)}="","",Broadsheet!$${sc.pos}$3)` }, // (i) C.A.
      { formula: `IF(${idxBS(sc.pos)}="","",${idxBS(sc.pos)})` },        // (j) position
      { formula: `IF(${idxBS(sc.grade)}="","",${idxBS(sc.grade)})` },    // (k) grade
      '',                                                                  // (l) signature
    ];

    formulas.forEach((val, idx) => {
      const cell = ws.getCell(r, 2 + idx);
      cell.value = val;
      cell.font = { name: 'Arial', size: 8, bold: idx === 5 || idx === 10 };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
      cell.border = THIN_BORDER;
    });

    // Sub-subject blank rows under composite headers
    if (sc.subject.subSubjects && sc.subject.subSubjects.length > 0) {
      sc.subject.subSubjects.forEach((subName) => {
        const sr = curRow++;
        ws.getRow(sr).height = 12;
        const sl = ws.getCell(sr, 1);
        sl.value = `  ${subName}`;
        sl.font = { name: 'Arial', size: 6.5, color: { argb: 'FF334155' } };
        sl.alignment = { vertical: 'middle', horizontal: 'left' };
        sl.border = THIN_BORDER;
        for (let c = 2; c <= 13; c++) {
          ws.getCell(sr, c).border = THIN_BORDER;
        }
      });
    }
  });

  // Conditional formatting on (a) Test 1 < 10, (b) Test 2 < 10, (e) Exam < 30, (f) Total 2 < 50, (k) Grade D/E
  if (scoreRows.length > 0) {
    const firstS = scoreRows[0];
    const lastS = scoreRows[scoreRows.length - 1];
    ws.addConditionalFormatting({
      ref: `B${firstS}:B${lastS}`,
      rules: [
        {
          type: 'expression',
          priority: 1,
          formulae: [`AND(ISNUMBER(B${firstS}),B${firstS}<10)`],
          style: { font: { color: { argb: RED_ARGB }, bold: true } },
        },
      ],
    });
    ws.addConditionalFormatting({
      ref: `C${firstS}:C${lastS}`,
      rules: [
        {
          type: 'expression',
          priority: 2,
          formulae: [`AND(ISNUMBER(C${firstS}),C${firstS}<10)`],
          style: { font: { color: { argb: RED_ARGB }, bold: true } },
        },
      ],
    });
    ws.addConditionalFormatting({
      ref: `F${firstS}:F${lastS}`,
      rules: [
        {
          type: 'expression',
          priority: 3,
          formulae: [`AND(ISNUMBER(F${firstS}),F${firstS}<30)`],
          style: { font: { color: { argb: RED_ARGB }, bold: true } },
        },
      ],
    });
    ws.addConditionalFormatting({
      ref: `G${firstS}:G${lastS}`,
      rules: [
        {
          type: 'expression',
          priority: 4,
          formulae: [`AND(ISNUMBER(G${firstS}),G${firstS}<50)`],
          style: { font: { color: { argb: RED_ARGB }, bold: true } },
        },
      ],
    });
    ws.addConditionalFormatting({
      ref: `L${firstS}:L${lastS}`,
      rules: [
        {
          type: 'expression',
          priority: 5,
          formulae: [`OR(L${firstS}="D",L${firstS}="E")`],
          style: { font: { color: { argb: RED_ARGB }, bold: true } },
        },
      ],
    });
  }

  // Grading key line
  const keyRow = curRow++;
  ws.getRow(keyRow).height = 14;
  ws.mergeCells(`A${keyRow}:M${keyRow}`);
  const kc = ws.getCell(`A${keyRow}`);
  kc.value = '* Delete as necessary    GRADE: A=Excellent;  B=Good;  C=Average;  D=Below Average;  E=Poor';
  kc.font = { name: 'Arial', size: 7.5, bold: true };
  kc.alignment = { vertical: 'middle', horizontal: 'center' };

  // Character Development & Practical Skill tables
  curRow++;
  const traitHeaderRow = curRow++;
  ws.getRow(traitHeaderRow).height = 18;
  ws.getCell(`A${traitHeaderRow}`).value = 'CHARACTER DEVELOPMENT (A-E)';
  ws.getCell(`A${traitHeaderRow}`).font = { name: 'Arial', size: 7.5, bold: true };
  ws.getCell(`A${traitHeaderRow}`).border = THIN_BORDER;
  ['CT', 'HM', 'GC'].forEach((h, i) => {
    const c = ws.getCell(traitHeaderRow, 2 + i);
    c.value = h;
    c.font = { name: 'Arial', size: 7.5, bold: true };
    c.alignment = { horizontal: 'center', vertical: 'middle' };
    c.border = THIN_BORDER;
  });

  ws.mergeCells(`F${traitHeaderRow}:I${traitHeaderRow}`);
  ws.getCell(`F${traitHeaderRow}`).value = 'PRACTICAL SKILL (A-E)';
  ws.getCell(`F${traitHeaderRow}`).font = { name: 'Arial', size: 7.5, bold: true };
  ws.getCell(`F${traitHeaderRow}`).border = THIN_BORDER;
  ws.mergeCells(`J${traitHeaderRow}:K${traitHeaderRow}`);
  ws.getCell(`J${traitHeaderRow}`).value = 'GRADE';
  ws.getCell(`J${traitHeaderRow}`).font = { name: 'Arial', size: 7.5, bold: true };
  ws.getCell(`J${traitHeaderRow}`).alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getCell(`J${traitHeaderRow}`).border = THIN_BORDER;
  ws.mergeCells(`L${traitHeaderRow}:M${traitHeaderRow}`);
  ws.getCell(`L${traitHeaderRow}`).value = 'SIGNATURE';
  ws.getCell(`L${traitHeaderRow}`).font = { name: 'Arial', size: 7.5, bold: true };
  ws.getCell(`L${traitHeaderRow}`).alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getCell(`L${traitHeaderRow}`).border = THIN_BORDER;

  const charLabels = ['Attendance', 'Attentiveness', 'Punctuality', 'Neatness', 'Politeness', 'Self Control', 'Relation with others'];
  const skillLabels = ['Handwriting', 'Drama', 'Music', 'Crafts', 'Clubs', 'Hobbies', 'Sports'];
  const charCols = ['I', 'J', 'K', 'L', 'M', 'N', 'O'];
  const skillCols = ['P', 'Q', 'R', 'S', 'T', 'U', 'V'];

  for (let i = 0; i < 7; i++) {
    const r = curRow++;
    ws.getRow(r).height = 13;
    const cl = ws.getCell(r, 1);
    cl.value = charLabels[i];
    cl.font = { name: 'Arial', size: 7.5 };
    cl.border = THIN_BORDER;

    const ct = ws.getCell(r, 2);
    ct.value = { formula: `IFERROR(INDEX('Student Details'!$${charCols[i]}$3:$${charCols[i]}$${detLastRow},${matchDet}),"")` };
    ct.font = { name: 'Arial', size: 8, bold: true };
    ct.alignment = { horizontal: 'center', vertical: 'middle' };
    ct.border = THIN_BORDER;
    ws.getCell(r, 3).border = THIN_BORDER;
    ws.getCell(r, 4).border = THIN_BORDER;

    ws.mergeCells(`F${r}:I${r}`);
    const sl = ws.getCell(`F${r}`);
    sl.value = skillLabels[i];
    sl.font = { name: 'Arial', size: 7.5 };
    sl.border = THIN_BORDER;

    ws.mergeCells(`J${r}:K${r}`);
    const sg = ws.getCell(`J${r}`);
    sg.value = { formula: `IFERROR(INDEX('Student Details'!$${skillCols[i]}$3:$${skillCols[i]}$${detLastRow},${matchDet}),"")` };
    sg.font = { name: 'Arial', size: 8, bold: true };
    sg.alignment = { horizontal: 'center', vertical: 'middle' };
    sg.border = THIN_BORDER;

    ws.mergeCells(`L${r}:M${r}`);
    ws.getCell(`L${r}`).border = THIN_BORDER;
  }

  // Remarks
  curRow++;
  const addRemark = (r: number, leftLabel: string, leftFormula: string, rightLabel: string, rightFormula: string) => {
    ws.getRow(r).height = 16;
    ws.mergeCells(`A${r}:F${r}`);
    ws.getCell(`A${r}`).value = leftFormula
      ? { formula: `"${leftLabel}: "&IFERROR(${leftFormula},"")` }
      : leftLabel;
    ws.getCell(`A${r}`).font = { name: 'Arial', size: 8 };
    ws.getCell(`A${r}`).border = { bottom: { style: 'dotted', color: { argb: BORDER_COLOR } } };

    ws.mergeCells(`G${r}:M${r}`);
    ws.getCell(`G${r}`).value = rightFormula
      ? { formula: `"${rightLabel}: "&IFERROR(${rightFormula},"")` }
      : rightLabel;
    ws.getCell(`G${r}`).font = { name: 'Arial', size: 8 };
    ws.getCell(`G${r}`).border = { bottom: { style: 'dotted', color: { argb: BORDER_COLOR } } };
  };

  addRemark(
    curRow++,
    "Class Teacher's Remark",
    `INDEX('Student Details'!$W$3:$W$${detLastRow},${matchDet})`,
    "Housemaster's Remarks",
    `INDEX('Student Details'!$Z$3:$Z$${detLastRow},${matchDet})`
  );
  addRemark(curRow++, 'Signature', `INDEX('Student Details'!$X$3:$X$${detLastRow},${matchDet})`, "Principal's Remarks", `INDEX('Student Details'!$AA$3:$AA$${detLastRow},${matchDet})`);
  addRemark(curRow++, "Guidance Counsellor's comments", `INDEX('Student Details'!$Y$3:$Y$${detLastRow},${matchDet})`, 'Date', `INDEX('Student Details'!$AB$3:$AB$${detLastRow},${matchDet})`);
  addRemark(curRow++, `Next Term Begins: ${schoolClass.metadata.nextTermBegins}`, '', '', '');

  ws.pageSetup.printArea = `A3:M${curRow - 1}`;
}

function buildSSResultTab(
  wb: ExcelJS.Workbook,
  tabName: string,
  schoolClass: SchoolClass,
  subjectCols: SubjectColMap[],
  perCol: string,
  lastRow: number,
  fixedStudentName?: string
): void {
  const ws = wb.addWorksheet(tabName, {
    views: [{ showGridLines: false }],
    pageSetup: {
      orientation: 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 1,
      paperSize: 9,
      margins: { left: 0.25, right: 0.25, top: 0.2, bottom: 0.2, header: 0.1, footer: 0.1 },
    },
  });

  // Columns: A = label (26), B = Mark Obtained (5.5), C.. = subject columns (17+)
  const numSubj = Math.max(subjectCols.length, 1);
  const lastCol = colLetter(2 + numSubj);
  ws.getColumn(1).width = 27;
  ws.getColumn(2).width = 5;
  for (let i = 0; i < numSubj; i++) {
    ws.getColumn(3 + i).width = 4.6;
  }

  const detLastRow = 3 + (lastRow - DATA_START_ROW);
  const nameRef = `$B$1`;
  const matchBS = `MATCH(${nameRef},Broadsheet!$B$${DATA_START_ROW}:$B$${lastRow},0)`;
  const matchDet = `MATCH(${nameRef},'Student Details'!$B$3:$B$${detLastRow},0)`;

  if (!fixedStudentName) {
    ws.getCell('A1').value = 'SELECT STUDENT (NOT PRINTED):';
    ws.getCell('A1').font = { name: 'Calibri', size: 8.5, bold: true, color: { argb: 'FF475569' } };
    ws.mergeCells('B1:H1');
    const sel = ws.getCell('B1');
    sel.value = schoolClass.students[0]?.name ?? '';
    sel.font = { name: 'Calibri', size: 9.5, bold: true };
    sel.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF9C3' } };
    sel.border = THIN_BORDER;
    sel.dataValidation = {
      type: 'list',
      allowBlank: false,
      formulae: [`Broadsheet!$B$${DATA_START_ROW}:$B$${lastRow}`],
    };
  } else {
    ws.getCell('B1').value = fixedStudentName;
    ws.getRow(1).hidden = true;
  }

  ws.getRow(2).height = 4;
  const headerLines: Array<[number, string, number, boolean]> = [
    [3, 'ONDO STATE OF NIGERIA', 10.5, true],
    [4, 'MINISTRY OF EDUCATION, AKURE', 13, true],
    [5, 'CONTINUOUS ASSESSMENT DOSSIER', 9.5, true],
    [6, 'STAR DIAMOND COLLEGE', 13.5, true],
    [7, 'Road 8, Adesuper, Ondo City, Ondo State.', 8.5, true],
  ];
  headerLines.forEach(([r, txt, size, bold]) => {
    ws.mergeCells(`A${r}:${lastCol}${r}`);
    const c = ws.getCell(`A${r}`);
    c.value = txt;
    c.font = { name: 'Arial', size, bold };
    c.alignment = { vertical: 'middle', horizontal: 'center' };
    ws.getRow(r).height = size + 5;
  });

  // Metadata lines (rows 9-12)
  ws.getRow(8).height = 5;
  ws.mergeCells(`A9:I9`);
  ws.getCell('A9').value = `Report for: ${schoolClass.metadata.term} TERM`;
  ws.getCell('A9').font = { name: 'Arial', size: 8.5, bold: true };
  ws.mergeCells(`J9:${lastCol}9`);
  ws.getCell('J9').value = `Term 20${schoolClass.metadata.termYear}`;
  ws.getCell('J9').font = { name: 'Arial', size: 8.5, bold: true };

  ws.mergeCells(`A10:I10`);
  ws.getCell('A10').value = { formula: `"Name of Student: "&IFERROR(${nameRef},"")` };
  ws.getCell('A10').font = { name: 'Arial', size: 8.5, bold: true };
  ws.mergeCells(`J10:${lastCol}10`);
  ws.getCell('J10').value = { formula: `"House: "&IFERROR(INDEX('Student Details'!$E$3:$E$${detLastRow},${matchDet}),"")` };
  ws.getCell('J10').font = { name: 'Arial', size: 8.5, bold: true };

  ws.mergeCells(`A11:F11`);
  ws.getCell('A11').value = `Class: ${schoolClass.displayClassName}`;
  ws.getCell('A11').font = { name: 'Arial', size: 8.5, bold: true };
  ws.mergeCells(`G11:L11`);
  ws.getCell('G11').value = { formula: `"Student Number in Class: "&COUNTA(Broadsheet!$B$${DATA_START_ROW}:$B$${lastRow})` };
  ws.getCell('G11').font = { name: 'Arial', size: 8.5, bold: true };
  ws.mergeCells(`M11:${lastCol}11`);
  ws.getCell('M11').value = { formula: `"Attendance: "&IFERROR(INDEX('Student Details'!$F$3:$F$${detLastRow},${matchDet}),"")` };
  ws.getCell('M11').font = { name: 'Arial', size: 8.5, bold: true };

  ws.mergeCells(`A12:F12`);
  ws.getCell('A12').value = `Days out of: ${schoolClass.metadata.daysOutOf}`;
  ws.getCell('A12').font = { name: 'Arial', size: 8.5, bold: true };

  // Section 1: Attendance (rows 13-18)
  ws.mergeCells(`A13:${lastCol}13`);
  ws.getCell('A13').value = '1. ATTENDANCE          (Regularity and Punctuality)';
  ws.getCell('A13').font = { name: 'Arial', size: 8.5, bold: true };

  ws.mergeCells('A14:E14');
  ws.mergeCells('F14:I14');
  ws.getCell('F14').value = 'School';
  ws.mergeCells('J14:L14');
  ws.getCell('J14').value = 'Sports';
  ws.mergeCells(`M14:${lastCol}14`);
  ws.getCell('M14').value = 'Other Activities Organised';
  ['A14', 'F14', 'J14', 'M14'].forEach((ref) => {
    const c = ws.getCell(ref);
    c.font = { name: 'Arial', size: 8, bold: true };
    c.alignment = { horizontal: 'center', vertical: 'middle' };
    c.border = THIN_BORDER;
  });

  const attData: Array<[number, string, ExcelJS.CellValue, string]> = [
    [15, 'No. of times School Opened/Activities held', schoolClass.metadata.schoolOpened, 'MUSIC'],
    [16, 'No. of times Present', { formula: `IFERROR(INDEX('Student Details'!$F$3:$F$${detLastRow},${matchDet}),"")` }, 'CRAFT'],
    [17, 'No. of times Punctual', { formula: `IFERROR(INDEX('Student Details'!$G$3:$G$${detLastRow},${matchDet}),"")` }, 'SPORT'],
    [18, 'No. of times Absent', { formula: `IFERROR(INDEX('Student Details'!$H$3:$H$${detLastRow},${matchDet}),"")` }, 'SOCIAL GATHERING'],
  ];
  attData.forEach(([r, lbl, val, act]) => {
    ws.getRow(r).height = 14;
    ws.mergeCells(`A${r}:E${r}`);
    ws.getCell(`A${r}`).value = lbl;
    ws.getCell(`A${r}`).font = { name: 'Arial', size: 7.5 };
    ws.getCell(`A${r}`).border = THIN_BORDER;

    ws.mergeCells(`F${r}:I${r}`);
    ws.getCell(`F${r}`).value = val;
    ws.getCell(`F${r}`).font = { name: 'Arial', size: 8.5, bold: true };
    ws.getCell(`F${r}`).alignment = { horizontal: 'center' };
    ws.getCell(`F${r}`).border = THIN_BORDER;

    ws.mergeCells(`J${r}:L${r}`);
    ws.getCell(`J${r}`).border = THIN_BORDER;

    ws.mergeCells(`M${r}:${lastCol}${r}`);
    ws.getCell(`M${r}`).value = act;
    ws.getCell(`M${r}`).font = { name: 'Arial', size: 7.5 };
    ws.getCell(`M${r}`).alignment = { horizontal: 'center' };
    ws.getCell(`M${r}`).border = THIN_BORDER;
  });

  // Section 2: Academic Performance (row 20+)
  ws.getRow(19).height = 5;
  ws.mergeCells(`A20:${lastCol}20`);
  ws.getCell('A20').value = '2. ACADEMIC PERFORMANCE';
  ws.getCell('A20').font = { name: 'Arial', size: 8.5, bold: true };

  // Row 21: Big % box + Mark Obtained + vertical rotated subject headers
  ws.getRow(21).height = 105;
  const pctCell = ws.getCell('A21');
  pctCell.value = {
    formula: `IFERROR(ROUND(INDEX(Broadsheet!$${perCol}$${DATA_START_ROW}:$${perCol}$${lastRow},${matchBS}),0),"")`,
  };
  pctCell.numFmt = '0" %"';
  pctCell.font = { name: 'Arial', size: 22, bold: true };
  pctCell.alignment = { vertical: 'middle', horizontal: 'center' };
  pctCell.border = THIN_BORDER;

  const moCell = ws.getCell('B21');
  moCell.value = 'Mark Obtained';
  moCell.font = { name: 'Arial', size: 7.5, bold: true };
  moCell.alignment = { vertical: 'bottom', horizontal: 'center', textRotation: 90 };
  moCell.border = THIN_BORDER;

  subjectCols.forEach((sc, idx) => {
    const c = ws.getCell(21, 3 + idx);
    c.value = sc.subject.name.toUpperCase();
    c.font = { name: 'Arial', size: 7, bold: true };
    c.alignment = { vertical: 'bottom', horizontal: 'center', textRotation: 90 };
    c.border = THIN_BORDER;
  });

  const metricRows: Array<[number, string, number | string]> = [
    [22, '(a) Continuous Assess Scores', 40],
    [23, '(b) Exam Scores', 60],
    [24, '(c) Weighted Average', 100],
    [25, '(d) Last Term Cumulative', ''],
    [26, '(e)', ''],
    [27, '(f) Class Average', ''],
    [28, '(g) Position', ''],
    [29, '(h) Grade', ''],
    [30, '(i) Remarks', ''],
    [31, "(j) Teacher's Signature", ''],
  ];

  metricRows.forEach(([r, lbl, maxVal]) => {
    ws.getRow(r).height = r === 31 ? 18 : 14.5;
    const lc = ws.getCell(r, 1);
    lc.value = lbl;
    lc.font = { name: 'Arial', size: 8, bold: true };
    lc.border = THIN_BORDER;

    const mc = ws.getCell(r, 2);
    mc.value = maxVal;
    mc.font = { name: 'Arial', size: 7.5, bold: true };
    mc.alignment = { horizontal: 'center', vertical: 'middle' };
    mc.border = THIN_BORDER;
  });

  subjectCols.forEach((sc, idx) => {
    const c = 3 + idx;
    const idxBS = (col: string) =>
      `IFERROR(INDEX(Broadsheet!$${col}$${DATA_START_ROW}:$${col}$${lastRow},${matchBS}),"")`;
    const t2Expr = idxBS(sc.tot2);
    const gExpr = idxBS(sc.grade);

    const vals: ExcelJS.CellValue[] = [
      { formula: `IF(${idxBS(sc.tot1)}="","",${idxBS(sc.tot1)})` },
      { formula: `IF(${idxBS(sc.exam)}="","",${idxBS(sc.exam)})` },
      { formula: `IF(${t2Expr}="","",${t2Expr})` },
      '',
      { formula: `IF(${t2Expr}="","",${t2Expr})` },
      { formula: `IF(${t2Expr}="","",Broadsheet!$${sc.pos}$3)` },
      { formula: `IF(${idxBS(sc.pos)}="","",${idxBS(sc.pos)})` },
      { formula: `IF(${gExpr}="","",${gExpr})` },
      {
        formula: `IF(${gExpr}="","",IF(${gExpr}="A","Exc",IF(${gExpr}="B","Good",IF(${gExpr}="C","Avg",IF(${gExpr}="D","B/A","Poor")))))`,
      },
      '',
    ];

    vals.forEach((v, rIdx) => {
      const cell = ws.getCell(22 + rIdx, c);
      cell.value = v;
      cell.font = { name: 'Arial', size: rIdx === 8 ? 6.5 : 8, bold: rIdx === 2 || rIdx === 4 || rIdx === 7 };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border = THIN_BORDER;
    });
  });

  // Conditional formatting for SS dossier: (a) CA < 20, (b) Exam < 30, (c) Weighted Average < 50, (e) < 50, (h) Grade D/E, (i) Remarks
  ws.addConditionalFormatting({
    ref: `C22:${lastCol}22`,
    rules: [
      {
        type: 'expression',
        priority: 1,
        formulae: [`AND(ISNUMBER(C22),C22<20)`],
        style: { font: { color: { argb: RED_ARGB }, bold: true } },
      },
    ],
  });
  ws.addConditionalFormatting({
    ref: `C23:${lastCol}23`,
    rules: [
      {
        type: 'expression',
        priority: 2,
        formulae: [`AND(ISNUMBER(C23),C23<30)`],
        style: { font: { color: { argb: RED_ARGB }, bold: true } },
      },
    ],
  });
  ws.addConditionalFormatting({
    ref: `C24:${lastCol}24`,
    rules: [
      {
        type: 'expression',
        priority: 3,
        formulae: [`AND(ISNUMBER(C24),C24<50)`],
        style: { font: { color: { argb: RED_ARGB }, bold: true } },
      },
    ],
  });
  ws.addConditionalFormatting({
    ref: `C26:${lastCol}26`,
    rules: [
      {
        type: 'expression',
        priority: 4,
        formulae: [`AND(ISNUMBER(C26),C26<50)`],
        style: { font: { color: { argb: RED_ARGB }, bold: true } },
      },
    ],
  });
  ws.addConditionalFormatting({
    ref: `C29:${lastCol}29`,
    rules: [
      {
        type: 'expression',
        priority: 3,
        formulae: [`OR(C29="D",C29="E")`],
        style: { font: { color: { argb: RED_ARGB }, bold: true } },
      },
    ],
  });
  ws.addConditionalFormatting({
    ref: `C30:${lastCol}30`,
    rules: [
      {
        type: 'expression',
        priority: 4,
        formulae: [`OR(C30="B/A",C30="Poor")`],
        style: { font: { color: { argb: RED_ARGB }, bold: true } },
      },
    ],
  });

  ws.mergeCells(`A32:${lastCol}32`);
  ws.getCell('A32').value = 'GRADES:  A: Excellent;     B: Good;     C: Average;     D: Below Average;     E: Poor';
  ws.getCell('A32').font = { name: 'Arial', size: 7.5, bold: true };
  ws.getCell('A32').alignment = { horizontal: 'center', vertical: 'middle' };

  // Character Development & Practical Skill (rows 34-41)
  const midCol = Math.floor((2 + numSubj) / 2);
  const midL = colLetter(midCol);
  const rightStart = colLetter(midCol + 2);
  const ratingL = colLetter(midCol - 2);

  ws.mergeCells(`A34:${colLetter(midCol - 3)}34`);
  ws.getCell('A34').value = '3. CHARACTER DEVELOPMENT';
  ws.getCell('A34').font = { name: 'Arial', size: 7.5, bold: true };
  ws.getCell('A34').border = THIN_BORDER;
  ws.mergeCells(`${ratingL}34:${colLetter(midCol - 1)}34`);
  ws.getCell(`${ratingL}34`).value = 'Rating';
  ws.getCell(`${ratingL}34`).font = { name: 'Arial', size: 7, bold: true };
  ws.getCell(`${ratingL}34`).alignment = { horizontal: 'center' };
  ws.getCell(`${ratingL}34`).border = THIN_BORDER;
  ws.getCell(`${midL}34`).value = 'Sign';
  ws.getCell(`${midL}34`).font = { name: 'Arial', size: 7, bold: true };
  ws.getCell(`${midL}34`).alignment = { horizontal: 'center' };
  ws.getCell(`${midL}34`).border = THIN_BORDER;

  ws.mergeCells(`${rightStart}34:${colLetter(2 + numSubj - 3)}34`);
  ws.getCell(`${rightStart}34`).value = '4. PRACTICAL SKILL';
  ws.getCell(`${rightStart}34`).font = { name: 'Arial', size: 7.5, bold: true };
  ws.getCell(`${rightStart}34`).border = THIN_BORDER;
  ws.mergeCells(`${colLetter(2 + numSubj - 2)}34:${colLetter(2 + numSubj - 1)}34`);
  ws.getCell(`${colLetter(2 + numSubj - 2)}34`).value = 'Rating';
  ws.getCell(`${colLetter(2 + numSubj - 2)}34`).font = { name: 'Arial', size: 7, bold: true };
  ws.getCell(`${colLetter(2 + numSubj - 2)}34`).alignment = { horizontal: 'center' };
  ws.getCell(`${colLetter(2 + numSubj - 2)}34`).border = THIN_BORDER;
  ws.getCell(`${lastCol}34`).value = 'Sign';
  ws.getCell(`${lastCol}34`).font = { name: 'Arial', size: 7, bold: true };
  ws.getCell(`${lastCol}34`).alignment = { horizontal: 'center' };
  ws.getCell(`${lastCol}34`).border = THIN_BORDER;

  const charLabels = ['Attendance', 'Attentiveness in Class', 'Punctuality', 'Neatness', 'Politeness', 'Self Control', 'Relationship with others'];
  const skillLabels = ['Handwriting', 'Drama', 'Music', 'Crafts', 'Clubs/Societies', 'Hobbies', 'Sports'];
  const charCols = ['I', 'J', 'K', 'L', 'M', 'N', 'O'];
  const skillCols = ['P', 'Q', 'R', 'S', 'T', 'U', 'V'];

  for (let i = 0; i < 7; i++) {
    const r = 35 + i;
    ws.getRow(r).height = 13;
    ws.mergeCells(`A${r}:${colLetter(midCol - 3)}${r}`);
    ws.getCell(`A${r}`).value = charLabels[i];
    ws.getCell(`A${r}`).font = { name: 'Arial', size: 7.5 };
    ws.getCell(`A${r}`).border = THIN_BORDER;

    ws.mergeCells(`${ratingL}${r}:${colLetter(midCol - 1)}${r}`);
    ws.getCell(`${ratingL}${r}`).value = { formula: `IFERROR(INDEX('Student Details'!$${charCols[i]}$3:$${charCols[i]}$${detLastRow},${matchDet}),"")` };
    ws.getCell(`${ratingL}${r}`).font = { name: 'Arial', size: 8, bold: true };
    ws.getCell(`${ratingL}${r}`).alignment = { horizontal: 'center' };
    ws.getCell(`${ratingL}${r}`).border = THIN_BORDER;
    ws.getCell(`${midL}${r}`).border = THIN_BORDER;

    ws.mergeCells(`${rightStart}${r}:${colLetter(2 + numSubj - 3)}${r}`);
    ws.getCell(`${rightStart}${r}`).value = skillLabels[i];
    ws.getCell(`${rightStart}${r}`).font = { name: 'Arial', size: 7.5 };
    ws.getCell(`${rightStart}${r}`).border = THIN_BORDER;

    ws.mergeCells(`${colLetter(2 + numSubj - 2)}${r}:${colLetter(2 + numSubj - 1)}${r}`);
    ws.getCell(`${colLetter(2 + numSubj - 2)}${r}`).value = { formula: `IFERROR(INDEX('Student Details'!$${skillCols[i]}$3:$${skillCols[i]}$${detLastRow},${matchDet}),"")` };
    ws.getCell(`${colLetter(2 + numSubj - 2)}${r}`).font = { name: 'Arial', size: 8, bold: true };
    ws.getCell(`${colLetter(2 + numSubj - 2)}${r}`).alignment = { horizontal: 'center' };
    ws.getCell(`${colLetter(2 + numSubj - 2)}${r}`).border = THIN_BORDER;
    ws.getCell(`${lastCol}${r}`).border = THIN_BORDER;
  }

  ws.mergeCells(`A42:${lastCol}42`);
  ws.getCell('A42').value = 'RATING SCALE: 5,4,3,2,1. OR A, B, C, D, E.';
  ws.getCell('A42').font = { name: 'Arial', size: 7.5, bold: true };
  ws.getCell('A42').alignment = { horizontal: 'center' };

  // Remarks boxes (rows 43-46)
  ws.mergeCells(`A43:${midL}44`);
  ws.getCell('A43').value = { formula: `"Class Teacher's Report: "&IFERROR(INDEX('Student Details'!$W$3:$W$${detLastRow},${matchDet}),"")` };
  ws.getCell('A43').font = { name: 'Arial', size: 7.5 };
  ws.getCell('A43').alignment = { vertical: 'top', wrapText: true };
  ws.getCell('A43').border = THIN_BORDER;

  ws.mergeCells(`${rightStart}43:${lastCol}44`);
  ws.getCell(`${rightStart}43`).value = { formula: `"House Master's Report: "&IFERROR(INDEX('Student Details'!$Z$3:$Z$${detLastRow},${matchDet}),"")` };
  ws.getCell(`${rightStart}43`).font = { name: 'Arial', size: 7.5 };
  ws.getCell(`${rightStart}43`).alignment = { vertical: 'top', wrapText: true };
  ws.getCell(`${rightStart}43`).border = THIN_BORDER;

  ws.mergeCells(`A45:${midL}46`);
  ws.getCell('A45').value = { formula: `"Guidance Counselor's Comments: "&IFERROR(INDEX('Student Details'!$Y$3:$Y$${detLastRow},${matchDet}),"")` };
  ws.getCell('A45').font = { name: 'Arial', size: 7.5 };
  ws.getCell('A45').alignment = { vertical: 'top', wrapText: true };
  ws.getCell('A45').border = THIN_BORDER;

  ws.mergeCells(`${rightStart}45:${lastCol}46`);
  ws.getCell(`${rightStart}45`).value = { formula: `"Principal's Report/Stamp: "&IFERROR(INDEX('Student Details'!$AA$3:$AA$${detLastRow},${matchDet}),"")` };
  ws.getCell(`${rightStart}45`).font = { name: 'Arial', size: 7.5 };
  ws.getCell(`${rightStart}45`).alignment = { vertical: 'top', wrapText: true };
  ws.getCell(`${rightStart}45`).border = THIN_BORDER;

  ws.mergeCells(`A48:${lastCol}48`);
  ws.getCell('A48').value = `Next Term Begins: ${schoolClass.metadata.nextTermBegins}`;
  ws.getCell('A48').font = { name: 'Arial', size: 8.5, bold: true };
  ws.getCell('A48').alignment = { horizontal: 'center' };

  ws.pageSetup.printArea = `A3:${lastCol}48`;
}

export async function exportClassToExcel(
  schoolClass: SchoolClass,
  options: ExportOptions = {}
): Promise<void> {
  const isBlankTemplate = Boolean(options.blankTemplateRows && options.blankTemplateRows > 0);
  const rowCount = isBlankTemplate
    ? options.blankTemplateRows!
    : Math.max(schoolClass.students.length, 1);

  const computed = computeBroadsheet(schoolClass);
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Star Diamond College, Ondo';
  wb.created = new Date();
  wb.calcProperties.fullCalcOnLoad = true;

  const { subjectCols, perCol, posCol, lastRow } = buildBroadsheetTab(
    wb,
    schoolClass,
    computed,
    isBlankTemplate,
    rowCount
  );

  buildStudentDetailsTab(wb, schoolClass, isBlankTemplate, rowCount);

  if (schoolClass.level === 'JSS') {
    buildJSSResultTab(wb, 'Result Sheet', schoolClass, subjectCols, perCol, posCol, lastRow);
  } else {
    buildSSResultTab(wb, 'Result Sheet', schoolClass, subjectCols, perCol, lastRow);
  }

  if (options.includeAllStudentTabs && !isBlankTemplate) {
    const usedNames = new Set<string>(['broadsheet', 'student details', 'result sheet']);
    schoolClass.students.forEach((student, idx) => {
      const firstToken = student.name.split(/\s+/)[0] || 'Student';
      const tabName = sanitizeSheetName(`${idx + 1}. ${firstToken}`, usedNames);
      if (schoolClass.level === 'JSS') {
        buildJSSResultTab(wb, tabName, schoolClass, subjectCols, perCol, posCol, lastRow, student.name);
      } else {
        buildSSResultTab(wb, tabName, schoolClass, subjectCols, perCol, lastRow, student.name);
      }
    });
  }

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  const slug = schoolClass.name.replace(/[^a-zA-Z0-9]+/g, '_');
  const suffix = isBlankTemplate
    ? 'Blank_Template'
    : options.includeAllStudentTabs
      ? 'With_All_Results'
      : 'Broadsheet_And_Result';
  anchor.href = url;
  anchor.download = `SDA_${slug}_${suffix}.xlsx`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function readNumericCell(cell: ExcelJS.Cell, max: number): number | null {
  const raw = cell.value;
  if (raw === null || raw === undefined || raw === '') return null;
  let num: number | null = null;
  if (typeof raw === 'number') {
    num = raw;
  } else if (typeof raw === 'object' && 'result' in raw && typeof raw.result === 'number') {
    num = raw.result;
  } else if (typeof raw === 'string') {
    const parsed = Number(raw.trim());
    if (!Number.isNaN(parsed)) num = parsed;
  }
  if (num === null || Number.isNaN(num)) return null;
  return Math.max(0, Math.min(max, Math.round(num * 10) / 10));
}

function readTextCell(cell: ExcelJS.Cell): string {
  const raw = cell.value;
  if (raw === null || raw === undefined) return '';
  if (typeof raw === 'string') return raw.trim();
  if (typeof raw === 'number') return String(raw);
  if (typeof raw === 'object' && 'result' in raw && raw.result !== undefined && raw.result !== null) {
    return String(raw.result).trim();
  }
  if (typeof raw === 'object' && 'richText' in raw && Array.isArray(raw.richText)) {
    return raw.richText.map((r) => r.text).join('').trim();
  }
  return '';
}

export async function importBroadsheetFromExcel(
  file: File,
  currentClass: SchoolClass
): Promise<{ students: Student[]; matchedSubjects: number }> {
  const arrayBuffer = await file.arrayBuffer();
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(arrayBuffer);

  const ws = wb.getWorksheet('Broadsheet') ?? wb.worksheets[0];
  if (!ws) {
    throw new Error('No worksheet found in the uploaded Excel file.');
  }

  // Detect subject header row (row 3 in our exported workbook)
  const subjectColIndexMap = new Map<string, number>();
  const activeSubjects = currentClass.subjects.filter((s) => s.active);

  for (let c = 3; c <= ws.columnCount; c += 7) {
    const headerText = readTextCell(ws.getCell(3, c)).toUpperCase();
    if (!headerText || headerText === 'TOTAL') break;
    const match = activeSubjects.find(
      (s) =>
        s.name.toUpperCase() === headerText ||
        (s.shortName && s.shortName.toUpperCase() === headerText)
    );
    if (match) {
      subjectColIndexMap.set(match.id, c);
    }
  }

  if (subjectColIndexMap.size === 0) {
    throw new Error(
      'Could not match any subject headers in row 3. Please upload a workbook exported from this app.'
    );
  }

  const importedStudents: Student[] = [];
  const existingByName = new Map(
    currentClass.students.map((st) => [st.name.toUpperCase().trim(), st])
  );

  for (let r = DATA_START_ROW; r <= ws.rowCount; r++) {
    const name = readTextCell(ws.getCell(r, 2));
    if (!name || name.toUpperCase().startsWith('CLASS AVERAGE')) continue;

    const existing = existingByName.get(name.toUpperCase());
    const student: Student = existing
      ? { ...existing, scores: { ...existing.scores } }
      : createBlankStudent(
          `imp-${Date.now()}-${r}`,
          name,
          '',
          String(importedStudents.length + 1).padStart(4, '0')
        );

    subjectColIndexMap.forEach((startCol, subjectId) => {
      const t1 = readNumericCell(ws.getCell(r, startCol), 20);
      const t2 = readNumericCell(ws.getCell(r, startCol + 1), 20);
      const exam = readNumericCell(ws.getCell(r, startCol + 3), 60);
      if (t1 !== null || t2 !== null || exam !== null) {
        student.scores[subjectId] = {
          ...(student.scores[subjectId] ?? {}),
          test1: t1,
          test2: t2,
          exam,
        };
      } else {
        delete student.scores[subjectId];
      }
    });

    importedStudents.push(student);
  }

  if (importedStudents.length === 0) {
    throw new Error('No student rows were found starting at row 6 of the Broadsheet.');
  }

  // Silence unused import warning if helper referenced dynamically
  void formatOrdinal;
  void getGrade;
  void getRemark;

  return { students: importedStudents, matchedSubjects: subjectColIndexMap.size };
}
