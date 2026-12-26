import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { CADenominatorMode, SchoolClass, SchoolLevel, Subject } from '../types/school';

interface SetupViewProps {
  classes: SchoolClass[];
  schoolClass: SchoolClass;
  onUpdateClass: (updater: (prev: SchoolClass) => SchoolClass) => void;
  onRenameClass: (classId: string, newName: string) => void;
  onApplyUniformClassNames: () => void;
  onResetSampleData: () => void;
}

const GRADING_SCALE = [
  { grade: 'A', range: '70 – 100', remark: 'Excellent', short: 'Exc', isRed: false },
  { grade: 'B', range: '60 – 69', remark: 'Good', short: 'Good', isRed: false },
  { grade: 'C', range: '50 – 59', remark: 'Average', short: 'Avg', isRed: false },
  { grade: 'D', range: '45 – 49', remark: 'Below Average', short: 'B/A', isRed: true },
  { grade: 'E', range: '0 – 44', remark: 'Poor', short: 'Poor', isRed: true },
];

export const SetupView: React.FC<SetupViewProps> = ({
  classes,
  schoolClass,
  onUpdateClass,
  onRenameClass,
  onApplyUniformClassNames,
  onResetSampleData,
}) => {
  const [newSubjectName, setNewSubjectName] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const updateMeta = <K extends keyof SchoolClass['metadata']>(
    key: K,
    value: SchoolClass['metadata'][K]
  ) => {
    onUpdateClass((prev) => ({
      ...prev,
      metadata: { ...prev.metadata, [key]: value },
    }));
  };

  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newSubjectName.trim().toUpperCase();
    if (!trimmed) return;
    const id = `sub-${Date.now()}`;
    const subject: Subject = {
      id,
      name: trimmed,
      shortName: trimmed.slice(0, 6),
      active: true,
    };
    onUpdateClass((prev) => ({
      ...prev,
      subjects: [...prev.subjects, subject],
    }));
    setNewSubjectName('');
  };

  const toggleSubject = (id: string) => {
    onUpdateClass((prev) => ({
      ...prev,
      subjects: prev.subjects.map((s) => (s.id === id ? { ...s, active: !s.active } : s)),
    }));
  };

  const renameSubject = (id: string, name: string) => {
    onUpdateClass((prev) => ({
      ...prev,
      subjects: prev.subjects.map((s) => (s.id === id ? { ...s, name } : s)),
    }));
  };

  const moveSubject = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= schoolClass.subjects.length) return;
    onUpdateClass((prev) => {
      const next = [...prev.subjects];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return { ...prev, subjects: next };
    });
  };

  const deleteSubject = (id: string) => {
    onUpdateClass((prev) => ({
      ...prev,
      subjects: prev.subjects.filter((s) => s.id !== id),
    }));
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50">
      <div className="max-w-4xl mx-auto px-6 py-8 space-y-10">
        {/* Editable Classes (Uniform Naming) */}
        <section>
          <div className="flex flex-wrap items-end justify-between gap-4 mb-4">
            <div>
              <h1 className="text-lg font-semibold text-slate-900">
                Classes &amp; Uniform Naming
              </h1>
              <p className="text-sm text-slate-500 mt-0.5">
                Edit any class label directly (e.g. JSS1, JSS2, JSS3, SSS1, SSS2, SSS3) so names appear uniform across the sidebar, broadsheets, and portals.
              </p>
            </div>
            <button
              type="button"
              onClick={onApplyUniformClassNames}
              className="px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 whitespace-nowrap"
            >
              Set Uniform (JSS1–SSS3)
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-sm">
            {classes.map((cls, idx) => (
              <label key={cls.id} className="block">
                <span className="text-[11px] font-medium text-slate-500">
                  Class {idx + 1} ({cls.level})
                </span>
                <input
                  type="text"
                  value={cls.name}
                  onChange={(e) => onRenameClass(cls.id, e.target.value)}
                  onBlur={(e) => {
                    const clean = e.target.value.trim();
                    onRenameClass(
                      cls.id,
                      clean || `${cls.level}${idx + 1}`
                    );
                  }}
                  placeholder="e.g. JSS1"
                  className="mt-1 w-full px-2.5 py-1.5 text-sm font-semibold text-slate-900 border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                />
              </label>
            ))}
          </div>
        </section>

        {/* Class & Term Metadata */}
        <section>
          <div className="mb-4">
            <h2 className="text-lg font-semibold text-slate-900">Class &amp; Term Settings</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              These details populate the broadsheet header, exported Excel workbook, and printed result sheets.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 text-sm">
            <label className="block">
              <span className="text-xs font-medium text-slate-600">Class Name (Sidebar)</span>
              <input
                type="text"
                value={schoolClass.name}
                onChange={(e) => onUpdateClass((p) => ({ ...p, name: e.target.value }))}
                className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-600">Printed Class Label</span>
              <input
                type="text"
                value={schoolClass.displayClassName}
                onChange={(e) =>
                  onUpdateClass((p) => ({ ...p, displayClassName: e.target.value }))
                }
                placeholder="e.g. S.S.S TWO or J.S.S 3"
                className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-600">Result Sheet Template</span>
              <select
                value={schoolClass.level}
                onChange={(e) => {
                  const level = e.target.value as SchoolLevel;
                  onUpdateClass((p) => ({ ...p, level }));
                }}
                className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-slate-900"
              >
                <option value="JSS">JSS Report Card (Star Diamond)</option>
                <option value="SS">SS Dossier (Ondo State MOE)</option>
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-600">Academic Session</span>
              <input
                type="text"
                value={schoolClass.metadata.session}
                onChange={(e) => updateMeta('session', e.target.value)}
                placeholder="2025/2026"
                className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-600">Term</span>
              <select
                value={schoolClass.metadata.term}
                onChange={(e) => updateMeta('term', e.target.value)}
                className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-slate-900"
              >
                <option value="FIRST">FIRST</option>
                <option value="SECOND">SECOND</option>
                <option value="THIRD">THIRD</option>
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-600">Term Year (2 digits)</span>
              <input
                type="text"
                maxLength={4}
                value={schoolClass.metadata.termYear}
                onChange={(e) => updateMeta('termYear', e.target.value)}
                placeholder="26"
                className="mt-1.5 w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-600">Times School Opened</span>
              <input
                type="number"
                min={1}
                value={schoolClass.metadata.schoolOpened}
                onChange={(e) => updateMeta('schoolOpened', Math.max(1, Number(e.target.value) || 0))}
                className="mt-1.5 w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-600">Days Out Of (SS Dossier)</span>
              <input
                type="number"
                min={1}
                value={schoolClass.metadata.daysOutOf}
                onChange={(e) => updateMeta('daysOutOf', Math.max(1, Number(e.target.value) || 0))}
                className="mt-1.5 w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-600">Next Term Begins</span>
              <input
                type="text"
                value={schoolClass.metadata.nextTermBegins}
                onChange={(e) => updateMeta('nextTermBegins', e.target.value)}
                placeholder="4th of Jan, 2027"
                className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
              />
            </label>

            <label className="block sm:col-span-2 lg:col-span-3 pt-2 border-t border-slate-100">
              <span className="text-xs font-medium text-slate-600">
                Class Average (C.A.) Denominator
              </span>
              <select
                value={schoolClass.metadata.caMode}
                onChange={(e) => updateMeta('caMode', e.target.value as CADenominatorMode)}
                className="mt-1.5 w-full sm:w-auto sm:min-w-96 px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-slate-900 block"
              >
                <option value="offered">
                  Students offering the subject (recommended for SS electives)
                </option>
                <option value="allStudents">
                  Total number of students in class (SUM of Total 2 ÷ {schoolClass.students.length})
                </option>
              </select>
            </label>
          </div>
        </section>

        {/* Subjects Manager */}
        <section>
          <div className="flex flex-wrap items-end justify-between gap-4 mb-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Subjects</h2>
              <p className="text-sm text-slate-500 mt-0.5">
                {schoolClass.subjects.filter((s) => s.active).length} active of{' '}
                {schoolClass.subjects.length} subjects. Reorder or toggle columns shown on the broadsheet and result sheet.
              </p>
            </div>

            <form onSubmit={handleAddSubject} className="flex items-center gap-2">
              <input
                type="text"
                value={newSubjectName}
                onChange={(e) => setNewSubjectName(e.target.value)}
                placeholder="Add subject name..."
                className="px-3 py-1.5 text-sm border border-slate-300 rounded-md bg-white w-56 focus:outline-none focus:border-slate-900"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Subject
              </button>
            </form>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600 text-left">
                  <th className="py-2.5 px-4 w-12 text-center">Show</th>
                  <th className="py-2.5 px-4 w-12 text-center">#</th>
                  <th className="py-2.5 px-4">Subject Name</th>
                  <th className="py-2.5 px-4 w-36 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {schoolClass.subjects.map((subject, idx) => (
                  <tr key={subject.id} className={subject.active ? '' : 'bg-slate-50/70 opacity-60'}>
                    <td className="py-2 px-4 text-center">
                      <input
                        type="checkbox"
                        checked={subject.active}
                        onChange={() => toggleSubject(subject.id)}
                        aria-label={`Toggle ${subject.name}`}
                        className="w-4 h-4 accent-slate-900 cursor-pointer"
                      />
                    </td>
                    <td className="py-2 px-4 text-center font-mono text-xs text-slate-400 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-2 px-4">
                      <input
                        type="text"
                        value={subject.name}
                        onChange={(e) => renameSubject(subject.id, e.target.value)}
                        className="w-full bg-transparent text-sm font-medium text-slate-900 border border-transparent hover:border-slate-200 focus:border-slate-900 focus:bg-white rounded px-2 py-1 focus:outline-none"
                      />
                      {subject.subSubjects && subject.subSubjects.length > 0 && (
                        <p className="text-xs text-slate-500 px-2 mt-0.5">
                          Composite group: {subject.subSubjects.join(', ')}
                        </p>
                      )}
                    </td>
                    <td className="py-2 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveSubject(idx, -1)}
                          aria-label={`Move ${subject.name} up`}
                          className="p-1.5 text-slate-500 hover:text-slate-900 disabled:opacity-30 rounded"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === schoolClass.subjects.length - 1}
                          onClick={() => moveSubject(idx, 1)}
                          aria-label={`Move ${subject.name} down`}
                          className="p-1.5 text-slate-500 hover:text-slate-900 disabled:opacity-30 rounded"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteSubject(subject.id)}
                          aria-label={`Delete ${subject.name}`}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Grading Scale Reference & Reset */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          <div>
            <h2 className="text-base font-semibold text-slate-900 mb-3">
              Grading Scale &amp; Red Highlight Rule
            </h2>
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600 text-left">
                    <th className="py-2 px-4">Grade</th>
                    <th className="py-2 px-4">Total 2 Range</th>
                    <th className="py-2 px-4">Remark</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {GRADING_SCALE.map((g) => (
                    <tr key={g.grade}>
                      <td
                        className={`py-2 px-4 font-mono font-semibold ${
                          g.isRed ? 'text-red-600' : 'text-slate-900'
                        }`}
                      >
                        {g.grade}
                      </td>
                      <td
                        className={`py-2 px-4 font-mono text-xs tabular-nums ${
                          g.isRed ? 'text-red-600 font-medium' : 'text-slate-700'
                        }`}
                      >
                        {g.range}
                      </td>
                      <td
                        className={`py-2 px-4 text-xs ${
                          g.isRed ? 'text-red-600 font-medium' : 'text-slate-700'
                        }`}
                      >
                        {g.remark} ({g.short})
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-slate-500 mt-2">
              Total 1 = 1st Test (max 20) + 2nd Test (max 20). Total 2 = Total 1 + Exam (max 60).
              Any Test mark less than 10, Exam mark less than 30, Total 2 less than 50 (49 and below), and grades D and E are automatically colored red in the broadsheet, teacher scoresheet, printed result cards, and exported Excel files.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <h2 className="text-base font-semibold text-slate-900">Restore Sample Data</h2>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Changes are saved automatically in your browser. Restore the original S.S.S 2 (18 students) and J.S.S 3 (31 students) sample sheets at any time.
            </p>
            <div className="mt-4">
              {confirmReset ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onResetSampleData();
                      setConfirmReset(false);
                    }}
                    className="px-3.5 py-2 text-xs font-medium bg-red-600 text-white rounded-md hover:bg-red-700"
                  >
                    Confirm Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-3 py-2 text-xs font-medium text-slate-700 hover:text-slate-900"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 border border-slate-300 rounded-md hover:bg-slate-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Restore Sample Classes
                </button>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
