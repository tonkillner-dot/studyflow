import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import {
  BookOpen,
  PlayCircle,
  CheckCircle2,
  ClipboardCheck,
  ChevronLeft,
  ChevronRight,
  Home,
  Award,
  Search,
  Sparkles,
  ArrowRight,
  Layers,
} from "lucide-react";
import { COURSES, ALL_LESSONS, GRADE_ROOMS, EXAM_TRACKS, ExamTrack } from "./data/courses";
import { UserProgress } from "./types/lesson";
import { HyperLessonPlayer } from "./components/HyperLessonPlayer";
import { PracticeQuiz } from "./components/PracticeQuiz";

const STORAGE_KEY = "onet6_math_progress_v1";

function loadProgress(): UserProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as UserProgress;
      return {
        completedDrills: Array.isArray(parsed.completedDrills) ? parsed.completedDrills : [],
        quizAnswers: parsed.quizAnswers && typeof parsed.quizAnswers === "object" ? parsed.quizAnswers : {},
      };
    }
  } catch {
    // ignore storage errors
  }
  return { completedDrills: [], quizAnswers: {} };
}

function getRouteFromHash(): string | null {
  const hash = window.location.hash.replace(/^#\/?/, "").trim();
  if (!hash) return null;
  const match = ALL_LESSONS.find((d) => d.id === hash);
  return match ? match.id : null;
}

const FAN_THEME_CLASSES: Record<ExamTrack["theme"], { card: string; badge: string; desc: string; cta: string }> = {
  blue: {
    card: "bg-gradient-to-br from-blue-800 via-blue-700 to-sky-500 text-white border border-blue-600 shadow-lg",
    badge: "bg-amber-400 text-slate-950",
    desc: "text-blue-100",
    cta: "text-amber-300",
  },
  violet: {
    card: "bg-violet-50 text-violet-950 border border-violet-200 hover:border-violet-300",
    badge: "bg-violet-600 text-white",
    desc: "text-violet-900/80",
    cta: "text-violet-700",
  },
  amber: {
    card: "bg-amber-50 text-amber-950 border border-amber-200 hover:border-amber-300",
    badge: "bg-amber-500 text-white",
    desc: "text-amber-950/80",
    cta: "text-amber-800",
  },
  emerald: {
    card: "bg-emerald-50 text-emerald-950 border border-emerald-200 hover:border-emerald-300",
    badge: "bg-emerald-600 text-white",
    desc: "text-emerald-950/80",
    cta: "text-emerald-800",
  },
};

export function App() {
  const [selectedGradeId, setSelectedGradeId] = useState<string>("p6");
  const [openFanId, setOpenFanId] = useState<string>("onet");
  const [activeDrillId, setActiveDrillId] = useState<string | null>(() => getRouteFromHash());
  const [activeTab, setActiveTab] = useState<"lesson" | "quiz">("lesson");
  const [partFilter, setPartFilter] = useState<"all" | 1 | 2>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [progress, setProgress] = useState<UserProgress>(() => loadProgress());

  const gradesSectionRef = useRef<HTMLElement>(null);
  const catalogSectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onHashChange = () => {
      setActiveDrillId(getRouteFromHash());
      setActiveTab("lesson");
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // ignore storage errors
    }
  }, [progress]);

  const navigateTo = useCallback((drillId: string | null, tab: "lesson" | "quiz" = "lesson") => {
    window.location.hash = drillId ? `#/${drillId}` : "#/";
    setActiveDrillId(drillId);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleLessonComplete = useCallback((drillId: string) => {
    setProgress((prev) => {
      if (prev.completedDrills.includes(drillId)) return prev;
      return { ...prev, completedDrills: [...prev.completedDrills, drillId] };
    });
  }, []);

  const handleAnswerSubmit = useCallback(
    (drillId: string, questionNumber: number, userAnswer: string, correct: boolean) => {
      setProgress((prev) => ({
        ...prev,
        quizAnswers: {
          ...prev.quizAnswers,
          [drillId]: {
            ...(prev.quizAnswers[drillId] ?? {}),
            [questionNumber]: { userAnswer, correct },
          },
        },
      }));
    },
    []
  );

  const handleResetDrillQuiz = useCallback((drillId: string) => {
    setProgress((prev) => {
      const nextQuiz = { ...prev.quizAnswers };
      delete nextQuiz[drillId];
      return { ...prev, quizAnswers: nextQuiz };
    });
  }, []);

  const activeCourse = COURSES[0];
  const courseLessons = activeCourse.lessons;
  const totalQuestionsInCourse = useMemo(
    () => courseLessons.reduce((sum, l) => sum + l.questions.length, 0),
    [courseLessons]
  );

  const completedInCourse = useMemo(
    () => courseLessons.filter((l) => progress.completedDrills.includes(l.id)).length,
    [courseLessons, progress.completedDrills]
  );

  const totalCorrect = useMemo(() => {
    return courseLessons.reduce((sum, lesson) => {
      const map = progress.quizAnswers[lesson.id] ?? {};
      return sum + Object.values(map).filter((x) => x.correct).length;
    }, 0);
  }, [courseLessons, progress.quizAnswers]);

  const activeDrill = useMemo(
    () => (activeDrillId ? ALL_LESSONS.find((d) => d.id === activeDrillId) ?? null : null),
    [activeDrillId]
  );

  const selectedGrade = useMemo(
    () => GRADE_ROOMS.find((g) => g.id === selectedGradeId) ?? GRADE_ROOMS[5],
    [selectedGradeId]
  );

  const filteredDrills = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return courseLessons.filter((d) => {
      const matchPart = partFilter === "all" || d.part === partFilter;
      if (!matchPart) return false;
      if (!q) return true;
      const hay = `drill ${String(d.number).padStart(2, "0")} ${d.shortTitle} ${d.indicator}`.toLowerCase();
      return hay.includes(q);
    });
  }, [courseLessons, partFilter, searchQuery]);

  const nextUnfinishedDrill = useMemo(() => {
    return courseLessons.find((d) => !progress.completedDrills.includes(d.id)) ?? courseLessons[0];
  }, [courseLessons, progress.completedDrills]);

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      {/* Sticky Minimalist Style J Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <button
            type="button"
            onClick={() => navigateTo(null)}
            className="flex items-center gap-3 text-left cursor-pointer group"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-950 text-white font-extrabold text-sm shadow-xs group-hover:scale-105 transition">
              SF
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base sm:text-lg font-extrabold tracking-tight text-slate-950">
                  StudyFlow
                </span>
                <span className="hidden sm:inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                  คลังบทเรียนอัตโนมัติ
                </span>
              </div>
              <div className="text-xs font-medium text-slate-500">
                ครูนภรัฐ • โรงเรียนบ้านส้อเด่นพัฒนา
              </div>
            </div>
          </button>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden sm:flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-slate-700">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>
                เรียนแล้ว {completedInCourse}/{courseLessons.length} บท
              </span>
              <span className="text-slate-300">|</span>
              <Award className="h-4 w-4 text-amber-500" />
              <span>
                ทำถูก {totalCorrect}/{totalQuestionsInCourse} ข้อ
              </span>
            </div>

            {activeDrill ? (
              <button
                type="button"
                onClick={() => navigateTo(null)}
                className="inline-flex items-center gap-1.5 rounded-full bg-slate-950 px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-slate-800 cursor-pointer"
              >
                <Home className="h-4 w-4" />
                <span>หน้าหลัก</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigateTo(nextUnfinishedDrill.id, "lesson")}
                className="inline-flex items-center gap-1.5 rounded-full bg-slate-950 px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-slate-800 cursor-pointer"
              >
                <PlayCircle className="h-4 w-4 text-amber-300" />
                <span>เริ่มเรียนเลย</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Infinite Kinetic Marquee Ribbon (Style J signature) */}
      {!activeDrill && (
        <div className="border-b border-slate-200 bg-amber-300 py-2.5 overflow-hidden">
          <div className="marquee-track text-xs sm:text-sm font-extrabold text-slate-950 gap-8 px-4">
            <span>✦ ห้องเรียน ป.1 – ป.6</span>
            <span>✦ เตรียมสอบ O-NET</span>
            <span>✦ ติวเข้า ม.1</span>
            <span>✦ ติวเข้า ม.4</span>
            <span>✦ สไลด์สอนทีละขั้น & เล่นเป็นวิดีโอ</span>
            <span>✦ เสียงครูอธิบายภาษาไทย</span>
            <span>✦ เฉลยละเอียด 150 ข้อ</span>
            <span>✦ ห้องเรียน ป.1 – ป.6</span>
            <span>✦ เตรียมสอบ O-NET</span>
            <span>✦ ติวเข้า ม.1</span>
            <span>✦ ติวเข้า ม.4</span>
            <span>✦ สไลด์สอนทีละขั้น & เล่นเป็นวิดีโอ</span>
            <span>✦ เสียงครูอธิบายภาษาไทย</span>
            <span>✦ เฉลยละเอียด 150 ข้อ</span>
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 sm:py-9">
        {!activeDrill ? (
          /* ================= STYLE J HOME LANDING PAGE ================= */
          <div className="space-y-12">
            {/* Kinetic Hero */}
            <section className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr] items-center rounded-3xl border border-slate-200 bg-slate-50/70 p-6 sm:p-10">
              <div className="space-y-5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-950 px-3.5 py-1 text-xs font-bold text-amber-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  StudyFlow • เรียนเข้าใจทีละขั้นทุกช่วงชั้น
                </span>
                <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-950 leading-[1.18]">
                  กดสไลด์เรียนทีละขั้น
                  <span className="block text-blue-700 mt-1">
                    หรือเล่นเป็นวิดีโอได้ทันที
                  </span>
                </h1>
                <p className="font-itim text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                  คลังบทเรียนออนไลน์สำหรับนักเรียนตั้งแต่ ป.1 ถึง ป.6 และโซนเตรียมสอบ (O-NET, เข้า ม.1, เข้า ม.4)
                  พร้อมเสียงครูอธิบายและแบบฝึกหัดตรวจคำตอบอัตโนมัติ
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => navigateTo(nextUnfinishedDrill.id, "lesson")}
                    className="inline-flex items-center gap-2 rounded-2xl bg-slate-950 px-6 py-3.5 text-sm sm:text-base font-extrabold text-white shadow-md hover:bg-blue-700 transition cursor-pointer"
                  >
                    <PlayCircle className="h-5 w-5 text-amber-300" />
                    {completedInCourse > 0
                      ? `เรียนต่อ: Drill ${String(nextUnfinishedDrill.number).padStart(2, "0")}`
                      : "เริ่มเรียน O-NET ป.6 ทันที"}
                  </button>

                  <button
                    type="button"
                    onClick={() => gradesSectionRef.current?.scrollIntoView({ behavior: "smooth" })}
                    className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-300 bg-white px-5 py-3.5 text-sm font-bold text-slate-800 hover:bg-slate-100 transition cursor-pointer"
                  >
                    <Layers className="h-4 w-4 text-blue-700" />
                    <span>ดูห้องเรียน ป.1–ป.6</span>
                  </button>
                </div>

                <div className="sm:hidden flex items-center gap-2 text-xs font-bold text-slate-700 bg-white border border-slate-200 rounded-xl px-3.5 py-2 w-fit">
                  <span>เรียนแล้ว {completedInCourse}/{courseLessons.length} บท</span>
                  <span>•</span>
                  <span>ถูก {totalCorrect}/{totalQuestionsInCourse} ข้อ</span>
                </div>
              </div>

              {/* Cover Showcase */}
              <div className="flex flex-col items-center gap-3">
                <div className="relative rounded-3xl border border-slate-200 bg-white p-4 shadow-lg">
                  <img
                    src={activeCourse.coverUrl}
                    alt={`ปกหนังสือ${activeCourse.title}`}
                    className="w-44 sm:w-52 rounded-2xl block"
                  />
                </div>
                <span className="text-xs font-bold text-slate-500">
                  ชุดปัจจุบัน: คณิตศาสตร์ O-NET ป.6 (15 แนว • 150 ข้อ)
                </span>
              </div>
            </section>

            {/* 1. ห้องเรียนตามระดับชั้น ป.1 - ป.6 (Segmented Selector + Live Box) */}
            <section ref={gradesSectionRef} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-slate-950">
                    1. ห้องเรียนตามระดับชั้น (ป.1 – ป.6)
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500">
                    กดเลือกระดับชั้นเพื่อดูรายวิชาและบทเรียนในแต่ละชั้น
                  </p>
                </div>

                <div className="inline-flex flex-wrap gap-1.5 rounded-2xl bg-slate-100 p-1.5">
                  {GRADE_ROOMS.map((room) => {
                    const active = room.id === selectedGrade.id;
                    return (
                      <button
                        key={room.id}
                        type="button"
                        onClick={() => setSelectedGradeId(room.id)}
                        className={`rounded-xl px-4 py-1.5 text-xs sm:text-sm font-extrabold transition cursor-pointer ${
                          active
                            ? "bg-slate-950 text-white shadow-xs"
                            : "text-slate-600 hover:bg-white/80 hover:text-slate-950"
                        }`}
                      >
                        {room.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-3xl border border-slate-200 bg-slate-50 p-6 flex flex-wrap items-center justify-between gap-5">
                <div className="space-y-2 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-blue-100 px-3 py-0.5 text-xs font-extrabold text-blue-800">
                      ห้องเรียนที่เลือก
                    </span>
                    {selectedGrade.ready ? (
                      <span className="rounded-full bg-emerald-100 px-3 py-0.5 text-xs font-bold text-emerald-800">
                        ✓ เปิดให้เข้าเรียนแล้ว
                      </span>
                    ) : (
                      <span className="rounded-full bg-slate-200 px-3 py-0.5 text-xs font-bold text-slate-600">
                        พื้นที่รองรับบทเรียนใหม่
                      </span>
                    )}
                  </div>
                  <h3 className="text-2xl font-extrabold text-slate-950">{selectedGrade.fullName}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{selectedGrade.summary}</p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {selectedGrade.subjects.map((sub) => (
                      <span
                        key={sub}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700"
                      >
                        {sub}
                      </span>
                    ))}
                  </div>
                </div>

                {selectedGrade.ready ? (
                  <button
                    type="button"
                    onClick={() => catalogSectionRef.current?.scrollIntoView({ behavior: "smooth" })}
                    className="inline-flex items-center gap-2 rounded-2xl bg-slate-950 px-6 py-3.5 text-xs sm:text-sm font-extrabold text-white hover:bg-blue-700 transition cursor-pointer"
                  >
                    <span>เข้าห้องเรียน {selectedGrade.label}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-3 text-xs font-semibold text-slate-500">
                    พร้อมเพิ่มรายวิชาและสไลด์ในอนาคต
                  </div>
                )}
              </div>
            </section>

            {/* 2. โซนเตรียมสอบ (Interactive Elastic Expanding Fan Cards) */}
            <section className="space-y-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-slate-950">
                  2. โซนเตรียมสอบ (O-NET • เข้า ม.1 • เข้า ม.4 • สนามสอบอื่น)
                </h2>
                <p className="text-xs sm:text-sm text-slate-500">
                  เอาเมาส์ชี้หรือแตะที่การ์ดเพื่อขยายดูรายละเอียดของแต่ละสนามสอบ
                </p>
              </div>

              <div className="flex flex-col md:flex-row gap-3 md:min-h-[260px]">
                {EXAM_TRACKS.map((track) => {
                  const isOpen = openFanId === track.id;
                  const cls = FAN_THEME_CLASSES[track.theme];
                  return (
                    <div
                      key={track.id}
                      onMouseEnter={() => setOpenFanId(track.id)}
                      onClick={() => {
                        setOpenFanId(track.id);
                        if (track.ready) {
                          catalogSectionRef.current?.scrollIntoView({ behavior: "smooth" });
                        }
                      }}
                      className={`fan-card ${isOpen ? "is-open" : ""} ${cls.card} rounded-3xl p-6 flex flex-col justify-between cursor-pointer`}
                    >
                      <div className="space-y-3">
                        <span className={`inline-block rounded-lg px-2.5 py-0.5 text-xs font-extrabold ${cls.badge}`}>
                          {track.badge}
                        </span>
                        <h3 className="text-xl sm:text-2xl font-extrabold">{track.title}</h3>
                        <p className={`text-xs sm:text-sm leading-relaxed ${cls.desc} ${isOpen ? "opacity-100" : "md:line-clamp-2 opacity-85"}`}>
                          {track.description}
                        </p>
                      </div>

                      <div className={`pt-4 text-xs sm:text-sm font-extrabold ${cls.cta}`}>
                        {track.ctaLabel}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* 3. คลังบทเรียนที่เปิดสอนแล้ว (O-NET คณิตศาสตร์ ป.6 - 15 แนว) */}
            <section ref={catalogSectionRef} className="space-y-5 pt-2 border-t border-slate-200">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <span className="inline-block rounded-full bg-blue-100 px-3 py-0.5 text-xs font-extrabold text-blue-800">
                    พร้อมเข้าเรียนครบทั้ง 15 บท
                  </span>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-slate-950 mt-1.5">
                    คลังบทเรียน: {activeCourse.title}
                  </h2>
                </div>

                <div className="relative w-full sm:w-72">
                  <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ค้นหาบทเรียน เช่น เศษส่วน, วงกลม..."
                    className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2 text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:border-slate-950 focus:outline-none"
                  />
                </div>
              </div>

              {/* Filter Tabs */}
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: "all" as const, label: `ทั้งหมด (${courseLessons.length} บท)` },
                  { id: 1 as const, label: "ตอนที่ 1 : ปรนัย (11 บท)" },
                  { id: 2 as const, label: "ตอนที่ 2 : ระบายตัวเลข (4 บท)" },
                ].map((f) => (
                  <button
                    key={String(f.id)}
                    type="button"
                    onClick={() => setPartFilter(f.id)}
                    className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
                      partFilter === f.id
                        ? "bg-slate-950 text-white shadow-xs"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {/* Lesson Cards Grid */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredDrills.map((d) => {
                  const isDone = progress.completedDrills.includes(d.id);
                  const qMap = progress.quizAnswers[d.id] ?? {};
                  const qDone = Object.keys(qMap).length;
                  const qRight = Object.values(qMap).filter((x) => x.correct).length;

                  return (
                    <div
                      key={d.id}
                      className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs hover:border-slate-950 hover:shadow-md transition"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                              d.part === 1
                                ? "bg-slate-950 text-white"
                                : "bg-amber-300 text-slate-950"
                            }`}
                          >
                            Drill {String(d.number).padStart(2, "0")} • ตอนที่ {d.part}
                          </span>
                          {isDone ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              เรียนแล้ว
                            </span>
                          ) : (
                            <span className="text-xs font-semibold text-slate-500">
                              ข้อละ {d.scoreLabel} คะแนน
                            </span>
                          )}
                        </div>

                        <h3 className="text-base font-bold text-slate-950 leading-snug group-hover:text-blue-700 transition">
                          {d.shortTitle}
                        </h3>

                        <div className="text-xs font-medium text-slate-500">
                          ตัวชี้วัด {d.indicator} • {d.slides.length} สไลด์ • {d.questions.length} ข้อฝึก
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-600">
                          {qDone > 0 ? `แบบฝึก: ถูก ${qRight}/${qDone}` : "ยังไม่เริ่มทำโจทย์"}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => navigateTo(d.id, "quiz")}
                            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-100 cursor-pointer"
                          >
                            ฝึกโจทย์
                          </button>
                          <button
                            type="button"
                            onClick={() => navigateTo(d.id, "lesson")}
                            className="inline-flex items-center gap-1 rounded-xl bg-slate-950 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-700 transition cursor-pointer"
                          >
                            <PlayCircle className="h-3.5 w-3.5 text-amber-300" />
                            เข้าเรียน
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {filteredDrills.length === 0 && (
                  <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500">
                    ไม่พบบทเรียนที่ตรงกับคำค้น "{searchQuery}"
                  </div>
                )}
              </div>
            </section>
          </div>
        ) : (
          /* ================= LESSON & PRACTICE VIEW ================= */
          <div className="space-y-5">
            {/* Breadcrumb & Prev/Next Chapter */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => navigateTo(null)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-bold text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
                ดูบทเรียนทั้งหมด ({courseLessons.length} บท)
              </button>

              <div className="flex items-center gap-2">
                {activeDrill.number > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      navigateTo(`drill-${String(activeDrill.number - 1).padStart(2, "0")}`)
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    บทก่อนหน้า
                  </button>
                )}
                {activeDrill.number < courseLessons.length && (
                  <button
                    type="button"
                    onClick={() =>
                      navigateTo(`drill-${String(activeDrill.number + 1).padStart(2, "0")}`)
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    บทถัดไป
                    <ChevronRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Sleek Kinetic Style J Chapter Banner */}
            <div className="rounded-3xl bg-slate-950 text-white p-5 sm:p-6 shadow-md flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-amber-300 px-2.5 py-0.5 text-xs font-extrabold text-slate-950">
                    Drill {String(activeDrill.number).padStart(2, "0")} • ตอนที่ {activeDrill.part}
                  </span>
                  <span className="text-xs font-semibold text-slate-300">
                    ตัวชี้วัด {activeDrill.indicator}
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-white">
                  {activeDrill.shortTitle}
                </h1>
              </div>

              <div className="rounded-2xl bg-white/10 px-4 py-2 text-right">
                <div className="text-xs text-slate-300">
                  {activeDrill.questionType === "choice"
                    ? "ข้อสอบปรนัย 4 ตัวเลือก"
                    : "แบบระบายตัวเลข"}
                </div>
                <div className="text-sm sm:text-base font-extrabold text-amber-300">
                  ข้อละ {activeDrill.scoreLabel} คะแนน
                </div>
              </div>
            </div>

            {/* Mode Switcher Tabs */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setActiveTab("lesson")}
                className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold transition cursor-pointer ${
                  activeTab === "lesson"
                    ? "bg-slate-950 text-white shadow-sm"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <BookOpen className="h-4 w-4" />
                <span>สไลด์สอนทีละขั้น & เล่นเป็นวิดีโอ ({activeDrill.slides.length} สไลด์)</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("quiz")}
                className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold transition cursor-pointer ${
                  activeTab === "quiz"
                    ? "bg-emerald-700 text-white shadow-sm"
                    : "bg-slate-100 text-slate-700 hover:bg-emerald-50"
                }`}
              >
                <ClipboardCheck className="h-4 w-4" />
                <span>ฝึกทำโจทย์จริง ({activeDrill.questions.length} ข้อ)</span>
              </button>
            </div>

            {/* Active Mode Body */}
            {activeTab === "lesson" ? (
              <HyperLessonPlayer
                drill={activeDrill}
                onComplete={handleLessonComplete}
                onStartQuiz={() => setActiveTab("quiz")}
              />
            ) : (
              <PracticeQuiz
                drill={activeDrill}
                savedAnswers={progress.quizAnswers[activeDrill.id] ?? {}}
                onAnswerSubmit={handleAnswerSubmit}
                onResetDrill={handleResetDrillQuiz}
                onGoNextDrill={
                  activeDrill.number < courseLessons.length
                    ? () =>
                        navigateTo(`drill-${String(activeDrill.number + 1).padStart(2, "0")}`)
                    : undefined
                }
              />
            )}
          </div>
        )}
      </main>

      <footer className="mt-10 border-t border-slate-200 bg-slate-50 py-5 text-center text-xs sm:text-sm text-slate-600">
        <span className="font-bold text-slate-950">StudyFlow</span> • จัดทำโดย{" "}
        <span className="font-bold text-slate-950">นายนภรัฐ อุดเต็น (ครูนภรัฐ)</span> •
        โรงเรียนบ้านส้อเด่นพัฒนา
      </footer>
    </div>
  );
}

export default App;
