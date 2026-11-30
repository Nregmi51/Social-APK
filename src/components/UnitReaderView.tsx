import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  ListChecks,
} from 'lucide-react';
import { ContentBlockRenderer } from './ContentBlockRenderer';
import type { LessonProgress, UnitDocument } from '../types/study';

interface UnitReaderViewProps {
  units: UnitDocument[];
  selectedUnitId: string;
  selectedLessonId: string | null;
  progressMap: Record<string, LessonProgress>;
  fontSizeScale: 'sm' | 'md' | 'lg';
  onSelectUnit: (unitId: string) => void;
  onSelectLesson: (lessonId: string) => void;
  onToggleComplete: (lessonId: string) => void;
  onToggleBookmark: (lessonId: string) => void;
  onChangeFontSize: (scale: 'sm' | 'md' | 'lg') => void;
  onPracticeLessonQA: (unitId: string, lessonNumber: number) => void;
  onBackToDashboard: () => void;
}

export const UnitReaderView: React.FC<UnitReaderViewProps> = ({
  units,
  selectedUnitId,
  selectedLessonId,
  progressMap,
  fontSizeScale,
  onSelectUnit,
  onSelectLesson,
  onToggleComplete,
  onToggleBookmark,
  onChangeFontSize,
  onPracticeLessonQA,
  onBackToDashboard,
}) => {
  const [showOverview, setShowOverview] = useState(false);

  const unit = useMemo(
    () => units.find((u) => u.id === selectedUnitId) || units[0],
    [units, selectedUnitId]
  );

  const activeLesson = useMemo(() => {
    if (!unit) return null;
    return (
      unit.lessons.find((l) => l.id === selectedLessonId) || unit.lessons[0] || null
    );
  }, [unit, selectedLessonId]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeLesson?.id]);

  if (!unit || !activeLesson) {
    return (
      <div className="rounded-2xl border border-[#EFE7D6] dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 p-8 text-center">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          No lessons loaded yet. Sync with GitHub to download unit notes.
        </p>
      </div>
    );
  }

  const lessonIdx = unit.lessons.findIndex((l) => l.id === activeLesson.id);
  const prevLesson = lessonIdx > 0 ? unit.lessons[lessonIdx - 1] : null;
  const nextLesson =
    lessonIdx >= 0 && lessonIdx < unit.lessons.length - 1
      ? unit.lessons[lessonIdx + 1]
      : null;

  const isCompleted = Boolean(progressMap[activeLesson.id]?.completed);
  const isBookmarked = Boolean(progressMap[activeLesson.id]?.bookmarked);
  const lessonQACount = unit.qas.filter(
    (q) => q.lessonNumber === activeLesson.lessonNumber
  ).length;

  return (
    <div className="space-y-5">
      {/* Top Unit Selector & Breadcrumb Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#EFE7D6] dark:border-slate-800">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackToDashboard}
            className="inline-flex items-center justify-center rounded-xl border border-[#EBE2CE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-[#FCF8EE] dark:hover:bg-slate-800 min-h-[44px] shrink-0 whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4 mr-1.5" />
            All Units
          </button>

          <div className="min-w-0 flex-1">
            <label htmlFor="reader-unit-select" className="sr-only">
              Switch Unit
            </label>
            <select
              id="reader-unit-select"
              value={unit.id}
              onChange={(e) => onSelectUnit(e.target.value)}
              className="w-full sm:w-auto max-w-full rounded-xl border border-[#EBE2CE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm font-semibold text-slate-900 dark:text-white min-h-[44px] focus:outline-none focus:ring-2 focus:ring-[#D80B6D]"
            >
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  Unit {u.unitNumber}: {u.titleEn}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Font Size Controls */}
        <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
          <span className="text-xs text-slate-500 dark:text-slate-400">Text size</span>
          <div className="inline-flex items-center rounded-xl border border-[#EBE2CE] dark:border-slate-700 bg-white dark:bg-slate-900 p-1">
            {(['sm', 'md', 'lg'] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => onChangeFontSize(sz)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors min-h-[36px] ${
                  fontSizeScale === sz
                    ? 'bg-[#7A0B5B] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {sz === 'sm' ? 'A-' : sz === 'md' ? 'A' : 'A+'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Split Layout: Sidebar Lessons on Desktop, Horizontal Scroller on Mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Mobile Horizontal Lesson Strip */}
        <div className="lg:hidden -mx-4 px-4 overflow-x-auto pb-1">
          <div className="flex items-center gap-2 min-w-max">
            {unit.lessons.map((lesson) => {
              const active = lesson.id === activeLesson.id;
              const done = Boolean(progressMap[lesson.id]?.completed);
              return (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => onSelectLesson(lesson.id)}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors min-h-[44px] whitespace-nowrap shrink-0 border ${
                    active
                      ? 'bg-[#7A0B5B] text-white border-[#7A0B5B]'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-[#EBE2CE] dark:border-slate-800'
                  }`}
                >
                  {done && (
                    <Check
                      className={`w-3.5 h-3.5 ${
                        active ? 'text-white' : 'text-[#0EA96B] dark:text-emerald-400'
                      }`}
                    />
                  )}
                  <span className="font-mono-num">Lesson {lesson.lessonNumber}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Desktop Lesson Sidebar */}
        <aside className="hidden lg:block lg:col-span-4 xl:col-span-3 sticky top-20 rounded-2xl border border-[#EFE7D6] dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs overflow-hidden shadow-xs">
          <div className="p-4 border-b border-[#EFE7D6] dark:border-slate-800">
            <div className="text-xs font-mono-num font-semibold text-[#7A0B5B] dark:text-[#F472B6]">
              Unit {unit.unitNumber} · {unit.lessons.length} Lessons
            </div>
            <h2 className="mt-1 font-display text-base font-bold text-slate-900 dark:text-white leading-snug">
              {unit.titleNe}
            </h2>
          </div>

          <nav aria-label="Unit Lessons" className="divide-y divide-[#F3ECE0] dark:divide-slate-800 max-h-[68vh] overflow-y-auto">
            {unit.lessons.map((lesson) => {
              const active = lesson.id === activeLesson.id;
              const done = Boolean(progressMap[lesson.id]?.completed);
              return (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => onSelectLesson(lesson.id)}
                  className={`w-full text-left px-4 py-3 flex items-start gap-3 transition-colors min-h-[52px] ${
                    active
                      ? 'bg-[#FDF2F8] dark:bg-[#7A0B5B]/20'
                      : 'hover:bg-[#FCF8EE] dark:hover:bg-slate-800/50'
                  }`}
                >
                  <span
                    className={`mt-0.5 w-6 h-6 rounded-lg flex items-center justify-center text-xs font-mono-num font-semibold shrink-0 ${
                      done
                        ? 'bg-[#0EA96B] text-white'
                        : active
                          ? 'bg-[#D80B6D] text-white'
                          : 'bg-[#F5EFE0] dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {done ? <Check className="w-3.5 h-3.5" /> : lesson.lessonNumber}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div
                      className={`text-sm font-semibold leading-snug ${
                        active
                          ? 'text-[#7A0B5B] dark:text-[#F472B6]'
                          : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {lesson.title}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                      {lesson.estimatedMinutes} min read
                      {lesson.qaIds.length > 0 ? ` · ${lesson.qaIds.length} Q&As` : ''}
                    </div>
                  </div>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Reading Pane */}
        <main className="lg:col-span-8 xl:col-span-9 space-y-5 min-w-0">
          {/* Collapsible Unit Study Guide / Answer Templates */}
          {unit.overviewBlocks.length > 0 && (
            <div className="rounded-2xl border border-[#EFE7D6] dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs overflow-hidden shadow-xs">
              <button
                type="button"
                onClick={() => setShowOverview((v) => !v)}
                className="w-full px-5 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-[#FCF8EE] dark:hover:bg-slate-800/40 transition-colors min-h-[48px]"
              >
                <div className="flex items-center gap-2.5">
                  <ListChecks className="w-4 h-4 text-[#D80B6D] dark:text-[#F472B6] shrink-0" />
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                    Unit {unit.unitNumber} Study Guide & Exam Templates
                  </span>
                </div>
                {showOverview ? (
                  <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                )}
              </button>
              {showOverview && (
                <div className="px-5 pb-5 pt-3 border-t border-[#EFE7D6] dark:border-slate-800">
                  <ContentBlockRenderer
                    blocks={unit.overviewBlocks}
                    fontSizeScale={fontSizeScale}
                  />
                </div>
              )}
            </div>
          )}

          {/* Active Lesson Article Card */}
          <article className="rounded-2xl border border-[#EFE7D6] dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs p-5 sm:p-8 shadow-xs">
            <header className="pb-5 mb-6 border-b border-[#EFE7D6] dark:border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-mono-num text-[#7A0B5B] dark:text-[#F472B6] font-semibold">
                  Unit {unit.unitNumber} · पाठ {activeLesson.lessonNumber}
                  {activeLesson.pages ? ` · ${activeLesson.pages}` : ''}
                  {` · ${activeLesson.estimatedMinutes} min read`}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleBookmark(activeLesson.id)}
                    aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark lesson'}
                    className={`inline-flex items-center justify-center rounded-xl border px-3 py-2 text-xs font-semibold transition-colors min-h-[40px] whitespace-nowrap ${
                      isBookmarked
                        ? 'border-[#F2B729] bg-[#FFF8E1] text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                        : 'border-[#EBE2CE] dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-[#FCF8EE] dark:hover:bg-slate-800'
                    }`}
                  >
                    <Bookmark className="w-3.5 h-3.5 mr-1.5" />
                    <span>{isBookmarked ? 'Saved' : 'Save'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleComplete(activeLesson.id)}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors min-h-[40px] whitespace-nowrap ${
                      isCompleted
                        ? 'bg-[#0EA96B] text-white hover:bg-[#0B8F5A]'
                        : 'bg-[#7A0B5B] text-white hover:bg-[#600848]'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{isCompleted ? 'Completed' : 'Mark Complete'}</span>
                  </button>
                </div>
              </div>

              <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white leading-snug text-balance">
                {activeLesson.title}
              </h1>
              {activeLesson.subtitle && (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {activeLesson.subtitle}
                </p>
              )}
            </header>

            <div className="max-w-[72ch]">
              {activeLesson.blocks.length > 0 ? (
                <ContentBlockRenderer
                  blocks={activeLesson.blocks}
                  fontSizeScale={fontSizeScale}
                />
              ) : (
                <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
                  This lesson consists primarily of exercise questions and answers. Use the Q&A practice button below to review them.
                </p>
              )}
            </div>

            {/* Jump to Lesson Q&A Bank */}
            {(lessonQACount > 0 || unit.qas.length > 0) && (
              <div className="mt-8 pt-6 border-t border-[#EFE7D6] dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {lessonQACount > 0
                      ? `Practice Lesson ${activeLesson.lessonNumber} Questions`
                      : `Practice Unit ${unit.unitNumber} Questions`}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {lessonQACount > 0
                      ? `${lessonQACount} solved exam questions linked to this lesson`
                      : `${unit.qas.length} solved exam questions available in this unit`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onPracticeLessonQA(
                      unit.id,
                      lessonQACount > 0 ? activeLesson.lessonNumber : 0
                    )
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#D80B6D] dark:border-[#F472B6] px-4 py-2.5 text-sm font-semibold text-[#D80B6D] dark:text-[#F472B6] hover:bg-[#D80B6D]/8 dark:hover:bg-[#F472B6]/10 transition-colors min-h-[44px] whitespace-nowrap shrink-0"
                >
                  <HelpCircle className="w-4 h-4 shrink-0" />
                  <span>Open Q&A Practice</span>
                </button>
              </div>
            )}
          </article>

          {/* Bottom Lesson Navigation Bar */}
          <div className="flex items-center justify-between gap-3">
            {prevLesson ? (
              <button
                type="button"
                onClick={() => onSelectLesson(prevLesson.id)}
                className="flex-1 sm:flex-initial inline-flex items-center justify-start gap-2 rounded-xl border border-[#EFE7D6] dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 px-4 py-3 text-left hover:bg-[#FCF8EE] dark:hover:bg-slate-800 transition-colors min-h-[52px]"
              >
                <ArrowLeft className="w-4 h-4 text-slate-500 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Previous Lesson
                  </div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-white truncate max-w-[180px] sm:max-w-[240px]">
                    पाठ {prevLesson.lessonNumber}: {prevLesson.title}
                  </div>
                </div>
              </button>
            ) : (
              <div />
            )}

            {nextLesson && (
              <button
                type="button"
                onClick={() => onSelectLesson(nextLesson.id)}
                className="flex-1 sm:flex-initial inline-flex items-center justify-end gap-2 rounded-xl bg-[#7A0B5B] px-4 py-3 text-right text-white hover:bg-[#600848] transition-colors min-h-[52px]"
              >
                <div className="min-w-0">
                  <div className="text-[11px] text-pink-100">Next Lesson</div>
                  <div className="text-xs font-semibold truncate max-w-[180px] sm:max-w-[240px]">
                    पाठ {nextLesson.lessonNumber}: {nextLesson.title}
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};
