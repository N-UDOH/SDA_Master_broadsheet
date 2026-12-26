import React, { useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';
import type { SchoolClass, Student } from '../types/school';
import { exportClassToExcel, importBroadsheetFromExcel } from '../utils/excelExport';

interface ExcelViewProps {
  schoolClass: SchoolClass;
  onImportStudents: (students: Student[], matchedSubjects: number) => void;
  onNotify: (message: string, isError?: boolean) => void;
}

export const ExcelView: React.FC<ExcelViewProps> = ({
  schoolClass,
  onImportStudents,
  onNotify,
}) => {
  const [busy, setBusy] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const lastRow = 5 + Math.max(schoolClass.students.length, 1);

  const formulas = [
    {
      key: 'tot1',
      name: 'Total 1 (CA, max 40)',
      where: 'Broadsheet!E6',
      formula: '=IF(COUNT(C6:D6)=0,"",SUM(C6:D6))',
      note: 'Adds 1st Test (C6) + 2nd Test (D6); stays blank if neither is entered.',
    },
    {
      key: 'tot2',
      name: 'Total 2 (Overall, max 100)',
      where: 'Broadsheet!G6',
      formula: '=IF(AND(E6="",F6=""),"",IF(ISNUMBER(E6),E6,0)+IF(ISNUMBER(F6),F6,0))',
      note: 'Adds Total 1 (E6) + Exam (F6). Handles missing exam gracefully.',
    },
    {
      key: 'grade',
      name: 'Grade (A–E)',
      where: 'Broadsheet!H6',
      formula: '=IF(G6="","",IF(G6>=70,"A",IF(G6>=60,"B",IF(G6>=50,"C",IF(G6>=45,"D","E")))))',
      note: 'A=70–100, B=60–69, C=50–59, D=45–49, E=0–44.',
    },
    {
      key: 'pos',
      name: 'Subject Position (Ordinal)',
      where: 'Broadsheet!I6',
      formula: `=IF(G6="","",RANK(G6,$G$6:$G$${lastRow},0)&IF(AND(MOD(RANK(G6,$G$6:$G$${lastRow},0),100)>=11,MOD(RANK(G6,$G$6:$G$${lastRow},0),100)<=13),"th",IF(MOD(RANK(G6,$G$6:$G$${lastRow},0),10)=1,"st",IF(MOD(RANK(G6,$G$6:$G$${lastRow},0),10)=2,"nd",IF(MOD(RANK(G6,$G$6:$G$${lastRow},0),10)=3,"rd","th")))))`,
      note: 'Standard competition ranking (1st, 2nd, 2nd, 4th...) compatible with all Excel versions.',
    },
    {
      key: 'ca',
      name: 'Class Average (C.A.)',
      where: 'Broadsheet!I3',
      formula:
        schoolClass.metadata.caMode === 'allStudents'
          ? `=IF(COUNT(G6:G${lastRow})=0,"",ROUND(SUM(G6:G${lastRow})/COUNTA($B$6:$B$${lastRow}),0))`
          : `=IF(COUNT(G6:G${lastRow})=0,"",ROUND(AVERAGE(G6:G${lastRow}),0))`,
      note:
        schoolClass.metadata.caMode === 'allStudents'
          ? 'Sum of all Total 2 divided by total number of students in class.'
          : 'Average of Total 2 across students offering the subject.',
    },
    {
      key: 'lookup',
      name: 'Linked Result Card Lookup',
      where: 'Result Sheet',
      formula: `=IFERROR(INDEX(Broadsheet!$G$6:$G$${lastRow},MATCH($B$1,Broadsheet!$B$6:$B$${lastRow},0)),"")`,
      note: 'Pulls the selected student’s Total 2 dynamically from the Broadsheet dropdown ($B$1).',
    },
    {
      key: 'cf-test',
      name: 'Red Rule: Test < 10',
      where: 'Conditional Formatting',
      formula: '=AND(ISNUMBER(C6),C6<10)',
      note: 'Applies bold red font (#DC2626) to 1st test and 2nd test scores below 10.',
    },
    {
      key: 'cf-exam',
      name: 'Red Rule: Exam < 30',
      where: 'Conditional Formatting',
      formula: '=AND(ISNUMBER(F6),F6<30)',
      note: 'Applies bold red font (#DC2626) to exam scores below 30.',
    },
    {
      key: 'cf-score',
      name: 'Red Rule: Total 2 < 50',
      where: 'Conditional Formatting',
      formula: '=AND(ISNUMBER(G6),G6<50)',
      note: 'Applies bold red font (#DC2626) to Total 2 scores 49 and below.',
    },
    {
      key: 'cf-grade',
      name: 'Red Rule: Grade D or E',
      where: 'Conditional Formatting',
      formula: '=OR(H6="D",H6="E")',
      note: 'Applies bold red font (#DC2626) to failing grades D and E.',
    },
  ];

  const runExport = async (
    key: string,
    options: Parameters<typeof exportClassToExcel>[1],
    label: string
  ) => {
    setBusy(key);
    try {
      await exportClassToExcel(schoolClass, options);
      onNotify(`Downloaded ${label}.`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to generate Excel workbook.',
        true
      );
    } finally {
      setBusy(null);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy('import');
    try {
      const { students, matchedSubjects } = await importBroadsheetFromExcel(
        file,
        schoolClass
      );
      onImportStudents(students, matchedSubjects);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Could not import the selected file.',
        true
      );
    } finally {
      setBusy(null);
    }
  };

  const copyFormula = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      onNotify('Copy to clipboard is blocked in this browser.', true);
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50">
      <div className="max-w-5xl mx-auto px-6 py-8 space-y-10">
        {/* Export Section */}
        <section>
          <div className="mb-4">
            <h1 className="text-lg font-semibold text-slate-900">
              Excel Automation — {schoolClass.name}
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Every downloaded <span className="font-mono text-xs">.xlsx</span> file contains live Excel formulas, dropdown student selector, score validation, and red conditional formatting. Works in Microsoft Excel, LibreOffice Calc, and Google Sheets.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
              <h2 className="text-sm font-semibold text-slate-900">
                Complete Workbook
              </h2>
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed flex-1">
                Includes <strong>Broadsheet</strong>, <strong>Student Details</strong>, and one interactive <strong>Result Sheet</strong> ({schoolClass.level}) with a student dropdown in cell <span className="font-mono">B1</span>.
              </p>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => runExport('complete', {}, `${schoolClass.name} workbook`)}
                className="mt-4 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                {busy === 'complete' ? 'Generating...' : 'Download Workbook (.xlsx)'}
              </button>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
              <h2 className="text-sm font-semibold text-slate-900">
                Workbook + All Result Tabs
              </h2>
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed flex-1">
                Everything in the complete workbook, plus <strong>{schoolClass.students.length} individual linked result tabs</strong>—one per student, ready to batch-print straight from Excel.
              </p>
              <button
                type="button"
                disabled={busy !== null || schoolClass.students.length === 0}
                onClick={() =>
                  runExport(
                    'all-tabs',
                    { includeAllStudentTabs: true },
                    `${schoolClass.name} workbook with all result tabs`
                  )
                }
                className="mt-4 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                {busy === 'all-tabs' ? 'Generating...' : 'Download With All Tabs'}
              </button>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
              <h2 className="text-sm font-semibold text-slate-900">
                Blank 35-Row Template
              </h2>
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed flex-1">
                Empty broadsheet for a new term or class with all formulas, 0–20 / 0–60 input limits, red conditional formatting, and linked result sheet pre-wired.
              </p>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() =>
                  runExport(
                    'blank',
                    { blankTemplateRows: 35 },
                    `${schoolClass.name} blank template`
                  )
                }
                className="mt-4 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                {busy === 'blank' ? 'Generating...' : 'Download Blank Template'}
              </button>
            </div>
          </div>
        </section>

        {/* Import Section */}
        <section>
          <div className="bg-white border border-slate-200 rounded-lg p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-xl">
              <h2 className="text-sm font-semibold text-slate-900">
                Import Edited Excel Broadsheet
              </h2>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Edited scores offline in Microsoft Excel? Upload the exported <span className="font-mono">.xlsx</span> workbook here to sync student names and 1st test, 2nd test, and Exam scores directly into <strong>{schoolClass.name}</strong>.
              </p>
            </div>
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx"
                onChange={handleImportFile}
                className="hidden"
              />
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                {busy === 'import' ? 'Importing...' : 'Choose .xlsx File'}
              </button>
            </div>
          </div>
        </section>

        {/* Formula Reference Table */}
        <section>
          <div className="mb-3">
            <h2 className="text-base font-semibold text-slate-900">
              Live Formulas Inside Exported Workbook
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Generated automatically for every subject column and student row. Example references below show the first subject (columns C–I) for row 6.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                  <th className="py-2.5 px-4 whitespace-nowrap">Computation</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Cell</th>
                  <th className="py-2.5 px-4">Excel Formula</th>
                  <th className="py-2.5 px-4 w-12" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {formulas.map((f) => (
                  <tr key={f.key} className="align-top">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-medium text-slate-900">{f.name}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5 whitespace-normal max-w-[220px]">
                        {f.note}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                      {f.where}
                    </td>
                    <td className="py-3 px-4">
                      <code className="font-mono text-[11px] text-slate-800 break-all leading-relaxed block">
                        {f.formula}
                      </code>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => copyFormula(f.key, f.formula)}
                        aria-label={`Copy ${f.name} formula`}
                        className="p-1.5 text-slate-400 hover:text-slate-900 rounded"
                      >
                        {copiedKey === f.key ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
