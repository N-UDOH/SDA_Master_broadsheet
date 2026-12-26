import React from 'react';
import type { ComputedBroadsheet, SchoolClass, Student } from '../types/school';
import { formatScore } from '../utils/calculations';
import { SchoolCrest } from './SchoolCrest';

interface JSSReportCardProps {
  schoolClass: SchoolClass;
  student: Student;
  computed: ComputedBroadsheet;
}

const CHARACTER_ROWS: Array<{ key: keyof Student['character']; label: string }> = [
  { key: 'attendance', label: 'Attendance' },
  { key: 'attentiveness', label: 'Attentiveness' },
  { key: 'punctuality', label: 'Punctuality' },
  { key: 'neatness', label: 'Neatness' },
  { key: 'politeness', label: 'Politeness' },
  { key: 'selfControl', label: 'Self Control' },
  { key: 'relationship', label: 'Relation with others' },
];

const PRACTICAL_ROWS: Array<{ key: keyof Student['practical']; label: string }> = [
  { key: 'handwriting', label: 'Handwriting' },
  { key: 'drama', label: 'Drama' },
  { key: 'music', label: 'Music' },
  { key: 'crafts', label: 'Crafts' },
  { key: 'clubs', label: 'Clubs' },
  { key: 'hobbies', label: 'Hobbies' },
  { key: 'sports', label: 'Sports' },
];

export const JSSReportCard: React.FC<JSSReportCardProps> = ({
  schoolClass,
  student,
  computed,
}) => {
  const row = computed.rows[student.id];
  const activeSubjects = schoolClass.subjects.filter((s) => s.active);
  const { metadata } = schoolClass;

  const absent =
    student.attendance.absent !== null
      ? student.attendance.absent
      : student.attendance.present !== null
        ? Math.max(0, metadata.schoolOpened - student.attendance.present)
        : null;

  return (
    <div className="report-sheet report-sheet-jss px-[10mm] py-[8mm] border border-slate-300 shadow-sm text-black">
      {/* Header */}
      <div className="flex items-start gap-3">
        <div className="shrink-0 mt-0.5">
          <SchoolCrest className="w-[78px] h-[78px]" />
        </div>
        <div className="flex-1 text-center pr-4">
          <h1 className="sans-label text-[24px] font-extrabold tracking-tight leading-none text-neutral-900">
            STAR DIAMOND COLLEGE, ONDO.
          </h1>
          <p className="sans-label text-[11.5px] font-medium mt-1.5 text-neutral-800">
            Road 8, Akinnawonu Street, Ade-Super Ondo City, Ondo State.
          </p>
          <div className="inline-block bg-neutral-700 text-white sans-label text-[11px] font-bold tracking-wider px-5 py-0.5 mt-1.5">
            MOTTO: DIAMOND FOREVER
          </div>
        </div>
      </div>

      {/* Metadata lines */}
      <div className="mt-3 space-y-1.5 sans-label text-[11px] font-bold text-neutral-900">
        <div className="flex items-end gap-4">
          <div className="flex items-end flex-1 pl-[15%]">
            <span className="shrink-0 mr-1.5">REPORT FOR</span>
            <span className="flex-1 border-b border-dotted border-neutral-800 text-center font-mono text-[12px] font-semibold text-blue-950 leading-tight pb-0.5">
              {metadata.session}
            </span>
          </div>
          <div className="flex items-end w-[24%]">
            <span className="shrink-0 mr-1.5">TERM</span>
            <span className="flex-1 border-b border-dotted border-neutral-800 text-center font-mono text-[12px] font-semibold text-blue-950 leading-tight pb-0.5">
              {metadata.term}
            </span>
          </div>
          <div className="flex items-end w-[16%]">
            <span className="shrink-0 mr-1 font-normal text-[10px]">No</span>
            <span className="flex-1 border-b border-dotted border-neutral-800 text-center font-mono text-[14px] font-bold text-neutral-900 tracking-wider leading-tight pb-0.5">
              {student.reportNo || '—'}
            </span>
          </div>
        </div>

        <div className="flex items-end gap-4">
          <div className="flex items-end flex-[1.5]">
            <span className="shrink-0 mr-1.5">NAME</span>
            <span className="flex-1 border-b border-dotted border-neutral-800 pl-3 font-mono text-[12.5px] font-semibold text-blue-950 leading-tight pb-0.5">
              {student.name}
            </span>
          </div>
          <div className="flex items-end flex-1">
            <span className="shrink-0 mr-1.5">CLASS</span>
            <span className="flex-1 border-b border-dotted border-neutral-800 text-center font-mono text-[12.5px] font-semibold text-blue-950 leading-tight pb-0.5">
              {schoolClass.displayClassName}
            </span>
          </div>
        </div>

        <div className="flex items-end gap-4">
          <div className="flex items-end flex-[1.5]">
            <span className="shrink-0 mr-1.5">ADMISSION NO.</span>
            <span className="flex-1 border-b border-dotted border-neutral-800 text-center font-mono text-[12px] font-semibold text-blue-950 leading-tight pb-0.5">
              {student.admissionNo}
            </span>
          </div>
          <div className="flex items-end flex-1">
            <span className="shrink-0 mr-1.5">POSITION</span>
            <span className="flex-1 border-b border-dotted border-neutral-800 text-center font-mono text-[12px] font-semibold text-blue-950 leading-tight pb-0.5">
              {row?.overallPositionText ?? ''}
            </span>
          </div>
        </div>

        <div className="flex items-end gap-4">
          <div className="flex items-end flex-[1.5]">
            <span className="shrink-0 mr-1.5">NO IN CLASS</span>
            <span className="flex-1 border-b border-dotted border-neutral-800 text-center font-mono text-[12px] font-semibold text-blue-950 leading-tight pb-0.5">
              {schoolClass.students.length}
            </span>
          </div>
          <div className="flex items-end flex-1">
            <span className="shrink-0 mr-1.5">AVERAGE</span>
            <span
              className={`flex-1 border-b border-dotted border-neutral-800 text-center font-mono text-[12px] font-semibold leading-tight pb-0.5 ${
                row && row.percentageExact !== null && row.percentageExact <= 49
                  ? 'text-red-600'
                  : 'text-blue-950'
              }`}
            >
              {row && row.percentageOneDec !== null ? row.percentageOneDec.toFixed(1) : ''}
            </span>
          </div>
        </div>
      </div>

      {/* Attendance box */}
      <div className="mt-2.5 border border-neutral-900 border-b-0 px-[12%] py-1.5 sans-label text-[10.5px] font-bold space-y-1">
        <div className="flex items-end">
          <span className="w-[210px] shrink-0">No of Times School Opened</span>
          <span className="flex-1 border-b border-dotted border-neutral-700 text-center font-mono text-[11.5px] font-semibold text-blue-950 leading-tight">
            {metadata.schoolOpened}
          </span>
          <span className="w-[28%]" />
        </div>
        <div className="flex items-end">
          <span className="w-[210px] shrink-0">No of Time Present</span>
          <span className="flex-1 border-b border-dotted border-neutral-700 text-center font-mono text-[11.5px] font-semibold text-blue-950 leading-tight">
            {student.attendance.present ?? ''}
          </span>
          <span className="w-[28%]" />
        </div>
        <div className="flex items-end">
          <span className="w-[210px] shrink-0">No of Time Absent</span>
          <span className="flex-1 border-b border-dotted border-neutral-700 text-center font-mono text-[11.5px] font-semibold text-blue-950 leading-tight">
            {absent ?? ''}
          </span>
          <span className="w-[28%]" />
        </div>
      </div>

      {/* Main Subject Table */}
      <table className="w-full border-collapse border border-neutral-900 sans-label text-[9.5px]">
        <thead>
          <tr>
            <th
              rowSpan={2}
              className="border border-neutral-900 w-[23%] text-center text-[17px] font-extrabold tracking-wide"
            >
              SUBJECT
            </th>
            {['(a)', '(b)', '(c)', '(d)', '(e)', '(f)', '(g)', '(h)', '(i)', '(j)', '(k)', '(l)'].map(
              (ltr) => (
                <th
                  key={ltr}
                  className="border border-neutral-900 py-0.5 text-center text-[9.5px] font-bold w-[6.4%]"
                >
                  {ltr}
                </th>
              )
            )}
          </tr>
          <tr className="h-[88px]">
            {[
              'Periodic\nTest 1',
              'Periodic\nTest 2',
              'Periodic\nTest 3',
              'Overall Test',
              "End of Term\nTest's\nscore",
              "Overall End\nof Term's\nScore",
              "Last Term's\nCum. Score",
              'Cumulative\nScore for\nthis Term',
              'Class\nAverage',
              'Position',
              'Grade',
              "Teacher's\nSignature",
            ].map((title, idx) => (
              <th
                key={idx}
                className="border border-neutral-900 p-0.5 align-bottom text-center font-semibold text-[8.5px]"
              >
                <div className="vertical-header mx-auto text-left leading-[1.05] pb-1 whitespace-pre">
                  {title}
                </div>
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {activeSubjects.map((subject) => {
            const sc = row?.subjects[subject.id];
            const summary = computed.subjectSummaries[subject.id];
            const hasScore = Boolean(sc?.hasAnyScore);
            const failScore = Boolean(sc?.isFailScore);
            const failGrade = Boolean(sc?.isFailGrade);

            return (
              <React.Fragment key={subject.id}>
                <tr className="h-[20px]">
                  <td
                    className={`border border-neutral-900 px-1.5 text-[8.5px] font-bold leading-tight ${
                      subject.isComposite
                        ? 'bg-neutral-700 text-white italic'
                        : 'text-neutral-900'
                    }`}
                  >
                    {subject.name}
                  </td>
                  {/* (a) Periodic Test 1 */}
                  <td
                    className={`border border-neutral-900 text-center font-mono text-[10.5px] tabular-nums ${
                      sc?.test1 !== null && sc?.test1 !== undefined && sc.test1 < 10
                        ? 'text-red-600'
                        : 'text-blue-950'
                    }`}
                  >
                    {formatScore(sc?.test1, true)}
                  </td>
                  {/* (b) Periodic Test 2 */}
                  <td
                    className={`border border-neutral-900 text-center font-mono text-[10.5px] tabular-nums ${
                      sc?.test2 !== null && sc?.test2 !== undefined && sc.test2 < 10
                        ? 'text-red-600'
                        : 'text-blue-950'
                    }`}
                  >
                    {formatScore(sc?.test2, true)}
                  </td>
                  {/* (c) Periodic Test 3 */}
                  <td className="border border-neutral-900 text-center font-mono text-[10px]" />
                  {/* (d) Overall Test (total1) */}
                  <td
                    className={`border border-neutral-900 text-center font-mono text-[10.5px] font-semibold tabular-nums ${
                      sc?.total1 !== null && sc?.total1 !== undefined && sc.total1 < 20
                        ? 'text-red-600'
                        : 'text-blue-950'
                    }`}
                  >
                    {formatScore(sc?.total1, true)}
                  </td>
                  {/* (e) End of Term Test's score (exam) — RED if < 30 */}
                  <td
                    className={`border border-neutral-900 text-center font-mono text-[10.5px] tabular-nums ${
                      sc?.exam !== null && sc?.exam !== undefined && sc.exam < 30
                        ? 'text-red-600 font-semibold'
                        : 'text-blue-950'
                    }`}
                  >
                    {hasScore ? (sc?.exam !== null && sc?.exam !== undefined ? formatScore(sc.exam) : '—') : ''}
                  </td>
                  {/* (f) Overall End of Term's Score (total2) — RED if <= 49 */}
                  <td
                    className={`border border-neutral-900 text-center font-mono text-[10.5px] font-bold tabular-nums ${
                      failScore ? 'text-red-600' : 'text-blue-950'
                    }`}
                  >
                    {formatScore(sc?.total2, true)}
                  </td>
                  {/* (g) Last Term's Cum. Score */}
                  <td className="border border-neutral-900 text-center font-mono text-[10px] tabular-nums text-blue-950">
                    {formatScore(sc?.lastTermCum)}
                  </td>
                  {/* (h) Cumulative Score for this Term */}
                  <td
                    className={`border border-neutral-900 text-center font-mono text-[10px] tabular-nums ${
                      sc?.cumThisTerm !== null && sc?.cumThisTerm !== undefined && sc.cumThisTerm <= 49
                        ? 'text-red-600 font-semibold'
                        : 'text-blue-950'
                    }`}
                  >
                    {formatScore(sc?.cumThisTerm)}
                  </td>
                  {/* (i) Class Average (C.A.) */}
                  <td className="border border-neutral-900 text-center font-mono text-[10.5px] font-semibold tabular-nums text-blue-950">
                    {hasScore && summary?.classAverage !== null && summary?.classAverage !== undefined
                      ? summary.classAverage
                      : ''}
                  </td>
                  {/* (j) Position */}
                  <td
                    className={`border border-neutral-900 text-center font-mono text-[10px] tabular-nums ${
                      failScore ? 'text-red-600 font-semibold' : 'text-blue-950'
                    }`}
                  >
                    {sc?.positionText ?? ''}
                  </td>
                  {/* (k) Grade — RED if D or E */}
                  <td
                    className={`border border-neutral-900 text-center font-mono text-[11px] font-bold ${
                      failGrade ? 'text-red-600' : 'text-blue-950'
                    }`}
                  >
                    {sc?.grade ?? ''}
                  </td>
                  {/* (l) Teacher's Signature */}
                  <td className="border border-neutral-900" />
                </tr>

                {/* Sub-subjects under JSS composite group headers with curly brace */}
                {subject.subSubjects &&
                  subject.subSubjects.length > 0 &&
                  subject.subSubjects.map((subLabel, subIdx) => (
                    <tr key={`${subject.id}-sub-${subIdx}`} className="h-[14px]">
                      <td className="border border-neutral-900 px-2 text-[7.5px] font-semibold text-neutral-800 relative">
                        <span className="pr-3">{subLabel}</span>
                        {subIdx === Math.floor((subject.subSubjects!.length - 1) / 2) && (
                          <span
                            aria-hidden="true"
                            className="absolute right-2 top-1/2 -translate-y-1/2 font-serif text-neutral-900 leading-none select-none"
                            style={{ fontSize: `${subject.subSubjects!.length * 11}px`, fontWeight: 300 }}
                          >
                            &#125;
                          </span>
                        )}
                      </td>
                      {Array.from({ length: 12 }).map((_, cIdx) => (
                        <td key={cIdx} className="border border-neutral-900" />
                      ))}
                    </tr>
                  ))}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>

      {/* Grading Key */}
      <div className="mt-1 sans-label text-[9px] font-bold flex items-center justify-between px-1">
        <span>* Delete as necessary</span>
        <span>
          GRADE: A=Excellent; &nbsp; B=Good; &nbsp; C=Average; &nbsp; D=Below Average; &nbsp; E=Poor
        </span>
      </div>

      {/* Character Development & Practical Skill */}
      <div className="mt-1.5 border border-neutral-900 rounded-md overflow-hidden grid grid-cols-12 sans-label text-[8.5px]">
        {/* Left: Character Development */}
        <div className="col-span-5">
          <table className="w-full border-collapse">
            <thead>
              <tr className="h-[26px] border-b border-neutral-900">
                <th className="text-center font-bold px-1 border-r border-neutral-900 leading-tight">
                  CHARACTER
                  <br />
                  DEVELOPMENT (A-E)
                </th>
                <th className="w-9 text-center font-bold border-r border-neutral-900">CT</th>
                <th className="w-9 text-center font-bold border-r border-neutral-900">HM</th>
                <th className="w-9 text-center font-bold">GC</th>
              </tr>
            </thead>
            <tbody>
              {CHARACTER_ROWS.map((item, idx) => (
                <tr
                  key={item.key}
                  className={`h-[14.5px] ${idx < CHARACTER_ROWS.length - 1 ? 'border-b border-neutral-400' : ''}`}
                >
                  <td className="px-2 border-r border-neutral-900 text-[8px]">{item.label}</td>
                  <td className="text-center border-r border-neutral-900 font-mono text-[9px] font-semibold text-blue-950">
                    {student.character[item.key]}
                  </td>
                  <td className="text-center border-r border-neutral-900" />
                  <td className="text-center" />
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Center subtle gap */}
        <div className="col-span-1 border-x border-neutral-900" />

        {/* Right: Practical Skill */}
        <div className="col-span-6">
          <table className="w-full border-collapse">
            <thead>
              <tr className="h-[26px] border-b border-neutral-900">
                <th className="text-center font-bold px-2 border-r border-neutral-900">
                  PRACTICAL SKILL (A-E)
                </th>
                <th className="w-16 text-center font-bold border-r border-neutral-900">GRADE</th>
                <th className="w-24 text-center font-bold">SIGNATURE</th>
              </tr>
            </thead>
            <tbody>
              {PRACTICAL_ROWS.map((item, idx) => (
                <tr
                  key={item.key}
                  className={`h-[14.5px] ${idx < PRACTICAL_ROWS.length - 1 ? 'border-b border-neutral-400' : ''}`}
                >
                  <td className="px-2 border-r border-neutral-900 text-[8px]">{item.label}</td>
                  <td className="text-center border-r border-neutral-900 font-mono text-[9px] font-semibold text-blue-950">
                    {student.practical[item.key]}
                  </td>
                  <td className="text-center" />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Rating codes caption */}
      <p className="text-center italic sans-label text-[8px] mt-1 text-neutral-800">
        Enter code for person giving grade, e.g. CT= Class Teachers, HM = Housemaster, GC=Guidance Counsellor, P=Principal
      </p>
      <div className="border-t border-b-2 border-neutral-900 py-0.5 mt-0.5 flex items-center justify-around sans-label text-[9px] font-bold">
        <span>CT = Class Teachers</span>
        <span>GC = Guidance Counsellor</span>
        <span>HM = Housemaster</span>
      </div>

      {/* Bottom Remarks */}
      <div className="mt-2 grid grid-cols-2 gap-6 sans-label text-[9px] font-semibold text-neutral-900">
        <div className="space-y-2">
          <div className="flex items-end">
            <span className="shrink-0 mr-1.5">Class Teacher&apos;s Remark</span>
            <span className="flex-1 border-b border-dotted border-neutral-800 text-[9px] font-normal text-blue-950 px-1 truncate">
              {student.remarks.classTeacher}
            </span>
          </div>
          <div className="flex items-end">
            <span className="shrink-0 mr-1.5">Signature</span>
            <span className="flex-1 border-b border-dotted border-neutral-800 text-[9px] italic font-normal text-blue-950 px-1">
              {student.remarks.classTeacherSign}
            </span>
          </div>
          <div className="flex items-end">
            <span className="shrink-0 mr-1.5">Guidance Counsellor&apos;s comments</span>
            <span className="flex-1 border-b border-dotted border-neutral-800 text-[9px] font-normal text-blue-950 px-1 truncate">
              {student.remarks.guidanceCounsellor}
            </span>
          </div>
          <div className="flex items-end">
            <span className="shrink-0 mr-1.5">Signature</span>
            <span className="flex-1 border-b border-dotted border-neutral-800 text-[9px] italic font-normal text-blue-950 px-1">
              {student.remarks.guidanceCounsellorSign}
            </span>
          </div>
          <div className="flex items-end">
            <span className="shrink-0 mr-1.5">Next Term Begins</span>
            <span className="flex-1 border-b border-dotted border-neutral-800 text-[9.5px] font-bold text-blue-950 px-1">
              {metadata.nextTermBegins}
            </span>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-end">
            <span className="shrink-0 mr-1.5">Housemaster&apos;s Remarks</span>
            <span className="flex-1 border-b border-dotted border-neutral-800 text-[9px] font-normal text-blue-950 px-1 truncate">
              {student.remarks.housemaster}
            </span>
          </div>
          <div className="border-b border-dotted border-neutral-800 h-[13px]" />
          <div className="flex items-end">
            <span className="shrink-0 mr-1.5">Principal&apos;s Remarks</span>
            <span className="flex-1 border-b border-dotted border-neutral-800 text-[9px] font-normal text-blue-950 px-1 truncate">
              {student.remarks.principal}
            </span>
          </div>
          <div className="border-b border-dotted border-neutral-800 h-[13px]" />
          <div className="flex items-end justify-end">
            <span className="shrink-0 mr-1.5 ml-auto">Date</span>
            <span className="w-36 border-b border-dotted border-neutral-800 text-center text-[9px] font-mono text-blue-950">
              {student.remarks.date}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
