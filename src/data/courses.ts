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

export interface GradeRoom {
  id: string;
  label: string;
  fullName: string;
  subjects: string[];
  summary: string;
  ready: boolean;
  linkedCourseId?: string;
}

export interface ExamTrack {
  id: string;
  badge: string;
  title: string;
  description: string;
  ready: boolean;
  theme: "blue" | "violet" | "amber" | "emerald";
  ctaLabel: string;
  linkedCourseId?: string;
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

export const GRADE_ROOMS: GradeRoom[] = [
  {
    id: "p1",
    label: "ป.1",
    fullName: "ประถมศึกษาปีที่ 1 (ป.1)",
    subjects: ["คณิตศาสตร์", "ภาษาไทย", "ภาษาอังกฤษ"],
    summary: "ปูพื้นฐานจำนวน 1–100 การบวก ลบ รูปเรขาคณิตเบื้องต้น และทักษะการอ่านเขียน ป.1 (เตรียมเพิ่มบทเรียน)",
    ready: false,
  },
  {
    id: "p2",
    label: "ป.2",
    fullName: "ประถมศึกษาปีที่ 2 (ป.2)",
    subjects: ["คณิตศาสตร์", "ภาษาไทย", "ภาษาอังกฤษ"],
    summary: "สูตรคูณ การหาร เวลา ความยาว น้ำหนัก และโจทย์ปัญหา 2 ขั้นตอน (เตรียมเพิ่มบทเรียน)",
    ready: false,
  },
  {
    id: "p3",
    label: "ป.3",
    fullName: "ประถมศึกษาปีที่ 3 (ป.3)",
    subjects: ["คณิตศาสตร์", "ภาษาไทย", "วิทยาศาสตร์"],
    summary: "เศษส่วน เวลา เงินตรา รูปเรขาคณิต และเตรียมประเมินคุณภาพผู้เรียน NT ป.3 (เตรียมเพิ่มบทเรียน)",
    ready: false,
  },
  {
    id: "p4",
    label: "ป.4",
    fullName: "ประถมศึกษาปีที่ 4 (ป.4)",
    subjects: ["คณิตศาสตร์", "วิทยาศาสตร์", "ภาษาอังกฤษ"],
    summary: "การดำเนินการระคน มุม เส้นขนาน ทศนิยม และพื้นที่สี่เหลี่ยมมุมฉาก (เตรียมเพิ่มบทเรียน)",
    ready: false,
  },
  {
    id: "p5",
    label: "ป.5",
    fullName: "ประถมศึกษาปีที่ 5 (ป.5)",
    subjects: ["คณิตศาสตร์", "วิทยาศาสตร์", "ภาษาอังกฤษ"],
    summary: "บัญญัติไตรยางศ์ ร้อยละ ปริมาตร รูปสี่เหลี่ยม และกราฟเส้น (เตรียมเพิ่มบทเรียน)",
    ready: false,
  },
  {
    id: "p6",
    label: "ป.6",
    fullName: "ประถมศึกษาปีที่ 6 (ป.6)",
    subjects: ["คณิตศาสตร์ O-NET (พร้อมเรียน)", "เตรียมเข้า ม.1"],
    summary: "พร้อมชุดติว O-NET คณิตศาสตร์ ป.6 ครบ 15 แนว (130 สไลด์ • 150 ข้อฝึกจริง) และเชื่อมต่อสู่เนื้อหา ป.6 ทุกวิชา",
    ready: true,
    linkedCourseId: "math-onet-p6",
  },
];

export const EXAM_TRACKS: ExamTrack[] = [
  {
    id: "onet",
    badge: "READY • 15 แนว",
    title: "เตรียมสอบ O-NET",
    description:
      "ครบ 15 แนวข้อสอบจริง ป.6 (130 สไลด์ + 150 ข้อฝึก) กดเล่นเป็นวิดีโอหรือสไลด์ทีละขั้นได้ทันที พร้อมเสียงครูอธิบาย",
    ready: true,
    theme: "blue",
    ctaLabel: "▶ เข้าเรียน O-NET ป.6",
    linkedCourseId: "math-onet-p6",
  },
  {
    id: "m1",
    badge: "EXAM PREP",
    title: "เข้า ม.1",
    description:
      "คลังแนวข้อสอบคัดเลือกเข้า ม.1 ทั้งห้องเรียนพิเศษ (Gifted / EP) และห้องเรียนปกติ ครบคณิต–วิทย์–อังกฤษ",
    ready: false,
    theme: "violet",
    ctaLabel: "เตรียมเปิดคอร์สเร็วๆ นี้",
  },
  {
    id: "m4",
    badge: "EXAM PREP",
    title: "เข้า ม.4",
    description:
      "สรุปสูตรลัดเนื้อหา ม.ต้น และโจทย์คิดวิเคราะห์เข้มข้น สำหรับเตรียมสอบเข้า ม.4 โรงเรียนชั้นนำ",
    ready: false,
    theme: "amber",
    ctaLabel: "เตรียมเปิดคอร์สเร็วๆ นี้",
  },
  {
    id: "other",
    badge: "MORE EXAMS",
    title: "สนามสอบอื่นๆ",
    description:
      "พื้นที่รองรับการติว RT ป.1, NT ป.3, สอบแข่งขัน สพฐ. และ สสวท. ขยายเพิ่มบทเรียนใหม่ได้ไม่จำกัด",
    ready: false,
    theme: "emerald",
    ctaLabel: "พร้อมขยายเพิ่มในอนาคต",
  },
];
