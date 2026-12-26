import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  FilePlus2,
  ListChecks,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
} from 'lucide-react';
import type {
  SchoolClass,
  WeekendAssignmentConfig,
  WeekendScheduleMode,
  WeekendSubmission,
} from '../types/school';
import {
  exportLeaderboardToExcel,
  formatDuration,
  generateSample200Questions,
  getWeekendWindowStatus,
  parsePastedQuestions,
  sortLeaderboard,
} from '../utils/weekendAssignment';

interface WeekendAdminViewProps {
  classes: SchoolClass[];
  selectedClassId: string;
  onSelectClassId: (classId: string) => void;
  assignments: Record<string, WeekendAssignmentConfig>;
  submissions: WeekendSubmission[];
  onUpdateAssignment: (
    classId: string,
    updater: (prev: WeekendAssignmentConfig) => WeekendAssignmentConfig
  ) => void;
  onClearClassSubmissions: (classId: string) => void;
  onOpenStudentPortal: (classId: string) => void;
  onNotify: (message: string, isError?: boolean) => void;
}

const PASTE_EXAMPLE = `[MATHEMATICS]
1. Evaluate (12 x 8) + 4.
A. 96
B. 100
C. 104
D. 98
Answer: B

[ENGLISH LANGUAGE]
2. Choose the word nearest in meaning to "DILIGENT".
A. Careless
B. Hardworking
C. Lazy
D. Forgetful
Answer: B`;

export const WeekendAdminView: React.FC<WeekendAdminViewProps> = ({
  classes,
  selectedClassId,
  onSelectClassId,
  assignments,
  submissions,
  onUpdateAssignment,
  onClearClassSubmissions,
  onOpenStudentPortal,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<'questions' | 'leaderboard'>('questions');
  const [pasteInput, setPasteInput] = useState('');
  const [questionPage, setQuestionPage] = useState(0);
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [now, setNow] = useState(() => new Date());
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const currentClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) ?? classes[0],
    [classes, selectedClassId]
  );

  const currentAssignment: WeekendAssignmentConfig = useMemo(() => {
    const existing = assignments[currentClass.id];
    if (existing) return existing;
    return {
      classId: currentClass.id,
      title: `${currentClass.name} Weekend Combined Objectives`,
      durationMinutes: 120,
      scheduleMode: 'auto',
      questions: [],
      updatedAt: new Date().toISOString(),
    };
  }, [assignments, currentClass]);

  const windowStatus = useMemo(
    () => getWeekendWindowStatus(now, currentAssignment.scheduleMode),
    [now, currentAssignment.scheduleMode]
  );

  const classSubmissions = useMemo(
    () => sortLeaderboard(submissions.filter((s) => s.classId === currentClass.id)),
    [submissions, currentClass.id]
  );

  const subjectCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    currentAssignment.questions.forEach((q) => {
      counts[q.subjectName] = (counts[q.subjectName] || 0) + 1;
    });
    return Object.entries(counts);
  }, [currentAssignment.questions]);

  const filteredQuestions = useMemo(() => {
    if (subjectFilter === 'all') return currentAssignment.questions;
    return currentAssignment.questions.filter((q) => q.subjectName === subjectFilter);
  }, [currentAssignment.questions, subjectFilter]);

  const pageSize = 25;
  const totalPages = Math.max(1, Math.ceil(filteredQuestions.length / pageSize));
  const safePage = Math.min(questionPage, totalPages - 1);
  const pagedQuestions = filteredQuestions.slice(
    safePage * pageSize,
    (safePage + 1) * pageSize
  );

  const handleParsePaste = (mode: 'replace' | 'append') => {
    if (!pasteInput.trim()) {
      onNotify('Paste questions with options A–D and answers first.', true);
      return;
    }
    const parsed = parsePastedQuestions(pasteInput, currentClass.subjects);
    if (parsed.length === 0) {
      onNotify(
        'Could not detect questions. Ensure numbered questions have options A–D and answers.',
        true
      );
      return;
    }

    onUpdateAssignment(currentClass.id, (prev) => {
      const combined =
        mode === 'append' ? [...prev.questions, ...parsed] : parsed;
      const renumbered = combined.map((q, idx) => ({
        ...q,
        id: `${currentClass.id}-wq-${idx + 1}-${Date.now()}`,
        number: idx + 1,
      }));
      return {
        ...prev,
        questions: renumbered,
        updatedAt: new Date().toISOString(),
      };
    });

    setPasteInput('');
    setQuestionPage(0);
    onNotify(
      `${mode === 'append' ? 'Added' : 'Uploaded'} ${parsed.length} objective questions with answer keys for ${currentClass.name}.`
    );
  };

  const handleLoadSample200 = () => {
    const sampleQuestions = generateSample200Questions(currentClass);
    onUpdateAssignment(currentClass.id, (prev) => ({
      ...prev,
      title: `${currentClass.name} Weekend Combined Objectives`,
      questions: sampleQuestions,
      updatedAt: new Date().toISOString(),
    }));
    setSubjectFilter('all');
    setQuestionPage(0);
    onNotify(
      `Loaded 200 sample objective questions across all ${currentClass.subjects.filter((s) => s.active).length} subjects in ${currentClass.name}.`
    );
  };

  const handleClearQuestions = () => {
    onUpdateAssignment(currentClass.id, (prev) => ({
      ...prev,
      questions: [],
      updatedAt: new Date().toISOString(),
    }));
    setQuestionPage(0);
    onNotify(`Cleared questions for ${currentClass.name}.`);
  };

  const handleDownloadLeaderboard = async () => {
    if (classSubmissions.length === 0) {
      onNotify(`No submissions yet for ${currentClass.name}.`, true);
      return;
    }
    setDownloading(true);
    try {
      await exportLeaderboardToExcel(currentClass, classSubmissions);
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

  return (
    <div className="h-full overflow-y-auto bg-slate-50">
      <div className="max-w-6xl mx-auto px-6 py-6 space-y-6">
        {/* Header & Class Selector */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-lg font-semibold text-slate-900">
              Weekend Assignment Manager
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Upload 200 combined subject objectives with answer keys per class. Appears in the Student Portal automatically from Friday 7:00 PM to Sunday 12:00 PM.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenStudentPortal(currentClass.id)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Eye className="w-3.5 h-3.5" />
            Test in Student Portal
          </button>
        </div>

        {/* Class Tabs (JSS 1 to SSS 3) */}
        <div className="flex flex-wrap items-center gap-1.5">
          {classes.map((cls) => {
            const isActive = cls.id === currentClass.id;
            const qCount = assignments[cls.id]?.questions.length ?? 0;
            return (
              <button
                key={cls.id}
                type="button"
                onClick={() => {
                  onSelectClassId(cls.id);
                  setSubjectFilter('all');
                  setQuestionPage(0);
                }}
                className={`px-3.5 py-2 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {cls.name}
                <span
                  className={`ml-1.5 font-mono tabular-nums ${
                    isActive ? 'text-slate-300' : 'text-slate-400'
                  }`}
                >
                  ({qCount})
                </span>
              </button>
            );
          })}
        </div>

        {/* Schedule & Assignment Configuration Card */}
        <section className="bg-white border border-slate-200 rounded-lg p-5 grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <label className="block md:col-span-2">
            <span className="text-xs font-medium text-slate-600">
              Assignment Title ({currentClass.name})
            </span>
            <input
              type="text"
              value={currentAssignment.title}
              onChange={(e) =>
                onUpdateAssignment(currentClass.id, (prev) => ({
                  ...prev,
                  title: e.target.value,
                }))
              }
              className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-600">
              Schedule Availability
            </span>
            <select
              value={currentAssignment.scheduleMode}
              onChange={(e) =>
                onUpdateAssignment(currentClass.id, (prev) => ({
                  ...prev,
                  scheduleMode: e.target.value as WeekendScheduleMode,
                }))
              }
              className="mt-1.5 w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
            >
              <option value="auto">Auto (Fri 7:00 PM – Sun 12:00 PM)</option>
              <option value="force_open">Open Now (Test-Run Mode)</option>
              <option value="force_closed">Closed</option>
            </select>
          </label>

          <div className="md:col-span-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <span
                className={`font-semibold ${
                  windowStatus.isOpen ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {windowStatus.statusLabel}:
              </span>
              <span className="text-slate-600">{windowStatus.detailText}</span>
            </div>
            <div className="font-mono text-slate-700 tabular-nums">
              Questions: <strong>{currentAssignment.questions.length}</strong> / 200 objectives
            </div>
          </div>
        </section>

        {/* Sub-Tabs: Question Bank vs Class Leaderboard */}
        <div className="flex items-center gap-1 border-b border-slate-200">
          <button
            type="button"
            onClick={() => setActiveTab('questions')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'questions'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <ListChecks className="w-4 h-4" />
            Questions &amp; Answer Keys ({currentAssignment.questions.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('leaderboard')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'leaderboard'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <Trophy className="w-4 h-4" />
            {currentClass.name} Leaderboard ({classSubmissions.length})
          </button>
        </div>

        {activeTab === 'questions' ? (
          <div className="space-y-6">
            {/* Paste Upload Box */}
            <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Paste Objectives with Answer Keys (Admin Only)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Answers pasted here are saved for automatic marking and are hidden from students in the Student Portal.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPasteInput(PASTE_EXAMPLE)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md whitespace-nowrap"
                  >
                    Insert Paste Format Example
                  </button>
                  <button
                    type="button"
                    onClick={handleLoadSample200}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Load 200-Question Test Sample
                  </button>
                </div>
              </div>

              <textarea
                rows={7}
                value={pasteInput}
                onChange={(e) => setPasteInput(e.target.value)}
                placeholder={
                  'Paste questions grouped by [SUBJECT] with options A–D and Answer: A/B/C/D...\nExample:\n[MATHEMATICS]\n1. What is 12 x 8?\nA. 86\nB. 96\nC. 88\nD. 94\nAnswer: B'
                }
                className="w-full px-3.5 py-2.5 text-xs font-mono border border-slate-300 rounded-md bg-slate-50 focus:bg-white focus:outline-none focus:border-slate-900"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-[11px] text-slate-500">
                  Supports <code className="font-mono">[SUBJECT]</code> headers, <code className="font-mono">A. B. C. D.</code> options, <code className="font-mono">Answer: B</code>, starred options (<code className="font-mono">*B.</code>), or a trailing <code className="font-mono">ANSWER KEY:</code> block.
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  {currentAssignment.questions.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearQuestions}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 rounded-md whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Clear
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleParsePaste('append')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
                  >
                    <FilePlus2 className="w-3.5 h-3.5" />
                    Append Questions
                  </button>
                  <button
                    type="button"
                    onClick={() => handleParsePaste('replace')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Upload &amp; Replace
                  </button>
                </div>
              </div>
            </section>

            {/* Subject Coverage Breakdown */}
            {subjectCounts.length > 0 && (
              <section className="bg-white border border-slate-200 rounded-lg p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">
                    Subject Distribution ({currentAssignment.questions.length} Questions)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSubjectFilter('all');
                      setQuestionPage(0);
                    }}
                    className={`text-xs font-medium ${
                      subjectFilter === 'all'
                        ? 'text-slate-900 underline'
                        : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    Show all subjects
                  </button>
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  {subjectCounts.map(([subj, count]) => (
                    <button
                      key={subj}
                      type="button"
                      onClick={() => {
                        setSubjectFilter(subj);
                        setQuestionPage(0);
                      }}
                      className={`px-2.5 py-1 rounded border font-mono text-[11px] transition-colors ${
                        subjectFilter === subj
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {subj}: <strong>{count}</strong>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Parsed Questions Preview Table (with Answer Keys) */}
            <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-semibold text-slate-700">
                  Loaded Questions Preview (Showing {pagedQuestions.length} of {filteredQuestions.length})
                </span>
                {totalPages > 1 && (
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      disabled={safePage === 0}
                      onClick={() => setQuestionPage((p) => Math.max(0, p - 1))}
                      className="px-2.5 py-1 border border-slate-300 rounded disabled:opacity-40 hover:bg-slate-50"
                    >
                      Prev
                    </button>
                    <span className="font-mono text-slate-600 tabular-nums">
                      Page {safePage + 1} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safePage >= totalPages - 1}
                      onClick={() => setQuestionPage((p) => Math.min(totalPages - 1, p + 1))}
                      className="px-2.5 py-1 border border-slate-300 rounded disabled:opacity-40 hover:bg-slate-50"
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>

              {pagedQuestions.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500">
                  No questions uploaded for {currentClass.name} yet. Paste questions above or click <strong>Load 200-Question Test Sample</strong>.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {pagedQuestions.map((q) => (
                    <div key={q.id} className="p-4 text-xs space-y-1.5 hover:bg-slate-50/70">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-slate-900 tabular-nums">
                            Q{q.number}.
                          </span>
                          <span className="font-semibold text-slate-500 uppercase text-[11px]">
                            {q.subjectName}
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1 font-mono font-semibold text-emerald-700 text-[11px]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Answer: {q.correctOption}
                        </span>
                      </div>
                      <p className="text-slate-900 font-medium">{q.prompt}</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-1 text-[11px]">
                        {(['A', 'B', 'C', 'D'] as const).map((opt) => (
                          <div
                            key={opt}
                            className={`px-2.5 py-1.5 rounded border ${
                              q.correctOption === opt
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-semibold'
                                : 'bg-slate-50 border-slate-200 text-slate-700'
                            }`}
                          >
                            <span className="font-mono font-bold mr-1.5">{opt}.</span>
                            {q.options[opt]}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        ) : (
          /* Class Leaderboard Tab (Highest to Lowest + Excel Download) */
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  {currentClass.name} Weekend Leaderboard (Highest to Lowest)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Automatically ranked by highest score, then fastest completion time.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {classSubmissions.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onClearClassSubmissions(currentClass.id)}
                    className="px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 rounded-md whitespace-nowrap"
                  >
                    Clear Submissions
                  </button>
                )}
                <button
                  type="button"
                  disabled={downloading || classSubmissions.length === 0}
                  onClick={handleDownloadLeaderboard}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  {downloading ? 'Downloading...' : 'Download Leaderboard (.xlsx)'}
                </button>
              </div>
            </div>

            {classSubmissions.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                No student submissions yet for {currentClass.name}. Use <strong>Test in Student Portal</strong> to submit a sample attempt.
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
                      <th className="py-2.5 px-4 text-right font-semibold">Submitted</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {classSubmissions.map((sub, idx) => (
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
                        <td className="py-2.5 px-4 text-right text-slate-500">
                          {new Date(sub.submittedAt).toLocaleString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
};
