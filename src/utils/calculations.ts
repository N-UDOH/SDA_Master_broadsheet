import type {
  ComputedBroadsheet,
  ComputedStudentRow,
  ComputedSubjectScore,
  ComputedSubjectSummary,
  GradeLetter,
  SchoolClass,
  ScoreEntry,
} from '../types/school';

export const MAX_TEST1 = 20;
export const MAX_TEST2 = 20;
export const MAX_EXAM = 60;
export const FAIL_THRESHOLD = 49;

export function getGrade(total2: number | null): GradeLetter | null {
  if (total2 === null || Number.isNaN(total2)) return null;
  if (total2 >= 70) return 'A';
  if (total2 >= 60) return 'B';
  if (total2 >= 50) return 'C';
  if (total2 >= 45) return 'D';
  return 'E';
}

export function getRemark(grade: GradeLetter | null): string {
  switch (grade) {
    case 'A':
      return 'Exc';
    case 'B':
      return 'Good';
    case 'C':
      return 'Avg';
    case 'D':
      return 'B/A';
    case 'E':
      return 'Poor';
    default:
      return '';
  }
}

export function isFailingTest(val: number | null): boolean {
  return val !== null && val < 10;
}

export function isFailingExam(val: number | null): boolean {
  return val !== null && val < 30;
}

export function isFailingTotal1(val: number | null): boolean {
  return val !== null && val < 20;
}

export function isFailingScore(total2: number | null): boolean {
  return total2 !== null && total2 < 50; // 49 and below
}

export function isFailingGrade(grade: GradeLetter | null): boolean {
  return grade === 'D' || grade === 'E';
}

export function formatOrdinal(n: number | null): string {
  if (n === null || !Number.isFinite(n) || n <= 0) return '';
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

export function clampScore(value: string, max: number): number | null {
  const trimmed = value.trim();
  if (trimmed === '') return null;
  const parsed = Number(trimmed);
  if (Number.isNaN(parsed)) return null;
  const clamped = Math.max(0, Math.min(max, Math.round(parsed * 10) / 10));
  return clamped;
}

export function formatScore(val: number | null | undefined, padTwo = false): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '';
  const rounded = Number.isInteger(val) ? String(val) : val.toFixed(1);
  if (padTwo && Number.isInteger(val) && val >= 0 && val < 10) {
    return `0${rounded}`;
  }
  return rounded;
}

export function formatPercentage(exact: number | null): string {
  if (exact === null || Number.isNaN(exact)) return '';
  return `${Math.round(exact)}%`;
}

export function formatPercentageOneDec(exact: number | null): string {
  if (exact === null || Number.isNaN(exact)) return '';
  return exact.toFixed(1);
}

/**
 * Standard competition ranking (1224) matching Excel's RANK(cell, range, 0).
 */
function computeRanks(entries: Array<{ id: string; value: number }>): Map<string, number> {
  const sorted = [...entries].sort((a, b) => b.value - a.value);
  const rankMap = new Map<string, number>();
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && Math.abs(sorted[i].value - sorted[i - 1].value) < 1e-9) {
      rankMap.set(sorted[i].id, rankMap.get(sorted[i - 1].id)!);
    } else {
      rankMap.set(sorted[i].id, i + 1);
    }
  }
  return rankMap;
}

export function computeBroadsheet(schoolClass: SchoolClass): ComputedBroadsheet {
  const { students, subjects, metadata } = schoolClass;
  const activeSubjects = subjects.filter((s) => s.active);
  const totalStudents = students.length;

  const subjectSummaries: Record<string, ComputedSubjectSummary> = {};
  const studentSubjectMaps: Record<string, Record<string, ComputedSubjectScore>> = {};
  for (const st of students) {
    studentSubjectMaps[st.id] = {};
  }

  let totalFailingEntries = 0;

  for (const subject of activeSubjects) {
    const scoreItems: Array<{ id: string; value: number }> = [];
    let sumTotal2 = 0;
    let highest: number | null = null;
    let lowest: number | null = null;
    let passCount = 0;
    let failCount = 0;

    for (const student of students) {
      const entry: ScoreEntry | undefined = student.scores[subject.id];
      const t1 = entry?.test1 ?? null;
      const t2 = entry?.test2 ?? null;
      const exam = entry?.exam ?? null;
      const lastTermCum = entry?.lastTermCum ?? null;
      const hasAnyScore = t1 !== null || t2 !== null || exam !== null;

      let total1: number | null = null;
      let total2: number | null = null;
      let grade: GradeLetter | null = null;
      let remark = '';
      let cumThisTerm: number | null = null;

      if (hasAnyScore) {
        total1 = (t1 !== null || t2 !== null) ? (t1 ?? 0) + (t2 ?? 0) : null;
        total2 = (t1 ?? 0) + (t2 ?? 0) + (exam ?? 0);
        grade = getGrade(total2);
        remark = getRemark(grade);
        if (lastTermCum !== null) {
          cumThisTerm = Math.round(((total2 + lastTermCum) / 2) * 10) / 10;
        }
        scoreItems.push({ id: student.id, value: total2 });
        sumTotal2 += total2;
        if (highest === null || total2 > highest) highest = total2;
        if (lowest === null || total2 < lowest) lowest = total2;
        if (isFailingScore(total2)) {
          failCount++;
          totalFailingEntries++;
        } else {
          passCount++;
        }
      }

      studentSubjectMaps[student.id][subject.id] = {
        subjectId: subject.id,
        hasAnyScore,
        test1: t1,
        test2: t2,
        total1,
        exam,
        total2,
        lastTermCum,
        cumThisTerm,
        grade,
        remark,
        position: null,
        positionText: '',
        isFailTest1: isFailingTest(t1),
        isFailTest2: isFailingTest(t2),
        isFailExam: isFailingExam(exam),
        isFailScore: isFailingScore(total2),
        isFailGrade: isFailingGrade(grade),
      };
    }

    const ranks = computeRanks(scoreItems);
    for (const item of scoreItems) {
      const rank = ranks.get(item.id) ?? null;
      const cell = studentSubjectMaps[item.id][subject.id];
      cell.position = rank;
      cell.positionText = formatOrdinal(rank);
    }

    const offeredCount = scoreItems.length;
    const denominator =
      metadata.caMode === 'allStudents' && totalStudents > 0
        ? totalStudents
        : offeredCount;

    const classAverageExact =
      offeredCount > 0 && denominator > 0 ? sumTotal2 / denominator : null;
    const classAverage =
      classAverageExact !== null ? Math.round(classAverageExact) : null;

    subjectSummaries[subject.id] = {
      subjectId: subject.id,
      offeredCount,
      sumTotal2,
      classAverage,
      classAverageExact,
      highest,
      lowest,
      passCount,
      failCount,
    };
  }

  // Compute overall student totals, percentages, and class positions
  const rows: Record<string, ComputedStudentRow> = {};
  const rankCandidates: Array<{ id: string; value: number }> = [];
  let sumPercentages = 0;
  let countWithPercentage = 0;

  students.forEach((student, idx) => {
    const subjMap = studentSubjectMaps[student.id];
    let grandTotal = 0;
    let subjectsOffered = 0;
    let failSubjectCount = 0;

    for (const subject of activeSubjects) {
      const sc = subjMap[subject.id];
      if (sc && sc.hasAnyScore && sc.total2 !== null) {
        grandTotal += sc.total2;
        subjectsOffered++;
        if (sc.isFailScore) failSubjectCount++;
      }
    }

    const percentageExact = subjectsOffered > 0 ? grandTotal / subjectsOffered : null;
    const percentage = percentageExact !== null ? Math.round(percentageExact) : null;
    const percentageOneDec =
      percentageExact !== null ? Math.round(percentageExact * 10) / 10 : null;

    if (percentageExact !== null) {
      // Rank by exact percentage (matching Sheet 3 where 58.3% is 13th and 58.1% is 14th)
      rankCandidates.push({ id: student.id, value: percentageExact });
      sumPercentages += percentageExact;
      countWithPercentage++;
    }

    rows[student.id] = {
      studentId: student.id,
      serialNo: idx + 1,
      subjects: subjMap,
      grandTotal,
      subjectsOffered,
      percentage,
      percentageOneDec,
      percentageExact,
      overallPosition: null,
      overallPositionText: '',
      failSubjectCount,
    };
  });

  const overallRanks = computeRanks(rankCandidates);
  for (const cand of rankCandidates) {
    const pos = overallRanks.get(cand.id) ?? null;
    rows[cand.id].overallPosition = pos;
    rows[cand.id].overallPositionText = formatOrdinal(pos);
  }

  return {
    rows,
    subjectSummaries,
    classOverallAverage:
      countWithPercentage > 0
        ? Math.round((sumPercentages / countWithPercentage) * 10) / 10
        : null,
    totalFailingEntries,
  };
}
