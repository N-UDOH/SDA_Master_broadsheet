import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  Download,
  Lock,
  Play,
  RotateCcw,
  Save,
  Send,
  Trophy,
} from 'lucide-react';
import type {
  OptionLetter,
  SchoolClass,
  StudentWeekendAssignmentConfig,
  WeekendAttemptPayload,
  WeekendDraftProgress,
  WeekendSubmission,
} from '../types/school';
import {
  exportLeaderboardToExcel,
  formatDuration,
  getWeekendWindowStatus,
  sortLeaderboard,
} from '../utils/weekendAssignment';

interface StudentPortalViewProps {
  classes: SchoolClass[];
  selectedClassId: string;
  onSelectClassId: (classId: string) => void;
  assignments: Record<string, StudentWeekendAssignmentConfig>;
  drafts: Record<string, WeekendDraftProgress>;
  submissions: WeekendSubmission[];
  onSaveDraft: (draft: WeekendDraftProgress) => void;
  onDeleteDraft: (draftKey: string) => void;
  onSubmitAttempt: (payload: WeekendAttemptPayload) => WeekendSubmission | null;
  onNotify: (message: string, isError?: boolean) => void;
}

function buildDraftKey(
  classId: string,
  studentId: string,
  customName: string,
  customAdmNo: string
): string {
  const cleanCustom = customName.trim().toUpperCase();
  if (cleanCustom) {
    return `${classId}::custom::${cleanCustom}::${customAdmNo.trim()}`;
  }
  return `${classId}::${studentId}`;
}

export const StudentPortalView: React.FC<StudentPortalViewProps> = ({
  classes,
  selectedClassId,
  onSelectClassId,
  assignments,
  drafts,
  submissions,
  onSaveDraft,
  onDeleteDraft,
  onSubmitAttempt,
  onNotify,
}) => {
  const [portalTab, setPortalTab] = useState<'assignment' | 'leaderboard'>('assignment');
  const [stage, setStage] = useState<'lobby' | 'exam' | 'result'>('lobby');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [customName, setCustomName] = useState('');
  const [customAdmNo, setCustomAdmNo] = useState('');
  const [answers, setAnswers] = useState<Record<string, OptionLetter>>({});
  const [secondsUntilClose, setSecondsUntilClose] = useState<number | null>(null);
  const [priorElapsedSeconds, setPriorElapsedSeconds] = useState<number>(0);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [startedAtMs, setStartedAtMs] = useState<number>(0);
  const [page, setPage] = useState(0);
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [lastSubmission, setLastSubmission] = useState<WeekendSubmission | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [downloading, setDownloading] = useState(false);

  const submittedRef = useRef(false);
  const lastCopyWarnRef = useRef(0);

  const notifyCopyBlocked = useCallback(() => {
    const t = Date.now();
    if (t - lastCopyWarnRef.current > 2000) {
      lastCopyWarnRef.current = t;
      onNotify('Questions are locked and cannot be copied.', true);
    }
  }, [onNotify]);

  const currentClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) ?? classes[0],
    [classes, selectedClassId]
  );

  // Keep selectedStudentId valid when class changes
  useEffect(() => {
    if (
      currentClass.students.length > 0 &&
      !currentClass.students.some((s) => s.id === selectedStudentId)
    ) {
      setSelectedStudentId(currentClass.students[0].id);
    }
  }, [currentClass, selectedStudentId]);

  const currentAssignment = useMemo(
    () => assignments[currentClass.id],
    [assignments, currentClass.id]
  );

  const questions = currentAssignment?.questions ?? [];

  const windowStatus = useMemo(
    () => getWeekendWindowStatus(now, currentAssignment?.scheduleMode ?? 'auto'),
    [now, currentAssignment?.scheduleMode]
  );

  useEffect(() => {
    const clock = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(clock);
  }, []);

  // Global copy/selection/shortcut/context-menu lock while student is taking the exam
  useEffect(() => {
    if (stage !== 'exam') return;

    const clearSel = () => {
      try {
        window.getSelection()?.removeAllRanges();
      } catch {
        // Ignore browser selection errors
      }
    };

    const handlePreventCopy = (e: Event) => {
      e.preventDefault();
      clearSel();
      notifyCopyBlocked();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (
        ((e.ctrlKey || e.metaKey) &&
          ['c', 'x', 'a', 'u', 'p', 's'].includes(key)) ||
        e.key === 'F12' ||
        e.key === 'PrintScreen'
      ) {
        e.preventDefault();
        clearSel();
        notifyCopyBlocked();
      }
    };

    document.addEventListener('copy', handlePreventCopy);
    document.addEventListener('cut', handlePreventCopy);
    document.addEventListener('contextmenu', handlePreventCopy);
    document.addEventListener('selectstart', handlePreventCopy);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('copy', handlePreventCopy);
      document.removeEventListener('cut', handlePreventCopy);
      document.removeEventListener('contextmenu', handlePreventCopy);
      document.removeEventListener('selectstart', handlePreventCopy);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [stage, notifyCopyBlocked]);

  const currentDraftKey = useMemo(
    () => buildDraftKey(currentClass.id, selectedStudentId, customName, customAdmNo),
    [currentClass.id, selectedStudentId, customName, customAdmNo]
  );

  const activeDraft = drafts[currentDraftKey];

  const getDraftSnapshot = useCallback((): WeekendDraftProgress | null => {
    if (!startedAtMs) return null;
    const selectedStudent = currentClass.students.find(
      (s) => s.id === selectedStudentId
    );
    const studentName = (
      customName.trim() ||
      selectedStudent?.name ||
      'STUDENT'
    ).toUpperCase();
    const admissionNo =
      customAdmNo.trim() || selectedStudent?.admissionNo || '—';
    const sessionSec = Math.max(0, Math.floor((Date.now() - startedAtMs) / 1000));

    return {
      key: currentDraftKey,
      classId: currentClass.id,
      studentId: selectedStudent?.id ?? `custom-${currentDraftKey}`,
      studentName,
      admissionNo,
      answers,
      lastPage: page,
      accumulatedSeconds: priorElapsedSeconds + sessionSec,
      updatedAt: new Date().toISOString(),
    };
  }, [
    startedAtMs,
    currentClass,
    selectedStudentId,
    customName,
    customAdmNo,
    currentDraftKey,
    answers,
    page,
    priorElapsedSeconds,
  ]);

  // Continuously auto-save answers and page while taking the exam
  useEffect(() => {
    if (stage !== 'exam' || submittedRef.current) return;
    if (Object.keys(answers).length === 0 && page === 0 && priorElapsedSeconds === 0) {
      return;
    }
    const snap = getDraftSnapshot();
    if (snap) {
      onSaveDraft(snap);
    }
  }, [stage, answers, page, priorElapsedSeconds, getDraftSnapshot, onSaveDraft]);

  // Flush current timer & progress if user closes or refreshes tab mid-exam
  useEffect(() => {
    if (stage !== 'exam') return;
    const handleBeforeUnload = () => {
      if (submittedRef.current) return;
      const snap = getDraftSnapshot();
      if (snap) {
        onSaveDraft(snap);
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [stage, getDraftSnapshot, onSaveDraft]);

  const finalizeAndSubmit = useCallback(
    (autoReason?: string) => {
      if (submittedRef.current || !currentAssignment) return;
      submittedRef.current = true;

      const selectedStudent = currentClass.students.find(
        (s) => s.id === selectedStudentId
      );
      const studentName = (
        customName.trim() ||
        selectedStudent?.name ||
        'STUDENT'
      ).toUpperCase();
      const admissionNo =
        customAdmNo.trim() || selectedStudent?.admissionNo || '—';

      const totalElapsed =
        priorElapsedSeconds +
        Math.max(1, Math.round((Date.now() - startedAtMs) / 1000));

      const graded = onSubmitAttempt({
        classId: currentClass.id,
        studentId: selectedStudent?.id ?? `custom-${Date.now()}`,
        studentName,
        admissionNo,
        draftKey: currentDraftKey,
        answers,
        timeSpentSeconds: totalElapsed,
      });

      if (!graded) return;

      setLastSubmission(graded);
      setStage('result');

      if (autoReason) {
        onNotify(
          `${autoReason} Your score: ${graded.score} / ${graded.totalQuestions} (${graded.percentage}%).`
        );
      } else {
        onNotify(
          `Submitted! Immediate score: ${graded.score} / ${graded.totalQuestions} (${graded.percentage}%).`
        );
      }
    },
    [
      currentAssignment,
      currentClass,
      selectedStudentId,
      customName,
      customAdmNo,
      currentDraftKey,
      priorElapsedSeconds,
      answers,
      startedAtMs,
      onSubmitAttempt,
      onNotify,
    ]
  );

  // Live 1-second timer + automatic Sunday 12:00 PM cutoff check
  useEffect(() => {
    if (stage !== 'exam') return;
    const interval = setInterval(() => {
      const currentNow = new Date();
      const status = getWeekendWindowStatus(
        currentNow,
        currentAssignment?.scheduleMode ?? 'auto'
      );
      if (!status.isOpen) {
        finalizeAndSubmit('Test Closed at Sunday 12:00 PM.');
        return;
      }
      setElapsedSeconds(
        priorElapsedSeconds +
          Math.max(0, Math.floor((Date.now() - startedAtMs) / 1000))
      );
      if (status.closingTimeMs !== null) {
        const remaining = Math.max(
          0,
          Math.floor((status.closingTimeMs - Date.now()) / 1000)
        );
        setSecondsUntilClose(remaining);
        if (remaining <= 0) {
          finalizeAndSubmit('Test Closed at Sunday 12:00 PM.');
        }
      } else {
        setSecondsUntilClose(null);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [
    stage,
    currentAssignment?.scheduleMode,
    priorElapsedSeconds,
    startedAtMs,
    finalizeAndSubmit,
  ]);

  const classLeaderboard = useMemo(
    () => sortLeaderboard(submissions.filter((s) => s.classId === currentClass.id)),
    [submissions, currentClass.id]
  );

  const subjectList = useMemo(() => {
    const counts: Record<string, number> = {};
    questions.forEach((q) => {
      counts[q.subjectName] = (counts[q.subjectName] || 0) + 1;
    });
    return Object.entries(counts);
  }, [questions]);

  const filteredQuestions = useMemo(() => {
    if (subjectFilter === 'all') return questions;
    return questions.filter((q) => q.subjectName === subjectFilter);
  }, [questions, subjectFilter]);

  const pageSize = 20;
  const totalPages = Math.max(1, Math.ceil(filteredQuestions.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const pagedQuestions = filteredQuestions.slice(
    safePage * pageSize,
    (safePage + 1) * pageSize
  );

  const answeredCount = useMemo(
    () => questions.filter((q) => Boolean(answers[q.id])).length,
    [questions, answers]
  );

  const draftAnsweredCount = useMemo(() => {
    if (!activeDraft) return 0;
    return questions.filter((q) => Boolean(activeDraft.answers[q.id])).length;
  }, [activeDraft, questions]);

  const handleSaveAndContinueLater = () => {
    const snap = getDraftSnapshot();
    if (snap) {
      onSaveDraft(snap);
    }
    setStage('lobby');
    onNotify(
      `Progress saved (${answeredCount} / ${questions.length} answered). You can continue anytime before Sunday 12:00 PM.`
    );
  };

  const handleStartExam = (resumeSaved: boolean) => {
    const latestStatus = getWeekendWindowStatus(
      new Date(),
      currentAssignment?.scheduleMode ?? 'auto'
    );
    if (!latestStatus.isOpen) {
      onNotify(`${latestStatus.statusLabel}. ${latestStatus.detailText}`, true);
      return;
    }
    if (questions.length === 0) {
      onNotify(`No weekend assignment questions uploaded yet for ${currentClass.name}.`, true);
      return;
    }

    submittedRef.current = false;
    setSubjectFilter('all');

    if (resumeSaved && activeDraft) {
      const maxPages = Math.max(1, Math.ceil(questions.length / pageSize));
      setAnswers({ ...activeDraft.answers });
      setPage(Math.min(activeDraft.lastPage || 0, maxPages - 1));
      setPriorElapsedSeconds(activeDraft.accumulatedSeconds || 0);
      setElapsedSeconds(activeDraft.accumulatedSeconds || 0);
    } else {
      if (activeDraft) {
        onDeleteDraft(currentDraftKey);
      }
      setAnswers({});
      setPage(0);
      setPriorElapsedSeconds(0);
      setElapsedSeconds(0);
    }

    setSecondsUntilClose(
      latestStatus.closingTimeMs !== null
        ? Math.max(0, Math.floor((latestStatus.closingTimeMs - Date.now()) / 1000))
        : null
    );
    setStartedAtMs(Date.now());
    setStage('exam');
  };

  const handleDownloadLeaderboard = async () => {
    if (classLeaderboard.length === 0) return;
    setDownloading(true);
    try {
      await exportLeaderboardToExcel(currentClass, classLeaderboard);
      onNotify(`Downloaded ${currentClass.name} Weekend Leaderboard (.xlsx).`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to export leaderboard.',
        true
      );
    } finally {
      setDownloading(false);
    }
  };

  // Exam Mode Layout (Copy-Protected & Read-Only)
  if (stage === 'exam') {
    return (
      <div
        className="exam-protected no-print select-none flex flex-col h-full min-h-0 bg-slate-50"
        onCopy={(e) => {
          e.preventDefault();
          notifyCopyBlocked();
        }}
        onCut={(e) => {
          e.preventDefault();
          notifyCopyBlocked();
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          notifyCopyBlocked();
        }}
        onDragStart={(e) => e.preventDefault()}
      >
        {/* Sticky Exam Header */}
        <div className="bg-white border-b border-slate-200 px-6 py-3 flex flex-wrap items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-slate-900 truncate">
              {currentAssignment?.title || `${currentClass.name} Weekend Assignment`}
            </div>
            <div className="text-xs text-slate-500">
              {currentClass.name} · Answered{' '}
              <strong className="font-mono text-slate-900 tabular-nums">
                {answeredCount} / {questions.length}
              </strong>{' '}
              · Auto-Saved · Copy-Protected
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md border font-mono text-xs font-bold tabular-nums ${
                secondsUntilClose !== null && secondsUntilClose <= 600
                  ? 'bg-red-50 border-red-300 text-red-600'
                  : 'bg-slate-100 border-slate-200 text-slate-900'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              {secondsUntilClose !== null
                ? `Closes in ${formatDuration(secondsUntilClose)}`
                : `Elapsed ${formatDuration(elapsedSeconds)}`}
            </div>
            <button
              type="button"
              onClick={handleSaveAndContinueLater}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              Save &amp; Continue Later
            </button>
            <button
              type="button"
              onClick={() => finalizeAndSubmit()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              Submit Assignment
            </button>
          </div>
        </div>

        {/* Subject Filter Strip */}
        <div className="bg-white border-b border-slate-200 px-6 py-2 flex items-center gap-1.5 overflow-x-auto shrink-0">
          <button
            type="button"
            onClick={() => {
              setSubjectFilter('all');
              setPage(0);
            }}
            className={`px-3 py-1 text-xs font-medium rounded border whitespace-nowrap ${
              subjectFilter === 'all'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            All Subjects ({questions.length})
          </button>
          {subjectList.map(([subj, count]) => (
            <button
              key={subj}
              type="button"
              onClick={() => {
                setSubjectFilter(subj);
                setPage(0);
              }}
              className={`px-3 py-1 text-xs font-medium rounded border whitespace-nowrap ${
                subjectFilter === subj
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {subj} ({count})
            </button>
          ))}
        </div>

        {/* Questions Canvas + Navigator */}
        <div className="flex-1 min-h-0 overflow-y-auto p-6">
          <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Questions List (No Answers Shown!) */}
            <div className="lg:col-span-8 space-y-4">
              {pagedQuestions.map((q) => {
                const chosen = answers[q.id];
                return (
                  <div
                    key={q.id}
                    className="bg-white border border-slate-200 rounded-lg p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-bold text-slate-900">
                        Question {q.number}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500 uppercase">
                        {q.subjectName}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-900 leading-relaxed">
                      {q.prompt}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      {(['A', 'B', 'C', 'D'] as const).map((opt) => {
                        const isSelected = chosen === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() =>
                              setAnswers((prev) => ({ ...prev, [q.id]: opt }))
                            }
                            className={`text-left px-3.5 py-2.5 rounded-md border text-xs transition-colors flex items-start gap-2 ${
                              isSelected
                                ? 'bg-slate-900 text-white border-slate-900 font-medium'
                                : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            <span
                              className={`font-mono font-bold shrink-0 ${
                                isSelected ? 'text-white' : 'text-slate-500'
                              }`}
                            >
                              {opt}.
                            </span>
                            <span>{q.options[opt]}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {/* Pagination Controls */}
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  disabled={safePage === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="px-4 py-2 text-xs font-medium bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-40"
                >
                  Previous Page
                </button>
                <span className="text-xs font-mono text-slate-600 tabular-nums">
                  Page {safePage + 1} of {totalPages}
                </span>
                {safePage < totalPages - 1 ? (
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                    className="px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800"
                  >
                    Next Page
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => finalizeAndSubmit()}
                    className="px-4 py-2 text-xs font-semibold bg-emerald-700 text-white rounded-md hover:bg-emerald-800"
                  >
                    Finish &amp; Submit
                  </button>
                )}
              </div>
            </div>

            {/* Right Sidebar Palette (1..N) */}
            <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-4 space-y-3 lg:sticky lg:top-0">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-900">
                  Question Navigator
                </span>
                <span className="font-mono text-slate-500 tabular-nums">
                  {answeredCount}/{questions.length}
                </span>
              </div>
              <div className="grid grid-cols-10 gap-1 max-h-80 overflow-y-auto pr-1">
                {filteredQuestions.map((q, idx) => {
                  const isAnswered = Boolean(answers[q.id]);
                  const isCurrentPage =
                    idx >= safePage * pageSize && idx < (safePage + 1) * pageSize;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setPage(Math.floor(idx / pageSize))}
                      className={`h-7 text-[10px] font-mono rounded border tabular-nums transition-colors ${
                        isAnswered
                          ? 'bg-slate-900 text-white border-slate-900 font-bold'
                          : isCurrentPage
                            ? 'bg-amber-50 text-slate-900 border-slate-400 font-semibold'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {q.number}
                    </button>
                  );
                })}
              </div>
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                <span>Dark = Answered</span>
                <span>White = Unanswered</span>
              </div>
            </aside>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto bg-slate-50">
      <div className="max-w-5xl mx-auto px-6 py-8 space-y-6">
        {/* Top Portal Header + Class Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-lg font-semibold text-slate-900">
              Student Weekend Assignment Portal
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Select your class ({currentClass.name}), take the timed 200-objective assignment, and receive your score immediately.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-md">
            <button
              type="button"
              onClick={() => setPortalTab('assignment')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded transition-colors ${
                portalTab === 'assignment'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Weekend Exam
            </button>
            <button
              type="button"
              onClick={() => setPortalTab('leaderboard')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded transition-colors ${
                portalTab === 'leaderboard'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              Leaderboard
            </button>
          </div>
        </div>

        {/* Class Tabs (JSS 1 to SSS 3) */}
        <div className="flex flex-wrap items-center gap-1.5">
          {classes.map((cls) => {
            const isActive = cls.id === currentClass.id;
            return (
              <button
                key={cls.id}
                type="button"
                onClick={() => {
                  onSelectClassId(cls.id);
                  setStage('lobby');
                }}
                className={`px-3.5 py-2 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {cls.name}
              </button>
            );
          })}
        </div>

        {portalTab === 'leaderboard' ? (
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  {currentClass.name} Weekend Leaderboard (Highest to Lowest)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Ranked by highest score and fastest completion time.
                </p>
              </div>
              <button
                type="button"
                disabled={downloading || classLeaderboard.length === 0}
                onClick={handleDownloadLeaderboard}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                {downloading ? 'Downloading...' : 'Download Leaderboard (.xlsx)'}
              </button>
            </div>
            {classLeaderboard.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                No scores recorded yet for {currentClass.name}.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-left">
                      <th className="py-2.5 px-4 w-16 text-center font-semibold">Rank</th>
                      <th className="py-2.5 px-4 font-semibold">Student Name</th>
                      <th className="py-2.5 px-4 font-semibold">Admission No</th>
                      <th className="py-2.5 px-4 text-center font-semibold">Score</th>
                      <th className="py-2.5 px-4 text-center font-semibold">Percentage</th>
                      <th className="py-2.5 px-4 text-center font-semibold">Time Spent</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {classLeaderboard.map((sub, idx) => (
                      <tr key={sub.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-4 text-center font-mono font-bold text-slate-900 tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-4 font-semibold text-slate-900">
                          {sub.studentName}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-slate-600">
                          {sub.admissionNo || '—'}
                        </td>
                        <td
                          className={`py-2.5 px-4 text-center font-mono font-bold tabular-nums ${
                            sub.percentage < 50 ? 'text-red-600' : 'text-slate-900'
                          }`}
                        >
                          {sub.score} / {sub.totalQuestions}
                        </td>
                        <td
                          className={`py-2.5 px-4 text-center font-mono font-semibold tabular-nums ${
                            sub.percentage < 50 ? 'text-red-600' : 'text-slate-800'
                          }`}
                        >
                          {sub.percentage.toFixed(1)}%
                        </td>
                        <td className="py-2.5 px-4 text-center font-mono text-slate-600 tabular-nums">
                          {formatDuration(sub.timeSpentSeconds)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ) : stage === 'result' && lastSubmission ? (
          /* Immediate Auto-Marked Result Screen */
          <div className="space-y-6">
            <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                    <Award className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-slate-500 uppercase">
                      Immediate Result — {currentClass.name}
                    </div>
                    <h2 className="text-lg font-bold text-slate-900">
                      {lastSubmission.studentName}
                    </h2>
                  </div>
                </div>
                <div className="text-right">
                  <div
                    className={`font-mono text-3xl font-extrabold tabular-nums ${
                      lastSubmission.percentage < 50 ? 'text-red-600' : 'text-slate-900'
                    }`}
                  >
                    {lastSubmission.score} / {lastSubmission.totalQuestions}
                  </div>
                  <div className="text-xs font-mono text-slate-600 mt-0.5 tabular-nums">
                    {lastSubmission.percentage.toFixed(1)}% · Time: {formatDuration(lastSubmission.timeSpentSeconds)}
                  </div>
                </div>
              </div>

              {/* Per-Subject Breakdown */}
              <div>
                <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider mb-3">
                  Subject Breakdown
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                  {Object.entries(lastSubmission.subjectBreakdown).map(([subj, stat]) => {
                    const subPct = stat.total > 0 ? Math.round((stat.correct / stat.total) * 100) : 0;
                    return (
                      <div
                        key={subj}
                        className="p-3 rounded-md border border-slate-200 bg-slate-50 flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="font-semibold text-slate-800 truncate">{subj}</span>
                        <span
                          className={`font-mono font-bold tabular-nums shrink-0 ${
                            subPct < 50 ? 'text-red-600' : 'text-slate-900'
                          }`}
                        >
                          {stat.correct}/{stat.total}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStage('lobby')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Take Another Test Run
                </button>
                <button
                  type="button"
                  onClick={() => setPortalTab('leaderboard')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800"
                >
                  <Trophy className="w-3.5 h-3.5" />
                  View {currentClass.name} Leaderboard
                </button>
              </div>
            </section>
          </div>
        ) : (
          /* Lobby / Pre-Start Screen */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
              {/* Schedule Status */}
              <div
                className={`p-3.5 rounded-md border text-xs flex items-start gap-2.5 ${
                  windowStatus.isOpen
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-red-50 border-red-200 text-red-900'
                }`}
              >
                {windowStatus.isOpen ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                ) : (
                  <Lock className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="font-semibold">{windowStatus.statusLabel}</div>
                  <div className="mt-0.5 opacity-90">{windowStatus.detailText}</div>
                </div>
              </div>

              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {currentAssignment?.title || `${currentClass.name} Weekend Assignment`}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Combines all active subjects in {currentClass.name}. Open from Friday 7:00 PM to Sunday 12:00 PM and automatically graded immediately upon submission.
                </p>
              </div>

              {/* Metrics */}
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
                  <div className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {questions.length}
                  </div>
                  <div className="text-[11px] text-slate-500">Objective Questions</div>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
                  <div className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {subjectList.length}
                  </div>
                  <div className="text-[11px] text-slate-500">Subjects Covered</div>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-md flex flex-col justify-center">
                  <div className="text-xs font-bold text-slate-900">
                    Fri 7 PM – Sun 12 PM
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Weekend Window</div>
                </div>
              </div>

              {/* Student Selection */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">
                    Select Student from {currentClass.name} Roster
                  </span>
                  <select
                    value={selectedStudentId}
                    onChange={(e) => {
                      setSelectedStudentId(e.target.value);
                      setCustomName('');
                      setCustomAdmNo('');
                    }}
                    className="mt-1.5 w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                  >
                    {currentClass.students.map((st) => {
                      const dKey = buildDraftKey(currentClass.id, st.id, '', '');
                      const stDraft = drafts[dKey];
                      const stAnswered = stDraft
                        ? questions.filter((q) => Boolean(stDraft.answers[q.id])).length
                        : 0;
                      return (
                        <option key={st.id} value={st.id}>
                          {st.name} {st.admissionNo ? `(${st.admissionNo})` : ''}
                          {stAnswered > 0 ? ` — Saved (${stAnswered}/${questions.length})` : ''}
                        </option>
                      );
                    })}
                  </select>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-[11px] font-medium text-slate-500">
                      Or Enter Student Name (Optional)
                    </span>
                    <input
                      type="text"
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                      placeholder="Leave blank to use selected student"
                      className="mt-1 w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md uppercase focus:outline-none focus:border-slate-900"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] font-medium text-slate-500">
                      Admission No (Optional)
                    </span>
                    <input
                      type="text"
                      value={customAdmNo}
                      onChange={(e) => setCustomAdmNo(e.target.value)}
                      placeholder="e.g. 159"
                      className="mt-1 w-full px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                    />
                  </label>
                </div>
              </div>

              {activeDraft && (
                <div className="p-3.5 rounded-md border border-slate-200 bg-slate-50 text-xs flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-slate-900">
                      Saved Progress Available ({draftAnsweredCount} / {questions.length} answered)
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Last saved{' '}
                      {new Date(activeDraft.updatedAt).toLocaleString(undefined, {
                        weekday: 'short',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}{' '}
                      · Page {activeDraft.lastPage + 1} · Time spent:{' '}
                      {formatDuration(activeDraft.accumulatedSeconds)}
                    </div>
                  </div>
                </div>
              )}

              {activeDraft && windowStatus.isOpen && questions.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleStartExam(true)}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Continue Saved Assignment ({draftAnsweredCount}/{questions.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartExam(false)}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Start Fresh
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={!windowStatus.isOpen || questions.length === 0}
                  onClick={() => handleStartExam(false)}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-40 transition-colors"
                >
                  <Play className="w-3.5 h-3.5" />
                  {!windowStatus.isOpen
                    ? windowStatus.statusLabel
                    : questions.length === 0
                      ? 'No Questions Uploaded Yet'
                      : `Start ${currentClass.name} Weekend Assignment`}
                </button>
              )}
            </section>

            {/* Right: Top Leaderboard Preview */}
            <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5 text-slate-600" />
                  {currentClass.name} Top Leaderboard
                </span>
                <button
                  type="button"
                  onClick={() => setPortalTab('leaderboard')}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  Full Table
                </button>
              </div>
              {classLeaderboard.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No scores recorded yet. Be the first!
                </div>
              ) : (
                <div className="divide-y divide-slate-100 text-xs">
                  {classLeaderboard.slice(0, 6).map((sub, idx) => (
                    <div
                      key={sub.id}
                      className="px-4 py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono font-bold text-slate-500 w-5 text-center tabular-nums">
                          {idx + 1}
                        </span>
                        <span className="font-medium text-slate-900 truncate">
                          {sub.studentName}
                        </span>
                      </div>
                      <span className="font-mono font-bold text-slate-900 tabular-nums shrink-0">
                        {sub.score}/{sub.totalQuestions} ({sub.percentage.toFixed(0)}%)
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
