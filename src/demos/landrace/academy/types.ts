export type CourseId = 'operational-analytics' | 'retail-strategy' | 'compliance-mastery';
export type Step = 'video' | 'takeaways' | 'workbook' | 'quiz';

export interface QuizQuestion {
  question: string;
  options: readonly [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

export type WorkbookPrompt =
  | { kind: 'scale'; prompt: string; low: string; high: string }
  | { kind: 'ticks'; prompt: string; options: readonly string[] }
  | { kind: 'text'; prompt: string; helper?: string };

export interface LessonVideo {
  file: string;
  section: string;
  position: string;
  seconds: number;
}

export interface Lesson {
  title: string;
  summary: string;
  minutesInFull: number;
  video: LessonVideo;
  takeaways: readonly string[];
  workbook: readonly WorkbookPrompt[];
  quiz: readonly QuizQuestion[];
}

export interface Chapter {
  title: string;
  lessonCount: number;
  hasOpenLesson: boolean;
}

export interface Course {
  id: CourseId;
  status: 'sample' | 'approved';
  title: string;
  sentence: string;
  summary: string;
  lessonCount: number;
  hours: number;
  outcomes: readonly string[];
  chapters: readonly Chapter[];
  lesson: Lesson;
}

export interface StepProps {
  lesson: Lesson;
  isActive: boolean;
  nextLabel: string;
  onNext: () => void;
}
