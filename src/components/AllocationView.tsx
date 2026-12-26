import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  Eye,
  KeyRound,
  Lock,
  Plus,
  ShieldCheck,
  Square,
  Trash2,
  UserPlus,
} from 'lucide-react';
import type { PortalConfig, SchoolClass, TeacherProfile } from '../types/school';

interface AllocationViewProps {
  classes: SchoolClass[];
  teachers: TeacherProfile[];
  portalConfig: PortalConfig;
  onAddTeacher: (name: string, accessCode: string) => string;
  onUpdateTeacher: (
    teacherId: string,
    updater: (prev: TeacherProfile) => TeacherProfile
  ) => void;
  onDeleteTeacher: (teacherId: string) => void;
  onUpdatePortalConfig: (config: PortalConfig) => void;
  onPreviewAsTeacher: (teacherId: string) => void;
}

export const AllocationView: React.FC<AllocationViewProps> = ({
  classes,
  teachers,
  portalConfig,
  onAddTeacher,
  onUpdateTeacher,
  onDeleteTeacher,
  onUpdatePortalConfig,
  onPreviewAsTeacher,
}) => {
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>(
    () => teachers[0]?.id ?? ''
  );
  const [selectedClassId, setSelectedClassId] = useState<string>(
    () => classes[0]?.id ?? ''
  );
  const [newName, setNewName] = useState('');
  const [newPin, setNewPin] = useState('');
  const [adminPinDraft, setAdminPinDraft] = useState(portalConfig.adminPin);
  const [pinSavedNote, setPinSavedNote] = useState('');

  const selectedTeacher = useMemo(
    () => teachers.find((t) => t.id === selectedTeacherId) ?? teachers[0] ?? null,
    [teachers, selectedTeacherId]
  );

  const selectedClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) ?? classes[0] ?? null,
    [classes, selectedClassId]
  );

  const activeSubjects = useMemo(
    () => (selectedClass ? selectedClass.subjects.filter((s) => s.active) : []),
    [selectedClass]
  );

  const allocatedSubjectIdsForClass = useMemo(() => {
    if (!selectedTeacher || !selectedClass) return new Set<string>();
    const entry = selectedTeacher.allocations.find(
      (a) => a.classId === selectedClass.id
    );
    return new Set(entry?.subjectIds ?? []);
  }, [selectedTeacher, selectedClass]);

  // Map subjectId -> other teachers assigned in selectedClass
  const otherAssignments = useMemo(() => {
    const map: Record<string, string[]> = {};
    if (!selectedClass) return map;
    teachers.forEach((t) => {
      if (t.id === selectedTeacher?.id) return;
      const alloc = t.allocations.find((a) => a.classId === selectedClass.id);
      if (!alloc) return;
      alloc.subjectIds.forEach((subId) => {
        if (!map[subId]) map[subId] = [];
        map[subId].push(t.name);
      });
    });
    return map;
  }, [teachers, selectedTeacher?.id, selectedClass]);

  const handleCreateTeacher = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim().toUpperCase();
    if (!trimmed) return;
    const createdId = onAddTeacher(trimmed, newPin.trim());
    setSelectedTeacherId(createdId);
    setNewName('');
    setNewPin('');
  };

  const toggleSubjectForTeacher = (subjectId: string) => {
    if (!selectedTeacher || !selectedClass) return;
    onUpdateTeacher(selectedTeacher.id, (prev) => {
      const existing = prev.allocations.find((a) => a.classId === selectedClass.id);
      const currentIds = new Set(existing?.subjectIds ?? []);
      if (currentIds.has(subjectId)) {
        currentIds.delete(subjectId);
      } else {
        currentIds.add(subjectId);
      }
      const nextIds = Array.from(currentIds);
      const filtered = prev.allocations.filter((a) => a.classId !== selectedClass.id);
      return {
        ...prev,
        allocations:
          nextIds.length > 0
            ? [...filtered, { classId: selectedClass.id, subjectIds: nextIds }]
            : filtered,
      };
    });
  };

  const setAllForClass = (assignAll: boolean) => {
    if (!selectedTeacher || !selectedClass) return;
    onUpdateTeacher(selectedTeacher.id, (prev) => {
      const filtered = prev.allocations.filter((a) => a.classId !== selectedClass.id);
      if (!assignAll) {
        return { ...prev, allocations: filtered };
      }
      return {
        ...prev,
        allocations: [
          ...filtered,
          {
            classId: selectedClass.id,
            subjectIds: activeSubjects.map((s) => s.id),
          },
        ],
      };
    });
  };

  const removeClassAllocation = (teacherId: string, classId: string) => {
    onUpdateTeacher(teacherId, (prev) => ({
      ...prev,
      allocations: prev.allocations.filter((a) => a.classId !== classId),
    }));
  };

  const handleSaveAdminPin = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdatePortalConfig({ adminPin: adminPinDraft.trim() });
    setPinSavedNote(
      adminPinDraft.trim()
        ? 'Admin passcode updated.'
        : 'Admin passcode cleared (open access).'
    );
    setTimeout(() => setPinSavedNote(''), 3000);
  };

  const getTeacherAllocationSummary = (teacher: TeacherProfile) => {
    let classCount = 0;
    let subjectCount = 0;
    teacher.allocations.forEach((alloc) => {
      const cls = classes.find((c) => c.id === alloc.classId);
      if (!cls) return;
      const validCount = alloc.subjectIds.filter((id) =>
        cls.subjects.some((s) => s.active && s.id === id)
      ).length;
      if (validCount > 0) {
        classCount++;
        subjectCount += validCount;
      }
    });
    if (subjectCount === 0) return 'No subjects assigned yet';
    return `${subjectCount} subject${subjectCount === 1 ? '' : 's'} across ${classCount} class${classCount === 1 ? '' : 'es'}`;
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50">
      <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-lg font-semibold text-slate-900">
              Subject Allocation &amp; Teacher Access
            </h1>
            <p className="text-sm text-slate-500 mt-0.5 max-w-2xl">
              Assign teachers to specific classes and subjects. In Teacher Mode, each teacher can only view and enter scores for their allocated subjects while broadsheet and result sheet automation continues automatically.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Teacher List & Add Form */}
          <div className="lg:col-span-5 space-y-5">
            <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-900">
                  Teachers ({teachers.length})
                </span>
                <span className="text-xs text-slate-500">Click a teacher to allocate</span>
              </div>

              {/* Add Teacher Form */}
              <form
                onSubmit={handleCreateTeacher}
                className="p-4 bg-slate-50 border-b border-slate-200 space-y-2.5"
              >
                <div className="text-xs font-medium text-slate-700 flex items-center gap-1.5">
                  <UserPlus className="w-3.5 h-3.5 text-slate-500" />
                  Add New Teacher
                </div>
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. MR. BALOGUN"
                    className="flex-1 min-w-36 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md uppercase focus:outline-none focus:border-slate-900"
                  />
                  <input
                    type="text"
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    placeholder="PIN (optional)"
                    maxLength={12}
                    className="w-28 px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>
              </form>

              {/* Teachers Roster */}
              {teachers.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No teachers added yet. Add a teacher above to allocate subjects.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {teachers.map((teacher) => {
                    const isSelected = selectedTeacher?.id === teacher.id;
                    return (
                      <div
                        key={teacher.id}
                        className={`p-4 transition-colors ${
                          isSelected ? 'bg-slate-100/80' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedTeacherId(teacher.id)}
                            className="flex-1 text-left min-w-0"
                          >
                            <div className="text-sm font-semibold text-slate-900 truncate">
                              {teacher.name}
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5">
                              {getTeacherAllocationSummary(teacher)}
                              {teacher.accessCode ? (
                                <span className="ml-2 font-mono text-slate-600">
                                  · PIN: {teacher.accessCode}
                                </span>
                              ) : (
                                <span className="ml-2 text-slate-400">· No PIN</span>
                              )}
                            </div>
                          </button>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => onPreviewAsTeacher(teacher.id)}
                              title={`Switch to Teacher Portal as ${teacher.name}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 whitespace-nowrap"
                            >
                              <Eye className="w-3 h-3" />
                              Open
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteTeacher(teacher.id)}
                              aria-label={`Delete ${teacher.name}`}
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Optional Admin Passcode Card */}
            <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <ShieldCheck className="w-4 h-4 text-slate-600" />
                Admin Access Lock
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Optional: set an Admin Passcode so switching back from Teacher Mode to Admin requires the passcode. Leave blank for instant one-click switching.
              </p>
              <form onSubmit={handleSaveAdminPin} className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="password"
                    value={adminPinDraft}
                    onChange={(e) => setAdminPinDraft(e.target.value)}
                    placeholder="Leave blank for no passcode"
                    className="w-full pl-8 pr-3 py-1.5 text-xs font-mono border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                  />
                </div>
                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  Save PIN
                </button>
              </form>
              {pinSavedNote && (
                <p className="text-xs font-medium text-emerald-700">{pinSavedNote}</p>
              )}
            </section>
          </div>

          {/* Right Column: Subject Allocation Matrix for Selected Teacher */}
          <div className="lg:col-span-7 space-y-5">
            {!selectedTeacher ? (
              <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-sm text-slate-500">
                Select or create a teacher on the left to configure their class and subject allocations.
              </div>
            ) : (
              <>
                {/* Selected Teacher Details */}
                <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
                    <div className="flex-1 min-w-52">
                      <label className="block text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                        Teacher Name
                      </label>
                      <input
                        type="text"
                        value={selectedTeacher.name}
                        onChange={(e) =>
                          onUpdateTeacher(selectedTeacher.id, (prev) => ({
                            ...prev,
                            name: e.target.value.toUpperCase(),
                          }))
                        }
                        className="mt-1 w-full px-3 py-1.5 text-sm font-semibold text-slate-900 uppercase border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                      />
                    </div>
                    <div className="w-40">
                      <label className="block text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                        Teacher PIN (Optional)
                      </label>
                      <div className="relative mt-1">
                        <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={selectedTeacher.accessCode ?? ''}
                          onChange={(e) =>
                            onUpdateTeacher(selectedTeacher.id, (prev) => ({
                              ...prev,
                              accessCode: e.target.value.trim(),
                            }))
                          }
                          placeholder="No PIN"
                          maxLength={12}
                          className="w-full pl-8 pr-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Class Selector Tabs */}
                  <div>
                    <div className="text-xs font-medium text-slate-600 mb-2">
                      1. Choose Class to Configure
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {classes.map((cls) => {
                        const isCls = selectedClass?.id === cls.id;
                        const count =
                          selectedTeacher.allocations
                            .find((a) => a.classId === cls.id)
                            ?.subjectIds.filter((id) =>
                              cls.subjects.some((s) => s.active && s.id === id)
                            ).length ?? 0;

                        return (
                          <button
                            key={cls.id}
                            type="button"
                            onClick={() => setSelectedClassId(cls.id)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                              isCls
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            {cls.name}
                            <span
                              className={`ml-1.5 font-mono tabular-nums ${
                                isCls ? 'text-slate-300' : 'text-slate-400'
                              }`}
                            >
                              ({count})
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Subject Checkboxes for Selected Class */}
                  {selectedClass && (
                    <div className="pt-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <div className="text-xs font-medium text-slate-600">
                          2. Select Subjects in{' '}
                          <strong className="text-slate-900">{selectedClass.name}</strong>{' '}
                          for {selectedTeacher.name}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setAllForClass(true)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900"
                          >
                            <CheckSquare className="w-3.5 h-3.5" />
                            Select All
                          </button>
                          <span className="text-slate-300">|</span>
                          <button
                            type="button"
                            onClick={() => setAllForClass(false)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-red-600"
                          >
                            <Square className="w-3.5 h-3.5" />
                            Clear
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {activeSubjects.map((subject) => {
                          const checked = allocatedSubjectIdsForClass.has(subject.id);
                          const others = otherAssignments[subject.id] ?? [];
                          return (
                            <label
                              key={subject.id}
                              className={`flex items-start gap-2.5 p-3 rounded-md border cursor-pointer transition-colors ${
                                checked
                                  ? 'bg-slate-900/5 border-slate-900'
                                  : 'bg-white border-slate-200 hover:bg-slate-50'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleSubjectForTeacher(subject.id)}
                                className="mt-0.5 w-4 h-4 accent-slate-900 cursor-pointer shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-semibold text-slate-900 truncate">
                                  {subject.name}
                                </div>
                                {subject.subSubjects && subject.subSubjects.length > 0 && (
                                  <div className="text-[10px] text-slate-500 mt-0.5 leading-snug">
                                    {subject.subSubjects.join(' · ')}
                                  </div>
                                )}
                                {others.length > 0 && (
                                  <div className="text-[11px] text-slate-500 truncate mt-0.5">
                                    Also: {others.join(', ')}
                                  </div>
                                )}
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </section>

                {/* Active Allocations Summary for Selected Teacher */}
                <section className="bg-white border border-slate-200 rounded-lg p-5">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h2 className="text-sm font-semibold text-slate-900">
                      Current Allocations for {selectedTeacher.name}
                    </h2>
                    <button
                      type="button"
                      onClick={() => onPreviewAsTeacher(selectedTeacher.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 whitespace-nowrap"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Preview Teacher Portal
                    </button>
                  </div>

                  {selectedTeacher.allocations.every(
                    (a) =>
                      !classes.some(
                        (c) =>
                          c.id === a.classId &&
                          a.subjectIds.some((id) =>
                            c.subjects.some((s) => s.active && s.id === id)
                          )
                      )
                  ) ? (
                    <p className="text-xs text-slate-500">
                      No subjects allocated yet. Check subjects above to grant access in the Teacher Portal.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                      {selectedTeacher.allocations.map((alloc) => {
                        const cls = classes.find((c) => c.id === alloc.classId);
                        if (!cls) return null;
                        const allocatedSubjects = cls.subjects.filter(
                          (s) => s.active && alloc.subjectIds.includes(s.id)
                        );
                        if (allocatedSubjects.length === 0) return null;

                        return (
                          <div
                            key={alloc.classId}
                            className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                          >
                            <div className="space-y-0.5 min-w-0">
                              <div className="font-semibold text-slate-900">
                                {cls.name}
                              </div>
                              <div className="text-slate-600">
                                {allocatedSubjects.map((s) => s.name).join(', ')}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                removeClassAllocation(selectedTeacher.id, cls.id)
                              }
                              className="text-xs text-slate-400 hover:text-red-600 whitespace-nowrap"
                            >
                              Remove class
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
