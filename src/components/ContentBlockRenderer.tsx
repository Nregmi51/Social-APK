import React from 'react';
import { AlertTriangle, BookmarkCheck, Info } from 'lucide-react';
import type { ContentBlock, TextRun } from '../types/study';

interface ContentBlockRendererProps {
  blocks: ContentBlock[];
  fontSizeScale?: 'sm' | 'md' | 'lg';
  compact?: boolean;
}

const RenderRuns: React.FC<{ text: string; runs?: TextRun[] }> = ({ text, runs }) => {
  if (!runs || runs.length === 0) {
    return <>{text}</>;
  }
  return (
    <>
      {runs.map((run, idx) => {
        if (run.bold && run.italic) {
          return (
            <strong key={idx} className="font-semibold italic text-slate-950 dark:text-white">
              {run.text}
            </strong>
          );
        }
        if (run.bold) {
          return (
            <strong key={idx} className="font-semibold text-slate-950 dark:text-white">
              {run.text}
            </strong>
          );
        }
        if (run.italic) {
          return (
            <em key={idx} className="italic">
              {run.text}
            </em>
          );
        }
        return <React.Fragment key={idx}>{run.text}</React.Fragment>;
      })}
    </>
  );
};

export const ContentBlockRenderer: React.FC<ContentBlockRendererProps> = ({
  blocks,
  fontSizeScale = 'md',
  compact = false,
}) => {
  const textSizeClass =
    fontSizeScale === 'sm'
      ? 'text-[14px] leading-[1.65]'
      : fontSizeScale === 'lg'
        ? 'text-[17px] leading-[1.75]'
        : 'text-[15.5px] leading-[1.7]';

  return (
    <div className={compact ? 'space-y-2.5' : 'space-y-4'}>
      {blocks.map((block, idx) => {
        if (block.type === 'heading') {
          if (block.level === 1) {
            return (
              <h3
                key={idx}
                className="font-display text-lg sm:text-xl font-semibold text-slate-900 dark:text-white pt-3 pb-1 border-b border-slate-200 dark:border-slate-800"
              >
                {block.text}
              </h3>
            );
          }
          if (block.level === 2) {
            return (
              <h4
                key={idx}
                className="text-base sm:text-[17px] font-semibold text-[#7A0B5B] dark:text-[#F472B6] pt-2"
              >
                {block.text}
              </h4>
            );
          }
          return (
            <h5
              key={idx}
              className="text-sm sm:text-[15px] font-semibold text-slate-800 dark:text-slate-200 pt-1"
            >
              {block.text}
            </h5>
          );
        }

        if (block.type === 'paragraph') {
          if (block.isCallout) {
            const toneStyles =
              block.calloutTone === 'warning'
                ? 'bg-[#FFF8E6] dark:bg-amber-950/25 border-[#F2B729]/50 dark:border-amber-800/60 text-amber-950 dark:text-amber-100'
                : block.calloutTone === 'highlight'
                  ? 'bg-[#FDF2F8] dark:bg-pink-950/25 border-[#D80B6D]/25 dark:border-pink-800/60 text-slate-900 dark:text-slate-100'
                  : 'bg-[#FAF6EB] dark:bg-slate-800/60 border-[#EBE2CE] dark:border-slate-700 text-slate-800 dark:text-slate-200';

            return (
              <div
                key={idx}
                className={`rounded-xl border p-3.5 sm:p-4 flex items-start gap-3 ${toneStyles} ${textSizeClass}`}
              >
                {block.calloutTone === 'warning' ? (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-1 text-[#D97706] dark:text-amber-400" />
                ) : block.calloutTone === 'highlight' ? (
                  <BookmarkCheck className="w-4 h-4 shrink-0 mt-1 text-[#D80B6D] dark:text-[#F472B6]" />
                ) : (
                  <Info className="w-4 h-4 shrink-0 mt-1 text-[#2757D6] dark:text-sky-400" />
                )}
                <p className="whitespace-pre-line">
                  <RenderRuns text={block.text} runs={block.runs} />
                </p>
              </div>
            );
          }

          return (
            <p
              key={idx}
              className={`text-slate-700 dark:text-slate-300 whitespace-pre-line ${textSizeClass}`}
            >
              <RenderRuns text={block.text} runs={block.runs} />
            </p>
          );
        }

        if (block.type === 'list') {
          return (
            <ul
              key={idx}
              className={`space-y-2 pl-5 list-disc marker:text-[#D80B6D] dark:marker:text-[#F472B6] text-slate-700 dark:text-slate-300 ${textSizeClass}`}
            >
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx} className="pl-1">
                  <RenderRuns text={item.text} runs={item.runs} />
                </li>
              ))}
            </ul>
          );
        }

        if (block.type === 'table') {
          return (
            <div
              key={idx}
              className="overflow-x-auto rounded-xl border border-[#EFE7D6] dark:border-slate-800 bg-white dark:bg-slate-900"
            >
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="bg-[#FDF8E8] dark:bg-slate-800/90 border-b border-[#EFE7D6] dark:border-slate-700">
                    {block.headers.map((header, hIdx) => (
                      <th
                        key={hIdx}
                        className="px-3.5 py-2.5 font-semibold text-slate-900 dark:text-slate-100 whitespace-pre-line min-w-[110px]"
                      >
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3ECE0] dark:divide-slate-800">
                  {block.rows.map((row, rIdx) => (
                    <tr
                      key={rIdx}
                      className="hover:bg-[#FFFBF0] dark:hover:bg-slate-800/40 transition-colors"
                    >
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className="px-3.5 py-2.5 text-slate-700 dark:text-slate-300 align-top whitespace-pre-line font-mono-num"
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        return null;
      })}
    </div>
  );
};
