import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  HelpCircle,
  Search,
  WifiOff,
} from 'lucide-react';
import type {
  LessonProgress,
  QAMastery,
  UnitDocument,
} from '../types/study';

interface DashboardViewProps {
  units: UnitDocument[];
  progressMap: Record<string, LessonProgress>;
  qaMasteryMap: Record<string, QAMastery>;
  isOnline: boolean;
  lastSyncAt: string | null;
  onOpenUnit: (unitId: string, lessonId?: string) => void;
  onOpenUnitQA: (unitId: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  units,
  progressMap,
  qaMasteryMap,
  isOnline,
  lastSyncAt,
  onOpenUnit,
  onOpenUnitQA,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const stats = useMemo(() => {
    const totalLessons = units.reduce((sum, u) => sum + u.lessons.length, 0);
    const completedLessons = units.reduce(
      (sum, u) =>
        sum + u.lessons.filter((l) => Boolean(progressMap[l.id]?.completed)).length,
      0
    );
    const totalQAs = units.reduce((sum, u) => sum + u.qas.length, 0);
    const masteredQAs = units.reduce(
      (sum, u) => sum + u.qas.filter((q) => Boolean(qaMasteryMap[q.id]?.mastered)).length,
      0
    );
    const pct = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;
    return { totalLessons, completedLessons, totalQAs, masteredQAs, pct };
  }, [units, progressMap, qaMasteryMap]);

  const continueTarget = useMemo(() => {
    let latestVisited: { unit: UnitDocument; lessonId: string; title: string; ts: string } | null =
      null;
    for (const u of units) {
      for (const l of u.lessons) {
        const ts = progressMap[l.id]?.lastVisitedAt;
        if (ts && (!latestVisited || ts > latestVisited.ts)) {
          latestVisited = { unit: u, lessonId: l.id, title: l.title, ts };
        }
      }
    }
    if (latestVisited) return latestVisited;

    for (const u of units) {
      for (const l of u.lessons) {
        if (!progressMap[l.id]?.completed) {
          return { unit: u, lessonId: l.id, title: l.title, ts: '' };
        }
      }
    }
    return units[0]?.lessons[0]
      ? {
          unit: units[0],
          lessonId: units[0].lessons[0].id,
          title: units[0].lessons[0].title,
          ts: '',
        }
      : null;
  }, [units, progressMap]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return null;

    const lessonHits: Array<{
      unit: UnitDocument;
      lessonId: string;
      lessonNumber: number;
      title: string;
      subtitle?: string;
    }> = [];
    const qaHits: Array<{
      unit: UnitDocument;
      qaId: string;
      question: string;
      marksLabel: string;
    }> = [];

    for (const u of units) {
      for (const l of u.lessons) {
        const hay = `${u.titleEn} ${u.titleNe} ${l.title} ${l.subtitle || ''}`.toLowerCase();
        if (hay.includes(q)) {
          lessonHits.push({
            unit: u,
            lessonId: l.id,
            lessonNumber: l.lessonNumber,
            title: l.title,
            subtitle: l.subtitle,
          });
        }
      }
      for (const qa of u.qas) {
        if (qa.question.toLowerCase().includes(q)) {
          qaHits.push({
            unit: u,
            qaId: qa.id,
            question: qa.question,
            marksLabel: qa.marksLabel,
          });
        }
      }
    }
    return {
      lessons: lessonHits.slice(0, 8),
      qas: qaHits.slice(0, 8),
    };
  }, [searchQuery, units]);

  const strokeRadius = 26;
  const circumference = 2 * Math.PI * strokeRadius;
  const strokeDashoffset = circumference - (stats.pct / 100) * circumference;

  return (
    <div className="space-y-8">
      {/* Academic Hero & Progress Summary */}
      <section className="rounded-2xl border border-[#EFE7D6] dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs p-5 sm:p-7 shadow-xs">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-3">
            <p className="text-xs font-semibold text-[#7A0B5B] dark:text-[#F472B6]">
              कक्षा १२ · सामाजिक अध्ययन तथा जीवनोपयोगी शिक्षा (NEB)
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight text-balance">
              Class 12 Social Studies Study Hub
            </h1>
            <p className="text-sm sm:text-[15px] text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
              Mobile-friendly unit notes, lesson trackers, and solved NEB question-answer banks cached locally for offline study on Android and desktop.
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400 pt-1">
              <span className="font-mono-num">{units.length} Units cached</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">{stats.totalLessons} Lessons</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">{stats.totalQAs} Q&As</span>
              <span aria-hidden="true">·</span>
              {!isOnline ? (
                <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-medium">
                  <WifiOff className="w-3.5 h-3.5" />
                  Offline viewing active
                </span>
              ) : (
                <span>
                  {lastSyncAt
                    ? `Synced ${new Date(lastSyncAt).toLocaleDateString()}`
                    : 'Ready for GitHub sync'}
                </span>
              )}
            </div>
          </div>

          {/* Progress Ring & Continue Action */}
          <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col xl:flex-row items-start sm:items-center lg:items-stretch xl:items-center justify-between gap-4 pt-4 lg:pt-0 border-t lg:border-t-0 lg:border-l border-[#EFE7D6] dark:border-slate-800 lg:pl-6">
            <div className="flex items-center gap-4">
              <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
                <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
                  <circle
                    cx="32"
                    cy="32"
                    r={strokeRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="6"
                    className="text-[#F3ECE0] dark:text-slate-800"
                  />
                  <circle
                    cx="32"
                    cy="32"
                    r={strokeRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    className="text-[#D80B6D] dark:text-[#F472B6] transition-all duration-300"
                  />
                </svg>
                <span className="absolute font-mono-num text-sm font-bold text-slate-900 dark:text-white">
                  {stats.pct}%
                </span>
              </div>
              <div className="space-y-0.5">
                <div className="font-mono-num text-sm font-semibold text-slate-900 dark:text-white">
                  {stats.completedLessons} / {stats.totalLessons} Lessons
                </div>
                <div className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
                  {stats.masteredQAs} / {stats.totalQAs} Q&As mastered
                </div>
              </div>
            </div>

            {continueTarget && (
              <button
                type="button"
                onClick={() => onOpenUnit(continueTarget.unit.id, continueTarget.lessonId)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#D80B6D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#B8085C] transition-colors min-h-[44px] whitespace-nowrap shrink-0"
              >
                <span>Resume Unit {continueTarget.unit.unitNumber}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            )}
          </div>
        </div>

        {/* Instant Offline Search */}
        <div className="mt-6 pt-5 border-t border-[#EFE7D6] dark:border-slate-800">
          <label htmlFor="dashboard-search" className="sr-only">
            Search units, lessons, or exam questions
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="dashboard-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search lessons, Nepali topics, or exam questions offline (e.g. सहरीकरण, लिच्छवि, HDI)..."
              className="w-full rounded-xl border border-[#EBE2CE] dark:border-slate-700 bg-[#FCF8EE] dark:bg-slate-800/70 pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#D80B6D] dark:focus:ring-[#F472B6] min-h-[44px]"
            />
          </div>

          {searchResults && (
            <div className="mt-4 space-y-4">
              {searchResults.lessons.length === 0 && searchResults.qas.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 py-2">
                  No matching lessons or questions found for "{searchQuery}".
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {searchResults.lessons.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Matching Lessons
                      </h3>
                      <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
                        {searchResults.lessons.map((hit) => (
                          <button
                            key={hit.lessonId}
                            type="button"
                            onClick={() => onOpenUnit(hit.unit.id, hit.lessonId)}
                            className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors min-h-[44px]"
                          >
                            <div className="text-xs text-[#7A0B5B] dark:text-[#F472B6] font-medium">
                              Unit {hit.unit.unitNumber} · Lesson {hit.lessonNumber}
                            </div>
                            <div className="text-sm font-medium text-slate-900 dark:text-white line-clamp-1">
                              {hit.title}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {searchResults.qas.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Matching Exam Questions
                      </h3>
                      <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
                        {searchResults.qas.map((hit) => (
                          <button
                            key={hit.qaId}
                            type="button"
                            onClick={() => onOpenUnitQA(hit.unit.id)}
                            className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors min-h-[44px]"
                          >
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              Unit {hit.unit.unitNumber} · {hit.marksLabel}
                            </div>
                            <div className="text-sm font-medium text-slate-900 dark:text-white line-clamp-2">
                              {hit.question}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Curriculum Units Section */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              Curriculum Units
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Select a unit to read lesson notes or practice unit-wise exam questions.
            </p>
          </div>
          <span className="font-mono-num text-xs text-slate-500 dark:text-slate-400 shrink-0">
            {units.length} Total Units
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
          {units.map((unit) => {
            const lessonCount = unit.lessons.length;
            const completedCount = unit.lessons.filter((l) =>
              Boolean(progressMap[l.id]?.completed)
            ).length;
            const unitPct = lessonCount > 0 ? Math.round((completedCount / lessonCount) * 100) : 0;
            const masteredQACount = unit.qas.filter((q) =>
              Boolean(qaMasteryMap[q.id]?.mastered)
            ).length;

            return (
              <article
                key={unit.id}
                className="flex flex-col justify-between rounded-2xl border border-[#EFE7D6] dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs p-5 hover:border-[#D80B6D]/45 dark:hover:border-[#F472B6]/40 transition-colors shadow-xs"
              >
                <div>
                  {/* Quiet 1-line unboxed text kicker */}
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono-num font-semibold text-[#7A0B5B] dark:text-[#F472B6]">
                      Unit {String(unit.unitNumber).padStart(2, '0')}
                    </span>
                    <span className="font-mono-num">
                      {lessonCount} Lesson{lessonCount !== 1 ? 's' : ''} · {unit.qas.length} Q&As
                    </span>
                  </div>

                  <h3 className="mt-2 font-display text-lg font-bold text-slate-900 dark:text-white leading-snug">
                    {unit.titleEn}
                  </h3>
                  <p className="mt-1 text-sm font-medium text-slate-600 dark:text-slate-300 leading-snug">
                    {unit.titleNe}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-[#F3ECE0] dark:border-slate-800 space-y-3.5">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1.5">
                        {unitPct === 100 && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#0EA96B] dark:text-emerald-400" />
                        )}
                        <span className="font-mono-num">
                          {completedCount}/{lessonCount} lessons completed
                        </span>
                      </span>
                      <span className="font-mono-num font-semibold text-slate-700 dark:text-slate-300">
                        {unitPct}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#F5EFE0] dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#F2B729] transition-all duration-300"
                        style={{ width: `${unitPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onOpenUnit(unit.id)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#7A0B5B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#600848] transition-colors min-h-[44px] whitespace-nowrap"
                    >
                      <BookOpen className="w-3.5 h-3.5 shrink-0" />
                      <span>Read Notes</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenUnitQA(unit.id)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#EBE2CE] dark:border-slate-700 bg-[#FCF8EE] dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-[#F7EEDB] dark:hover:bg-slate-700 transition-colors min-h-[44px] whitespace-nowrap"
                    >
                      <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                      <span className="font-mono-num">
                        Q&As ({masteredQACount}/{unit.qas.length})
                      </span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};
