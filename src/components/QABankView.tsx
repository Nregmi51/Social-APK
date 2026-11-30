import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Search,
} from 'lucide-react';
import { ContentBlockRenderer } from './ContentBlockRenderer';
import type { MarksCategory, QAMastery, UnitDocument } from '../types/study';

interface QABankViewProps {
  units: UnitDocument[];
  initialUnitId?: string;
  initialLessonNumber?: number;
  qaMasteryMap: Record<string, QAMastery>;
  fontSizeScale: 'sm' | 'md' | 'lg';
  onToggleMastered: (qaId: string) => void;
  onToggleBookmark: (qaId: string) => void;
}

export const QABankView: React.FC<QABankViewProps> = ({
  units,
  initialUnitId = 'all',
  initialLessonNumber = 0,
  qaMasteryMap,
  fontSizeScale,
  onToggleMastered,
  onToggleBookmark,
}) => {
  const [unitFilter, setUnitFilter] = useState<string>(initialUnitId);
  const [lessonFilter, setLessonFilter] = useState<number>(initialLessonNumber);
  const [marksFilter, setMarksFilter] = useState<'all' | MarksCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'review' | 'bookmarked' | 'mastered'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [studyMode, setStudyMode] = useState<'reveal' | 'expanded'>('reveal');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [visibleLimit, setVisibleLimit] = useState(25);

  useEffect(() => {
    setUnitFilter(initialUnitId);
    setLessonFilter(initialLessonNumber);
    setVisibleLimit(25);
  }, [initialUnitId, initialLessonNumber]);

  const selectedUnit = useMemo(
    () => (unitFilter === 'all' ? null : units.find((u) => u.id === unitFilter) || null),
    [units, unitFilter]
  );

  const filteredQAs = useMemo(() => {
    const qLower = searchQuery.trim().toLowerCase();
    const list: Array<{
      unitNumber: number;
      unitTitleEn: string;
      qa: UnitDocument['qas'][number];
    }> = [];

    for (const u of units) {
      if (unitFilter !== 'all' && u.id !== unitFilter) continue;
      for (const qa of u.qas) {
        if (lessonFilter > 0 && qa.lessonNumber !== lessonFilter) continue;
        if (marksFilter !== 'all' && qa.marks !== marksFilter) continue;

        const m = qaMasteryMap[qa.id];
        if (statusFilter === 'mastered' && !m?.mastered) continue;
        if (statusFilter === 'review' && m?.mastered) continue;
        if (statusFilter === 'bookmarked' && !m?.bookmarked) continue;

        if (qLower) {
          const ansText = qa.answerBlocks
            .map((b) =>
              b.type === 'paragraph' || b.type === 'heading'
                ? b.text
                : b.type === 'list'
                  ? b.items.map((it) => it.text).join(' ')
                  : ''
            )
            .join(' ')
            .toLowerCase();
          if (!qa.question.toLowerCase().includes(qLower) && !ansText.includes(qLower)) {
            continue;
          }
        }

        list.push({ unitNumber: u.unitNumber, unitTitleEn: u.titleEn, qa });
      }
    }
    return list;
  }, [units, unitFilter, lessonFilter, marksFilter, statusFilter, searchQuery, qaMasteryMap]);

  const visibleQAs = filteredQAs.slice(0, visibleLimit);

  const toggleReveal = (qaId: string) => {
    setRevealedIds((prev) => ({ ...prev, [qaId]: !prev[qaId] }));
  };

  return (
    <div className="space-y-6">
      {/* Header & Mode Switch */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Unit-Wise Question & Answer Bank
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Mobile-friendly solved textbook exercises and NEB exam questions organized by unit and marks.
          </p>
        </div>

        {/* Segmented Study Mode Toggle */}
        <div className="inline-flex items-center p-1 rounded-xl border border-[#EBE2CE] dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 self-start md:self-auto shrink-0">
          <button
            type="button"
            onClick={() => setStudyMode('reveal')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors min-h-[38px] whitespace-nowrap ${
              studyMode === 'reveal'
                ? 'bg-[#7A0B5B] text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <EyeOff className="w-3.5 h-3.5" />
            <span>Tap to Reveal</span>
          </button>
          <button
            type="button"
            onClick={() => setStudyMode('expanded')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors min-h-[38px] whitespace-nowrap ${
              studyMode === 'expanded'
                ? 'bg-[#7A0B5B] text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Show All Answers</span>
          </button>
        </div>
      </div>

      {/* Filters Card */}
      <section className="rounded-2xl border border-[#EFE7D6] dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs p-4 sm:p-5 space-y-4 shadow-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label
              htmlFor="qa-unit-filter"
              className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5"
            >
              Unit
            </label>
            <select
              id="qa-unit-filter"
              value={unitFilter}
              onChange={(e) => {
                setUnitFilter(e.target.value);
                setLessonFilter(0);
                setVisibleLimit(25);
              }}
              className="w-full rounded-xl border border-[#EBE2CE] dark:border-slate-700 bg-[#FCF8EE] dark:bg-slate-800 px-3 py-2 text-sm font-medium text-slate-900 dark:text-white min-h-[44px]"
            >
              <option value="all">All Units ({units.reduce((s, u) => s + u.qas.length, 0)})</option>
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  Unit {u.unitNumber}: {u.titleEn} ({u.qas.length})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="qa-lesson-filter"
              className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5"
            >
              Lesson
            </label>
            <select
              id="qa-lesson-filter"
              value={lessonFilter}
              disabled={!selectedUnit}
              onChange={(e) => {
                setLessonFilter(Number(e.target.value));
                setVisibleLimit(25);
              }}
              className="w-full rounded-xl border border-[#EBE2CE] dark:border-slate-700 bg-[#FCF8EE] dark:bg-slate-800 px-3 py-2 text-sm font-medium text-slate-900 dark:text-white min-h-[44px] disabled:opacity-50"
            >
              <option value={0}>All Lessons in Unit</option>
              {selectedUnit?.lessons.map((l) => (
                <option key={l.id} value={l.lessonNumber}>
                  पाठ {l.lessonNumber}: {l.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="qa-marks-filter"
              className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5"
            >
              Question Type / Marks
            </label>
            <select
              id="qa-marks-filter"
              value={marksFilter}
              onChange={(e) => {
                setMarksFilter(e.target.value as 'all' | MarksCategory);
                setVisibleLimit(25);
              }}
              className="w-full rounded-xl border border-[#EBE2CE] dark:border-slate-700 bg-[#FCF8EE] dark:bg-slate-800 px-3 py-2 text-sm font-medium text-slate-900 dark:text-white min-h-[44px]"
            >
              <option value="all">All Marks & Exercises</option>
              <option value="1">1 Mark (अति छोटो प्रश्न)</option>
              <option value="5">5 Marks (छोटो प्रश्न)</option>
              <option value="8">8 Marks (लामो प्रश्न)</option>
              <option value="exercise">Textbook Exercise</option>
              <option value="general">General Exam Questions</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="qa-status-filter"
              className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5"
            >
              Practice Status
            </label>
            <select
              id="qa-status-filter"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as typeof statusFilter);
                setVisibleLimit(25);
              }}
              className="w-full rounded-xl border border-[#EBE2CE] dark:border-slate-700 bg-[#FCF8EE] dark:bg-slate-800 px-3 py-2 text-sm font-medium text-slate-900 dark:text-white min-h-[44px]"
            >
              <option value="all">All Questions</option>
              <option value="review">Needs Review</option>
              <option value="bookmarked">Saved / Bookmarked</option>
              <option value="mastered">Mastered</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleLimit(25);
              }}
              placeholder="Filter questions or answers by keyword..."
              aria-label="Filter questions or answers"
              className="w-full rounded-xl border border-[#EBE2CE] dark:border-slate-700 bg-[#FCF8EE] dark:bg-slate-800 pl-10 pr-4 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 min-h-[44px] focus:outline-none focus:ring-2 focus:ring-[#D80B6D]"
            />
          </div>
          <div className="font-mono-num text-xs text-slate-500 dark:text-slate-400 shrink-0">
            Showing {visibleQAs.length} of {filteredQAs.length} questions
          </div>
        </div>
      </section>

      {/* Q&A Cards List */}
      {filteredQAs.length === 0 ? (
        <div className="rounded-2xl border border-[#EFE7D6] dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 p-8 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            No questions match your current filters. Try switching to All Units or clearing your search.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleQAs.map(({ unitNumber, qa }) => {
            const mastery = qaMasteryMap[qa.id];
            const isMastered = Boolean(mastery?.mastered);
            const isBookmarked = Boolean(mastery?.bookmarked);
            const isAnswerVisible = studyMode === 'expanded' || Boolean(revealedIds[qa.id]);

            return (
              <article
                key={qa.id}
                className="rounded-2xl border border-[#EFE7D6] dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs overflow-hidden shadow-xs"
              >
                <div className="p-4 sm:p-6 space-y-3">
                  {/* Unboxed Metadata Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono-num font-semibold text-[#7A0B5B] dark:text-[#F472B6]">
                        Unit {unitNumber}
                      </span>
                      {qa.lessonNumber && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num">पाठ {qa.lessonNumber}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{qa.marksLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{qa.sourceTag}</span>
                      {isMastered && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#0EA96B] dark:text-emerald-400 font-semibold">
                            Mastered
                          </span>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onToggleBookmark(qa.id)}
                        aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark question'}
                        className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border transition-colors ${
                          isBookmarked
                            ? 'border-[#F2B729] bg-[#FFF8E1] text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                            : 'border-[#EBE2CE] dark:border-slate-700 text-slate-500 hover:bg-[#FCF8EE] dark:hover:bg-slate-800'
                        }`}
                      >
                        <Bookmark className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleMastered(qa.id)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors min-h-[40px] whitespace-nowrap ${
                          isMastered
                            ? 'bg-[#0EA96B] text-white hover:bg-[#0B8F5A]'
                            : 'border border-[#EBE2CE] dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-[#FCF8EE] dark:hover:bg-slate-800'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>{isMastered ? 'Mastered' : 'Mark Mastered'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Question Text */}
                  <h2 className="text-base sm:text-[17px] font-semibold text-slate-900 dark:text-white leading-relaxed">
                    {qa.question}
                  </h2>

                  {/* Tap-to-Reveal Trigger (in Reveal Mode) */}
                  {studyMode === 'reveal' && (
                    <button
                      type="button"
                      onClick={() => toggleReveal(qa.id)}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#FDF2F8] dark:bg-slate-800 px-4 py-2 text-xs font-semibold text-[#7A0B5B] dark:text-[#F472B6] hover:bg-[#FCE7F3] dark:hover:bg-slate-700 transition-colors min-h-[44px]"
                    >
                      {isAnswerVisible ? (
                        <>
                          <ChevronUp className="w-4 h-4" />
                          <span>Hide Model Answer</span>
                        </>
                      ) : (
                        <>
                          <ChevronDown className="w-4 h-4" />
                          <span>Reveal Model Answer</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                {/* Answer Area */}
                {isAnswerVisible && (
                  <div className="px-4 sm:px-6 pb-5 pt-4 border-t border-[#F3ECE0] dark:border-slate-800 bg-[#FCF8EE]/75 dark:bg-slate-950/40">
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                      Model Answer
                    </div>
                    <ContentBlockRenderer
                      blocks={qa.answerBlocks}
                      fontSizeScale={fontSizeScale}
                      compact
                    />
                  </div>
                )}
              </article>
            );
          })}

          {visibleLimit < filteredQAs.length && (
            <div className="pt-2 text-center">
              <button
                type="button"
                onClick={() => setVisibleLimit((n) => n + 25)}
                className="inline-flex items-center justify-center rounded-xl border border-[#EBE2CE] dark:border-slate-700 bg-white dark:bg-slate-900 px-6 py-3 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-[#FCF8EE] dark:hover:bg-slate-800 transition-colors min-h-[44px]"
              >
                Load More Questions ({filteredQAs.length - visibleLimit} remaining)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
