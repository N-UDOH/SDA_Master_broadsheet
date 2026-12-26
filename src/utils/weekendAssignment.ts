import ExcelJS from 'exceljs';
import type {
  OptionLetter,
  SchoolClass,
  Subject,
  WeekendAssignmentConfig,
  WeekendQuestion,
  WeekendScheduleMode,
  WeekendSubmission,
} from '../types/school';

export interface WeekendWindowStatus {
  isOpen: boolean;
  isScheduleActive: boolean;
  mode: WeekendScheduleMode;
  statusLabel: string;
  detailText: string;
  closingTimeMs: number | null;
  nextOpenTimeMs: number | null;
}

/**
 * Evaluates the automatic Friday 7:00 PM (19:00) to Sunday 12:00 PM (12:00) window
 * in the user's local timezone, plus Admin test-run overrides.
 */
export function getWeekendWindowStatus(
  now: Date = new Date(),
  scheduleMode: WeekendScheduleMode = 'auto'
): WeekendWindowStatus {
  const day = now.getDay(); // 0 = Sun, 5 = Fri, 6 = Sat
  const mins = now.getHours() * 60 + now.getMinutes();

  const isScheduleActive =
    (day === 5 && mins >= 19 * 60) ||
    day === 6 ||
    (day === 0 && mins < 12 * 60);

  // Compute current Sunday 12:00 PM close timestamp if active
  let closingTimeMs: number | null = null;
  if (isScheduleActive) {
    const closeDate = new Date(now);
    const daysUntilSunday = day === 0 ? 0 : 7 - day;
    closeDate.setDate(closeDate.getDate() + daysUntilSunday);
    closeDate.setHours(12, 0, 0, 0);
    closingTimeMs = closeDate.getTime();
  }

  // Compute next Friday 7:00 PM open timestamp if currently outside window
  let nextOpenTimeMs: number | null = null;
  if (!isScheduleActive) {
    const openDate = new Date(now);
    let daysUntilFriday = (5 - day + 7) % 7;
    if (day === 5 && mins >= 19 * 60) {
      daysUntilFriday = 7;
    }
    openDate.setDate(openDate.getDate() + daysUntilFriday);
    openDate.setHours(19, 0, 0, 0);
    nextOpenTimeMs = openDate.getTime();
  }

  let isOpen = isScheduleActive;
  if (scheduleMode === 'force_open') isOpen = true;
  if (scheduleMode === 'force_closed') isOpen = false;

  const formatShort = (ms: number) =>
    new Date(ms).toLocaleString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });

  let statusLabel = 'Test Closed';
  let detailText = 'Automatic window: Friday 7:00 PM – Sunday 12:00 PM.';

  if (scheduleMode === 'force_open') {
    statusLabel = 'Test Open (Test-Run Mode)';
    detailText = isScheduleActive && closingTimeMs
      ? `Inside weekend window (closes ${formatShort(closingTimeMs)}).`
      : 'Opened manually by Admin for test-run. Normal schedule is Friday 7:00 PM – Sunday 12:00 PM.';
  } else if (scheduleMode === 'force_closed') {
    statusLabel = 'Test Closed';
    detailText = 'Closed manually by Admin.';
  } else if (isScheduleActive && closingTimeMs) {
    statusLabel = 'Test Open';
    detailText = `Closes automatically on ${formatShort(closingTimeMs)}.`;
  } else if (day === 0 && mins >= 12 * 60) {
    statusLabel = 'Test Closed';
    detailText = nextOpenTimeMs
      ? `Closed after Sunday 12:00 PM. Next test opens ${formatShort(nextOpenTimeMs)}.`
      : 'Closed after Sunday 12:00 PM.';
  } else if (nextOpenTimeMs) {
    statusLabel = 'Test Not Opened';
    detailText = `Opens automatically on ${formatShort(nextOpenTimeMs)} and closes Sunday 12:00 PM.`;
  }

  return {
    isOpen,
    isScheduleActive,
    mode: scheduleMode,
    statusLabel,
    detailText,
    closingTimeMs,
    nextOpenTimeMs,
  };
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function matchClassSubjectName(rawName: string, subjects: Subject[]): string {
  const clean = rawName.trim().replace(/^\[|\]$/g, '').trim();
  const upper = clean.toUpperCase();
  const found = subjects.find(
    (s) =>
      s.name.toUpperCase() === upper ||
      (s.shortName && s.shortName.toUpperCase() === upper) ||
      s.name.toUpperCase().includes(upper) ||
      upper.includes(s.name.toUpperCase()) ||
      (s.subSubjects && s.subSubjects.some((sub) => sub.toUpperCase() === upper))
  );
  return found ? found.name : upper || (subjects[0]?.name ?? 'GENERAL');
}

/**
 * Parses pasted MCQ objective questions with options A-D and answer keys.
 * Supports:
 * - `[MATHEMATICS]` or `SUBJECT: ENGLISH` headers
 * - `1. Question text` / `Q1) Question text`
 * - `A. Option` / `A) Option` / `(A) Option` (with optional `*` before correct option)
 * - `Answer: B` / `Ans: B` / `Correct: B`
 * - Optional trailing `ANSWER KEY: 1.B 2.A ...` block
 */
export function parsePastedQuestions(
  rawText: string,
  classSubjects: Subject[]
): WeekendQuestion[] {
  const activeSubjects = classSubjects.filter((s) => s.active);
  const fallbackSubject = activeSubjects[0]?.name ?? 'GENERAL';
  const lines = rawText.replace(/\r/g, '').split('\n');

  const questions: WeekendQuestion[] = [];
  const answerKeyMap: Record<number, OptionLetter> = {};

  let currentSubject = fallbackSubject;
  let currentPrompt = '';
  let currentNumber = 0;
  let currentOptions: Partial<Record<OptionLetter, string>> = {};
  let currentCorrect: OptionLetter | null = null;
  let inAnswerKeyBlock = false;

  const flushQuestion = () => {
    if (!currentPrompt.trim()) return;
    if (
      currentOptions.A ||
      currentOptions.B ||
      currentOptions.C ||
      currentOptions.D
    ) {
      const num = currentNumber > 0 ? currentNumber : questions.length + 1;
      questions.push({
        id: `wq-${Date.now()}-${questions.length + 1}`,
        number: num,
        subjectName: currentSubject,
        prompt: currentPrompt.trim(),
        options: {
          A: (currentOptions.A ?? 'Option A').trim(),
          B: (currentOptions.B ?? 'Option B').trim(),
          C: (currentOptions.C ?? 'Option C').trim(),
          D: (currentOptions.D ?? 'Option D').trim(),
        },
        correctOption: currentCorrect ?? 'A',
      });
    }
    currentPrompt = '';
    currentNumber = 0;
    currentOptions = {};
    currentCorrect = null;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Detect ANSWER KEY block
    if (/^(answer\s*key|answers)\s*:?\s*$/i.test(line)) {
      flushQuestion();
      inAnswerKeyBlock = true;
      continue;
    }

    if (inAnswerKeyBlock) {
      const pairRegex = /(\d+)\s*[.):\-–]\s*([A-D])/gi;
      let match: RegExpExecArray | null;
      while ((match = pairRegex.exec(line)) !== null) {
        answerKeyMap[Number(match[1])] = match[2].toUpperCase() as OptionLetter;
      }
      continue;
    }

    // Subject header like [MATHEMATICS] or SUBJECT: ENGLISH LANGUAGE
    const subjMatch =
      line.match(/^\[([^\]]+)\]$/) || line.match(/^subject\s*[:\-]\s*(.+)$/i);
    if (subjMatch) {
      flushQuestion();
      currentSubject = matchClassSubjectName(subjMatch[1], activeSubjects);
      continue;
    }

    // Answer line like Answer: B / Ans: C / Correct Answer: D
    const ansMatch = line.match(
      /^(?:correct\s*)?(?:answer|ans|key)\s*[:\-]\s*\(?([A-D])\)?/i
    );
    if (ansMatch) {
      currentCorrect = ansMatch[1].toUpperCase() as OptionLetter;
      continue;
    }

    // Check if line starts with option A/B/C/D (optionally starred *A.)
    const optMatch = line.match(/^(\*?)\s*\(?([A-D])\)?[.)\]:\-]\s*(.+)$/i);
    if (optMatch && currentPrompt) {
      const starred = optMatch[1] === '*';
      const letter = optMatch[2].toUpperCase() as OptionLetter;
      let text = optMatch[3].trim();
      if (text.startsWith('*')) {
        currentCorrect = letter;
        text = text.slice(1).trim();
      } else if (starred || /\(\s*(?:correct|ans)\s*\)$/i.test(text)) {
        currentCorrect = letter;
        text = text.replace(/\(\s*(?:correct|ans)\s*\)$/i, '').trim();
      }
      currentOptions[letter] = text;
      continue;
    }

    // Check if line starts a new numbered question e.g. "1. ..." or "Q12. ..."
    const qMatch = line.match(/^(?:Q\.?\s*)?(\d+)\s*[.)]\s*(.+)$/i);
    if (qMatch) {
      flushQuestion();
      currentNumber = Number(qMatch[1]);
      let body = qMatch[2].trim();

      // Check inline subject tag e.g. "[Math] What is..."
      const inlineSubj = body.match(/^\[([^\]]+)\]\s*(.+)$/);
      if (inlineSubj) {
        currentSubject = matchClassSubjectName(inlineSubj[1], activeSubjects);
        body = inlineSubj[2].trim();
      }

      // Check inline Answer at end e.g. "... (Ans: B)"
      const inlineAns = body.match(/\(\s*(?:ans|answer)\s*[:\-]?\s*([A-D])\s*\)\s*$/i);
      if (inlineAns) {
        currentCorrect = inlineAns[1].toUpperCase() as OptionLetter;
        body = body.slice(0, inlineAns.index).trim();
      }

      currentPrompt = body;
      continue;
    }

    // Continuation of current question prompt
    if (currentPrompt && Object.keys(currentOptions).length === 0) {
      currentPrompt += ` ${line}`;
    }
  }

  flushQuestion();

  // Apply any trailing Answer Key block and renumber cleanly 1..N
  return questions.map((q, idx) => ({
    ...q,
    number: idx + 1,
    correctOption: answerKeyMap[q.number] ?? q.correctOption,
  }));
}

interface QuestionTemplate {
  prompt: string;
  options: [string, string, string, string];
  correct: OptionLetter;
}

function buildSubjectBank(
  subjectName: string,
  level: 'JSS' | 'SS',
  count: number,
  seedOffset: number
): Omit<WeekendQuestion, 'id' | 'number'>[] {
  const upper = subjectName.toUpperCase();
  const templates: QuestionTemplate[] = [];

  if (upper.includes('MATH')) {
    for (let i = 0; i < count; i++) {
      const n = i + 1 + seedOffset;
      const a = 4 + (n % 15);
      const b = 3 + ((n * 2) % 12);
      const variant = i % 4;
      if (variant === 0) {
        const ans = a * b + (n % 9);
        templates.push({
          prompt: `Evaluate (${a} × ${b}) + ${n % 9}.`,
          options: [String(ans - 2), String(ans), String(ans + 4), String(ans + 7)],
          correct: 'B',
        });
      } else if (variant === 1) {
        const x = 2 + (n % 11);
        const rhs = 3 * x + 5;
        templates.push({
          prompt: `Solve for x if 3x + 5 = ${rhs}.`,
          options: [String(x), String(x + 2), String(x + 4), String(Math.max(1, x - 1))],
          correct: 'A',
        });
      } else if (variant === 2) {
        const pct = (2 + (n % 8)) * 5;
        const base = level === 'SS' ? 400 : 200;
        const val = (pct * base) / 100;
        templates.push({
          prompt: `Find ${pct}% of ${base}.`,
          options: [String(val + 10), String(val - 5), String(val), String(val + 20)],
          correct: 'C',
        });
      } else {
        const length = 6 + (n % 12);
        const width = 4 + (n % 7);
        const perim = 2 * (length + width);
        templates.push({
          prompt: `What is the perimeter of a rectangle with length ${length} cm and breadth ${width} cm?`,
          options: [`${perim - 4} cm`, `${perim + 2} cm`, `${length * width} cm`, `${perim} cm`],
          correct: 'D',
        });
      }
    }
  } else if (upper.includes('ENGLISH') || upper.includes('LIT')) {
    const bank: QuestionTemplate[] = [
      {
        prompt: 'Choose the word that is nearest in meaning to "DILIGENT".',
        options: ['Lazy', 'Hardworking', 'Careless', 'Forgetful'],
        correct: 'B',
      },
      {
        prompt: 'Choose the word opposite in meaning to "GENEROUS".',
        options: ['Stingy', 'Kind', 'Cheerful', 'Wealthy'],
        correct: 'A',
      },
      {
        prompt: 'Identify the figure of speech in: "The classroom was a zoo."',
        options: ['Simile', 'Personification', 'Metaphor', 'Alliteration'],
        correct: 'C',
      },
      {
        prompt: 'Complete the sentence: Neither Bola nor her friends _____ present at the assembly.',
        options: ['is', 'was', 'has', 'were'],
        correct: 'D',
      },
      {
        prompt: 'Which of the following is a correctly punctuated sentence?',
        options: [
          'Where are you going.',
          'She bought oranges, mangoes, and apples.',
          'The boys book is on the table.',
          'he went to Ondo yesterday',
        ],
        correct: 'B',
      },
      {
        prompt: 'Choose the correct question tag: You have finished your homework, _____?',
        options: ["haven't you", "didn't you", "aren't you", 'have you'],
        correct: 'A',
      },
    ];
    for (let i = 0; i < count; i++) {
      templates.push(bank[(i + seedOffset) % bank.length]);
    }
  } else if (
    upper.includes('SCIENCE') ||
    upper.includes('BIOLOGY') ||
    upper.includes('CHEM') ||
    upper.includes('PHYSICS')
  ) {
    const bank: QuestionTemplate[] = [
      {
        prompt: 'What is the SI unit of force?',
        options: ['Joule', 'Watt', 'Newton', 'Pascal'],
        correct: 'C',
      },
      {
        prompt: 'Which gas is produced by green plants during photosynthesis?',
        options: ['Nitrogen', 'Oxygen', 'Carbon monoxide', 'Argon'],
        correct: 'B',
      },
      {
        prompt: 'What is the chemical symbol for Sodium?',
        options: ['Na', 'So', 'S', 'K'],
        correct: 'A',
      },
      {
        prompt: 'Which organelle is known as the powerhouse of the living cell?',
        options: ['Nucleus', 'Ribosome', 'Vacuole', 'Mitochondrion'],
        correct: 'D',
      },
      {
        prompt: 'What is the pH value of pure neutral water at 25°C?',
        options: ['0', '7', '10', '14'],
        correct: 'B',
      },
      {
        prompt: 'Which instrument is used to measure electric current?',
        options: ['Voltmeter', 'Barometer', 'Ammeter', 'Hydrometer'],
        correct: 'C',
      },
    ];
    for (let i = 0; i < count; i++) {
      templates.push(bank[(i + seedOffset) % bank.length]);
    }
  } else if (
    upper.includes('CIVIC') ||
    upper.includes('NATIONAL') ||
    upper.includes('GOV') ||
    upper.includes('CITIZEN') ||
    upper.includes('HIST')
  ) {
    const bank: QuestionTemplate[] = [
      {
        prompt: 'In what year did Nigeria become a Republic?',
        options: ['1960', '1963', '1979', '1999'],
        correct: 'B',
      },
      {
        prompt: 'Which arm of government is responsible for making laws?',
        options: ['Legislature', 'Executive', 'Judiciary', 'Civil Service'],
        correct: 'A',
      },
      {
        prompt: 'What do the two white stripes on the Nigerian flag represent?',
        options: ['Agriculture', 'Mineral wealth', 'Peace and Unity', 'Strength'],
        correct: 'C',
      },
      {
        prompt: 'Who was the first Executive President of Nigeria?',
        options: [
          'Dr. Nnamdi Azikiwe',
          'Chief Obafemi Awolowo',
          'Sir Abubakar Tafawa Balewa',
          'Alhaji Shehu Shagari',
        ],
        correct: 'D',
      },
    ];
    for (let i = 0; i < count; i++) {
      templates.push(bank[(i + seedOffset) % bank.length]);
    }
  } else if (
    upper.includes('ECON') ||
    upper.includes('COMM') ||
    upper.includes('ACCT') ||
    upper.includes('BUS') ||
    upper.includes('MKT') ||
    upper.includes('OFFICE')
  ) {
    const bank: QuestionTemplate[] = [
      {
        prompt: 'Which of the following is a basic factor of production?',
        options: ['Inflation', 'Capital', 'Taxation', 'Subsidy'],
        correct: 'B',
      },
      {
        prompt: 'A document sent by a seller to a buyer showing details of goods supplied is an:',
        options: ['Invoice', 'Cheque', 'Waybill', 'Receipt'],
        correct: 'A',
      },
      {
        prompt: 'In accounting, the rule of double entry states that every debit entry has a:',
        options: [
          'Cash balance',
          'Profit margin',
          'Corresponding credit entry',
          'Trial balance error',
        ],
        correct: 'C',
      },
      {
        prompt: 'The reward for entrepreneurship as a factor of production is:',
        options: ['Rent', 'Wages', 'Interest', 'Profit'],
        correct: 'D',
      },
    ];
    for (let i = 0; i < count; i++) {
      templates.push(bank[(i + seedOffset) % bank.length]);
    }
  } else if (
    upper.includes('AGRIC') ||
    upper.includes('PRE-VOC') ||
    upper.includes('CATERING')
  ) {
    const bank: QuestionTemplate[] = [
      {
        prompt: 'Which soil type retains the highest amount of water?',
        options: ['Sandy soil', 'Clay soil', 'Gravel', 'Silt'],
        correct: 'B',
      },
      {
        prompt: 'Crop rotation helps farmers primarily to:',
        options: [
          'Maintain soil fertility and control pests',
          'Increase soil erosion',
          'Dry harvested grains faster',
          'Replace rainfall completely',
        ],
        correct: 'A',
      },
      {
        prompt: 'Which nutrient is primarily obtained from legumes such as beans and groundnuts?',
        options: ['Starch', 'Vitamin C', 'Protein', 'Cholesterol'],
        correct: 'C',
      },
    ];
    for (let i = 0; i < count; i++) {
      templates.push(bank[(i + seedOffset) % bank.length]);
    }
  } else {
    // Yoruba, French, CRS/IRK, CCA, etc.
    const bank: QuestionTemplate[] = [
      {
        prompt: `(${subjectName}) Which of these best demonstrates good study and cultural discipline?`,
        options: [
          'Consistent preparation and respect for community values',
          'Ignoring scheduled assignments',
          'Submitting incomplete work',
          'Skipping class instructions',
        ],
        correct: 'A',
      },
      {
        prompt: `(${subjectName}) In ${level === 'JSS' ? 'Junior' : 'Senior'} Secondary studies, regular practice primarily improves:`,
        options: [
          'Guesswork only',
          'Mastery and comprehension',
          'Delay in submission',
          'Unpreparedness',
        ],
        correct: 'B',
      },
      {
        prompt: `(${subjectName}) Which approach helps verify accuracy before submitting an objective test?`,
        options: [
          'Leaving questions blank',
          'Selecting answers without reading',
          'Reviewing each prompt and option carefully',
          'Closing the portal early',
        ],
        correct: 'C',
      },
    ];
    for (let i = 0; i < count; i++) {
      templates.push(bank[(i + seedOffset) % bank.length]);
    }
  }

  return templates.slice(0, count).map((tpl) => ({
    subjectName,
    prompt: tpl.prompt,
    options: {
      A: tpl.options[0],
      B: tpl.options[1],
      C: tpl.options[2],
      D: tpl.options[3],
    },
    correctOption: tpl.correct,
  }));
}

/**
 * Generates an exact 200-question objective bank distributed across all active subjects
 * in the given class (JSS1–JSS3 subjects or SS1–SS3 subjects).
 */
export function generateSample200Questions(schoolClass: SchoolClass): WeekendQuestion[] {
  const activeSubjects = schoolClass.subjects.filter((s) => s.active);
  const subjectsToUse =
    activeSubjects.length > 0
      ? activeSubjects
      : [{ id: 'gen', name: 'GENERAL STUDIES', active: true }];

  const totalTarget = 200;
  const basePerSubject = Math.floor(totalTarget / subjectsToUse.length);
  const remainder = totalTarget % subjectsToUse.length;

  const allQuestions: WeekendQuestion[] = [];
  let qNum = 1;

  subjectsToUse.forEach((subject, idx) => {
    const count = basePerSubject + (idx < remainder ? 1 : 0);
    const items = buildSubjectBank(
      subject.name,
      schoolClass.level,
      count,
      idx * 7 + schoolClass.name.length
    );
    items.forEach((item) => {
      allQuestions.push({
        id: `${schoolClass.id}-wq-${qNum}`,
        number: qNum,
        subjectName: item.subjectName,
        prompt: item.prompt,
        options: item.options,
        correctOption: item.correctOption,
      });
      qNum++;
    });
  });

  return allQuestions;
}

export function createInitialWeekendAssignments(
  classes: SchoolClass[]
): Record<string, WeekendAssignmentConfig> {
  const map: Record<string, WeekendAssignmentConfig> = {};
  const nowIso = new Date().toISOString();
  classes.forEach((cls) => {
    map[cls.id] = {
      classId: cls.id,
      title: `${cls.name} Weekend Combined Objectives`,
      durationMinutes: 120,
      scheduleMode: 'auto',
      questions: generateSample200Questions(cls),
      updatedAt: nowIso,
    };
  });
  return map;
}

export function createInitialWeekendSubmissions(
  classes: SchoolClass[],
  assignments: Record<string, WeekendAssignmentConfig>
): WeekendSubmission[] {
  const submissions: WeekendSubmission[] = [];
  classes.forEach((cls, cIdx) => {
    const config = assignments[cls.id];
    if (!config || config.questions.length === 0) return;
    const total = config.questions.length;
    const sampleStudents = cls.students.slice(0, Math.min(4, cls.students.length));
    const sampleScores = [178, 164, 149, 132];
    sampleStudents.forEach((st, idx) => {
      const score = Math.min(total, sampleScores[idx] ?? 120);
      const pct = Number(((score / total) * 100).toFixed(1));
      submissions.push({
        id: `sub-${cls.id}-${st.id}`,
        classId: cls.id,
        studentId: st.id,
        studentName: st.name,
        admissionNo: st.admissionNo || String(idx + 1).padStart(3, '0'),
        answers: {},
        score,
        totalQuestions: total,
        percentage: pct,
        timeSpentSeconds: 3240 + idx * 420 + cIdx * 60,
        submittedAt: new Date(Date.now() - (idx + 1) * 3600 * 1000).toISOString(),
        subjectBreakdown: {},
      });
    });
  });
  return submissions;
}

export function sortLeaderboard(submissions: WeekendSubmission[]): WeekendSubmission[] {
  return [...submissions].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.percentage !== a.percentage) return b.percentage - a.percentage;
    return a.timeSpentSeconds - b.timeSpentSeconds;
  });
}

export async function exportLeaderboardToExcel(
  schoolClass: SchoolClass,
  submissions: WeekendSubmission[]
): Promise<void> {
  const sorted = sortLeaderboard(submissions);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Star Diamond College, Ondo';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet(`${schoolClass.name} Leaderboard`);
  sheet.mergeCells('A1:G1');
  sheet.getCell('A1').value = `STAR DIAMOND COLLEGE, ONDO — ${schoolClass.name.toUpperCase()} WEEKEND ASSIGNMENT LEADERBOARD`;
  sheet.getCell('A1').font = { bold: true, size: 13 };
  sheet.getCell('A1').alignment = { horizontal: 'center', vertical: 'middle' };
  sheet.getRow(1).height = 26;

  sheet.mergeCells('A2:G2');
  sheet.getCell('A2').value = `Session: ${schoolClass.metadata.session} | Term: ${schoolClass.metadata.term} | Ranked Highest to Lowest`;
  sheet.getCell('A2').font = { size: 10, italic: true };
  sheet.getCell('A2').alignment = { horizontal: 'center' };

  const headerRow = sheet.addRow([
    'Rank',
    'Student Name',
    'Admission No',
    'Score',
    'Total Questions',
    'Percentage (%)',
    'Time Spent',
  ]);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.eachCell((cell) => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF0F172A' },
    };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
  });

  sorted.forEach((sub, idx) => {
    const row = sheet.addRow([
      idx + 1,
      sub.studentName,
      sub.admissionNo,
      sub.score,
      sub.totalQuestions,
      sub.percentage,
      formatDuration(sub.timeSpentSeconds),
    ]);
    row.getCell(1).alignment = { horizontal: 'center' };
    row.getCell(3).alignment = { horizontal: 'center' };
    row.getCell(4).alignment = { horizontal: 'center' };
    row.getCell(5).alignment = { horizontal: 'center' };
    row.getCell(6).alignment = { horizontal: 'center' };
    row.getCell(7).alignment = { horizontal: 'center' };
    if (sub.percentage < 50) {
      row.getCell(4).font = { bold: true, color: { argb: 'FFDC2626' } };
      row.getCell(6).font = { bold: true, color: { argb: 'FFDC2626' } };
    }
  });

  sheet.columns = [
    { width: 8 },
    { width: 32 },
    { width: 16 },
    { width: 12 },
    { width: 16 },
    { width: 16 },
    { width: 14 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${schoolClass.name.replace(/\s+/g, '_')}_Weekend_Leaderboard.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
