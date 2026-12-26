import React, { useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Printer,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react';
import type { ComputedBroadsheet, SchoolClass, Student } from '../types/school';
import { JSSReportCard } from './JSSReportCard';
import { SSReportCard } from './SSReportCard';

interface ResultsViewProps {
  schoolClass: SchoolClass;
  computed: ComputedBroadsheet;
  selectedStudentId: string;
  onSelectStudent: (id: string) => void;
  onUpdateStudent: (studentId: string, updater: (prev: Student) => Student) => void;
  onPrintSingle: () => void;
  onPrintAll: () => void;
  readOnly?: boolean;
}

const CHARACTER_FIELDS: Array<{ key: keyof Student['character']; label: string }> = [
  { key: 'attendance', label: 'Attendance' },
  { key: 'attentiveness', label: 'Attentiveness' },
  { key: 'punctuality', label: 'Punctuality' },
  { key: 'neatness', label: 'Neatness' },
  { key: 'politeness', label: 'Politeness' },
  { key: 'selfControl', label: 'Self Control' },
  { key: 'relationship', label: 'Relationship with others' },
];

const PRACTICAL_FIELDS: Array<{ key: keyof Student['practical']; label: string }> = [
  { key: 'handwriting', label: 'Handwriting' },
  { key: 'drama', label: 'Drama' },
  { key: 'music', label: 'Music' },
  { key: 'crafts', label: 'Crafts' },
  { key: 'clubs', label: 'Clubs / Societies' },
  { key: 'hobbies', label: 'Hobbies' },
  { key: 'sports', label: 'Sports' },
];

export const ResultsView: React.FC<ResultsViewProps> = ({
  schoolClass,
  computed,
  selectedStudentId,
  onSelectStudent,
  onUpdateStudent,
  onPrintSingle,
  onPrintAll,
  readOnly = false,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const currentIdx = Math.max(
    0,
    schoolClass.students.findIndex((s) => s.id === selectedStudentId)
  );
  const student = schoolClass.students[currentIdx];

  if (!student) {
    return (
      <div className="flex flex-col items-center justify-center h-full py-24 px-6 text-center">
        <p className="text-sm font-medium text-slate-800">No students in this class yet.</p>
        <p className="text-xs text-slate-500 mt-1">
          Switch to the Broadsheet view to add students and enter scores.
        </p>
      </div>
    );
  }

  const row = computed.rows[student.id];

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : undefined;
      if (result) {
        onUpdateStudent(student.id, (prev) => ({ ...prev, photoDataUrl: result }));
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 px-6 py-3 bg-white border-b border-slate-200">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            disabled={currentIdx <= 0}
            onClick={() => onSelectStudent(schoolClass.students[currentIdx - 1].id)}
            aria-label="Previous student"
            className="p-1.5 border border-slate-200 rounded-md text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <select
            value={student.id}
            onChange={(e) => onSelectStudent(e.target.value)}
            aria-label="Select student result card"
            className="py-1.5 px-3 text-sm font-medium bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:border-slate-900 max-w-xs truncate"
          >
            {schoolClass.students.map((st, idx) => (
              <option key={st.id} value={st.id}>
                {idx + 1}. {st.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={currentIdx >= schoolClass.students.length - 1}
            onClick={() => onSelectStudent(schoolClass.students[currentIdx + 1].id)}
            aria-label="Next student"
            className="p-1.5 border border-slate-200 rounded-md text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <span className="hidden lg:inline text-xs text-slate-500 ml-2 whitespace-nowrap">
            {currentIdx + 1} of {schoolClass.students.length}
            <span className="mx-1.5" aria-hidden="true">·</span>
            Position{' '}
            <strong className="font-mono text-slate-800">
              {row?.overallPositionText || '—'}
            </strong>
            <span className="mx-1.5" aria-hidden="true">·</span>
            Average{' '}
            <strong
              className={`font-mono ${
                row && row.percentageExact !== null && row.percentageExact <= 49
                  ? 'text-red-600'
                  : 'text-slate-800'
              }`}
            >
              {row && row.percentageOneDec !== null
                ? schoolClass.level === 'JSS'
                  ? row.percentageOneDec.toFixed(1)
                  : `${row.percentage}%`
                : '—'}
            </strong>
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!readOnly && (
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Edit Details
            </button>
          )}
          <button
            type="button"
            onClick={onPrintSingle}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Result
          </button>
          {!readOnly && (
            <button
              type="button"
              onClick={onPrintAll}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              Print All ({schoolClass.students.length})
            </button>
          )}
        </div>
      </div>

      {/* Main A4 Preview Canvas */}
      <div className="no-print flex-1 overflow-auto bg-slate-200/70 py-8 px-4 flex justify-center">
        <div className="origin-top">
          {schoolClass.level === 'JSS' ? (
            <JSSReportCard
              schoolClass={schoolClass}
              student={student}
              computed={computed}
            />
          ) : (
            <SSReportCard
              schoolClass={schoolClass}
              student={student}
              computed={computed}
            />
          )}
        </div>
      </div>

      {/* Edit Student Details Slide-Over Drawer (Admin only) */}
      {!readOnly && drawerOpen && (
        <div className="no-print fixed inset-0 z-50 flex justify-end bg-slate-900/30">
          <div className="w-full max-w-md bg-white h-full border-l border-slate-200 shadow-xl flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-slate-900 truncate">
                  {student.name}
                </h2>
                <p className="text-xs text-slate-500">
                  Attendance, ratings, passport &amp; remarks
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close drawer"
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6 text-xs">
              {/* Identity & Photo */}
              <section className="space-y-3">
                <h3 className="text-xs font-semibold text-slate-900">Student Info</h3>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-slate-600">Full Name</span>
                    <input
                      type="text"
                      value={student.name}
                      onChange={(e) =>
                        onUpdateStudent(student.id, (p) => ({
                          ...p,
                          name: e.target.value.toUpperCase(),
                        }))
                      }
                      className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-md uppercase focus:outline-none focus:border-slate-900"
                    />
                  </label>
                  <label className="block">
                    <span className="text-slate-600">Admission No.</span>
                    <input
                      type="text"
                      value={student.admissionNo}
                      onChange={(e) =>
                        onUpdateStudent(student.id, (p) => ({
                          ...p,
                          admissionNo: e.target.value,
                        }))
                      }
                      className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                    />
                  </label>
                  <label className="block">
                    <span className="text-slate-600">Report No.</span>
                    <input
                      type="text"
                      value={student.reportNo}
                      onChange={(e) =>
                        onUpdateStudent(student.id, (p) => ({
                          ...p,
                          reportNo: e.target.value,
                        }))
                      }
                      className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                    />
                  </label>
                  <label className="block">
                    <span className="text-slate-600">House</span>
                    <input
                      type="text"
                      value={student.house}
                      onChange={(e) =>
                        onUpdateStudent(student.id, (p) => ({
                          ...p,
                          house: e.target.value,
                        }))
                      }
                      className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                    />
                  </label>
                </div>

                {schoolClass.level === 'SS' && (
                  <div className="flex items-center gap-3 pt-1">
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 rounded-md text-slate-800 hover:bg-slate-50"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {student.photoDataUrl ? 'Change Passport Photo' : 'Upload Passport Photo'}
                    </button>
                    {student.photoDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateStudent(student.id, (p) => ({ ...p, photoDataUrl: undefined }))
                        }
                        className="text-red-600 hover:underline"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                )}
              </section>

              {/* Attendance */}
              <section className="space-y-3 pt-4 border-t border-slate-200">
                <h3 className="text-xs font-semibold text-slate-900">
                  Attendance (out of {schoolClass.metadata.schoolOpened} days)
                </h3>
                <div className="grid grid-cols-3 gap-3">
                  <label className="block">
                    <span className="text-slate-600">Present</span>
                    <input
                      type="number"
                      min={0}
                      max={schoolClass.metadata.schoolOpened}
                      value={student.attendance.present ?? ''}
                      onChange={(e) => {
                        const val = e.target.value === '' ? null : Number(e.target.value);
                        onUpdateStudent(student.id, (p) => ({
                          ...p,
                          attendance: {
                            ...p.attendance,
                            present: val,
                            absent:
                              val !== null
                                ? Math.max(0, schoolClass.metadata.schoolOpened - val)
                                : null,
                          },
                        }));
                      }}
                      className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-md font-mono focus:outline-none focus:border-slate-900"
                    />
                  </label>
                  <label className="block">
                    <span className="text-slate-600">Punctual</span>
                    <input
                      type="number"
                      min={0}
                      max={schoolClass.metadata.schoolOpened}
                      value={student.attendance.punctual ?? ''}
                      onChange={(e) => {
                        const val = e.target.value === '' ? null : Number(e.target.value);
                        onUpdateStudent(student.id, (p) => ({
                          ...p,
                          attendance: { ...p.attendance, punctual: val },
                        }));
                      }}
                      className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-md font-mono focus:outline-none focus:border-slate-900"
                    />
                  </label>
                  <label className="block">
                    <span className="text-slate-600">Absent</span>
                    <input
                      type="number"
                      min={0}
                      value={student.attendance.absent ?? ''}
                      onChange={(e) => {
                        const val = e.target.value === '' ? null : Number(e.target.value);
                        onUpdateStudent(student.id, (p) => ({
                          ...p,
                          attendance: { ...p.attendance, absent: val },
                        }));
                      }}
                      className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-md font-mono focus:outline-none focus:border-slate-900"
                    />
                  </label>
                </div>
              </section>

              {/* Character Development */}
              <section className="space-y-2.5 pt-4 border-t border-slate-200">
                <h3 className="text-xs font-semibold text-slate-900">
                  Character Development (A–E or 1–5)
                </h3>
                <div className="grid grid-cols-2 gap-2.5">
                  {CHARACTER_FIELDS.map((f) => (
                    <label key={f.key} className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 truncate">{f.label}</span>
                      <input
                        type="text"
                        maxLength={2}
                        value={student.character[f.key]}
                        onChange={(e) =>
                          onUpdateStudent(student.id, (p) => ({
                            ...p,
                            character: {
                              ...p.character,
                              [f.key]: e.target.value.toUpperCase(),
                            },
                          }))
                        }
                        className="w-12 px-1.5 py-1 text-center font-mono border border-slate-300 rounded-md uppercase focus:outline-none focus:border-slate-900"
                      />
                    </label>
                  ))}
                </div>
              </section>

              {/* Practical Skills */}
              <section className="space-y-2.5 pt-4 border-t border-slate-200">
                <h3 className="text-xs font-semibold text-slate-900">
                  Practical Skill (A–E or 1–5)
                </h3>
                <div className="grid grid-cols-2 gap-2.5">
                  {PRACTICAL_FIELDS.map((f) => (
                    <label key={f.key} className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 truncate">{f.label}</span>
                      <input
                        type="text"
                        maxLength={2}
                        value={student.practical[f.key]}
                        onChange={(e) =>
                          onUpdateStudent(student.id, (p) => ({
                            ...p,
                            practical: {
                              ...p.practical,
                              [f.key]: e.target.value.toUpperCase(),
                            },
                          }))
                        }
                        className="w-12 px-1.5 py-1 text-center font-mono border border-slate-300 rounded-md uppercase focus:outline-none focus:border-slate-900"
                      />
                    </label>
                  ))}
                </div>
              </section>

              {/* Remarks */}
              <section className="space-y-3 pt-4 border-t border-slate-200">
                <h3 className="text-xs font-semibold text-slate-900">Remarks &amp; Signatures</h3>
                <label className="block">
                  <span className="text-slate-600">Class Teacher&apos;s Remark</span>
                  <textarea
                    rows={2}
                    value={student.remarks.classTeacher}
                    onChange={(e) =>
                      onUpdateStudent(student.id, (p) => ({
                        ...p,
                        remarks: { ...p.remarks, classTeacher: e.target.value },
                      }))
                    }
                    className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-600">Class Teacher Signature</span>
                  <input
                    type="text"
                    value={student.remarks.classTeacherSign}
                    onChange={(e) =>
                      onUpdateStudent(student.id, (p) => ({
                        ...p,
                        remarks: { ...p.remarks, classTeacherSign: e.target.value },
                      }))
                    }
                    className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-600">Guidance Counsellor&apos;s Comments</span>
                  <input
                    type="text"
                    value={student.remarks.guidanceCounsellor}
                    onChange={(e) =>
                      onUpdateStudent(student.id, (p) => ({
                        ...p,
                        remarks: { ...p.remarks, guidanceCounsellor: e.target.value },
                      }))
                    }
                    className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-600">Housemaster&apos;s Remark</span>
                  <input
                    type="text"
                    value={student.remarks.housemaster}
                    onChange={(e) =>
                      onUpdateStudent(student.id, (p) => ({
                        ...p,
                        remarks: { ...p.remarks, housemaster: e.target.value },
                      }))
                    }
                    className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-600">Principal&apos;s Remark</span>
                  <textarea
                    rows={2}
                    value={student.remarks.principal}
                    onChange={(e) =>
                      onUpdateStudent(student.id, (p) => ({
                        ...p,
                        remarks: { ...p.remarks, principal: e.target.value },
                      }))
                    }
                    className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-600">Date</span>
                  <input
                    type="text"
                    placeholder="e.g. 11/12/2026"
                    value={student.remarks.date}
                    onChange={(e) =>
                      onUpdateStudent(student.id, (p) => ({
                        ...p,
                        remarks: { ...p.remarks, date: e.target.value },
                      }))
                    }
                    className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                  />
                </label>
              </section>
            </div>

            <div className="px-5 py-3 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
