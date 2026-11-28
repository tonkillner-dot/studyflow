import drillsRaw from "./drills.json";
import { DrillLesson } from "../types/lesson";

export interface Course {
  id: string;
  subject: string;
  grade: string;
  title: string;
  shortLabel: string;
  description: string;
  coverUrl: string;
  lessons: DrillLesson[];
}

function normalizeUrl(url?: string): string | undefined {
  if (!url) return undefined;
  return url.startsWith("/") ? `.${url}` : url;
}

const normalizedOnetMath: DrillLesson[] = (drillsRaw as DrillLesson[]).map((lesson) => ({
  ...lesson,
  examples: lesson.examples.map((ex) => ({
    ...ex,
    figureUrl: normalizeUrl(ex.figureUrl),
  })),
  slides: lesson.slides.map((s) => ({
    ...s,
    figureUrl: normalizeUrl(s.figureUrl),
  })),
  questions: lesson.questions.map((q) => ({
    ...q,
    figureUrl: normalizeUrl(q.figureUrl),
  })),
}));

export const COURSES: Course[] = [
  {
    id: "math-onet-p6",
    subject: "คณิตศาสตร์",
    grade: "ป.6",
    title: "พิชิต O-NET คณิตศาสตร์ ป.6 (ครบ 15 แนว)",
    shortLabel: "คณิตศาสตร์ • O-NET ป.6",
    description:
      "สรุปหลักการคิด จุดตายที่ข้อสอบชอบหลอก ตัวอย่างข้อสอบจริงพร้อมคำอธิบายทีละขั้น และคลังฝึกทำโจทย์จริง 150 ข้อพร้อมเฉลยละเอียดทุกข้อ",
    coverUrl: "./cover.png",
    lessons: normalizedOnetMath,
  },
];

export const ALL_LESSONS: DrillLesson[] = COURSES.flatMap((c) => c.lessons);
