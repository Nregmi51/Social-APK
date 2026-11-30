export interface TextRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
}

export type ContentBlock =
  | {
      type: 'heading';
      level: 1 | 2 | 3;
      text: string;
      isImportant?: boolean;
    }
  | {
      type: 'paragraph';
      text: string;
      runs?: TextRun[];
      isImportant?: boolean;
      isCallout?: boolean;
      calloutTone?: 'info' | 'warning' | 'highlight';
    }
  | {
      type: 'list';
      items: { text: string; runs?: TextRun[]; level: number }[];
    }
  | {
      type: 'table';
      headers: string[];
      rows: string[][];
      caption?: string;
    };

export type MarksCategory = '1' | '5' | '8' | 'exercise' | 'general';

export interface QAItem {
  id: string;
  unitId: string;
  lessonNumber: number | null;
  lessonTitle?: string;
  marks: MarksCategory;
  marksLabel: string;
  sourceTag: string;
  question: string;
  answerBlocks: ContentBlock[];
  isImportant?: boolean;
}

export interface LessonModule {
  id: string;
  unitId: string;
  lessonNumber: number;
  title: string;
  subtitle?: string;
  pages?: string;
  blocks: ContentBlock[];
  qaIds: string[];
  estimatedMinutes: number;
}

export interface UnitDocument {
  id: string;
  unitNumber: number;
  fileName: string;
  sha: string;
  sizeBytes: number;
  syncedAt: string;
  titleEn: string;
  titleNe: string;
  summary: string;
  overviewBlocks: ContentBlock[];
  lessons: LessonModule[];
  qas: QAItem[];
  revisionChecklist: string[];
}

export interface LessonProgress {
  completed: boolean;
  completedAt?: string;
  lastVisitedAt?: string;
  bookmarked?: boolean;
}

export interface QAMastery {
  mastered: boolean;
  bookmarked?: boolean;
  lastReviewedAt?: string;
}

export interface SyncLogEntry {
  timestamp: string;
  status: 'success' | 'up-to-date' | 'error';
  message: string;
  updatedFiles?: string[];
}

export interface AppSettings {
  repoSlug: string;
  branch: string;
  syncIntervalMinutes: number; // 0 = manual only, 5, 15, 30, 60
  darkMode: boolean;
  fontSizeScale: 'sm' | 'md' | 'lg';
}
