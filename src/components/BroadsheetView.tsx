import React, { useMemo, useRef, useState } from 'react';
import {
  FileText,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { ComputedBroadsheet, SchoolClass } from '../types/school';
import {
  MAX_EXAM,
  MAX_TEST1,
  MAX_TEST2,
  clampScore,
  formatScore,
} from '../utils/calculations';

interface BroadsheetViewProps {
  schoolClass: SchoolClass;
  computed: ComputedBroadsheet;
  onUpdateScore: (
    studentId: string,
    subjectId: string,
    field: 'test1' | 'test2' | 'exam',
    value: number | null
  ) => void;
  onAddStudent: (name: string) => void;
  onRenameStudent: (studentId: string, name: string) => void;
  onDeleteStudent: (studentId: string) => void;
  onOpenStudentResult: (studentId: string) => void;
  onOpenSubjectScoresheet?: (subjectId: string) => void;
}

export const BroadsheetView: React.FC<BroadsheetViewProps> = ({
  schoolClass,
  computed,
  onUpdateScore,
  onAddStudent,
  onRenameStudent,
  onDeleteStudent,
  onOpenStudentResult,
  onOpenSubjectScoresheet,
}) => {
  const [search, setSearch] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('all');
  const [filterMode, setFilterMode] = useState<'all' | 'failing'>('all');
  const [addingName, setAddingName] = useState(false);
  const [newStudentName, setNewStudentName] = useState('');
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const tableRef = useRef<HTMLTableElement>(null);

  const activeSubjects = useMemo(
    () => schoolClass.subjects.filter((s) => s.active),
    [schoolClass.subjects]
  );

  const visibleSubjects = useMemo(() => {
    if (selectedSubjectId === 'all') return activeSubjects;
    const found = activeSubjects.find((s) => s.id === selectedSubjectId);
    return found ? [found] : activeSubjects;
  }, [activeSubjects, selectedSubjectId]);

  const visibleStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return schoolClass.students.filter((st) => {
      if (q && !st.name.toLowerCase().includes(q) && !st.admissionNo.toLowerCase().includes(q)) {
        return false;
      }
      if (filterMode === 'failing') {
        const row = computed.rows[st.id];
        return row && row.failSubjectCount > 0;
      }
      return true;
    });
  }, [schoolClass.students, search, filterMode, computed.rows]);

  const failingStudentCount = useMemo(
    () =>
      schoolClass.students.filter((st) => (computed.rows[st.id]?.failSubjectCount ?? 0) > 0)
        .length,
    [schoolClass.students, computed.rows]
  );

  const handleCellKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    rowIdx: number,
    colIdx: number
  ) => {
    let nextR = rowIdx;
    let nextC = colIdx;
    const totalCols = visibleSubjects.length * 3;
    const totalRows = visibleStudents.length;

    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      nextR = Math.min(totalRows - 1, rowIdx + 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      nextR = Math.max(0, rowIdx - 1);
    } else if (e.key === 'ArrowRight') {
      const input = e.currentTarget;
      if (input.selectionStart === input.value.length) {
        e.preventDefault();
        nextC = Math.min(totalCols - 1, colIdx + 1);
      } else {
        return;
      }
    } else if (e.key === 'ArrowLeft') {
      const input = e.currentTarget;
      if (input.selectionStart === 0) {
        e.preventDefault();
        nextC = Math.max(0, colIdx - 1);
      } else {
        return;
      }
    } else {
      return;
    }

    const target = tableRef.current?.querySelector<HTMLInputElement>(
      `input[data-pos="${nextR}-${nextC}"]`
    );
    if (target) {
      target.focus();
      target.select();
    }
  };

  const handleCreateStudent = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newStudentName.trim().toUpperCase();
    if (!trimmed) return;
    onAddStudent(trimmed);
    setNewStudentName('');
    setAddingName(false);
  };

  const commitRename = (studentId: string) => {
    const trimmed = editingName.trim().toUpperCase();
    if (trimmed) {
      onRenameStudent(studentId, trimmed);
    }
    setEditingStudentId(null);
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 bg-white border-b border-slate-200">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student..."
              className="pl-9 pr-8 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-md w-52 focus:outline-none focus:bg-white focus:border-slate-900 transition-colors"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={selectedSubjectId}
            onChange={(e) => setSelectedSubjectId(e.target.value)}
            aria-label="Filter subject column"
            className="py-1.5 px-3 text-sm bg-white border border-slate-200 rounded-md text-slate-800 focus:outline-none focus:border-slate-900 max-w-56 truncate"
          >
            <option value="all">All Subjects ({activeSubjects.length})</option>
            {activeSubjects.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-md">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                filterMode === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All ({schoolClass.students.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('failing')}
              className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                filterMode === 'failing'
                  ? 'bg-white text-red-600 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Has D/E ({failingStudentCount})
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {addingName ? (
            <form onSubmit={handleCreateStudent} className="flex items-center gap-1.5">
              <input
                type="text"
                autoFocus
                value={newStudentName}
                onChange={(e) => setNewStudentName(e.target.value)}
                placeholder="SURNAME FIRSTNAME"
                className="px-2.5 py-1.5 text-sm border border-slate-900 rounded-md w-48 uppercase focus:outline-none"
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
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Student
            </button>
          )}
        </div>
      </div>

      {/* Quiet metadata strip (zero pills) */}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-6 py-2 text-xs text-slate-500 bg-slate-50 border-b border-slate-200">
        <div className="flex flex-wrap items-center gap-2">
          <span>
            <strong className="font-semibold text-slate-800">{schoolClass.name}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {schoolClass.metadata.term} Term {schoolClass.metadata.session}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Class average{' '}
            <strong className="font-mono font-semibold text-slate-800 tabular-nums">
              {computed.classOverallAverage !== null ? `${computed.classOverallAverage}%` : '—'}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            C.A. divides by{' '}
            {schoolClass.metadata.caMode === 'allStudents'
              ? `all ${schoolClass.students.length} students`
              : 'students offering subject'}
          </span>
        </div>
        <div>
          <span>
            Test &lt; 10, Exam &lt; 30, Total 2 &lt; 50, and grades{' '}
            <strong className="font-semibold text-red-600">D / E</strong> shown in red
          </span>
          <span className="mx-2" aria-hidden="true">·</span>
          <span>Click student name to open result card</span>
        </div>
      </div>

      {/* Scrollable Spreadsheet Grid */}
      <div className="flex-1 overflow-auto bg-white">
        {visibleStudents.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 px-6 text-center">
            <p className="text-sm font-medium text-slate-800">No students match the current filter.</p>
            <p className="text-xs text-slate-500 mt-1">
              {schoolClass.students.length === 0
                ? 'Add your first student to begin entering broadsheet scores.'
                : 'Try clearing your search or switching back to All students.'}
            </p>
            {schoolClass.students.length === 0 ? (
              <button
                type="button"
                onClick={() => setAddingName(true)}
                className="mt-4 px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800"
              >
                Add First Student
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setFilterMode('all');
                }}
                className="mt-4 px-4 py-2 text-xs font-medium text-slate-800 border border-slate-300 rounded-md hover:bg-slate-50"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <table
            ref={tableRef}
            className="border-collapse text-xs select-none"
            style={{ width: 'max-content', minWidth: '100%' }}
          >
            <thead className="sticky top-0 z-20">
              {/* Row 1: Subject Title + C/A */}
              <tr>
                <th
                  rowSpan={3}
                  className="sticky left-0 z-30 bg-slate-100 border-b-2 border-r border-slate-300 text-center font-semibold text-slate-700 w-10 min-w-10 px-1"
                >
                  S/N
                </th>
                <th
                  rowSpan={3}
                  className="sticky left-10 z-30 bg-slate-100 border-b-2 border-r-2 border-slate-400 text-left font-semibold text-slate-800 w-56 min-w-56 max-w-56 px-3"
                >
                  Names of Students
                </th>
                {visibleSubjects.map((subject, sIdx) => {
                  const summary = computed.subjectSummaries[subject.id];
                  const headerBg = sIdx % 2 === 0 ? 'bg-slate-200/80' : 'bg-slate-100';
                  return (
                    <React.Fragment key={subject.id}>
                      <th
                        colSpan={5}
                        className={`${headerBg} border-b border-l-2 border-l-slate-400 border-r border-slate-300 px-2 py-1.5 text-center font-semibold text-slate-900 tracking-tight truncate max-w-[230px]`}
                        title={`Click to open Scoresheet for ${subject.name}`}
                      >
                        {onOpenSubjectScoresheet ? (
                          <button
                            type="button"
                            onClick={() => onOpenSubjectScoresheet(subject.id)}
                            className="hover:underline font-semibold cursor-pointer truncate max-w-full"
                          >
                            {subject.name.toUpperCase()}
                          </button>
                        ) : (
                          subject.name.toUpperCase()
                        )}
                      </th>
                      <th
                        className={`${headerBg} border-b border-r border-slate-300 px-1 py-1 text-center text-[10px] font-semibold text-slate-600`}
                      >
                        C/A
                      </th>
                      <th
                        className="bg-white border-b border-r-2 border-r-slate-400 border-slate-300 px-1 py-1 text-center font-mono text-[11px] font-semibold text-slate-900 tabular-nums"
                        title={
                          summary?.classAverageExact !== null && summary?.classAverageExact !== undefined
                            ? `Exact C.A.: ${summary.classAverageExact.toFixed(2)} (${summary.offeredCount} offered)`
                            : 'No scores yet'
                        }
                      >
                        {summary?.classAverage !== null && summary?.classAverage !== undefined
                          ? summary.classAverage
                          : '—'}
                      </th>
                    </React.Fragment>
                  );
                })}
                <th
                  rowSpan={3}
                  className="sticky right-[112px] z-30 bg-slate-900 text-white border-b-2 border-l-2 border-l-slate-700 border-r border-slate-700 text-center font-semibold w-14 min-w-14 px-1"
                >
                  TOTAL
                </th>
                <th
                  rowSpan={3}
                  className="sticky right-[56px] z-30 bg-slate-900 text-white border-b-2 border-r border-slate-700 text-center font-semibold w-14 min-w-14 px-1"
                >
                  PER
                </th>
                <th
                  rowSpan={3}
                  className="sticky right-0 z-30 bg-slate-900 text-white border-b-2 border-r border-slate-700 text-center font-semibold w-14 min-w-14 px-1"
                >
                  POS
                </th>
              </tr>

              {/* Row 2: Sub-column labels */}
              <tr>
                {visibleSubjects.map((subject) => (
                  <React.Fragment key={`${subject.id}-sub`}>
                    <th className="bg-slate-50 border-b border-l-2 border-l-slate-400 border-r border-slate-200 py-1 w-11 min-w-11 text-center font-medium text-slate-700">
                      1st
                    </th>
                    <th className="bg-slate-50 border-b border-r border-slate-200 py-1 w-11 min-w-11 text-center font-medium text-slate-700">
                      2nd
                    </th>
                    <th className="bg-slate-100/80 border-b border-r border-slate-200 py-1 w-11 min-w-11 text-center font-semibold text-slate-700">
                      Tot 1
                    </th>
                    <th className="bg-slate-50 border-b border-r border-slate-200 py-1 w-11 min-w-11 text-center font-medium text-slate-700">
                      Exam
                    </th>
                    <th className="bg-slate-100 border-b border-r border-slate-200 py-1 w-12 min-w-12 text-center font-semibold text-slate-800">
                      Tot 2
                    </th>
                    <th className="bg-slate-50 border-b border-r border-slate-200 py-1 w-10 min-w-10 text-center font-semibold text-slate-700">
                      Grd
                    </th>
                    <th className="bg-slate-50 border-b border-r-2 border-r-slate-400 border-slate-200 py-1 w-11 min-w-11 text-center font-semibold text-slate-700">
                      Pos
                    </th>
                  </React.Fragment>
                ))}
              </tr>

              {/* Row 3: Max marks */}
              <tr>
                {visibleSubjects.map((subject) => (
                  <React.Fragment key={`${subject.id}-max`}>
                    <th className="bg-white border-b-2 border-l-2 border-l-slate-400 border-r border-slate-200 py-0.5 text-[10px] font-mono font-normal text-slate-400 tabular-nums">
                      20
                    </th>
                    <th className="bg-white border-b-2 border-r border-slate-200 py-0.5 text-[10px] font-mono font-normal text-slate-400 tabular-nums">
                      20
                    </th>
                    <th className="bg-slate-50 border-b-2 border-r border-slate-200 py-0.5 text-[10px] font-mono font-normal text-slate-400 tabular-nums">
                      40
                    </th>
                    <th className="bg-white border-b-2 border-r border-slate-200 py-0.5 text-[10px] font-mono font-normal text-slate-400 tabular-nums">
                      60
                    </th>
                    <th className="bg-slate-100/70 border-b-2 border-r border-slate-200 py-0.5 text-[10px] font-mono font-normal text-slate-500 tabular-nums">
                      100
                    </th>
                    <th className="bg-white border-b-2 border-r border-slate-200 py-0.5 text-[10px] font-normal text-slate-400">
                      A–E
                    </th>
                    <th className="bg-white border-b-2 border-r-2 border-r-slate-400 border-slate-200 py-0.5 text-[10px] font-normal text-slate-400">
                      Rank
                    </th>
                  </React.Fragment>
                ))}
              </tr>
            </thead>

            <tbody>
              {visibleStudents.map((student, rIdx) => {
                const row = computed.rows[student.id];
                const isEditing = editingStudentId === student.id;
                const rowBg = rIdx % 2 === 1 ? 'bg-slate-50/40' : 'bg-white';

                return (
                  <tr key={student.id} className={`${rowBg} hover:bg-blue-50/40 group`}>
                    <td
                      className={`sticky left-0 z-10 ${rowBg} group-hover:bg-blue-50/40 border-b border-r border-slate-200 text-center font-mono text-[11px] text-slate-500 tabular-nums h-9`}
                    >
                      {row?.serialNo ?? rIdx + 1}
                    </td>

                    <td
                      className={`sticky left-10 z-10 ${rowBg} group-hover:bg-blue-50/40 border-b border-r-2 border-r-slate-400 border-slate-200 px-2.5 w-56 min-w-56 max-w-56 h-9`}
                    >
                      {isEditing ? (
                        <input
                          type="text"
                          autoFocus
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          onBlur={() => commitRename(student.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitRename(student.id);
                            if (e.key === 'Escape') setEditingStudentId(null);
                          }}
                          className="w-full px-1.5 py-0.5 text-xs uppercase bg-white border border-slate-900 rounded focus:outline-none"
                        />
                      ) : (
                        <div className="flex items-center justify-between gap-1 min-w-0">
                          <button
                            type="button"
                            onClick={() => onOpenStudentResult(student.id)}
                            onDoubleClick={(e) => {
                              e.stopPropagation();
                              setEditingStudentId(student.id);
                              setEditingName(student.name);
                            }}
                            title="Click to open result card · Double-click to rename"
                            className="text-left font-medium text-slate-900 hover:underline truncate text-xs flex-1 min-w-0"
                          >
                            {student.name}
                          </button>
                          <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                            <button
                              type="button"
                              onClick={() => onOpenStudentResult(student.id)}
                              title="Open result card"
                              aria-label={`Open result card for ${student.name}`}
                              className="p-1 text-slate-400 hover:text-slate-900 rounded"
                            >
                              <FileText className="w-3.5 h-3.5" />
                            </button>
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
                      )}
                    </td>

                    {visibleSubjects.map((subject, sIdx) => {
                      const cell = row?.subjects[subject.id];
                      const entry = student.scores[subject.id];
                      const baseCol = sIdx * 3;
                      const failT1 = Boolean(cell?.isFailTest1);
                      const failT2 = Boolean(cell?.isFailTest2);
                      const failExam = Boolean(cell?.isFailExam);
                      const failScore = Boolean(cell?.isFailScore);
                      const failGrade = Boolean(cell?.isFailGrade);

                      return (
                        <React.Fragment key={`${student.id}-${subject.id}`}>
                          {/* 1st Test — RED if < 10 */}
                          <td className="border-b border-l-2 border-l-slate-400 border-r border-slate-200 p-0 h-9">
                            <input
                              type="number"
                              min={0}
                              max={MAX_TEST1}
                              step="any"
                              data-pos={`${rIdx}-${baseCol}`}
                              value={entry?.test1 ?? ''}
                              onChange={(e) =>
                                onUpdateScore(
                                  student.id,
                                  subject.id,
                                  'test1',
                                  clampScore(e.target.value, MAX_TEST1)
                                )
                              }
                              onKeyDown={(e) => handleCellKeyDown(e, rIdx, baseCol)}
                              onFocus={(e) => e.currentTarget.select()}
                              aria-label={`${student.name} ${subject.name} 1st test`}
                              className={`sheet-input w-full h-full text-center font-mono text-xs tabular-nums bg-transparent focus:bg-amber-50 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-slate-900 ${
                                failT1 ? 'text-red-600 font-bold' : 'text-slate-900'
                              }`}
                            />
                          </td>

                          {/* 2nd Test — RED if < 10 */}
                          <td className="border-b border-r border-slate-200 p-0 h-9">
                            <input
                              type="number"
                              min={0}
                              max={MAX_TEST2}
                              step="any"
                              data-pos={`${rIdx}-${baseCol + 1}`}
                              value={entry?.test2 ?? ''}
                              onChange={(e) =>
                                onUpdateScore(
                                  student.id,
                                  subject.id,
                                  'test2',
                                  clampScore(e.target.value, MAX_TEST2)
                                )
                              }
                              onKeyDown={(e) => handleCellKeyDown(e, rIdx, baseCol + 1)}
                              onFocus={(e) => e.currentTarget.select()}
                              aria-label={`${student.name} ${subject.name} 2nd test`}
                              className={`sheet-input w-full h-full text-center font-mono text-xs tabular-nums bg-transparent focus:bg-amber-50 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-slate-900 ${
                                failT2 ? 'text-red-600 font-bold' : 'text-slate-900'
                              }`}
                            />
                          </td>

                          {/* Total 1 (computed) */}
                          <td className="border-b border-r border-slate-200 bg-slate-50/80 text-center font-mono text-xs font-medium text-slate-700 tabular-nums px-1 h-9">
                            {formatScore(cell?.total1)}
                          </td>

                          {/* Exam — RED if < 30 */}
                          <td className="border-b border-r border-slate-200 p-0 h-9">
                            <input
                              type="number"
                              min={0}
                              max={MAX_EXAM}
                              step="any"
                              data-pos={`${rIdx}-${baseCol + 2}`}
                              value={entry?.exam ?? ''}
                              onChange={(e) =>
                                onUpdateScore(
                                  student.id,
                                  subject.id,
                                  'exam',
                                  clampScore(e.target.value, MAX_EXAM)
                                )
                              }
                              onKeyDown={(e) => handleCellKeyDown(e, rIdx, baseCol + 2)}
                              onFocus={(e) => e.currentTarget.select()}
                              aria-label={`${student.name} ${subject.name} exam`}
                              className={`sheet-input w-full h-full text-center font-mono text-xs tabular-nums bg-transparent focus:bg-amber-50 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-slate-900 ${
                                failExam ? 'text-red-600 font-bold' : 'text-slate-900'
                              }`}
                            />
                          </td>

                          {/* Total 2 (computed — RED if < 50) */}
                          <td
                            className={`border-b border-r border-slate-200 bg-slate-100/80 text-center font-mono text-xs font-bold tabular-nums px-1 h-9 ${
                              failScore ? 'text-red-600' : 'text-slate-900'
                            }`}
                          >
                            {formatScore(cell?.total2)}
                          </td>

                          {/* Grade (computed — RED if D or E) */}
                          <td
                            className={`border-b border-r border-slate-200 text-center font-mono text-xs font-bold px-1 h-9 ${
                              failGrade ? 'text-red-600' : 'text-slate-900'
                            }`}
                          >
                            {cell?.grade ?? ''}
                          </td>

                          {/* Subject Position */}
                          <td className="border-b border-r-2 border-r-slate-400 border-slate-200 text-center font-mono text-[11px] text-slate-600 tabular-nums px-1 h-9">
                            {cell?.positionText ?? ''}
                          </td>
                        </React.Fragment>
                      );
                    })}

                    {/* End Summary Columns: TOTAL, PER, POSITION */}
                    <td
                      className={`sticky right-[112px] z-10 ${rowBg} group-hover:bg-blue-50/40 border-b border-l-2 border-l-slate-400 border-r border-slate-200 text-center font-mono text-xs font-semibold text-slate-900 tabular-nums h-9`}
                    >
                      {row && row.subjectsOffered > 0 ? row.grandTotal : ''}
                    </td>
                    <td
                      className={`sticky right-[56px] z-10 ${rowBg} group-hover:bg-blue-50/40 border-b border-r border-slate-200 text-center font-mono text-xs font-semibold tabular-nums h-9 ${
                        row && row.percentageExact !== null && row.percentageExact <= 49
                          ? 'text-red-600'
                          : 'text-slate-900'
                      }`}
                    >
                      {row && row.percentageExact !== null
                        ? schoolClass.level === 'JSS'
                          ? `${row.percentageOneDec?.toFixed(1)}%`
                          : `${row.percentage}%`
                        : ''}
                    </td>
                    <td
                      className={`sticky right-0 z-10 ${rowBg} group-hover:bg-blue-50/40 border-b border-r border-slate-200 text-center font-mono text-xs font-semibold text-slate-900 tabular-nums h-9`}
                    >
                      {row?.overallPositionText ?? ''}
                    </td>
                  </tr>
                );
              })}
            </tbody>

            {/* Bottom C.A. summary row */}
            <tfoot className="sticky bottom-0 z-20">
              <tr className="bg-slate-100 font-semibold">
                <td
                  colSpan={2}
                  className="sticky left-0 z-30 bg-slate-100 border-t-2 border-r-2 border-slate-400 px-3 py-2 text-right text-[11px] font-semibold text-slate-800"
                >
                  Class Average (C.A.)
                </td>
                {visibleSubjects.map((subject) => {
                  const summary = computed.subjectSummaries[subject.id];
                  return (
                    <React.Fragment key={`${subject.id}-foot`}>
                      <td
                        colSpan={4}
                        className="border-t-2 border-l-2 border-l-slate-400 border-r border-slate-300 border-t-slate-400 text-center text-[10px] font-mono font-normal text-slate-500 tabular-nums py-2"
                      >
                        {summary && summary.offeredCount > 0
                          ? `Σ ${summary.sumTotal2} (${summary.offeredCount})`
                          : '—'}
                      </td>
                      <td
                        colSpan={3}
                        className="border-t-2 border-r-2 border-r-slate-400 border-t-slate-400 text-center font-mono text-xs font-bold text-slate-900 tabular-nums py-2"
                      >
                        {summary && summary.classAverage !== null
                          ? `C/A: ${summary.classAverage}`
                          : '—'}
                      </td>
                    </React.Fragment>
                  );
                })}
                <td
                  colSpan={3}
                  className="sticky right-0 z-30 bg-slate-100 border-t-2 border-l-2 border-slate-400 text-center font-mono text-xs font-bold text-slate-900 tabular-nums py-2"
                >
                  {computed.classOverallAverage !== null
                    ? `${computed.classOverallAverage}% avg`
                    : '—'}
                </td>
              </tr>
            </tfoot>
          </table>
        )}
      </div>
    </div>
  );
};
