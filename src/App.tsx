import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  ClipboardEdit,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  KeyRound,
  ListChecks,
  Lock,
  LogOut,
  Menu,
  Pencil,
  Plus,
  Printer,
  Settings,
  ShieldCheck,
  Table2,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type {
  ActiveView,
  PortalConfig,
  PortalRole,
  SchoolClass,
  SchoolLevel,
  Student,
  StudentWeekendAssignmentConfig,
  TeacherProfile,
  WeekendAttemptPayload,
  WeekendAssignmentConfig,
  WeekendDraftProgress,
  WeekendSubmission,
} from './types/school';
import {
  createBlankStudent,
  createInitialClasses,
  createInitialTeachers,
  createNewClass,
} from './data/sampleData';
import { computeBroadsheet } from './utils/calculations';
import { exportClassToExcel } from './utils/excelExport';
import {
  createInitialWeekendAssignments,
  createInitialWeekendSubmissions,
} from './utils/weekendAssignment';
import { BroadsheetView } from './components/BroadsheetView';
import { ScoresheetView } from './components/ScoresheetView';
import { ResultsView } from './components/ResultsView';
import { SetupView } from './components/SetupView';
import { AllocationView } from './components/AllocationView';
import { WeekendAdminView } from './components/WeekendAdminView';
import { StudentPortalView } from './components/StudentPortalView';
import { ExcelView } from './components/ExcelView';
import { JSSReportCard } from './components/JSSReportCard';
import { SSReportCard } from './components/SSReportCard';
import { SampleReferencesModal } from './components/SampleReferencesModal';

const STORAGE_KEY = 'sda_broadsheet_classes_v1';
const TEACHERS_STORAGE_KEY = 'sda_broadsheet_teachers_v1';
const PORTAL_STORAGE_KEY = 'sda_broadsheet_portal_v1';
const WEEKEND_ASSIGNMENTS_KEY = 'sda_broadsheet_weekend_assignments_v1';
const WEEKEND_SUBMISSIONS_KEY = 'sda_broadsheet_weekend_submissions_v1';
const WEEKEND_DRAFTS_KEY = 'sda_broadsheet_weekend_drafts_v1';

function normalizeClassKey(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/^ss(\d)/, 'sss$1').replace(/^js(\d)/, 'jss$1');
}

function loadInitialClasses(): SchoolClass[] {
  const defaults = createInitialClasses();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      const saved = parsed as SchoolClass[];
      const usedSavedIds = new Set<string>();
      const orderedStandard = defaults.map((def) => {
        const defKey = normalizeClassKey(def.name);
        const existing = saved.find(
          (c) => c.id === def.id || normalizeClassKey(c.name) === defKey
        );
        if (existing) {
          usedSavedIds.add(existing.id);
          const hasExpectedTemplate =
            existing.level === def.level &&
            (def.level === 'JSS'
              ? existing.subjects.some((s) => s.id === 'bst' || s.id === 'bus')
              : existing.subjects.some((s) => s.id === 'chem' || s.id === 'comm'));
          if (!hasExpectedTemplate) {
            return {
              ...existing,
              id: def.id,
              level: def.level,
              metadata: {
                ...existing.metadata,
                caMode: def.metadata.caMode,
              },
              subjects: def.subjects,
            };
          }
          return existing;
        }
        return def;
      });
      const customExtras = saved.filter((c) => !usedSavedIds.has(c.id));
      return [...orderedStandard, ...customExtras];
    }
  } catch {
    // Ignore malformed storage and use fresh sample data
  }
  return defaults;
}

function loadInitialTeachers(): TeacherProfile[] {
  try {
    const raw = localStorage.getItem(TEACHERS_STORAGE_KEY);
    if (!raw) return createInitialTeachers();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed as TeacherProfile[];
    }
  } catch {
    // Ignore malformed storage and use fresh sample teachers
  }
  return createInitialTeachers();
}

function loadPortalConfig(): PortalConfig {
  try {
    const raw = localStorage.getItem(PORTAL_STORAGE_KEY);
    if (!raw) return { adminPin: '' };
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.adminPin === 'string') {
      return { adminPin: parsed.adminPin };
    }
  } catch {
    // Ignore malformed storage
  }
  return { adminPin: '' };
}

function defaultStudentIdFor(cls: SchoolClass): string {
  // Default to the exact sample students from the uploaded PDFs when present
  const nifemi = cls.students.find((s) => s.id === 'ss2-18');
  if (nifemi) return nifemi.id;
  const matthew = cls.students.find((s) => s.id === 'jss3-31');
  if (matthew) return matthew.id;
  return cls.students[0]?.id ?? '';
}

function loadInitialWeekendAssignments(
  classes: SchoolClass[]
): Record<string, WeekendAssignmentConfig> {
  const defaults = createInitialWeekendAssignments(classes);
  try {
    const raw = localStorage.getItem(WEEKEND_ASSIGNMENTS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return { ...defaults, ...(parsed as Record<string, WeekendAssignmentConfig>) };
    }
  } catch {
    // Ignore malformed storage
  }
  return defaults;
}

function loadInitialWeekendSubmissions(
  classes: SchoolClass[],
  assignments: Record<string, WeekendAssignmentConfig>
): WeekendSubmission[] {
  try {
    const raw = localStorage.getItem(WEEKEND_SUBMISSIONS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed as WeekendSubmission[];
      }
    }
  } catch {
    // Ignore malformed storage
  }
  return createInitialWeekendSubmissions(classes, assignments);
}

function loadInitialWeekendDrafts(): Record<string, WeekendDraftProgress> {
  try {
    const raw = localStorage.getItem(WEEKEND_DRAFTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, WeekendDraftProgress>;
      }
    }
  } catch {
    // Ignore malformed storage
  }
  return {};
}

export function App() {
  const [classes, setClasses] = useState<SchoolClass[]>(loadInitialClasses);
  const [teachers, setTeachers] = useState<TeacherProfile[]>(loadInitialTeachers);
  const [portalConfig, setPortalConfig] = useState<PortalConfig>(loadPortalConfig);
  const [weekendAssignments, setWeekendAssignments] = useState<
    Record<string, WeekendAssignmentConfig>
  >(() => loadInitialWeekendAssignments(classes));
  const [weekendSubmissions, setWeekendSubmissions] = useState<WeekendSubmission[]>(
    () => loadInitialWeekendSubmissions(classes, weekendAssignments)
  );
  const [weekendDrafts, setWeekendDrafts] = useState<Record<string, WeekendDraftProgress>>(
    loadInitialWeekendDrafts
  );

  const initialParams = useMemo(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const portalParam = sp.get('portal');
      const viewParam = sp.get('view');
      return { portalParam, viewParam };
    } catch {
      return { portalParam: null, viewParam: null };
    }
  }, []);

  const [portalRole, setPortalRole] = useState<PortalRole>(() => {
    if (initialParams.portalParam === 'student') return 'student';
    if (initialParams.portalParam === 'teacher') return 'teacher';
    return 'admin';
  });
  const [studentView, setStudentView] = useState<'weekend' | 'results'>(() =>
    initialParams.viewParam === 'results' ? 'results' : 'weekend'
  );
  const [adminMenuOpen, setAdminMenuOpen] = useState(true);
  const [activeTeacherId, setActiveTeacherId] = useState<string | null>(null);
  const [pendingTeacherId, setPendingTeacherId] = useState<string>('');
  const [teacherPinInput, setTeacherPinInput] = useState('');
  const [teacherPinError, setTeacherPinError] = useState('');

  const [adminPinPromptOpen, setAdminPinPromptOpen] = useState(false);
  const [adminPinInput, setAdminPinInput] = useState('');
  const [adminPinError, setAdminPinError] = useState('');

  const [activeClassId, setActiveClassId] = useState<string>(
    () => classes.find((c) => c.id === 'class-sss2')?.id ?? classes[0]?.id ?? ''
  );
  const [activeView, setActiveView] = useState<ActiveView>(() => {
    const allowed: ActiveView[] = [
      'broadsheet',
      'scoresheet',
      'results',
      'setup',
      'allocation',
      'weekend',
      'excel',
    ];
    if (
      initialParams.viewParam &&
      allowed.includes(initialParams.viewParam as ActiveView)
    ) {
      return initialParams.viewParam as ActiveView;
    }
    return 'broadsheet';
  });
  const [selectedStudentByClass, setSelectedStudentByClass] = useState<Record<string, string>>(
    () => {
      const map: Record<string, string> = {};
      classes.forEach((c) => {
        map[c.id] = defaultStudentIdFor(c);
      });
      return map;
    }
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [creatingClass, setCreatingClass] = useState(false);
  const [newClassName, setNewClassName] = useState('');
  const [newClassLevel, setNewClassLevel] = useState<SchoolLevel>('SS');
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [editingClassName, setEditingClassName] = useState('');
  const [printMode, setPrintMode] = useState<'single' | 'all'>('single');
  const [exporting, setExporting] = useState(false);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [samplesModalOpen, setSamplesModalOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string; isError: boolean } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(classes));
    } catch {
      // Ignore storage quota errors
    }
  }, [classes]);

  useEffect(() => {
    try {
      localStorage.setItem(TEACHERS_STORAGE_KEY, JSON.stringify(teachers));
    } catch {
      // Ignore storage quota errors
    }
  }, [teachers]);

  useEffect(() => {
    try {
      localStorage.setItem(PORTAL_STORAGE_KEY, JSON.stringify(portalConfig));
    } catch {
      // Ignore storage quota errors
    }
  }, [portalConfig]);

  useEffect(() => {
    try {
      localStorage.setItem(
        WEEKEND_ASSIGNMENTS_KEY,
        JSON.stringify(weekendAssignments)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [weekendAssignments]);

  useEffect(() => {
    try {
      localStorage.setItem(
        WEEKEND_SUBMISSIONS_KEY,
        JSON.stringify(weekendSubmissions)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [weekendSubmissions]);

  useEffect(() => {
    try {
      localStorage.setItem(WEEKEND_DRAFTS_KEY, JSON.stringify(weekendDrafts));
    } catch {
      // Ignore storage quota errors
    }
  }, [weekendDrafts]);

  const notify = useCallback((message: string, isError = false) => {
    setToast({ message, isError });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const activeTeacher = useMemo(
    () =>
      activeTeacherId
        ? teachers.find((t) => t.id === activeTeacherId) ?? null
        : null,
    [teachers, activeTeacherId]
  );

  // Classes visible in the current portal mode
  const getAllocatedSubjectIds = useCallback(
    (teacher: TeacherProfile | null, cls: SchoolClass): string[] => {
      if (!teacher) return [];
      const alloc = teacher.allocations.find((a) => a.classId === cls.id);
      if (!alloc) return [];
      const activeIds = new Set(cls.subjects.filter((s) => s.active).map((s) => s.id));
      return alloc.subjectIds.filter((id) => activeIds.has(id));
    },
    []
  );

  const teacherVisibleClasses = useMemo(() => {
    if (!activeTeacher) return [];
    return classes.filter((cls) => getAllocatedSubjectIds(activeTeacher, cls).length > 0);
  }, [classes, activeTeacher, getAllocatedSubjectIds]);

  const sidebarClasses = useMemo(() => {
    if (portalRole === 'teacher') return teacherVisibleClasses;
    return classes;
  }, [portalRole, classes, teacherVisibleClasses]);

  const activeClass = useMemo(() => {
    if (portalRole === 'teacher') {
      return (
        teacherVisibleClasses.find((c) => c.id === activeClassId) ??
        teacherVisibleClasses[0] ??
        classes[0]
      );
    }
    return classes.find((c) => c.id === activeClassId) ?? classes[0];
  }, [portalRole, teacherVisibleClasses, classes, activeClassId]);

  const teacherAllowedSubjectIds = useMemo(() => {
    if (portalRole !== 'teacher' || !activeTeacher || !activeClass) return undefined;
    return getAllocatedSubjectIds(activeTeacher, activeClass);
  }, [portalRole, activeTeacher, activeClass, getAllocatedSubjectIds]);

  const computed = useMemo(() => computeBroadsheet(activeClass), [activeClass]);

  const selectedStudentId =
    selectedStudentByClass[activeClass.id] &&
    activeClass.students.some((s) => s.id === selectedStudentByClass[activeClass.id])
      ? selectedStudentByClass[activeClass.id]
      : defaultStudentIdFor(activeClass);

  const updateActiveClass = useCallback(
    (updater: (prev: SchoolClass) => SchoolClass) => {
      setClasses((prev) =>
        prev.map((c) => (c.id === activeClass.id ? updater(c) : c))
      );
    },
    [activeClass.id]
  );

  const handleUpdateScore = useCallback(
    (
      studentId: string,
      subjectId: string,
      field: 'test1' | 'test2' | 'exam',
      value: number | null
    ) => {
      // Defense-in-depth: in Teacher mode, never allow editing unallocated subjects
      if (
        portalRole === 'teacher' &&
        teacherAllowedSubjectIds &&
        !teacherAllowedSubjectIds.includes(subjectId)
      ) {
        return;
      }

      updateActiveClass((prev) => ({
        ...prev,
        students: prev.students.map((st) => {
          if (st.id !== studentId) return st;
          const existing = st.scores[subjectId] ?? {
            test1: null,
            test2: null,
            exam: null,
          };
          const updated = { ...existing, [field]: value };
          const nextScores = { ...st.scores };
          if (
            updated.test1 === null &&
            updated.test2 === null &&
            updated.exam === null &&
            (updated.lastTermCum === null || updated.lastTermCum === undefined)
          ) {
            delete nextScores[subjectId];
          } else {
            nextScores[subjectId] = updated;
          }
          return { ...st, scores: nextScores };
        }),
      }));
    },
    [updateActiveClass, portalRole, teacherAllowedSubjectIds]
  );

  const handleAddStudent = useCallback(
    (name: string) => {
      updateActiveClass((prev) => {
        const nextNum = prev.students.length + 1;
        const st = createBlankStudent(
          `st-${Date.now()}`,
          name,
          '',
          String(nextNum).padStart(4, '0')
        );
        return { ...prev, students: [...prev.students, st] };
      });
    },
    [updateActiveClass]
  );

  const handleRenameStudent = useCallback(
    (studentId: string, name: string) => {
      updateActiveClass((prev) => ({
        ...prev,
        students: prev.students.map((st) => (st.id === studentId ? { ...st, name } : st)),
      }));
    },
    [updateActiveClass]
  );

  const handleDeleteStudent = useCallback(
    (studentId: string) => {
      updateActiveClass((prev) => ({
        ...prev,
        students: prev.students.filter((st) => st.id !== studentId),
      }));
    },
    [updateActiveClass]
  );

  const handleUpdateStudent = useCallback(
    (studentId: string, updater: (prev: Student) => Student) => {
      updateActiveClass((prev) => ({
        ...prev,
        students: prev.students.map((st) => (st.id === studentId ? updater(st) : st)),
      }));
    },
    [updateActiveClass]
  );

  const handleOpenStudentResult = useCallback(
    (studentId: string) => {
      if (portalRole !== 'admin') return;
      setSelectedStudentByClass((prev) => ({ ...prev, [activeClass.id]: studentId }));
      setActiveView('results');
    },
    [activeClass.id, portalRole]
  );

  const handleCreateClass = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newClassName.trim();
    if (!trimmed) return;
    const created = createNewClass(trimmed, newClassLevel);
    setClasses((prev) => [...prev, created]);
    setActiveClassId(created.id);
    setSelectedStudentByClass((prev) => ({
      ...prev,
      [created.id]: created.students[0]?.id ?? '',
    }));
    setNewClassName('');
    setCreatingClass(false);
    setActiveView('broadsheet');
    setSidebarOpen(false);
  };

  const handleRenameClass = useCallback((classId: string, rawName: string) => {
    let oldName = '';
    setClasses((prev) =>
      prev.map((cls) => {
        if (cls.id !== classId) return cls;
        oldName = cls.name;
        const syncDisplay =
          !cls.displayClassName || cls.displayClassName === cls.name;
        return {
          ...cls,
          name: rawName,
          displayClassName: syncDisplay ? rawName : cls.displayClassName,
        };
      })
    );
    setWeekendAssignments((prev) => {
      const existing = prev[classId];
      if (!existing) return prev;
      if (oldName && existing.title === `${oldName} Weekend Combined Objectives`) {
        return {
          ...prev,
          [classId]: {
            ...existing,
            title: `${rawName} Weekend Combined Objectives`,
          },
        };
      }
      return prev;
    });
  }, []);

  const handleApplyUniformClassNames = useCallback(() => {
    const uniformById: Record<string, string> = {
      'class-jss1': 'JSS1',
      'class-jss2': 'JSS2',
      'class-jss3': 'JSS3',
      'class-sss1': 'SSS1',
      'class-sss2': 'SSS2',
      'class-sss3': 'SSS3',
    };
    const oldNames: Record<string, string> = {};
    const newNames: Record<string, string> = {};
    setClasses((prev) =>
      prev.map((cls) => {
        const mapped =
          uniformById[cls.id] ??
          cls.name
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, '')
            .replace(/^SS(\d)/, 'SSS$1')
            .replace(/^JS(\d)/, 'JSS$1');
        oldNames[cls.id] = cls.name;
        newNames[cls.id] = mapped || cls.name;
        return {
          ...cls,
          name: newNames[cls.id],
          displayClassName:
            !cls.displayClassName || cls.displayClassName === cls.name
              ? newNames[cls.id]
              : cls.displayClassName,
        };
      })
    );
    setWeekendAssignments((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((cid) => {
        const target = next[cid];
        const renamed = newNames[cid];
        if (target && renamed && target.title === `${oldNames[cid]} Weekend Combined Objectives`) {
          next[cid] = {
            ...target,
            title: `${renamed} Weekend Combined Objectives`,
          };
        }
      });
      return next;
    });
    notify('Applied uniform class names (JSS1–SSS3).');
  }, [notify]);

  const handleDeleteClass = (id: string) => {
    if (classes.length <= 1) return;
    const remaining = classes.filter((c) => c.id !== id);
    setClasses(remaining);
    setTeachers((prev) =>
      prev.map((t) => ({
        ...t,
        allocations: t.allocations.filter((a) => a.classId !== id),
      }))
    );
    if (activeClassId === id) {
      setActiveClassId(remaining[0].id);
    }
  };

  const handleResetSampleData = () => {
    const fresh = createInitialClasses();
    const freshTeachers = createInitialTeachers();
    const freshAssignments = createInitialWeekendAssignments(fresh);
    const freshSubmissions = createInitialWeekendSubmissions(fresh, freshAssignments);
    setClasses(fresh);
    setTeachers(freshTeachers);
    setWeekendAssignments(freshAssignments);
    setWeekendSubmissions(freshSubmissions);
    setActiveClassId(fresh.find((c) => c.id === 'class-sss2')?.id ?? fresh[0].id);
    const map: Record<string, string> = {};
    fresh.forEach((c) => {
      map[c.id] = defaultStudentIdFor(c);
    });
    setSelectedStudentByClass(map);
    notify('Restored J.S.S 1 to S.S.S 3 classes, sample data, teacher allocations, and weekend assignments.');
  };

  const handleUpdateWeekendAssignment = useCallback(
    (
      classId: string,
      updater: (prev: WeekendAssignmentConfig) => WeekendAssignmentConfig
    ) => {
      const targetClass = classes.find((c) => c.id === classId);
      setWeekendAssignments((prev) => {
        const existing: WeekendAssignmentConfig = prev[classId] ?? {
          classId,
          title: `${targetClass?.name ?? 'Class'} Weekend Combined Objectives`,
          durationMinutes: 120,
          scheduleMode: 'auto',
          questions: [],
          updatedAt: new Date().toISOString(),
        };
        return { ...prev, [classId]: updater(existing) };
      });
    },
    [classes]
  );

  // Strip answer keys completely before sending assignments to Student Portal
  const studentSafeAssignments = useMemo(() => {
    const map: Record<string, StudentWeekendAssignmentConfig> = {};
    Object.entries(weekendAssignments).forEach(([cid, cfg]) => {
      map[cid] = {
        classId: cfg.classId,
        title: cfg.title,
        durationMinutes: cfg.durationMinutes,
        scheduleMode: cfg.scheduleMode,
        updatedAt: cfg.updatedAt,
        questions: cfg.questions.map(({ id, number, subjectName, prompt, options }) => ({
          id,
          number,
          subjectName,
          prompt,
          options,
        })),
      };
    });
    return map;
  }, [weekendAssignments]);

  const handleSubmitWeekendAttempt = useCallback(
    (payload: WeekendAttemptPayload): WeekendSubmission | null => {
      const config = weekendAssignments[payload.classId];
      if (!config) return null;

      let correctCount = 0;
      const breakdown: Record<string, { correct: number; total: number }> = {};

      config.questions.forEach((q) => {
        if (!breakdown[q.subjectName]) {
          breakdown[q.subjectName] = { correct: 0, total: 0 };
        }
        breakdown[q.subjectName].total += 1;
        if (payload.answers[q.id] === q.correctOption) {
          correctCount += 1;
          breakdown[q.subjectName].correct += 1;
        }
      });

      const total = config.questions.length;
      const pct = total > 0 ? Number(((correctCount / total) * 100).toFixed(1)) : 0;

      const submission: WeekendSubmission = {
        id: `sub-${Date.now()}`,
        classId: payload.classId,
        studentId: payload.studentId,
        studentName: payload.studentName,
        admissionNo: payload.admissionNo,
        answers: payload.answers,
        score: correctCount,
        totalQuestions: total,
        percentage: pct,
        timeSpentSeconds: payload.timeSpentSeconds,
        submittedAt: new Date().toISOString(),
        subjectBreakdown: breakdown,
      };

      setWeekendSubmissions((prev) => [...prev, submission]);
      if (payload.draftKey) {
        setWeekendDrafts((prev) => {
          if (!prev[payload.draftKey!]) return prev;
          const next = { ...prev };
          delete next[payload.draftKey!];
          return next;
        });
      }
      return submission;
    },
    [weekendAssignments]
  );

  const handleSaveWeekendDraft = useCallback((draft: WeekendDraftProgress) => {
    setWeekendDrafts((prev) => ({ ...prev, [draft.key]: draft }));
  }, []);

  const handleDeleteWeekendDraft = useCallback((draftKey: string) => {
    setWeekendDrafts((prev) => {
      if (!prev[draftKey]) return prev;
      const next = { ...prev };
      delete next[draftKey];
      return next;
    });
  }, []);

  const handleClearClassSubmissions = useCallback(
    (classId: string) => {
      setWeekendSubmissions((prev) => prev.filter((s) => s.classId !== classId));
      notify('Cleared leaderboard submissions for the selected class.');
    },
    [notify]
  );

  const enterStudentPortal = useCallback(
    (classId?: string, targetView: 'weekend' | 'results' = 'weekend') => {
      setPortalRole('student');
      setStudentView(targetView);
      if (classId) setActiveClassId(classId);
      setSidebarOpen(false);
    },
    []
  );

  // Teacher CRUD for Subject Allocation
  const handleAddTeacher = useCallback((name: string, accessCode: string) => {
    const id = `teacher-${Date.now()}`;
    const created: TeacherProfile = {
      id,
      name,
      accessCode,
      allocations: [],
    };
    setTeachers((prev) => [...prev, created]);
    return id;
  }, []);

  const handleUpdateTeacher = useCallback(
    (teacherId: string, updater: (prev: TeacherProfile) => TeacherProfile) => {
      setTeachers((prev) => prev.map((t) => (t.id === teacherId ? updater(t) : t)));
    },
    []
  );

  const handleDeleteTeacher = useCallback(
    (teacherId: string) => {
      setTeachers((prev) => prev.filter((t) => t.id !== teacherId));
      if (activeTeacherId === teacherId) {
        setActiveTeacherId(null);
      }
    },
    [activeTeacherId]
  );

  // Switch Role Handlers
  const enterAdminMode = useCallback(() => {
    if (portalRole === 'admin') {
      setAdminMenuOpen((v) => !v);
      return;
    }
    if (portalConfig.adminPin.trim()) {
      setAdminPinInput('');
      setAdminPinError('');
      setAdminPinPromptOpen(true);
      return;
    }
    setPortalRole('admin');
    setAdminMenuOpen(true);
    setSidebarOpen(false);
  }, [portalRole, portalConfig.adminPin]);

  const handleUnlockAdmin = (e: React.FormEvent) => {
    e.preventDefault();
    if (adminPinInput.trim() === portalConfig.adminPin.trim()) {
      setAdminPinPromptOpen(false);
      setAdminPinInput('');
      setAdminPinError('');
      setPortalRole('admin');
      setAdminMenuOpen(true);
      setSidebarOpen(false);
    } else {
      setAdminPinError('Incorrect Admin passcode.');
    }
  };

  const enterTeacherPortal = useCallback(
    (preselectedTeacherId?: string) => {
      setPortalRole('teacher');
      setSidebarOpen(false);
      if (preselectedTeacherId) {
        const targetTeacher = teachers.find((t) => t.id === preselectedTeacherId);
        setActiveTeacherId(preselectedTeacherId);
        setSelectedSubjectId('');
        if (targetTeacher) {
          const firstClass = classes.find(
            (cls) => getAllocatedSubjectIds(targetTeacher, cls).length > 0
          );
          if (firstClass) {
            setActiveClassId(firstClass.id);
            const firstSubIds = getAllocatedSubjectIds(targetTeacher, firstClass);
            if (firstSubIds[0]) setSelectedSubjectId(firstSubIds[0]);
          }
        }
      } else {
        setPendingTeacherId(activeTeacherId ?? teachers[0]?.id ?? '');
        setTeacherPinInput('');
        setTeacherPinError('');
      }
    },
    [teachers, classes, activeTeacherId, getAllocatedSubjectIds]
  );

  const handleTeacherSignIn = (teacher: TeacherProfile, pinAttempt?: string) => {
    if (teacher.accessCode && teacher.accessCode.trim() !== '') {
      if ((pinAttempt ?? '').trim() !== teacher.accessCode.trim()) {
        setTeacherPinError('Incorrect teacher PIN.');
        return;
      }
    }
    setTeacherPinError('');
    setTeacherPinInput('');
    setActiveTeacherId(teacher.id);
    const firstClass = classes.find(
      (cls) => getAllocatedSubjectIds(teacher, cls).length > 0
    );
    if (firstClass) {
      setActiveClassId(firstClass.id);
      const firstSubIds = getAllocatedSubjectIds(teacher, firstClass);
      setSelectedSubjectId(firstSubIds[0] ?? '');
    } else {
      setSelectedSubjectId('');
    }
  };

  const triggerPrint = useCallback((mode: 'single' | 'all') => {
    setPrintMode(mode);
    setTimeout(() => {
      window.print();
    }, 90);
  }, []);

  const handleQuickExport = async () => {
    setExporting(true);
    try {
      await exportClassToExcel(activeClass);
      notify(`Exported ${activeClass.name} Excel workbook with live formulas.`);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Could not export Excel workbook.',
        true
      );
    } finally {
      setExporting(false);
    }
  };

  const handleImportStudents = (students: Student[], matchedSubjects: number) => {
    updateActiveClass((prev) => ({ ...prev, students }));
    setSelectedStudentByClass((prev) => ({
      ...prev,
      [activeClass.id]: students[0]?.id ?? '',
    }));
    notify(
      `Imported ${students.length} students across ${matchedSubjects} subjects into ${activeClass.name}.`
    );
    setActiveView('broadsheet');
  };

  const viewLabels: Record<ActiveView, string> = {
    broadsheet: 'Broadsheet',
    scoresheet: 'Teacher Scoresheet',
    results: 'Result Cards',
    setup: 'Subjects & Setup',
    allocation: 'Subject Allocation',
    weekend: 'Weekend Assignment',
    excel: 'Excel & Formulas',
  };

  const adminNavItems: Array<{ id: ActiveView; label: string; icon: React.ReactNode }> = [
    { id: 'broadsheet', label: 'Broadsheet', icon: <Table2 className="w-4 h-4" /> },
    { id: 'scoresheet', label: 'Teacher Scoresheet', icon: <ClipboardEdit className="w-4 h-4" /> },
    { id: 'results', label: 'Result Cards', icon: <FileText className="w-4 h-4" /> },
    { id: 'setup', label: 'Subjects & Setup', icon: <Settings className="w-4 h-4" /> },
    { id: 'allocation', label: 'Subject Allocation', icon: <Users className="w-4 h-4" /> },
    { id: 'weekend', label: 'Weekend Assignment', icon: <ListChecks className="w-4 h-4" /> },
    { id: 'excel', label: 'Excel & Formulas', icon: <FileSpreadsheet className="w-4 h-4" /> },
  ];

  const studentsToPrint =
    portalRole === 'admin' && printMode === 'all'
      ? activeClass.students
      : activeClass.students.filter((s) => s.id === selectedStudentId);

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-64">
      {/* Brand */}
      <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200 shrink-0">
        <span className="text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap truncate">
          Star Diamond College
        </span>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden p-1 text-slate-500 hover:text-slate-900"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Role Switcher: Admin vs Teacher vs Student */}
      <div className="px-3 pt-3 pb-2 border-b border-slate-200 shrink-0">
        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-md">
          <button
            type="button"
            onClick={enterAdminMode}
            className={`flex items-center justify-center gap-1 py-1.5 px-1.5 text-[11px] font-semibold rounded transition-colors whitespace-nowrap ${
              portalRole === 'admin'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Admin
          </button>
          <button
            type="button"
            onClick={() => enterTeacherPortal()}
            className={`flex items-center justify-center gap-1 py-1.5 px-1.5 text-[11px] font-semibold rounded transition-colors whitespace-nowrap ${
              portalRole === 'teacher'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            Teacher
          </button>
          <button
            type="button"
            onClick={() => enterStudentPortal()}
            className={`flex items-center justify-center gap-1 py-1.5 px-1.5 text-[11px] font-semibold rounded transition-colors whitespace-nowrap ${
              portalRole === 'student'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5" />
            Student
          </button>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {portalRole === 'admin' ? (
          <div className="space-y-4">
            <div>
              <button
                type="button"
                onClick={() => setAdminMenuOpen((v) => !v)}
                className="w-full flex items-center justify-between px-3 mb-2 text-xs font-semibold text-slate-500 hover:text-slate-900"
              >
                <span className="uppercase tracking-wider">Admin</span>
                <span className="text-[11px] font-mono text-slate-400">
                  {adminMenuOpen ? '−' : '+'}
                </span>
              </button>

              {adminMenuOpen && (
                <nav aria-label="Admin workspace views" className="space-y-0.5">
                  {adminNavItems.map((item) => {
                    const active = activeView === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setActiveView(item.id);
                          setSidebarOpen(false);
                        }}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-slate-900 text-white'
                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                        }`}
                      >
                        {item.icon}
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </nav>
              )}
            </div>

            {/* Direct Sidebar Access to Student Portal */}
            <div className="pt-3 border-t border-slate-200 space-y-0.5">
              <div className="px-3 mb-1.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Student Portal
              </div>
              <button
                type="button"
                onClick={() => enterStudentPortal(undefined, 'weekend')}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors whitespace-nowrap"
              >
                <GraduationCap className="w-4 h-4" />
                <span>Weekend Assignment</span>
              </button>
              <button
                type="button"
                onClick={() => enterStudentPortal(undefined, 'results')}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors whitespace-nowrap"
              >
                <FileText className="w-4 h-4" />
                <span>Result Cards</span>
              </button>
            </div>
          </div>
        ) : portalRole === 'student' ? (
          <div className="space-y-3">
            <div className="px-3">
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Student Portal
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Fri 7:00 PM – Sun 12:00 PM
              </div>
            </div>
            <nav aria-label="Student workspace" className="space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  setStudentView('weekend');
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  studentView === 'weekend'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <ListChecks className="w-4 h-4" />
                <span>Weekend Assignment</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setStudentView('results');
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  studentView === 'results'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <FileText className="w-4 h-4" />
                <span>Result Cards</span>
              </button>
            </nav>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="px-3">
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Teacher Portal
              </div>
              {activeTeacher ? (
                <div className="mt-1 space-y-2">
                  <div className="text-xs font-semibold text-slate-900 truncate">
                    {activeTeacher.name}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTeacherId(null);
                      setPendingTeacherId(activeTeacher.id);
                      setTeacherPinInput('');
                      setTeacherPinError('');
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-900"
                  >
                    <LogOut className="w-3 h-3" />
                    Switch Teacher
                  </button>
                </div>
              ) : (
                <div className="mt-1 text-xs text-slate-500">
                  Select your profile to access allocated scoresheets.
                </div>
              )}
            </div>

            {activeTeacher && (
              <nav aria-label="Teacher workspace" className="space-y-0.5">
                <div className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md bg-slate-900 text-white whitespace-nowrap">
                  <ClipboardEdit className="w-4 h-4" />
                  <span>My Scoresheets</span>
                </div>
              </nav>
            )}
          </div>
        )}

        {/* Classes */}
        {(portalRole === 'admin' || portalRole === 'student' || activeTeacher) && (
          <div className="pt-4 border-t border-slate-200">
            <div className="flex items-center justify-between px-3 mb-2">
              <span className="text-xs font-semibold text-slate-500">
                {portalRole === 'teacher' ? 'My Allocated Classes' : 'Classes'}
              </span>
              {portalRole === 'admin' && (
                <button
                  type="button"
                  onClick={() => setCreatingClass((v) => !v)}
                  aria-label="Add new class"
                  className="p-0.5 text-slate-500 hover:text-slate-900 rounded"
                >
                  <Plus className="w-4 h-4" />
                </button>
              )}
            </div>

            {portalRole === 'admin' && creatingClass && (
              <form
                onSubmit={handleCreateClass}
                className="px-2 pb-3 mb-2 border-b border-slate-100 space-y-2"
              >
                <input
                  type="text"
                  autoFocus
                  value={newClassName}
                  onChange={(e) => {
                    const val = e.target.value;
                    setNewClassName(val);
                    const normalized = val.toLowerCase().replace(/[^a-z0-9]/g, '');
                    if (normalized.startsWith('jss') || normalized.startsWith('js')) {
                      setNewClassLevel('JSS');
                    } else if (normalized.startsWith('sss') || normalized.startsWith('ss')) {
                      setNewClassLevel('SS');
                    }
                  }}
                  placeholder="e.g. J.S.S 2 or S.S.S 1"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                />
                <div className="flex items-center gap-1.5">
                  <select
                    value={newClassLevel}
                    onChange={(e) => setNewClassLevel(e.target.value as SchoolLevel)}
                    className="flex-1 px-2 py-1.5 text-xs border border-slate-300 rounded-md bg-white focus:outline-none"
                  >
                    <option value="JSS">JSS</option>
                    <option value="SS">SS</option>
                  </select>
                  <button
                    type="submit"
                    className="px-2.5 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800"
                  >
                    Add
                  </button>
                </div>
              </form>
            )}

            {sidebarClasses.length === 0 ? (
              <div className="px-3 py-2 text-xs text-slate-400">
                No classes allocated yet.
              </div>
            ) : (
              <div className="space-y-0.5">
                {sidebarClasses.map((cls) => {
                  const isCurrent = cls.id === activeClass?.id;
                  const isEditing = portalRole === 'admin' && editingClassId === cls.id;
                  const countBadge =
                    portalRole === 'teacher' && activeTeacher
                      ? getAllocatedSubjectIds(activeTeacher, cls).length
                      : cls.students.length;

                  if (isEditing) {
                    return (
                      <form
                        key={cls.id}
                        onSubmit={(e) => {
                          e.preventDefault();
                          const nextName = editingClassName.trim();
                          if (nextName) {
                            handleRenameClass(cls.id, nextName);
                          }
                          setEditingClassId(null);
                        }}
                        className="flex items-center gap-1 px-2 py-1 bg-slate-100 rounded-md"
                      >
                        <input
                          type="text"
                          autoFocus
                          value={editingClassName}
                          onChange={(e) => setEditingClassName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') {
                              setEditingClassId(null);
                            }
                          }}
                          aria-label={`Rename ${cls.name}`}
                          className="flex-1 min-w-0 px-2 py-1 text-xs font-semibold text-slate-900 bg-white border border-slate-300 rounded focus:outline-none focus:border-slate-900"
                        />
                        <button
                          type="submit"
                          aria-label="Save class name"
                          className="p-1 text-emerald-700 hover:text-emerald-900 rounded"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingClassId(null)}
                          aria-label="Cancel class rename"
                          className="p-1 text-slate-400 hover:text-slate-700 rounded"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </form>
                    );
                  }

                  return (
                    <div
                      key={cls.id}
                      className={`group flex items-center justify-between rounded-md transition-colors ${
                        isCurrent
                          ? 'bg-slate-100 text-slate-900'
                          : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveClassId(cls.id);
                          if (portalRole === 'teacher' && activeTeacher) {
                            const subIds = getAllocatedSubjectIds(activeTeacher, cls);
                            setSelectedSubjectId(subIds[0] ?? '');
                          }
                          setSidebarOpen(false);
                        }}
                        onDoubleClick={() => {
                          if (portalRole === 'admin') {
                            setEditingClassId(cls.id);
                            setEditingClassName(cls.name);
                          }
                        }}
                        className="flex-1 min-w-0 text-left px-3 py-2 text-sm font-medium truncate flex items-center justify-between gap-2"
                      >
                        <span className="truncate">{cls.name}</span>
                        <span
                          title={
                            portalRole === 'teacher'
                              ? 'Allocated subjects'
                              : 'Students in class'
                          }
                          className="text-[11px] font-mono text-slate-400 tabular-nums shrink-0"
                        >
                          {countBadge}
                        </span>
                      </button>
                      {portalRole === 'admin' && (
                        <div
                          className={`flex items-center pr-1.5 transition-opacity shrink-0 ${
                            isCurrent
                              ? 'opacity-80 group-hover:opacity-100'
                              : 'opacity-40 group-hover:opacity-100 focus-within:opacity-100'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setEditingClassId(cls.id);
                              setEditingClassName(cls.name);
                            }}
                            title={`Rename ${cls.name}`}
                            aria-label={`Rename ${cls.name}`}
                            className="p-1 text-slate-400 hover:text-slate-900 rounded"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          {classes.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleDeleteClass(cls.id)}
                              title={`Delete ${cls.name}`}
                              aria-label={`Delete ${cls.name}`}
                              className="p-1 text-slate-400 hover:text-red-600 rounded"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Quiet class summary footer */}
      <div className="px-5 py-3.5 border-t border-slate-200 text-xs text-slate-500 space-y-1 shrink-0">
        {portalRole === 'teacher' && activeTeacher ? (
          <>
            <div className="font-medium text-slate-800 truncate">
              {activeTeacher.name}
            </div>
            <div>
              {teacherVisibleClasses.length} class
              {teacherVisibleClasses.length === 1 ? '' : 'es'} assigned
            </div>
          </>
        ) : (
          <>
            <div className="font-medium text-slate-800">
              {activeClass.metadata.term} Term · {activeClass.metadata.session}
            </div>
            <div>
              {activeClass.students.length} students ·{' '}
              {activeClass.subjects.filter((s) => s.active).length} subjects
            </div>
          </>
        )}
      </div>
    </div>
  );

  const selectedPendingTeacher = useMemo(
    () => teachers.find((t) => t.id === pendingTeacherId) ?? teachers[0] ?? null,
    [teachers, pendingTeacherId]
  );

  return (
    <>
      <div className="no-print flex h-screen w-screen overflow-hidden bg-slate-50">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block shrink-0">{sidebarContent}</aside>

        {/* Mobile Sidebar Drawer */}
        {sidebarOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex bg-slate-900/30">
            <div className="shrink-0">{sidebarContent}</div>
            <button
              type="button"
              aria-label="Dismiss navigation overlay"
              onClick={() => setSidebarOpen(false)}
              className="flex-1"
            />
          </div>
        )}

        {/* Main Workspace */}
        <div className="flex-1 flex flex-col min-w-0 h-full">
          {/* Top Bar */}
          <header className="h-14 px-4 sm:px-6 bg-white border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open navigation"
                className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 rounded-md hover:bg-slate-100"
              >
                <Menu className="w-5 h-5" />
              </button>
              <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
                <span className="font-semibold text-slate-900 whitespace-nowrap truncate">
                  {portalRole === 'teacher'
                    ? activeTeacher
                      ? activeClass?.name ?? 'Teacher Portal'
                      : 'Teacher Portal'
                    : portalRole === 'student'
                      ? activeClass.name
                      : activeClass.name}
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  /
                </span>
                <span className="text-slate-600 whitespace-nowrap truncate">
                  {portalRole === 'teacher'
                    ? activeTeacher
                      ? `${activeTeacher.name} · Scoresheet`
                      : 'Sign In'
                    : portalRole === 'student'
                      ? studentView === 'results'
                        ? 'Student Portal · Result Cards'
                        : 'Student Portal · Weekend Assignment'
                      : `Admin · ${viewLabels[activeView]}`}
                </span>
              </nav>
            </div>

            {portalRole === 'admin' ? (
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setSamplesModalOpen(true)}
                  title="View uploaded broadsheet and result sheet samples"
                  className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  <Eye className="w-3.5 h-3.5 text-slate-500" />
                  Original Samples
                </button>
                <button
                  type="button"
                  onClick={() => triggerPrint('single')}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print Result
                </button>
                <button
                  type="button"
                  disabled={exporting}
                  onClick={handleQuickExport}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  {exporting ? 'Exporting...' : 'Export Excel'}
                </button>
              </div>
            ) : portalRole === 'teacher' ? (
              <div className="flex items-center gap-2 shrink-0">
                {activeTeacher && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTeacherId(null);
                      setPendingTeacherId(activeTeacher.id);
                      setTeacherPinInput('');
                      setTeacherPinError('');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Switch Teacher
                  </button>
                )}
              </div>
            ) : null}
          </header>

          {/* Active Viewport */}
          <main className="flex-1 min-h-0 overflow-hidden">
            {portalRole === 'student' ? (
              studentView === 'results' ? (
                <ResultsView
                  readOnly
                  schoolClass={activeClass}
                  computed={computed}
                  selectedStudentId={selectedStudentId}
                  onSelectStudent={(id) =>
                    setSelectedStudentByClass((prev) => ({ ...prev, [activeClass.id]: id }))
                  }
                  onUpdateStudent={() => {}}
                  onPrintSingle={() => triggerPrint('single')}
                  onPrintAll={() => {}}
                />
              ) : (
                <StudentPortalView
                  classes={classes}
                  selectedClassId={activeClass.id}
                  onSelectClassId={(id) => setActiveClassId(id)}
                  assignments={studentSafeAssignments}
                  drafts={weekendDrafts}
                  submissions={weekendSubmissions}
                  onSaveDraft={handleSaveWeekendDraft}
                  onDeleteDraft={handleDeleteWeekendDraft}
                  onSubmitAttempt={handleSubmitWeekendAttempt}
                  onNotify={notify}
                />
              )
            ) : portalRole === 'admin' ? (
              <>
                {activeView === 'broadsheet' && (
                  <BroadsheetView
                    schoolClass={activeClass}
                    computed={computed}
                    onUpdateScore={handleUpdateScore}
                    onAddStudent={handleAddStudent}
                    onRenameStudent={handleRenameStudent}
                    onDeleteStudent={handleDeleteStudent}
                    onOpenStudentResult={handleOpenStudentResult}
                    onOpenSubjectScoresheet={(subId) => {
                      setSelectedSubjectId(subId);
                      setActiveView('scoresheet');
                    }}
                  />
                )}
                {activeView === 'scoresheet' && (
                  <ScoresheetView
                    schoolClass={activeClass}
                    computed={computed}
                    selectedSubjectId={
                      selectedSubjectId ||
                      activeClass.subjects.find((s) => s.active)?.id ||
                      activeClass.subjects[0]?.id ||
                      ''
                    }
                    onSelectSubject={(id) => setSelectedSubjectId(id)}
                    onUpdateScore={handleUpdateScore}
                    onRenameStudent={handleRenameStudent}
                    onAddStudent={handleAddStudent}
                    onDeleteStudent={handleDeleteStudent}
                    onOpenStudentResult={handleOpenStudentResult}
                    onNotify={notify}
                  />
                )}
                {activeView === 'results' && (
                  <ResultsView
                    schoolClass={activeClass}
                    computed={computed}
                    selectedStudentId={selectedStudentId}
                    onSelectStudent={(id) =>
                      setSelectedStudentByClass((prev) => ({ ...prev, [activeClass.id]: id }))
                    }
                    onUpdateStudent={handleUpdateStudent}
                    onPrintSingle={() => triggerPrint('single')}
                    onPrintAll={() => triggerPrint('all')}
                  />
                )}
                {activeView === 'setup' && (
                  <SetupView
                    classes={classes}
                    schoolClass={activeClass}
                    onUpdateClass={updateActiveClass}
                    onRenameClass={handleRenameClass}
                    onApplyUniformClassNames={handleApplyUniformClassNames}
                    onResetSampleData={handleResetSampleData}
                  />
                )}
                {activeView === 'allocation' && (
                  <AllocationView
                    classes={classes}
                    teachers={teachers}
                    portalConfig={portalConfig}
                    onAddTeacher={handleAddTeacher}
                    onUpdateTeacher={handleUpdateTeacher}
                    onDeleteTeacher={handleDeleteTeacher}
                    onUpdatePortalConfig={setPortalConfig}
                    onPreviewAsTeacher={(teacherId) => enterTeacherPortal(teacherId)}
                  />
                )}
                {activeView === 'weekend' && (
                  <WeekendAdminView
                    classes={classes}
                    selectedClassId={activeClass.id}
                    onSelectClassId={(id) => setActiveClassId(id)}
                    assignments={weekendAssignments}
                    submissions={weekendSubmissions}
                    onUpdateAssignment={handleUpdateWeekendAssignment}
                    onClearClassSubmissions={handleClearClassSubmissions}
                    onOpenStudentPortal={(classId) => enterStudentPortal(classId)}
                    onNotify={notify}
                  />
                )}
                {activeView === 'excel' && (
                  <ExcelView
                    schoolClass={activeClass}
                    onImportStudents={handleImportStudents}
                    onNotify={notify}
                  />
                )}
              </>
            ) : !activeTeacher ? (
              /* Teacher Sign-In / Profile Selector Screen */
              <div className="h-full overflow-y-auto p-6 flex items-center justify-center">
                <div className="max-w-lg w-full bg-white border border-slate-200 rounded-lg p-6 space-y-5 shadow-xs">
                  <div>
                    <h1 className="text-base font-semibold text-slate-900">
                      Teacher Scoresheet Sign-In
                    </h1>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      Select your teacher profile to open only the classes and subjects allocated to you.
                    </p>
                  </div>

                  {teachers.length === 0 ? (
                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-600">
                      No teachers have been configured yet. Switch to <strong>Admin → Subject Allocation</strong> to add teachers and assign subjects.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="space-y-1.5">
                        {teachers.map((teacher) => {
                          const isChosen =
                            (selectedPendingTeacher?.id ?? '') === teacher.id;
                          const assignedText = classes
                            .map((cls) => {
                              const ids = getAllocatedSubjectIds(teacher, cls);
                              if (ids.length === 0) return null;
                              const names = cls.subjects
                                .filter((s) => ids.includes(s.id))
                                .map((s) => s.shortName || s.name);
                              return `${cls.name}: ${names.join(', ')}`;
                            })
                            .filter(Boolean)
                            .join(' · ');

                          return (
                            <button
                              key={teacher.id}
                              type="button"
                              onClick={() => {
                                setPendingTeacherId(teacher.id);
                                setTeacherPinInput('');
                                setTeacherPinError('');
                              }}
                              className={`w-full text-left p-3.5 rounded-md border transition-colors ${
                                isChosen
                                  ? 'border-slate-900 bg-slate-900/5'
                                  : 'border-slate-200 hover:bg-slate-50'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-semibold text-slate-900">
                                  {teacher.name}
                                </span>
                                {teacher.accessCode ? (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-500">
                                    <Lock className="w-3 h-3" />
                                    PIN required
                                  </span>
                                ) : (
                                  <span className="text-[11px] text-slate-400">
                                    Open access
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-slate-500 mt-1 truncate">
                                {assignedText || 'No subjects allocated yet'}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {selectedPendingTeacher && (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            handleTeacherSignIn(selectedPendingTeacher, teacherPinInput);
                          }}
                          className="pt-3 border-t border-slate-100 space-y-3"
                        >
                          {selectedPendingTeacher.accessCode ? (
                            <div>
                              <label className="block text-xs font-medium text-slate-700 mb-1">
                                Enter PIN for {selectedPendingTeacher.name}
                              </label>
                              <div className="relative">
                                <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                  type="password"
                                  autoFocus
                                  value={teacherPinInput}
                                  onChange={(e) => {
                                    setTeacherPinInput(e.target.value);
                                    setTeacherPinError('');
                                  }}
                                  placeholder="Enter teacher PIN"
                                  className="w-full pl-9 pr-3 py-2 text-xs font-mono border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                                />
                              </div>
                              {teacherPinError && (
                                <p className="text-xs text-red-600 mt-1">
                                  {teacherPinError}
                                </p>
                              )}
                            </div>
                          ) : null}

                          <button
                            type="submit"
                            className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors"
                          >
                            Open {selectedPendingTeacher.name}&apos;s Scoresheets
                          </button>
                        </form>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ) : teacherVisibleClasses.length === 0 ? (
              <div className="h-full flex items-center justify-center p-6">
                <div className="max-w-md w-full bg-white border border-slate-200 rounded-lg p-8 text-center space-y-3">
                  <h2 className="text-sm font-semibold text-slate-900">
                    No Subjects Allocated to {activeTeacher.name}
                  </h2>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Ask the Admin to assign classes and subjects under Admin → Subject Allocation. You will then see only those subject scoresheets here.
                  </p>
                </div>
              </div>
            ) : (
              <ScoresheetView
                schoolClass={activeClass}
                computed={computed}
                selectedSubjectId={
                  teacherAllowedSubjectIds &&
                  teacherAllowedSubjectIds.includes(selectedSubjectId)
                    ? selectedSubjectId
                    : teacherAllowedSubjectIds?.[0] ?? ''
                }
                onSelectSubject={(id) => {
                  if (
                    teacherAllowedSubjectIds &&
                    !teacherAllowedSubjectIds.includes(id)
                  ) {
                    return;
                  }
                  setSelectedSubjectId(id);
                }}
                onUpdateScore={handleUpdateScore}
                onRenameStudent={handleRenameStudent}
                onAddStudent={handleAddStudent}
                onDeleteStudent={handleDeleteStudent}
                onNotify={notify}
                allowedSubjectIds={teacherAllowedSubjectIds}
                teacherName={activeTeacher.name}
                canOpenResults={false}
              />
            )}
          </main>
        </div>

        {/* Admin Passcode Unlock Modal */}
        {adminPinPromptOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <form
              onSubmit={handleUnlockAdmin}
              className="bg-white rounded-lg border border-slate-200 shadow-xl max-w-sm w-full p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Lock className="w-4 h-4 text-slate-600" />
                  Unlock Admin Workspace
                </div>
                <button
                  type="button"
                  onClick={() => setAdminPinPromptOpen(false)}
                  aria-label="Close Admin passcode dialog"
                  className="p-1 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-slate-500">
                Enter the Admin passcode to access Broadsheet, Result Cards, Setup, Subject Allocation, and Excel tools.
              </p>
              <div>
                <input
                  type="password"
                  autoFocus
                  value={adminPinInput}
                  onChange={(e) => {
                    setAdminPinInput(e.target.value);
                    setAdminPinError('');
                  }}
                  placeholder="Admin passcode"
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                />
                {adminPinError && (
                  <p className="text-xs text-red-600 mt-1">{adminPinError}</p>
                )}
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAdminPinPromptOpen(false)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800"
                >
                  Unlock Admin
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Toast Notification */}
        {toast && (
          <div
            role="status"
            className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-md text-xs font-medium shadow-md border ${
              toast.isError
                ? 'bg-red-50 border-red-200 text-red-700'
                : 'bg-slate-900 border-slate-800 text-white'
            }`}
          >
            {toast.message}
          </div>
        )}

        {/* Original Samples Modal */}
        <SampleReferencesModal
          isOpen={samplesModalOpen}
          onClose={() => setSamplesModalOpen(false)}
        />
      </div>

      {/* Print-Only Exact A4 Output */}
      {(portalRole === 'admin' || (portalRole === 'student' && studentView === 'results')) && (
        <div className="hidden print-only">
          {studentsToPrint.map((student) => (
            <div key={student.id} className="report-page-break">
              {activeClass.level === 'JSS' ? (
                <JSSReportCard
                  schoolClass={activeClass}
                  student={student}
                  computed={computed}
                />
              ) : (
                <SSReportCard
                  schoolClass={activeClass}
                  student={student}
                  computed={computed}
                />
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

export default App;
