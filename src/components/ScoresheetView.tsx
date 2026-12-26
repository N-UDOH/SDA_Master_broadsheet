import React, { useMemo, useRef, useState } from 'react';
import {
  ClipboardPaste,
  FileText,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { ComputedBroadsheet, SchoolClass, Subject } from '../types/school';
import {
  MAX_EXAM,
  MAX_TEST1,
  MAX_TEST2,
  clampScore,
  formatScore,
  isFailingExam,
  isFailingGrade,
  isFailingScore,
  isFailingTest,
  isFailingTotal1,
} from '../utils/calculations';

interface ScoresheetViewProps {
  schoolClass: SchoolClass;
  computed: ComputedBroadsheet;
  selectedSubjectId: string;
  onSelectSubject: (subjectId: string) => void;
  onUpdateScore: (
    studentId: string,
    subjectId: string,
    field: 'test1' | 'test2' | 'exam',
    value: number | null
  ) => void;
  onRenameStudent: (studentId: string, name: string) => void;
  onAddStudent: (name: string) => void;
  onDeleteStudent: (studentId: string) => void;
  onOpenStudentResult?: (studentId: string) => void;
  onNotify: (message: string, isError?: boolean) => void;
  /** When set (Teacher Mode), restricts subject selector strictly to these subject IDs */
  allowedSubjectIds?: string[];
  /** Active teacher display name when in Teacher Mode */
  teacherName?: string;
  /** Whether the user can jump to student Result Cards from a row */
  canOpenResults?: boolean;
}

export const ScoresheetView: React.FC<ScoresheetViewProps> = ({
  schoolClass,
  computed,
  selectedSubjectId,
  onSelectSubject,
  onUpdateScore,
  onRenameStudent,
  onAddStudent,
  onDeleteStudent,
  onOpenStudentResult,
  onNotify,
  allowedSubjectIds,
  teacherName,
  canOpenResults = true,
}) => {
  const [search, setSearch] = useState('');
  const [addingName, setAddingName] = useState(false);
  const [newStudentName, setNewStudentName] = useState('');
  const [pasteModalOpen, setPasteModalOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const tableRef = useRef<HTMLTableElement>(null);

  const handleCreateStudent = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newStudentName.trim().toUpperCase();
    if (!trimmed) return;
    onAddStudent(trimmed);
    setNewStudentName('');
    setAddingName(false);
  };

  const activeSubjects = useMemo(() => {
    const active = schoolClass.subjects.filter((s) => s.active);
    if (!allowedSubjectIds) return active;
    const allowedSet = new Set(allowedSubjectIds);
    return active.filter((s) => allowedSet.has(s.id));
  }, [schoolClass.subjects, allowedSubjectIds]);

  const currentSubject: Subject | undefined = useMemo(() => {
    if (activeSubjects.length === 0) return undefined;
    const found = activeSubjects.find((s) => s.id === selectedSubjectId);
    return found ?? activeSubjects[0];
  }, [activeSubjects, selectedSubjectId]);

  const summary = currentSubject ? computed.subjectSummaries[currentSubject.id] : undefined;

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return schoolClass.students;
    return schoolClass.students.filter(
      (st) =>
        st.name.toLowerCase().includes(q) ||
        st.admissionNo.toLowerCase().includes(q)
    );
  }, [schoolClass.students, search]);

  const handleCellKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    rowIdx: number,
    colIdx: number
  ) => {
    let nextR = rowIdx;
    let nextC = colIdx;
    const totalRows = filteredStudents.length;
    const totalCols = 4; // 0: name, 1: test1, 2: test2, 3: exam

    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      nextR = Math.min(totalRows - 1, rowIdx + 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      nextR = Math.max(0, rowIdx - 1);
    } else if (e.key === 'ArrowRight') {
      const input = e.currentTarget;
      const atEnd =
        input.type === 'number' ||
        input.selectionStart === null ||
        input.selectionStart === input.value.length;
      if (atEnd) {
        e.preventDefault();
        nextC = Math.min(totalCols - 1, colIdx + 1);
      } else {
        return;
      }
    } else if (e.key === 'ArrowLeft') {
      const input = e.currentTarget;
      const atStart =
        input.type === 'number' ||
        input.selectionStart === null ||
        input.selectionStart === 0;
      if (atStart) {
        e.preventDefault();
        nextC = Math.max(0, colIdx - 1);
      } else {
        return;
      }
    } else {
      return;
    }

    const target = tableRef.current?.querySelector<HTMLInputElement>(
      `input[data-coord="${nextR}-${nextC}"]`
    );
    if (target) {
      target.focus();
      target.select();
    }
  };

  const handlePasteProcess = () => {
    if (!pasteText.trim() || !currentSubject) return;
    const lines = pasteText
      .trim()
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    let updatedCount = 0;
    lines.forEach((line, idx) => {
      if (idx >= schoolClass.students.length) return;
      const student = schoolClass.students[idx];
      // Split on tabs (Excel copy) or commas or multiple spaces
      const tokens = line.split(/\t|,|\s{2,}/).map((t) => t.trim());
      if (tokens.length >= 1) {
        const t1 = clampScore(tokens[0], MAX_TEST1);
        if (t1 !== null) onUpdateScore(student.id, currentSubject.id, 'test1', t1);
      }
      if (tokens.length >= 2) {
        const t2 = clampScore(tokens[1], MAX_TEST2);
        if (t2 !== null) onUpdateScore(student.id, currentSubject.id, 'test2', t2);
      }
      if (tokens.length >= 3) {
        const exam = clampScore(tokens[2], MAX_EXAM);
        if (exam !== null) onUpdateScore(student.id, currentSubject.id, 'exam', exam);
      }
      updatedCount++;
    });

    onNotify(`Pasted scores for ${updatedCount} students into ${currentSubject.name}.`);
    setPasteText('');
    setPasteModalOpen(false);
  };

  const printSubjectScoresheet = () => {
    window.print();
  };

  return (
    <div className="flex flex-col h-full min-h-0 bg-slate-50">
      {/* Top Bar for Teacher Scoresheet */}
      <div className="no-print bg-white border-b border-slate-200 px-6 py-3.5 space-y-3">
        {/* Headings Strip: Term, Session, Class, Subject */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              {teacherName ? `Teacher: ${teacherName}` : "Teacher's Scoresheet"}
            </span>
            <span className="text-slate-300" aria-hidden="true">|</span>
            <div className="flex items-center gap-2 text-sm">
              <span className="text-slate-600 font-medium">TERM:</span>
              <span className="font-semibold text-slate-900 font-mono">
                {schoolClass.metadata.term}
              </span>
            </div>
            <span className="text-slate-300" aria-hidden="true">|</span>
            <div className="flex items-center gap-2 text-sm">
              <span className="text-slate-600 font-medium">SESSION:</span>
              <span className="font-semibold text-slate-900 font-mono">
                {schoolClass.metadata.session}
              </span>
            </div>
            <span className="text-slate-300" aria-hidden="true">|</span>
            <div className="flex items-center gap-2 text-sm">
              <span className="text-slate-600 font-medium">CLASS:</span>
              <span className="font-semibold text-slate-900 font-mono">
                {schoolClass.name}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {addingName ? (
              <form onSubmit={handleCreateStudent} className="flex items-center gap-1.5">
                <input
                  type="text"
                  autoFocus
                  value={newStudentName}
                  onChange={(e) => setNewStudentName(e.target.value)}
                  placeholder="SURNAME FIRSTNAME"
                  className="px-2.5 py-1.5 text-xs border border-slate-900 rounded-md w-44 uppercase focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 whitespace-nowrap"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAddingName(false);
                    setNewStudentName('');
                  }}
                  className="px-2 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  Cancel
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setAddingName(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Student
              </button>
            )}
            <button
              type="button"
              onClick={() => setPasteModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              Paste from Excel
            </button>
            <button
              type="button"
              onClick={printSubjectScoresheet}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Scoresheet
            </button>
          </div>
        </div>

        {/* Subject Selector & Quick Filter Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0">
              Subject:
            </span>
            {activeSubjects.length === 0 ? (
              <span className="text-xs font-medium text-red-600">
                No subjects allocated in this class
              </span>
            ) : (
              <select
                value={currentSubject?.id ?? ''}
                onChange={(e) => onSelectSubject(e.target.value)}
                aria-label="Select subject scoresheet"
                className="py-1.5 px-3 text-sm font-semibold bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:border-slate-900 max-w-xs truncate"
              >
                {activeSubjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Quick Metrics Strip */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
            <div>
              <span>Class Average (C.A.): </span>
              <strong className="font-mono font-semibold text-slate-900 tabular-nums">
                {summary?.classAverage !== null && summary?.classAverage !== undefined
                  ? summary.classAverage
                  : '—'}
              </strong>
            </div>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <div>
              <span>Highest: </span>
              <strong className="font-mono font-semibold text-slate-900 tabular-nums">
                {summary?.highest !== null && summary?.highest !== undefined ? summary.highest : '—'}
              </strong>
            </div>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <div>
              <span>Lowest: </span>
              <strong className="font-mono font-semibold text-slate-900 tabular-nums">
                {summary?.lowest !== null && summary?.lowest !== undefined ? summary.lowest : '—'}
              </strong>
            </div>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <div>
              <span>Below 50: </span>
              <strong className="font-mono font-semibold text-red-600 tabular-nums">
                {summary?.failCount ?? 0}
              </strong>
            </div>
          </div>

          {/* Search student */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Find student..."
              className="pl-8 pr-7 py-1 text-xs bg-slate-50 border border-slate-200 rounded-md w-44 focus:outline-none focus:bg-white focus:border-slate-900"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Red Rule Banner Reminder (unboxed text) */}
      <div className="no-print px-6 py-2 bg-amber-50/70 border-b border-amber-200/60 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
        <div>
          <strong>Grading Rules:</strong> 1st Test &lt; 10 in <span className="font-semibold text-red-600">RED</span> · 2nd Test &lt; 10 in <span className="font-semibold text-red-600">RED</span> · Exam &lt; 30 in <span className="font-semibold text-red-600">RED</span> · Tot 2 &lt; 50 in <span className="font-semibold text-red-600">RED</span> · Grade D &amp; E in <span className="font-semibold text-red-600">RED</span>.
        </div>
        <div className="text-[11px] text-amber-800">
          Scores entered here automatically update the Broadsheet and Student Results.
        </div>
      </div>

      {/* Main Scoresheet Table */}
      <div className="flex-1 overflow-auto bg-white p-6">
        {!currentSubject ? (
          <div className="max-w-lg mx-auto mt-12 bg-slate-50 border border-slate-200 rounded-lg p-8 text-center space-y-2">
            <h2 className="text-sm font-semibold text-slate-900">
              No Subjects Allocated
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              You do not have any subjects assigned in {schoolClass.name}. Ask the Admin to allocate your subjects under Admin → Subject Allocation.
            </p>
          </div>
        ) : (
        <div className="max-w-5xl mx-auto border border-slate-200 rounded-lg overflow-hidden shadow-xs">
          <table ref={tableRef} className="w-full border-collapse text-xs">
            <thead>
              {/* Table School Header Strip for Print */}
              <tr className="bg-slate-900 text-white">
                <th colSpan={10} className="py-3 px-4 text-center">
                  <div className="text-sm font-bold tracking-tight">
                    STAR DIAMOND COLLEGE, ONDO
                  </div>
                  <div className="text-xs font-normal text-slate-300 mt-0.5">
                    SUBJECT SCORESHEET — {currentSubject?.name?.toUpperCase()}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5 font-mono">
                    CLASS: {schoolClass.name} &nbsp;|&nbsp; SESSION: {schoolClass.metadata.session} &nbsp;|&nbsp; TERM: {schoolClass.metadata.term}
                  </div>
                </th>
              </tr>

              {/* Column Headings */}
              <tr className="bg-slate-100 border-b border-slate-300 text-slate-700">
                <th className="py-2.5 px-3 w-12 text-center font-semibold border-r border-slate-200">
                  S/N
                </th>
                <th className="py-2.5 px-4 text-left font-semibold border-r border-slate-300 min-w-56">
                  Name of Students
                </th>
                <th className="py-2.5 px-2 w-28 text-center font-semibold border-r border-slate-200">
                  <div>1st Test</div>
                  <div className="text-[10px] font-normal text-slate-500 font-mono">(max 20)</div>
                </th>
                <th className="py-2.5 px-2 w-28 text-center font-semibold border-r border-slate-200">
                  <div>2nd Test</div>
                  <div className="text-[10px] font-normal text-slate-500 font-mono">(max 20)</div>
                </th>
                <th className="py-2.5 px-2 w-24 text-center font-semibold bg-slate-200/60 border-r border-slate-200">
                  <div>Total 1</div>
                  <div className="text-[10px] font-normal text-slate-500 font-mono">(max 40)</div>
                </th>
                <th className="py-2.5 px-2 w-28 text-center font-semibold border-r border-slate-200">
                  <div>Exam</div>
                  <div className="text-[10px] font-normal text-slate-500 font-mono">(max 60)</div>
                </th>
                <th className="py-2.5 px-2 w-24 text-center font-bold bg-slate-200/80 border-r border-slate-200">
                  <div>Total 2</div>
                  <div className="text-[10px] font-normal text-slate-600 font-mono">(max 100)</div>
                </th>
                <th className="py-2.5 px-2 w-20 text-center font-semibold border-r border-slate-200">
                  <div>Grade</div>
                  <div className="text-[10px] font-normal text-slate-500">A–E</div>
                </th>
                <th className="py-2.5 px-2 w-20 text-center font-semibold border-r border-slate-200">
                  <div>Position</div>
                  <div className="text-[10px] font-normal text-slate-500">Rank</div>
                </th>
                <th className="py-2.5 px-2 w-20 text-center font-semibold">
                  <div>Remark</div>
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {filteredStudents.map((student, rIdx) => {
                const compRow = computed.rows[student.id];
                const sc = compRow?.subjects[currentSubject?.id];
                const entry = student.scores[currentSubject?.id];

                const t1 = entry?.test1 ?? null;
                const t2 = entry?.test2 ?? null;
                const exam = entry?.exam ?? null;

                const failT1 = isFailingTest(t1);
                const failT2 = isFailingTest(t2);
                const failExam = isFailingExam(exam);
                const failTot1 = isFailingTotal1(sc?.total1 ?? null);
                const failTot2 = isFailingScore(sc?.total2 ?? null);
                const failGrade = isFailingGrade(sc?.grade ?? null);

                const rowBg = rIdx % 2 === 1 ? 'bg-slate-50/50' : 'bg-white';

                return (
                  <tr key={student.id} className={`${rowBg} hover:bg-blue-50/40 group`}>
                    {/* S/N */}
                    <td className="py-2 px-3 text-center font-mono text-slate-400 tabular-nums border-r border-slate-200">
                      {compRow?.serialNo ?? rIdx + 1}
                    </td>

                    {/* Name of Student (directly editable) */}
                    <td className="p-0 border-r border-slate-300">
                      <div className="flex items-center justify-between gap-1 h-9 px-2">
                        <input
                          type="text"
                          data-coord={`${rIdx}-0`}
                          value={student.name}
                          onChange={(e) => {
                            const el = e.currentTarget;
                            const start = el.selectionStart;
                            const end = el.selectionEnd;
                            onRenameStudent(student.id, el.value.toUpperCase());
                            requestAnimationFrame(() => {
                              if (
                                document.activeElement === el &&
                                start !== null &&
                                end !== null
                              ) {
                                el.setSelectionRange(start, end);
                              }
                            });
                          }}
                          onBlur={(e) => {
                            const trimmed = e.target.value.trim().toUpperCase();
                            if (trimmed && trimmed !== student.name) {
                              onRenameStudent(student.id, trimmed);
                            }
                          }}
                          onKeyDown={(e) => handleCellKeyDown(e, rIdx, 0)}
                          aria-label={`Student ${rIdx + 1} name`}
                          placeholder="STUDENT NAME"
                          className="select-text w-full h-full px-1.5 font-medium text-xs text-slate-900 uppercase bg-transparent focus:bg-amber-50 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-slate-900 rounded-none"
                        />
                        <div className="no-print flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                          {canOpenResults && onOpenStudentResult && (
                            <button
                              type="button"
                              onClick={() => onOpenStudentResult(student.id)}
                              title="Open student result card"
                              aria-label={`View result for ${student.name}`}
                              className="p-1 text-slate-400 hover:text-slate-900 rounded"
                            >
                              <FileText className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onDeleteStudent(student.id)}
                            title="Remove student"
                            aria-label={`Remove ${student.name}`}
                            className="p-1 text-slate-400 hover:text-red-600 rounded"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </td>

                    {/* 1st Test (max 20) — RED if < 10 */}
                    <td className="p-0 border-r border-slate-200">
                      <input
                        type="number"
                        min={0}
                        max={MAX_TEST1}
                        step="any"
                        data-coord={`${rIdx}-1`}
                        value={t1 ?? ''}
                        onChange={(e) =>
                          onUpdateScore(
                            student.id,
                            currentSubject.id,
                            'test1',
                            clampScore(e.target.value, MAX_TEST1)
                          )
                        }
                        onKeyDown={(e) => handleCellKeyDown(e, rIdx, 1)}
                        onFocus={(e) => e.currentTarget.select()}
                        aria-label={`${student.name} 1st test score`}
                        className={`sheet-input w-full h-9 text-center font-mono text-xs tabular-nums bg-transparent focus:bg-amber-50 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-slate-900 ${
                          failT1 ? 'text-red-600 font-bold' : 'text-slate-900 font-medium'
                        }`}
                      />
                    </td>

                    {/* 2nd Test (max 20) — RED if < 10 */}
                    <td className="p-0 border-r border-slate-200">
                      <input
                        type="number"
                        min={0}
                        max={MAX_TEST2}
                        step="any"
                        data-coord={`${rIdx}-2`}
                        value={t2 ?? ''}
                        onChange={(e) =>
                          onUpdateScore(
                            student.id,
                            currentSubject.id,
                            'test2',
                            clampScore(e.target.value, MAX_TEST2)
                          )
                        }
                        onKeyDown={(e) => handleCellKeyDown(e, rIdx, 2)}
                        onFocus={(e) => e.currentTarget.select()}
                        aria-label={`${student.name} 2nd test score`}
                        className={`sheet-input w-full h-9 text-center font-mono text-xs tabular-nums bg-transparent focus:bg-amber-50 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-slate-900 ${
                          failT2 ? 'text-red-600 font-bold' : 'text-slate-900 font-medium'
                        }`}
                      />
                    </td>

                    {/* Total 1 (max 40) — auto-computed */}
                    <td
                      className={`py-2 px-2 text-center font-mono text-xs tabular-nums bg-slate-50 border-r border-slate-200 ${
                        failTot1 ? 'text-red-600 font-bold' : 'text-slate-700 font-semibold'
                      }`}
                    >
                      {formatScore(sc?.total1)}
                    </td>

                    {/* Exam (max 60) — RED if < 30 */}
                    <td className="p-0 border-r border-slate-200">
                      <input
                        type="number"
                        min={0}
                        max={MAX_EXAM}
                        step="any"
                        data-coord={`${rIdx}-3`}
                        value={exam ?? ''}
                        onChange={(e) =>
                          onUpdateScore(
                            student.id,
                            currentSubject.id,
                            'exam',
                            clampScore(e.target.value, MAX_EXAM)
                          )
                        }
                        onKeyDown={(e) => handleCellKeyDown(e, rIdx, 3)}
                        onFocus={(e) => e.currentTarget.select()}
                        aria-label={`${student.name} exam score`}
                        className={`sheet-input w-full h-9 text-center font-mono text-xs tabular-nums bg-transparent focus:bg-amber-50 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-slate-900 ${
                          failExam ? 'text-red-600 font-bold' : 'text-slate-900 font-medium'
                        }`}
                      />
                    </td>

                    {/* Total 2 (max 100) — auto-computed, RED if < 50 */}
                    <td
                      className={`py-2 px-2 text-center font-mono text-xs tabular-nums bg-slate-100/70 border-r border-slate-200 font-bold ${
                        failTot2 ? 'text-red-600' : 'text-slate-900'
                      }`}
                    >
                      {formatScore(sc?.total2)}
                    </td>

                    {/* Grade (A–E) — RED if D or E */}
                    <td
                      className={`py-2 px-2 text-center font-mono text-xs font-bold border-r border-slate-200 ${
                        failGrade ? 'text-red-600' : 'text-slate-900'
                      }`}
                    >
                      {sc?.grade ?? ''}
                    </td>

                    {/* Position in Subject */}
                    <td className="py-2 px-2 text-center font-mono text-xs text-slate-600 tabular-nums border-r border-slate-200">
                      {sc?.positionText ?? ''}
                    </td>

                    {/* Remark */}
                    <td
                      className={`py-2 px-2 text-center text-xs font-medium ${
                        failGrade ? 'text-red-600 font-semibold' : 'text-slate-700'
                      }`}
                    >
                      {sc?.remark ?? ''}
                    </td>
                  </tr>
                );
              })}
            </tbody>

            {/* Bottom C.A. and Summary Footer */}
            <tfoot>
              <tr className="bg-slate-100 border-t-2 border-slate-300 font-semibold text-slate-800">
                <td colSpan={2} className="py-3 px-4 text-right border-r border-slate-300">
                  CLASS AVERAGE (C.A.) FOR {currentSubject?.name?.toUpperCase()}
                </td>
                <td colSpan={2} className="py-3 px-2 text-center border-r border-slate-200 text-slate-500 font-mono text-[11px]">
                  {summary?.offeredCount ?? 0} students offered
                </td>
                <td className="py-3 px-2 text-center border-r border-slate-200 font-mono text-xs">
                  —
                </td>
                <td className="py-3 px-2 text-center border-r border-slate-200 text-slate-500 font-mono text-[11px]">
                  Total sum: {summary?.sumTotal2 ?? 0}
                </td>
                <td className="py-3 px-2 text-center border-r border-slate-200 font-mono text-sm font-extrabold text-slate-900 bg-slate-200/70">
                  {summary?.classAverage !== null && summary?.classAverage !== undefined
                    ? summary.classAverage
                    : '—'}
                </td>
                <td colSpan={3} className="py-3 px-2 text-center text-xs text-slate-600 font-normal">
                  Pass: <strong>{summary?.passCount ?? 0}</strong> &nbsp;·&nbsp; Below 50:{' '}
                  <strong className="text-red-600">{summary?.failCount ?? 0}</strong>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
        )}
      </div>

      {/* Excel Paste Helper Modal */}
      {pasteModalOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-lg w-full border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Paste Scores from Excel — {currentSubject?.name}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Copy 3 columns from Excel (1st Test, 2nd Test, Exam) and paste them here in student order.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPasteModalOpen(false)}
                aria-label="Close paste dialog"
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <textarea
                rows={8}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder="Example:&#10;20	11	29&#10;20	11	33&#10;12	4	27&#10;..."
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
              />
              <p className="text-[11px] text-slate-500">
                Each row corresponds to student 1, 2, 3... in the class list. Tab or comma delimited columns will populate 1st Test (max 20), 2nd Test (max 20), and Exam (max 60).
              </p>
            </div>

            <div className="px-5 py-3 border-t border-slate-200 flex items-center justify-end gap-2 bg-slate-50">
              <button
                type="button"
                onClick={() => setPasteModalOpen(false)}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!pasteText.trim()}
                onClick={handlePasteProcess}
                className="px-4 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 disabled:opacity-40"
              >
                Apply Scores
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
