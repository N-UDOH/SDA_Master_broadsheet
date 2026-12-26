export type SchoolLevel = 'JSS' | 'SS';

export type GradeLetter = 'A' | 'B' | 'C' | 'D' | 'E';

export type CADenominatorMode = 'offered' | 'allStudents';

export interface Subject {
  id: string;
  name: string;
  /** Optional short label for narrow UI columns */
  shortName?: string;
  /** Optional shaded composite header group (e.g. JSS Basic Science & Technology) */
  isComposite?: boolean;
  /** Indented sub-subject labels rendered with a curly brace under a JSS composite header */
  subSubjects?: string[];
  /** Whether this subject is actively displayed in the broadsheet & result table */
  active: boolean;
}

export interface ScoreEntry {
  test1: number | null; // max 20
  test2: number | null; // max 20
  exam: number | null;  // max 60
  lastTermCum?: number | null; // optional (g) on JSS / (d) on SS
}

export interface CharacterRatings {
  attendance: string;
  attentiveness: string;
  punctuality: string;
  neatness: string;
  politeness: string;
  selfControl: string;
  relationship: string;
}

export interface PracticalRatings {
  handwriting: string;
  drama: string;
  music: string;
  crafts: string;
  clubs: string;
  hobbies: string;
  sports: string;
}

export interface StudentAttendance {
  present: number | null;
  punctual: number | null;
  absent: number | null;
  sportsOpened?: string;
  sportsPresent?: string;
  sportsPunctual?: string;
  sportsAbsent?: string;
  otherActivities: [string, string, string, string];
}

export interface StudentRemarks {
  classTeacher: string;
  classTeacherSign: string;
  guidanceCounsellor: string;
  guidanceCounsellorSign: string;
  housemaster: string;
  housemasterSign: string;
  principal: string;
  principalSign: string;
  date: string;
}

export interface Student {
  id: string;
  name: string;
  admissionNo: string;
  reportNo: string;
  house: string;
  photoDataUrl?: string;
  scores: Record<string, ScoreEntry>; // keyed by subject.id
  attendance: StudentAttendance;
  character: CharacterRatings;
  practical: PracticalRatings;
  remarks: StudentRemarks;
}

export interface ClassMetadata {
  session: string;        // e.g. "2025/2026"
  term: string;           // e.g. "FIRST"
  termYear: string;       // e.g. "26" (for SS "Term 20__")
  schoolOpened: number;   // e.g. 124
  daysOutOf: number;      // e.g. 120 or 124
  nextTermBegins: string; // e.g. "4th of Jan, 2027"
  caMode: CADenominatorMode;
}

export interface SchoolClass {
  id: string;
  name: string;           // e.g. "S.S.S 2", "J.S.S 3"
  displayClassName: string; // e.g. "S.S.S TWO", "J.S.S 3" (shown on printed dossier)
  level: SchoolLevel;
  metadata: ClassMetadata;
  subjects: Subject[];
  students: Student[];
}

export interface ComputedSubjectScore {
  subjectId: string;
  hasAnyScore: boolean;
  test1: number | null;
  test2: number | null;
  total1: number | null; // test1 + test2 (max 40)
  exam: number | null;   // max 60
  total2: number | null; // total1 + exam (max 100)
  lastTermCum: number | null;
  cumThisTerm: number | null;
  grade: GradeLetter | null;
  remark: string;
  position: number | null;
  positionText: string;
  isFailTest1: boolean; // test1 < 10
  isFailTest2: boolean; // test2 < 10
  isFailExam: boolean;  // exam < 30
  isFailScore: boolean; // total2 < 50 (49 downwards)
  isFailGrade: boolean; // grade D or E
}

export interface ComputedSubjectSummary {
  subjectId: string;
  offeredCount: number;
  sumTotal2: number;
  classAverage: number | null;       // rounded whole number (e.g. 54, 49, 85, 63)
  classAverageExact: number | null;  // exact float
  highest: number | null;
  lowest: number | null;
  passCount: number; // >= 50 (A, B, C)
  failCount: number; // < 50 (D, E)
}

export interface ComputedStudentRow {
  studentId: string;
  serialNo: number;
  subjects: Record<string, ComputedSubjectScore>;
  grandTotal: number;
  subjectsOffered: number;
  percentage: number | null;       // rounded (e.g. 49)
  percentageOneDec: number | null; // 1 decimal (e.g. 18.8)
  percentageExact: number | null;
  overallPosition: number | null;
  overallPositionText: string;
  failSubjectCount: number;
}

export interface ComputedBroadsheet {
  rows: Record<string, ComputedStudentRow>; // keyed by student.id
  subjectSummaries: Record<string, ComputedSubjectSummary>; // keyed by subject.id
  classOverallAverage: number | null;
  totalFailingEntries: number;
}

export interface TeacherAllocation {
  classId: string;
  subjectIds: string[];
}

export interface TeacherProfile {
  id: string;
  name: string;
  accessCode?: string;
  allocations: TeacherAllocation[];
}

export interface PortalConfig {
  adminPin: string;
}

export type PortalRole = 'admin' | 'teacher' | 'student';

export type ActiveView =
  | 'broadsheet'
  | 'scoresheet'
  | 'results'
  | 'setup'
  | 'allocation'
  | 'weekend'
  | 'excel';

export type OptionLetter = 'A' | 'B' | 'C' | 'D';

export type WeekendScheduleMode = 'auto' | 'force_open' | 'force_closed';

export interface WeekendQuestion {
  id: string;
  number: number;
  subjectName: string;
  prompt: string;
  options: Record<OptionLetter, string>;
  correctOption: OptionLetter;
}

export type StudentWeekendQuestion = Omit<WeekendQuestion, 'correctOption'>;

export interface WeekendAssignmentConfig {
  classId: string;
  title: string;
  durationMinutes: number;
  scheduleMode: WeekendScheduleMode;
  questions: WeekendQuestion[];
  updatedAt: string;
}

export type StudentWeekendAssignmentConfig = Omit<WeekendAssignmentConfig, 'questions'> & {
  questions: StudentWeekendQuestion[];
};

export interface WeekendAttemptPayload {
  classId: string;
  studentId: string;
  studentName: string;
  admissionNo: string;
  draftKey?: string;
  answers: Record<string, OptionLetter>;
  timeSpentSeconds: number;
}

export interface WeekendDraftProgress {
  key: string;
  classId: string;
  studentId: string;
  studentName: string;
  admissionNo: string;
  answers: Record<string, OptionLetter>;
  lastPage: number;
  accumulatedSeconds: number;
  updatedAt: string;
}

export interface WeekendSubmission {
  id: string;
  classId: string;
  studentId: string;
  studentName: string;
  admissionNo: string;
  answers: Record<string, OptionLetter>;
  score: number;
  totalQuestions: number;
  percentage: number;
  timeSpentSeconds: number;
  submittedAt: string;
  subjectBreakdown: Record<string, { correct: number; total: number }>;
}


