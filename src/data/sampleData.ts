import type {
  SchoolClass,
  SchoolLevel,
  ScoreEntry,
  Student,
  Subject,
  TeacherProfile,
} from '../types/school';

export const DEFAULT_SS_SUBJECTS: Subject[] = [
  { id: 'math', name: 'MATHEMATICS', shortName: 'MATH', active: true },
  { id: 'eng', name: 'ENGLISH - LANGUAGE', shortName: 'ENG', active: true },
  { id: 'chem', name: 'CHEMISTRY', shortName: 'CHEM', active: true },
  { id: 'bio', name: 'BIOLOGY', shortName: 'BIO', active: true },
  { id: 'phy', name: 'PHYSICS', shortName: 'PHY', active: true },
  { id: 'citz', name: 'CITIZENSHIP & HERITAGE', shortName: 'CITZ', active: true },
  { id: 'civic', name: 'CIVIC EDUCATION', shortName: 'CIVIC', active: true },
  { id: 'agric', name: 'AGRICULTURAL SCIENCE', shortName: 'AGRIC', active: true },
  { id: 'cat', name: 'CATERING', shortName: 'CAT', active: true },
  { id: 'acct', name: 'ACCOUNTING', shortName: 'ACCT', active: true },
  { id: 'comm', name: 'COMMERCE', shortName: 'COMM', active: true },
  { id: 'mkt', name: 'MARKETING', shortName: 'MKT', active: true },
  { id: 'econ', name: 'ECONOMICS', shortName: 'ECON', active: true },
  { id: 'yor', name: 'YORUBA', shortName: 'YOR', active: true },
  { id: 'lit', name: 'LITERATURE - IN - ENGLISH', shortName: 'LIT', active: true },
  { id: 'offp', name: 'OFFICE PRACTICE', shortName: 'OFF.P', active: true },
  { id: 'gov', name: 'GOVERNMENT', shortName: 'GOV', active: true },
];

export const DEFAULT_JSS_SUBJECTS: Subject[] = [
  { id: 'eng', name: 'ENGLISH LANGUAGE', shortName: 'ENG', active: true },
  { id: 'math', name: 'MATHEMATICS', shortName: 'MATH', active: true },
  { id: 'yor', name: 'YORUBA LANGUAGE', shortName: 'YOR', active: true },
  {
    id: 'bst',
    name: 'Basic Science & Technology',
    shortName: 'BST',
    isComposite: true,
    subSubjects: [
      'BASIC SCIENCE',
      'BASIC TECHNOLOGY',
      'PHYSICAL & HEALTH ED.',
      'COMPUTER',
    ],
    active: true,
  },
  {
    id: 'pvs',
    name: 'Pre-Vocational Studies',
    shortName: 'PVS',
    isComposite: true,
    subSubjects: ['HOME ECONOMICS', 'AGRICULTURAL SCIENCE'],
    active: true,
  },
  {
    id: 'nv',
    name: 'National Values',
    shortName: 'NV',
    isComposite: true,
    subSubjects: ['SOCIAL STUDIES', 'CIVIC EDUCATION', 'SECURITY EDUCATION'],
    active: true,
  },
  { id: 'crs', name: 'C. R. S/IRK', shortName: 'CRS', active: true },
  { id: 'bus', name: 'BUSINESS STUDIES', shortName: 'BUS', active: true },
  { id: 'cca', name: 'CULTURAL & CREATIVE ART', shortName: 'CCA', active: true },
  { id: 'fre', name: 'FRENCH LANGUAGE', shortName: 'FRE', active: true },
  { id: 'hist', name: 'HISTORY', shortName: 'HIST', active: true },
];

function s(
  test1: number | null,
  test2: number | null,
  exam: number | null
): ScoreEntry {
  return { test1, test2, exam };
}

export function createBlankStudent(
  id: string,
  name: string,
  admissionNo = '',
  reportNo = ''
): Student {
  return {
    id,
    name,
    admissionNo,
    reportNo,
    house: '',
    scores: {},
    attendance: {
      present: null,
      punctual: null,
      absent: null,
      otherActivities: ['MUSIC', 'CRAFT', 'SPORT', 'SOCIAL GATHERING'],
    },
    character: {
      attendance: '',
      attentiveness: '',
      punctuality: '',
      neatness: '',
      politeness: '',
      selfControl: '',
      relationship: '',
    },
    practical: {
      handwriting: '',
      drama: '',
      music: '',
      crafts: '',
      clubs: '',
      hobbies: '',
      sports: '',
    },
    remarks: {
      classTeacher: '',
      classTeacherSign: '',
      guidanceCounsellor: '',
      guidanceCounsellorSign: '',
      housemaster: '',
      housemasterSign: '',
      principal: '',
      principalSign: '',
      date: '',
    },
  };
}

/**
 * Helper to split a target total (0..100) cleanly into realistic test1 (0..20), test2 (0..20), exam (0..60).
 */
function splitTotal(total: number, seed = 0): ScoreEntry {
  const clamped = Math.max(0, Math.min(100, Math.round(total)));
  const examRatio = 0.56 + ((seed % 5) - 2) * 0.02;
  let exam = Math.round(clamped * examRatio);
  exam = Math.max(Math.max(0, clamped - 40), Math.min(60, Math.min(clamped, exam)));
  const ca = clamped - exam;
  let test1 = Math.floor(ca / 2) + (seed % 2 === 0 && ca > 1 && Math.floor(ca / 2) < 20 ? 1 : 0);
  test1 = Math.max(Math.max(0, ca - 20), Math.min(20, test1));
  const test2 = ca - test1;
  return { test1, test2, exam };
}

/**
 * Build the authentic S.S.S 2 sample broadsheet using real transcribed figures
 * from SDA.SHEET1, SDA.SHEEET2, SDA.SHEET3, and SDA.result.ss1 (OLADEJEBI NIFEMI).
 */
function buildSSS2Sample(): SchoolClass {
  // Real transcribed Math, English (Sheet 1), Civic (Sheet 2), and Gov (Sheet 3)
  const names = [
    'ADETOKUNBO RIGHTEOUS',
    'ATIBOLA MIRACLE',
    'ADENIYI DAVID',
    'AWOSIYAN CLEMENT',
    'AWOSIYAN TOMIWA',
    'OMOTOYE FEMI',
    'OJO FAITH',
    'OGUNDOLA DANIEL',
    'SOWUNMI OLUWATOBA',
    'ADESEGUN MICHAEL',
    'AFOLABI GIFT',
    "GOD'S POWER FAITH",
    'FOLASUYAN JEDIDAH',
    'AKINOLA SAMUEL',
    'BABATUNDE GRACE',
    'OYEDELE ESTHER',
    'AJAYI COMFORT',
    'OLADEJEBI NIFEMI',
  ];

  // Exact Math scores from Sheet 1 (rows 1-13) + Oladejebi (row 18) + rows 14-17 matching C/A ≈ 54
  const mathScores: ScoreEntry[] = [
    s(20, 11, 29), // 60 B 7th
    s(20, 11, 33), // 64 B 6th
    s(20, 12, 27), // 59 C 8th
    s(20, 8, 48),  // 76 A 2nd
    s(20, 11, 39), // 70 A 4th
    s(20, 16, 49), // 85 A 1st
    s(18, 10, 43), // 71 A 3rd
    s(12, 4, 27),  // 43 E 14th
    s(8, 5, 12),   // 25 E 18th
    s(7, 4, 28),   // 39 E 15th
    s(15, 16, 28), // 59 C 8th
    s(17, 11, 23), // 51 C 10th
    s(7, 2, 19),   // 28 E 17th
    s(12, 13, 25), // 50 C 11th
    s(18, 15, 37), // 70 A 4th
    s(12, 10, 26), // 48 D 12th
    s(11, 10, 24), // 45 D 13th
    s(8, 7, 15),   // 30 E 16th (matches SS PDF: 15, 15, 30)
  ];

  // Exact English scores from Sheet 1 (rows 1-13) + Oladejebi (row 18) + rows 14-17 matching C/A ≈ 49
  const engScores: ScoreEntry[] = [
    s(14, 10, 32), // 56 C 6th
    s(13, 11, 31), // 55 C 7th
    s(11, 11, 26), // 48 D 10th
    s(14, 10, 26), // 50 C 8th
    s(10, 12, 36), // 58 C 4th
    s(13, 13, 42), // 68 B 1st
    s(12, 10, 26), // 48 D 10th
    s(15, 12, 21), // 48 D 10th
    s(8, 5, 24),   // 37 E 16th
    s(8, 5, 16),   // 29 E 18th
    s(12, 13, 35), // 60 B 3rd
    s(14, 14, 34), // 62 B 2nd
    s(11, 10, 20), // 41 E 14th
    s(10, 9, 21),  // 40 E 15th
    s(14, 13, 30), // 57 C 5th
    s(12, 11, 27), // 50 C 8th
    s(11, 11, 24), // 46 D 13th
    s(7, 6, 22),   // 35 E 17th (matches SS PDF: 13, 22, 35)
  ];

  // Exact Civic Education scores from Sheet 2 (all 18 rows! C/A = 85)
  const civicScores: ScoreEntry[] = [
    s(20, 19, 49), // 88 A 10th
    s(19, 20, 50), // 89 A 8th
    s(20, 20, 54), // 94 A 1st
    s(20, 20, 51), // 91 A 4th
    s(20, 20, 48), // 88 A 10th
    s(20, 18, 55), // 93 A 2nd
    s(17, 20, 47), // 84 A 12th
    s(17, 20, 53), // 90 A 7th
    s(17, 20, 45), // 82 A 13th
    s(17, 20, 42), // 79 A 14th
    s(20, 20, 51), // 91 A 4th
    s(19, 19, 53), // 91 A 4th
    s(17, 20, 52), // 89 A 8th
    s(12, 20, 45), // 77 A 15th
    s(20, 20, 53), // 93 A 2nd
    s(16, 18, 39), // 73 A 17th
    s(18, 20, 37), // 75 A 16th
    s(11, 17, 41), // 69 B 18th (matches SS PDF: 28, 41, 69)
  ];

  // Target grand totals from Sheet 3 (all 18 rows, each student offers 9 subjects)
  const targetGrandTotals = [
    631, 608, 637, 659, 594, 740, 584, 520, 448,
    471, 600, 667, 504, 541, 691, 525, 550, 441,
  ];

  // Elective track assignments (6 extra subjects on top of Math, Eng, Civic = 9 total)
  // Rows 3, 8, 14, 17, 18 take Government (matching Sheet 3!)
  const govTotals: Record<number, ScoreEntry> = {
    2: s(18, 18, 47), // 83 A 1st (row 3)
    7: s(17, 17, 35), // 69 B 2nd (row 8)
    13: s(11, 12, 30), // 53 C 4th (row 14)
    16: s(14, 14, 35), // 63 B 3rd (row 17)
    17: s(12, 11, 25), // 48 D 5th (row 18 - Oladejebi)
  };

  // Commercial / Arts track students (rows 2, 7, 13, 16, 17 zero-indexed -> 5 students matching Accounting/Commerce/Marketing/Office Practice counts)
  const commercialRows = new Set([2, 7, 13, 16]);
  // Science track students (remaining 13 students)

  const students: Student[] = names.map((name, i) => {
    const st = createBlankStudent(`ss2-${i + 1}`, name, `2${String(10 + i).padStart(2, '0')}`, String(101 + i).padStart(4, '0'));
    const scores: Record<string, ScoreEntry> = {};

    scores.math = mathScores[i];
    scores.eng = engScores[i];
    scores.civic = civicScores[i];

    if (i === 17) {
      // Exact Oladejebi Nifemi record from SDA.result.ss1 PDF!
      scores.acct = s(12, 10, 17); // 22, 17, 39 E Poor
      scores.comm = s(11, 10, 29); // 21, 29, 50 C Avg
      scores.mkt = s(15, 14, 27);  // 29, 27, 56 C Avg
      scores.econ = s(14, 10, 24); // 24, 24, 48 D B/A
      scores.offp = s(16, 15, 35); // 31, 35, 66 B Good
      scores.gov = s(12, 11, 25);  // 23, 25, 48 D B/A
      st.attendance = {
        present: 100,
        punctual: 100,
        absent: 24,
        otherActivities: ['MUSIC', 'CRAFT', 'SPORT', 'SOCIAL GATHERING'],
      };
      st.character = {
        attendance: 'C',
        attentiveness: 'C',
        punctuality: 'C',
        neatness: 'B',
        politeness: 'C',
        selfControl: 'C',
        relationship: 'C',
      };
      st.practical = {
        handwriting: 'C',
        drama: 'C',
        music: 'C',
        crafts: 'C',
        clubs: 'C',
        hobbies: 'C',
        sports: 'C',
      };
      st.remarks = {
        classTeacher: 'A responsible Student',
        classTeacherSign: 'Olumilayo',
        guidanceCounsellor: '',
        guidanceCounsellorSign: '',
        housemaster: '',
        housemasterSign: '',
        principal: 'A poor performance this term. You need to be more serious next term.',
        principalSign: '',
        date: '11/12/2026',
      };
    } else if (commercialRows.has(i)) {
      scores.gov = govTotals[i];
      const used =
        (scores.math.test1! + scores.math.test2! + scores.math.exam!) +
        (scores.eng.test1! + scores.eng.test2! + scores.eng.exam!) +
        (scores.civic.test1! + scores.civic.test2! + scores.civic.exam!) +
        (scores.gov.test1! + scores.gov.test2! + scores.gov.exam!);
      const rem = targetGrandTotals[i] - used;
      const electives = ['acct', 'comm', 'mkt', 'econ', 'offp'];
      const offsets = [-6, 1, 5, -2, 2];
      let allocated = 0;
      electives.forEach((subjId, idx) => {
        const val =
          idx === electives.length - 1
            ? rem - allocated
            : Math.max(30, Math.min(92, Math.round(rem / electives.length) + offsets[idx]));
        allocated += val;
        scores[subjId] = splitTotal(val, i + idx);
      });
      st.attendance.present = 112 + (i % 10);
      st.attendance.punctual = st.attendance.present - (i % 3);
      st.attendance.absent = 124 - st.attendance.present;
    } else {
      const used =
        (scores.math.test1! + scores.math.test2! + scores.math.exam!) +
        (scores.eng.test1! + scores.eng.test2! + scores.eng.exam!) +
        (scores.civic.test1! + scores.civic.test2! + scores.civic.exam!);
      const rem = targetGrandTotals[i] - used;
      const electives = ['chem', 'bio', 'phy', 'agric', 'econ', 'yor'];
      const offsets = [-4, 4, -5, 6, 1, -2];
      let allocated = 0;
      electives.forEach((subjId, idx) => {
        const val =
          idx === electives.length - 1
            ? rem - allocated
            : Math.max(28, Math.min(95, Math.round(rem / electives.length) + offsets[idx]));
        allocated += val;
        scores[subjId] = splitTotal(val, i + idx);
      });
      st.attendance.present = 114 + (i % 9);
      st.attendance.punctual = st.attendance.present - (i % 2);
      st.attendance.absent = 124 - st.attendance.present;
    }

    st.scores = scores;
    return st;
  });

  return {
    id: 'class-sss2',
    name: 'S.S.S 2',
    displayClassName: 'S.S.S TWO',
    level: 'SS',
    metadata: {
      session: '2025/2026',
      term: 'FIRST',
      termYear: '26',
      schoolOpened: 124,
      daysOutOf: 124,
      nextTermBegins: '4th of Jan, 2027',
      caMode: 'offered',
    },
    subjects: DEFAULT_SS_SUBJECTS.map((sub) => ({ ...sub })),
    students,
  };
}

/**
 * Build the authentic J.S.S 3 sample class (31 students) matching SDA.jss3.result PDF,
 * with ATILOLA MATTHEW's exact scores, metadata, attendance, and ratings.
 */
function buildJSS3Sample(): SchoolClass {
  const classmateNames = [
    'ADEBAYO PRAISE',
    'ADEDOYIN MERCY',
    'ADEGOKE SAMUEL',
    'ADELAKUN JOY',
    'ADELEKE DANIEL',
    'ADEOYE ESTHER',
    'ADESINA TEMITOPE',
    'ADEWALE CALEB',
    'AGBOOLA FAVOUR',
    'AJAYI EMMANUEL',
    'AKINDELE PEACE',
    'AKINFEMIWA ISRAEL',
    'AKINTOLA DEBORAH',
    'ALABI JOSEPH',
    'AYODELE VICTOR',
    'BABALOLA BLESSING',
    'BALIKIS YUSUF',
    'DARAMOLA TIMOTHY',
    'FAGBEMI GOODNESS',
    'FALADE PRECIOUS',
    'IDOWU REBECCA',
    'KOLAWOLE DAVID',
    'OGUNLEYE MARVELOUS',
    'OJO TESTIMONY',
    'OLADIPO RACHAEL',
    'OLANIYAN JOSHUA',
    'OLATUNJI HANNAH',
    'OMOLAYO STEPHEN',
    'ONI ABIGAIL',
    'OYEWUMI GLORY',
  ];

  // Target C.A. from Atilola Matthew's PDF (rounded integers):
  // eng: 53, math: 48, yor: 45, bst: 78, pvs: 76, nv: 84, crs: 80, bus: 68, cca: 45, hist: 74
  const targetAverages: Record<string, number> = {
    eng: 54,
    math: 49,
    yor: 46,
    bst: 80,
    pvs: 78,
    nv: 86,
    crs: 82,
    bus: 70,
    cca: 46,
    hist: 76,
  };

  // Deterministic spread factors so rankings are crisp and realistic
  const abilityCurve = [
    18, 15, 13, 12, 11, 10, 9, 8, 7, 6,
    5, 4, 3, 2, 1, 0, -1, -2, -3, -4,
    -5, -6, -7, -8, -10, -12, -14, -16, -19, -22,
  ];

  const students: Student[] = classmateNames.map((name, idx) => {
    const st = createBlankStudent(
      `jss3-${idx + 1}`,
      name,
      String(129 + idx),
      String(137 + idx).padStart(4, '0')
    );
    const activeIds = ['eng', 'math', 'yor', 'bst', 'pvs', 'nv', 'crs', 'bus', 'cca', 'hist'];
    activeIds.forEach((subjId, sIdx) => {
      const jitter = (((idx * 7 + sIdx * 13) % 11) - 5) * 2;
      const raw = targetAverages[subjId] + abilityCurve[idx] + jitter;
      const minFloor = subjId === 'yor' && idx === 29 ? 16 : subjId === 'cca' && idx >= 28 ? 20 : 26;
      st.scores[subjId] = splitTotal(Math.max(minFloor, Math.min(96, raw)), idx + sIdx);
    });
    st.attendance.present = 110 + (idx % 14);
    st.attendance.punctual = st.attendance.present - (idx % 3);
    st.attendance.absent = 124 - st.attendance.present;
    st.character = {
      attendance: 'A',
      attentiveness: 'B',
      punctuality: 'B',
      neatness: 'A',
      politeness: 'B',
      selfControl: 'B',
      relationship: 'A',
    };
    st.practical = {
      handwriting: 'B',
      drama: 'B',
      music: 'B',
      crafts: 'B',
      clubs: 'B',
      hobbies: 'A',
      sports: 'B',
    };
    return st;
  });

  // 31st student: ATILOLA MATTHEW — exact figures from SDA.jss3.result PDF
  const matthew = createBlankStudent('jss3-31', 'ATILOLA MATTHEW', '159', '0167');
  matthew.scores = {
    eng: s(10, 10, null),  // 20, -, 20 E
    math: s(5, 6, null),   // 11, -, 11 E
    yor: s(10, 8, null),   // 18, -, 18 E
    bst: s(7, 14, null),   // 21, -, 21 E
    pvs: s(2, 5, null),    // 7, -, 7 E
    nv: s(12, 10, null),   // 22, -, 22 E
    crs: s(8, 15, null),   // 23, -, 23 E
    bus: s(10, 4, null),   // 14, -, 14 E
    cca: s(12, 11, null),  // 23, -, 23 E
    hist: s(14, 2, null),  // 16, -, 16 E
  };
  matthew.attendance = {
    present: 68,
    punctual: 60,
    absent: 56,
    otherActivities: ['MUSIC', 'CRAFT', 'SPORT', 'SOCIAL GATHERING'],
  };
  matthew.character = {
    attendance: 'C',
    attentiveness: 'C',
    punctuality: 'C',
    neatness: 'B',
    politeness: 'B',
    selfControl: 'B',
    relationship: 'A',
  };
  matthew.practical = {
    handwriting: 'B',
    drama: 'B',
    music: 'B',
    crafts: 'B',
    clubs: 'B',
    hobbies: 'B',
    sports: 'B',
  };
  students.push(matthew);

  return {
    id: 'class-jss3',
    name: 'J.S.S 3',
    displayClassName: 'J.S.S 3',
    level: 'JSS',
    metadata: {
      session: '2025/2026',
      term: 'FIRST',
      termYear: '26',
      schoolOpened: 124,
      daysOutOf: 124,
      nextTermBegins: '4th of Jan, 2027',
      caMode: 'allStudents',
    },
    subjects: DEFAULT_JSS_SUBJECTS.map((sub) => ({
      ...sub,
      subSubjects: sub.subSubjects ? [...sub.subSubjects] : undefined,
    })),
    students,
  };
}

function buildStandardBlankClass(
  id: string,
  name: string,
  displayClassName: string,
  level: SchoolLevel
): SchoolClass {
  const subjects =
    level === 'JSS'
      ? DEFAULT_JSS_SUBJECTS.map((sub) => ({
          ...sub,
          subSubjects: sub.subSubjects ? [...sub.subSubjects] : undefined,
        }))
      : DEFAULT_SS_SUBJECTS.map((sub) => ({ ...sub }));

  const starterStudents: Student[] = Array.from({ length: 5 }, (_, idx) =>
    createBlankStudent(
      `${id}-${idx + 1}`,
      `STUDENT ${idx + 1}`,
      String(idx + 1).padStart(3, '0'),
      String(idx + 1).padStart(4, '0')
    )
  );

  return {
    id,
    name,
    displayClassName,
    level,
    metadata: {
      session: '2025/2026',
      term: 'FIRST',
      termYear: '26',
      schoolOpened: 124,
      daysOutOf: 124,
      nextTermBegins: '4th of Jan, 2027',
      caMode: level === 'JSS' ? 'allStudents' : 'offered',
    },
    subjects,
    students: starterStudents,
  };
}

export function createInitialClasses(): SchoolClass[] {
  return [
    buildStandardBlankClass('class-jss1', 'J.S.S 1', 'J.S.S 1', 'JSS'),
    buildStandardBlankClass('class-jss2', 'J.S.S 2', 'J.S.S 2', 'JSS'),
    buildJSS3Sample(),
    buildStandardBlankClass('class-sss1', 'S.S.S 1', 'S.S.S ONE', 'SS'),
    buildSSS2Sample(),
    buildStandardBlankClass('class-sss3', 'S.S.S 3', 'S.S.S THREE', 'SS'),
  ];
}

export function createNewClass(name: string, level: SchoolLevel): SchoolClass {
  const id = `class-${Date.now()}`;
  const subjects =
    level === 'JSS'
      ? DEFAULT_JSS_SUBJECTS.map((sub) => ({
          ...sub,
          subSubjects: sub.subSubjects ? [...sub.subSubjects] : undefined,
        }))
      : DEFAULT_SS_SUBJECTS.map((sub) => ({ ...sub }));

  return {
    id,
    name: name.trim(),
    displayClassName: name.trim().toUpperCase(),
    level,
    metadata: {
      session: '2025/2026',
      term: 'FIRST',
      termYear: '26',
      schoolOpened: 124,
      daysOutOf: 124,
      nextTermBegins: '4th of Jan, 2027',
      caMode: level === 'JSS' ? 'allStudents' : 'offered',
    },
    subjects,
    students: [createBlankStudent(`${id}-1`, 'STUDENT ONE', '001', '0001')],
  };
}

export function createInitialTeachers(): TeacherProfile[] {
  return [
    {
      id: 'teacher-1',
      name: 'MR. ADEWALE JOHNSON',
      accessCode: '',
      allocations: [
        { classId: 'class-jss3', subjectIds: ['math', 'eng'] },
      ],
    },
    {
      id: 'teacher-2',
      name: 'MRS. OKAFOR GRACE',
      accessCode: '',
      allocations: [
        { classId: 'class-sss2', subjectIds: ['chem', 'bio', 'phy'] },
      ],
    },
    {
      id: 'teacher-3',
      name: 'MISS FOLARIN TUNDE',
      accessCode: '',
      allocations: [
        { classId: 'class-sss2', subjectIds: ['eng', 'lit', 'civic'] },
      ],
    },
  ];
}

