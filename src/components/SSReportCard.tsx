import React from 'react';
import type { ComputedBroadsheet, SchoolClass, Student } from '../types/school';
import { formatScore } from '../utils/calculations';

interface SSReportCardProps {
  schoolClass: SchoolClass;
  student: Student;
  computed: ComputedBroadsheet;
}

const CHARACTER_ROWS: Array<{ key: keyof Student['character']; label: string }> = [
  { key: 'attendance', label: 'Attendance' },
  { key: 'attentiveness', label: 'Attentiveness in Class' },
  { key: 'punctuality', label: 'Punctuality' },
  { key: 'neatness', label: 'Neatness' },
  { key: 'politeness', label: 'Politeness' },
  { key: 'selfControl', label: 'Self Control' },
  { key: 'relationship', label: 'Relationship with others' },
];

const PRACTICAL_ROWS: Array<{ key: keyof Student['practical']; label: string }> = [
  { key: 'handwriting', label: 'Handwriting' },
  { key: 'drama', label: 'Drama' },
  { key: 'music', label: 'Music' },
  { key: 'crafts', label: 'Crafts' },
  { key: 'clubs', label: 'Clubs/Societies' },
  { key: 'hobbies', label: 'Hobbies' },
  { key: 'sports', label: 'Sports' },
];

export const SSReportCard: React.FC<SSReportCardProps> = ({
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

  const activities = student.attendance.otherActivities ?? [
    'MUSIC',
    'CRAFT',
    'SPORT',
    'SOCIAL GATHERING',
  ];

  return (
    <div className="report-sheet px-[10mm] py-[7mm] border border-slate-300 shadow-sm text-black">
      {/* Header + Passport Photo */}
      <div className="relative text-center pt-1 pb-2 min-h-[104px]">
        <p className="text-[12.5px] font-bold tracking-wide leading-tight">
          ONDO STATE OF NIGERIA
        </p>
        <h1 className="text-[17px] font-extrabold tracking-wide leading-tight mt-0.5">
          MINISTRY OF EDUCATION, AKURE
        </h1>
        <p className="text-[12px] font-bold tracking-wide leading-tight mt-0.5">
          CONTINUOUS ASSESSMENT DOSSIER
        </p>
        <h2 className="text-[19px] font-extrabold tracking-tight leading-tight mt-0.5">
          STAR DIAMOND COLLEGE
        </h2>
        <p className="text-[10.5px] font-bold leading-tight mt-0.5">
          Road 8, Adesuper, Ondo City, Ondo State.
        </p>

        {/* Passport Photo Frame */}
        <div className="absolute right-0 top-0 w-[82px] h-[98px] border border-neutral-800 bg-neutral-50 flex items-center justify-center overflow-hidden">
          {student.photoDataUrl ? (
            <img
              src={student.photoDataUrl}
              alt={student.name}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="text-center px-1 text-[8px] text-neutral-400 leading-tight">
              PASSPORT
              <br />
              PHOTO
            </div>
          )}
        </div>
      </div>

      {/* Student Metadata Lines */}
      <div className="space-y-1.5 text-[10px] font-bold text-neutral-900 mt-1">
        <div className="flex items-end gap-3">
          <div className="flex items-end flex-1">
            <span className="shrink-0 mr-1">Report for:</span>
            <span className="flex-1 border-b border-dotted border-neutral-800 text-center font-mono text-[11px] font-semibold text-blue-950">
              {metadata.term} TERM
            </span>
          </div>
          <div className="flex items-end w-[26%]">
            <span className="shrink-0 mr-0.5">Term 20</span>
            <span className="flex-1 border-b border-dotted border-neutral-800 text-center font-mono text-[11px] font-semibold text-blue-950">
              {metadata.termYear}
            </span>
          </div>
        </div>

        <div className="flex items-end gap-3">
          <div className="flex items-end flex-[1.8]">
            <span className="shrink-0 mr-1">Name of Student:</span>
            <span className="flex-1 border-b border-dotted border-neutral-800 text-center font-mono text-[12px] font-semibold text-blue-950 tracking-wide">
              {student.name}
            </span>
          </div>
          <div className="flex items-end flex-1">
            <span className="shrink-0 mr-1">House:</span>
            <span className="flex-1 border-b border-dotted border-neutral-800 text-center font-mono text-[11px] text-blue-950">
              {student.house}
            </span>
          </div>
        </div>

        <div className="flex items-end gap-3">
          <div className="flex items-end flex-1">
            <span className="shrink-0 mr-1">Class:</span>
            <span className="flex-1 border-b border-dotted border-neutral-800 text-center font-mono text-[11px] font-semibold text-blue-950">
              {schoolClass.displayClassName}
            </span>
          </div>
          <div className="flex items-end flex-1">
            <span className="shrink-0 mr-1">Student Number in Class</span>
            <span className="flex-1 border-b border-dotted border-neutral-800 text-center font-mono text-[11px] font-semibold text-blue-950">
              {schoolClass.students.length}
            </span>
          </div>
          <div className="flex items-end w-[22%]">
            <span className="shrink-0 mr-1">Attendance</span>
            <span className="flex-1 border-b border-dotted border-neutral-800 text-center font-mono text-[11px] font-semibold text-blue-950">
              {student.attendance.present ?? ''}
            </span>
          </div>
        </div>

        <div className="flex items-end">
          <div className="flex items-end w-[36%]">
            <span className="shrink-0 mr-1">Days out of:</span>
            <span className="flex-1 border-b border-dotted border-neutral-800 text-center font-mono text-[11px] font-semibold text-blue-950">
              {metadata.daysOutOf}
            </span>
          </div>
          <div className="flex items-end ml-auto text-[9.5px] font-semibold text-neutral-700 gap-4">
            <span>
              Total:{' '}
              <strong className="font-mono text-blue-950">
                {row && row.subjectsOffered > 0 ? row.grandTotal : '—'}
              </strong>
            </span>
            <span>
              Position:{' '}
              <strong className="font-mono text-blue-950">
                {row?.overallPositionText || '—'}
              </strong>
            </span>
          </div>
        </div>
      </div>

      {/* Section 1: Attendance */}
      <div className="mt-3">
        <div className="flex items-baseline text-[9.5px] font-bold mb-0.5">
          <span>1. ATTENDANCE</span>
          <span className="mx-auto font-normal">(Regularity and Punctuality)</span>
        </div>
        <table className="w-full border-collapse border border-neutral-900 text-[9px]">
          <thead>
            <tr className="h-[19px]">
              <th className="border border-neutral-900 w-[39%]" />
              <th className="border border-neutral-900 w-[14%] font-bold text-center">School</th>
              <th className="border border-neutral-900 w-[13%] font-bold text-center">Sports</th>
              <th className="border border-neutral-900 w-[34%] font-bold text-center">
                Other Activities Organised
              </th>
            </tr>
          </thead>
          <tbody>
            <tr className="h-[17px]">
              <td className="border border-neutral-900 px-1.5 font-semibold">
                No. of times School Opened/Activities held
              </td>
              <td className="border border-neutral-900 text-center font-mono text-[10px] font-semibold text-blue-950">
                {metadata.schoolOpened}
              </td>
              <td className="border border-neutral-900 text-center font-mono text-[9.5px]">
                {student.attendance.sportsOpened ?? ''}
              </td>
              <td className="border border-neutral-900 text-center font-mono text-[9.5px] text-blue-950">
                {activities[0]}
              </td>
            </tr>
            <tr className="h-[17px]">
              <td className="border border-neutral-900 px-1.5 font-semibold">
                No. of times Present
              </td>
              <td className="border border-neutral-900 text-center font-mono text-[10px] font-semibold text-blue-950">
                {student.attendance.present ?? ''}
              </td>
              <td className="border border-neutral-900 text-center font-mono text-[9.5px]">
                {student.attendance.sportsPresent ?? ''}
              </td>
              <td className="border border-neutral-900 text-center font-mono text-[9.5px] text-blue-950">
                {activities[1]}
              </td>
            </tr>
            <tr className="h-[17px]">
              <td className="border border-neutral-900 px-1.5 font-semibold">
                No. of times Punctual
              </td>
              <td className="border border-neutral-900 text-center font-mono text-[10px] font-semibold text-blue-950">
                {student.attendance.punctual ?? ''}
              </td>
              <td className="border border-neutral-900 text-center font-mono text-[9.5px]">
                {student.attendance.sportsPunctual ?? ''}
              </td>
              <td className="border border-neutral-900 text-center font-mono text-[9.5px] text-blue-950">
                {activities[2]}
              </td>
            </tr>
            <tr className="h-[17px]">
              <td className="border border-neutral-900 px-1.5 font-semibold">
                No. of times Absent
              </td>
              <td className="border border-neutral-900 text-center font-mono text-[10px] font-semibold text-blue-950">
                {absent ?? ''}
              </td>
              <td className="border border-neutral-900 text-center font-mono text-[9.5px]">
                {student.attendance.sportsAbsent ?? ''}
              </td>
              <td className="border border-neutral-900 text-center font-mono text-[9.5px] text-blue-950">
                {activities[3]}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Section 2: Academic Performance (Transposed Matrix) */}
      <div className="mt-2.5">
        <p className="text-[9.5px] font-bold mb-0.5">2. ACADEMIC PERFORMANCE</p>
        <table className="w-full border-collapse border border-neutral-900 text-[8.5px] table-fixed">
          <thead>
            <tr className="h-[152px]">
              {/* Big Overall Percentage Cell */}
              <th className="border border-neutral-900 w-[29%] align-middle text-center p-2">
                <div
                  className={`font-mono text-[38px] font-bold tracking-tight leading-none ${
                    row && row.percentageExact !== null && row.percentageExact <= 49
                      ? 'text-red-600'
                      : 'text-blue-950'
                  }`}
                >
                  {row && row.percentage !== null ? `${row.percentage}%` : ''}
                </div>
              </th>

              {/* Mark Obtained */}
              <th className="border border-neutral-900 w-[4.2%] align-bottom pb-1.5 text-center">
                <div className="vertical-header mx-auto text-[8px] font-bold">
                  Mark<br />Obtained
                </div>
              </th>

              {/* Vertical Subject Columns */}
              {activeSubjects.map((subject) => (
                <th
                  key={subject.id}
                  className="border border-neutral-900 align-bottom pb-1.5 text-center px-0 overflow-hidden"
                >
                  <div className="vertical-header mx-auto text-[7.2px] font-bold tracking-tight uppercase">
                    {subject.name}
                  </div>
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {/* (a) Continuous Assess Scores (40) */}
            <tr className="h-[20px]">
              <td className="border border-neutral-900 px-1.5 font-semibold text-[8.5px]">
                (a) Continuous Assess Scores
              </td>
              <td className="border border-neutral-900 text-center font-bold text-[8px]">40</td>
              {activeSubjects.map((sub) => {
                const sc = row?.subjects[sub.id];
                const lowCA = sc?.total1 !== null && sc?.total1 !== undefined && sc.total1 < 20;
                return (
                  <td
                    key={sub.id}
                    className={`border border-neutral-900 text-center font-mono text-[9.5px] tabular-nums ${
                      lowCA ? 'text-red-600' : 'text-blue-950'
                    }`}
                  >
                    {formatScore(sc?.total1)}
                  </td>
                );
              })}
            </tr>

            {/* (b) Exam Scores (60) */}
            <tr className="h-[20px]">
              <td className="border border-neutral-900 px-1.5 font-semibold text-[8.5px]">
                (b) Exam Scores
              </td>
              <td className="border border-neutral-900 text-center font-bold text-[8px]">60</td>
              {activeSubjects.map((sub) => {
                const sc = row?.subjects[sub.id];
                const lowEx = sc?.exam !== null && sc?.exam !== undefined && sc.exam < 30;
                return (
                  <td
                    key={sub.id}
                    className={`border border-neutral-900 text-center font-mono text-[9.5px] tabular-nums ${
                      lowEx ? 'text-red-600' : 'text-blue-950'
                    }`}
                  >
                    {formatScore(sc?.exam)}
                  </td>
                );
              })}
            </tr>

            {/* (c) Weighted Average (100) — total2 RED if <= 49 */}
            <tr className="h-[20px]">
              <td className="border border-neutral-900 px-1.5 font-semibold text-[8.5px]">
                (c) Weighted Average
              </td>
              <td className="border border-neutral-900 text-center font-bold text-[8px]">100</td>
              {activeSubjects.map((sub) => {
                const sc = row?.subjects[sub.id];
                return (
                  <td
                    key={sub.id}
                    className={`border border-neutral-900 text-center font-mono text-[9.5px] font-bold tabular-nums ${
                      sc?.isFailScore ? 'text-red-600' : 'text-blue-950'
                    }`}
                  >
                    {formatScore(sc?.total2)}
                  </td>
                );
              })}
            </tr>

            {/* (d) Last Term Cumulative */}
            <tr className="h-[20px]">
              <td className="border border-neutral-900 px-1.5 font-semibold text-[8.5px]">
                (d) Last Term Cumulative
              </td>
              <td className="border border-neutral-900" />
              {activeSubjects.map((sub) => {
                const sc = row?.subjects[sub.id];
                return (
                  <td
                    key={sub.id}
                    className="border border-neutral-900 text-center font-mono text-[9px] tabular-nums text-blue-950"
                  >
                    {sc?.lastTermCum !== null && sc?.lastTermCum !== undefined
                      ? formatScore(sc.lastTermCum)
                      : sc?.hasAnyScore
                        ? '—'
                        : ''}
                  </td>
                );
              })}
            </tr>

            {/* (e) Cumulative / Term Score — total2 RED if <= 49 */}
            <tr className="h-[20px]">
              <td className="border border-neutral-900 px-1.5 font-semibold text-[8.5px]">(e)</td>
              <td className="border border-neutral-900" />
              {activeSubjects.map((sub) => {
                const sc = row?.subjects[sub.id];
                const displayVal = sc?.cumThisTerm ?? sc?.total2 ?? null;
                const isRed = displayVal !== null && displayVal <= 49;
                return (
                  <td
                    key={sub.id}
                    className={`border border-neutral-900 text-center font-mono text-[9.5px] font-bold tabular-nums ${
                      isRed ? 'text-red-600' : 'text-blue-950'
                    }`}
                  >
                    {formatScore(displayVal)}
                  </td>
                );
              })}
            </tr>

            {/* (f) Class Average (C.A.) */}
            <tr className="h-[20px]">
              <td className="border border-neutral-900 px-1.5 font-semibold text-[8.5px]">
                (f) Class Average
              </td>
              <td className="border border-neutral-900" />
              {activeSubjects.map((sub) => {
                const sc = row?.subjects[sub.id];
                const summary = computed.subjectSummaries[sub.id];
                return (
                  <td
                    key={sub.id}
                    className="border border-neutral-900 text-center font-mono text-[9px] font-semibold tabular-nums text-blue-950"
                  >
                    {sc?.hasAnyScore && summary?.classAverage !== null && summary?.classAverage !== undefined
                      ? summary.classAverage
                      : ''}
                  </td>
                );
              })}
            </tr>

            {/* (g) Position */}
            <tr className="h-[20px]">
              <td className="border border-neutral-900 px-1.5 font-semibold text-[8.5px]">
                (g) Position
              </td>
              <td className="border border-neutral-900" />
              {activeSubjects.map((sub) => {
                const sc = row?.subjects[sub.id];
                return (
                  <td
                    key={sub.id}
                    className="border border-neutral-900 text-center font-mono text-[8px] tabular-nums text-blue-950 tracking-tighter"
                  >
                    {sc?.positionText ?? ''}
                  </td>
                );
              })}
            </tr>

            {/* (h) Grade — RED if D or E */}
            <tr className="h-[20px]">
              <td className="border border-neutral-900 px-1.5 font-semibold text-[8.5px]">
                (h) Grade
              </td>
              <td className="border border-neutral-900" />
              {activeSubjects.map((sub) => {
                const sc = row?.subjects[sub.id];
                return (
                  <td
                    key={sub.id}
                    className={`border border-neutral-900 text-center font-mono text-[10px] font-bold ${
                      sc?.isFailGrade ? 'text-red-600' : 'text-blue-950'
                    }`}
                  >
                    {sc?.grade ?? ''}
                  </td>
                );
              })}
            </tr>

            {/* (i) Remarks — RED if D (B/A) or E (Poor) */}
            <tr className="h-[20px]">
              <td className="border border-neutral-900 px-1.5 font-semibold text-[8.5px]">
                (i) Remarks
              </td>
              <td className="border border-neutral-900" />
              {activeSubjects.map((sub) => {
                const sc = row?.subjects[sub.id];
                return (
                  <td
                    key={sub.id}
                    className={`border border-neutral-900 text-center text-[7px] font-bold tracking-tighter ${
                      sc?.isFailGrade ? 'text-red-600' : 'text-blue-950'
                    }`}
                  >
                    {sc?.remark ?? ''}
                  </td>
                );
              })}
            </tr>

            {/* (j) Teacher's Signature */}
            <tr className="h-[22px]">
              <td className="border border-neutral-900 px-1.5 font-semibold text-[8.5px]">
                (j) Teacher&apos;s Signature
              </td>
              <td className="border border-neutral-900" />
              {activeSubjects.map((sub) => (
                <td key={sub.id} className="border border-neutral-900" />
              ))}
            </tr>
          </tbody>
        </table>

        {/* Grades key */}
        <p className="text-[8.5px] font-bold mt-1 flex items-center justify-around">
          <span>GRADES: A: Excellent;</span>
          <span>B: Good;</span>
          <span>C: Average;</span>
          <span>D: Below Average;</span>
          <span>E: Poor</span>
        </p>
      </div>

      {/* Sections 3 & 4: Character Development & Practical Skill */}
      <div className="mt-2.5 grid grid-cols-2 gap-14 text-[8.5px]">
        <div>
          <table className="w-full border-collapse border border-neutral-900">
            <thead>
              <tr className="h-[19px]">
                <th className="border border-neutral-900 text-left px-1 font-bold text-[8px]">
                  3. CHARACTER DEVELOPMENT
                </th>
                <th className="border border-neutral-900 w-10 text-center font-bold text-[8px]">
                  Rating
                </th>
                <th className="border border-neutral-900 w-11 text-center font-bold text-[8px]">
                  Sign
                </th>
              </tr>
            </thead>
            <tbody>
              {CHARACTER_ROWS.map((item) => (
                <tr key={item.key} className="h-[16px]">
                  <td className="border border-neutral-900 px-1.5 font-medium">{item.label}</td>
                  <td className="border border-neutral-900 text-center font-mono text-[9.5px] font-semibold text-blue-950">
                    {student.character[item.key]}
                  </td>
                  <td className="border border-neutral-900" />
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div>
          <table className="w-full border-collapse border border-neutral-900">
            <thead>
              <tr className="h-[19px]">
                <th className="border border-neutral-900 text-left px-1 font-bold text-[8px]">
                  4. PRACTICAL SKILL
                </th>
                <th className="border border-neutral-900 w-10 text-center font-bold text-[8px]">
                  Rating
                </th>
                <th className="border border-neutral-900 w-11 text-center font-bold text-[8px]">
                  Sign
                </th>
              </tr>
            </thead>
            <tbody>
              {PRACTICAL_ROWS.map((item) => (
                <tr key={item.key} className="h-[16px]">
                  <td className="border border-neutral-900 px-1.5 font-medium">{item.label}</td>
                  <td className="border border-neutral-900 text-center font-mono text-[9.5px] font-semibold text-blue-950">
                    {student.practical[item.key]}
                  </td>
                  <td className="border border-neutral-900" />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <p className="text-center text-[8px] font-bold mt-1.5">
        RATING SCALE: 5,4,3,2,1. OR A, B, C, D, E.
      </p>

      {/* Bottom Remarks Boxes */}
      <div className="mt-1.5 grid grid-cols-2 gap-6 text-[8.5px]">
        <div className="border border-neutral-900 p-2 space-y-2.5">
          <div>
            <div className="flex items-end">
              <span className="font-bold shrink-0 mr-1">Class Teacher&apos;s Report</span>
              <span className="flex-1 border-b border-dotted border-neutral-800 text-blue-950 font-medium px-1 truncate">
                {student.remarks.classTeacher}
              </span>
            </div>
            <div className="border-b border-dotted border-neutral-800 h-[14px]" />
            <div className="flex items-end mt-1.5">
              <span className="font-bold shrink-0 mr-1">Signature</span>
              <span className="flex-1 border-b border-dotted border-neutral-800 italic text-blue-950 px-2">
                {student.remarks.classTeacherSign}
              </span>
            </div>
          </div>

          <div className="pt-1 border-t border-neutral-400">
            <div className="flex items-end">
              <span className="font-bold shrink-0 mr-1">Guidance Counselor&apos;s Comments</span>
              <span className="flex-1 border-b border-dotted border-neutral-800 text-blue-950 font-medium px-1 truncate">
                {student.remarks.guidanceCounsellor}
              </span>
            </div>
            <div className="border-b border-dotted border-neutral-800 h-[14px]" />
            <div className="flex items-end mt-1.5">
              <span className="font-bold shrink-0 mr-1">Signature</span>
              <span className="flex-1 border-b border-dotted border-neutral-800 italic text-blue-950 px-2">
                {student.remarks.guidanceCounsellorSign}
              </span>
            </div>
          </div>
        </div>

        <div className="border border-neutral-900 p-2 space-y-2.5">
          <div>
            <div className="flex items-end">
              <span className="font-bold shrink-0 mr-1">House Master&apos;s Report</span>
              <span className="flex-1 border-b border-dotted border-neutral-800 text-blue-950 font-medium px-1 truncate">
                {student.remarks.housemaster}
              </span>
            </div>
            <div className="border-b border-dotted border-neutral-800 h-[14px]" />
            <div className="flex items-end mt-1.5 gap-2">
              <span className="font-bold shrink-0">Signature</span>
              <span className="flex-1 border-b border-dotted border-neutral-800 italic text-blue-950 px-1">
                {student.remarks.housemasterSign}
              </span>
              <span className="font-bold shrink-0">DATE:</span>
              <span className="w-20 border-b border-dotted border-neutral-800 text-center font-mono text-blue-950">
                {student.remarks.date}
              </span>
            </div>
          </div>

          <div className="pt-1 border-t border-neutral-400">
            <div className="flex items-end">
              <span className="font-bold shrink-0 mr-1">Principal&apos;s Report/Stamp</span>
              <span className="flex-1 border-b border-dotted border-neutral-800 text-blue-950 font-medium px-1 truncate">
                {student.remarks.principal}
              </span>
            </div>
            <div className="border-b border-dotted border-neutral-800 h-[14px] text-[8px] text-blue-950 truncate px-1">
              {student.remarks.principal.length > 42 ? student.remarks.principal.slice(42) : ''}
            </div>
            <div className="flex items-end mt-1.5">
              <span className="font-bold shrink-0 mr-1">Signature</span>
              <span className="flex-1 border-b border-dotted border-neutral-800 italic text-blue-950 px-2">
                {student.remarks.principalSign}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Next Term Begins */}
      <div className="mt-2.5 flex items-end justify-center text-[10.5px] font-bold">
        <span className="italic mr-1.5">Next Term Begins</span>
        <span className="w-72 border-b border-dotted border-neutral-900 text-center font-mono text-[11.5px] text-blue-950">
          {metadata.nextTermBegins}
        </span>
      </div>
    </div>
  );
};
