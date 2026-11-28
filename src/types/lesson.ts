export interface KeyConceptItem {
  title: string;
  details: string[];
}

export interface ExamTrapItem {
  title: string;
  detail: string;
}

export interface ExampleStep {
  title: string;
  detail: string;
  narration: string;
}

export interface WorkedExample {
  label: string;
  problem: string;
  figureUrl?: string;
  choices?: string[];
  steps: ExampleStep[];
  answer: string;
}

export type SlideKind =
  | "intro"
  | "concept"
  | "trap"
  | "example-problem"
  | "example-step"
  | "example-answer"
  | "recap";

export interface LessonSlide {
  id: string;
  kind: SlideKind;
  badge: string;
  title: string;
  subtitle?: string;
  duration: number;
  start: number;
  explanation: string;
  narration: string;
  figureUrl?: string;
  problemText?: string;
  choices?: string[];
  concepts?: KeyConceptItem[];
  traps?: ExamTrapItem[];
  completedSteps?: { title: string; detail: string }[];
  activeStep?: {
    index: number;
    total: number;
    title: string;
    detail: string;
  };
  answerText?: string;
  recapPoints?: string[];
}

export interface PracticeQuestion {
  number: number;
  prompt: string;
  figureUrl?: string;
  choices?: string[];
  answer: string;
  answerCode?: string;
  solution: string;
}

export interface DrillLesson {
  id: string;
  number: number;
  part: 1 | 2;
  title: string;
  shortTitle: string;
  indicator: string;
  scoreLabel: string;
  questionType: "choice" | "numeric";
  totalDuration: number;
  keyConcepts: KeyConceptItem[];
  examTraps: ExamTrapItem[];
  examples: WorkedExample[];
  slides: LessonSlide[];
  questions: PracticeQuestion[];
}

export interface UserProgress {
  completedDrills: string[];
  quizAnswers: Record<string, Record<number, { userAnswer: string; correct: boolean }>>;
}
