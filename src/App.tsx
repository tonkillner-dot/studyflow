import { useEffect, useMemo, useState, useCallback } from "react";
import {
  BookOpen,
  PlayCircle,
  CheckCircle2,
  ClipboardCheck,
  ChevronLeft,
  ChevronRight,
  Home,
  GraduationCap,
  Sparkles,
  Award,
  Layers,
  PlusCircle,
} from "lucide-react";
import { COURSES, ALL_LESSONS } from "./data/courses";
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

export function App() {
  const [selectedCourseId, setSelectedCourseId] = useState<string>(COURSES[0].id);
  const [activeDrillId, setActiveDrillId] = useState<string | null>(() => getRouteFromHash());
  const [activeTab, setActiveTab] = useState<"lesson" | "quiz">("lesson");
  const [partFilter, setPartFilter] = useState<"all" | 1 | 2>("all");
  const [progress, setProgress] = useState<UserProgress>(() => loadProgress());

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

  const activeCourse = useMemo(
    () => COURSES.find((c) => c.id === selectedCourseId) ?? COURSES[0],
    [selectedCourseId]
  );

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

  const filteredDrills = useMemo(() => {
    if (partFilter === "all") return courseLessons;
    return courseLessons.filter((d) => d.part === partFilter);
  }, [courseLessons, partFilter]);

  const nextUnfinishedDrill = useMemo(() => {
    return courseLessons.find((d) => !progress.completedDrills.includes(d.id)) ?? courseLessons[0];
  }, [courseLessons, progress.completedDrills]);

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-sky-50 via-white to-amber-50/40">
      {/* Top Navbar with International StudyFlow Brand + Mandatory Credit */}
      <header className="sticky top-0 z-40 border-b border-blue-200/80 bg-white/95 backdrop-blur-md shadow-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <button
            type="button"
            onClick={() => navigateTo(null)}
            className="flex items-center gap-2.5 text-left cursor-pointer group"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-800 to-blue-600 text-white shadow-sm group-hover:scale-105 transition">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-amber-400 px-2 py-0.5 text-xs font-extrabold tracking-wide text-blue-950">
                  StudyFlow
                </span>
                <span className="text-base sm:text-lg font-extrabold text-blue-950">
                  คลังบทเรียนอัตโนมัติ
                </span>
              </div>
              <div className="text-xs font-medium text-blue-700">
                ครูนภรัฐ • โรงเรียนบ้านส้อเด่นพัฒนา
              </div>
            </div>
          </button>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden sm:flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-blue-900">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>
                เรียนแล้ว {completedInCourse}/{courseLessons.length} บท
              </span>
              <span className="text-sky-300">|</span>
              <Award className="h-4 w-4 text-amber-500" />
              <span>
                ทำถูก {totalCorrect}/{totalQuestionsInCourse} ข้อ
              </span>
            </div>

            {activeDrill && (
              <button
                type="button"
                onClick={() => navigateTo(null)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-3.5 py-2 text-xs sm:text-sm font-bold text-white hover:bg-blue-800 cursor-pointer"
              >
                <Home className="h-4 w-4" />
                <span>หน้าหลัก</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        {!activeDrill ? (
          /* ================= HOME DASHBOARD ================= */
          <div className="space-y-6">
            {/* Multi-Subject / Multi-Course Selector Bar */}
            <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-200 bg-white px-4 py-3 shadow-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 mr-1">
                  <Layers className="h-4 w-4 text-blue-700" />
                  รายวิชา / ชุดบทเรียน:
                </span>
                {COURSES.map((course) => {
                  const selected = course.id === activeCourse.id;
                  return (
                    <button
                      key={course.id}
                      type="button"
                      onClick={() => {
                        setSelectedCourseId(course.id);
                        setPartFilter("all");
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs sm:text-sm font-bold transition cursor-pointer ${
                        selected
                          ? "bg-blue-800 text-white shadow-xs"
                          : "bg-sky-50 text-blue-900 hover:bg-sky-100"
                      }`}
                    >
                      <span>{course.shortLabel}</span>
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[11px] ${
                          selected ? "bg-amber-400 text-blue-950" : "bg-white text-blue-800"
                        }`}
                      >
                        {course.lessons.length} บท
                      </span>
                    </button>
                  );
                })}
                <span className="inline-flex items-center gap-1 rounded-xl border border-dashed border-sky-300 bg-sky-50/60 px-3 py-1.5 text-xs font-medium text-sky-800">
                  <PlusCircle className="h-3.5 w-3.5" />
                  พร้อมเพิ่มวิชาและบทเรียนอื่นในอนาคต
                </span>
              </div>
            </section>

            {/* Hero Section */}
            <section className="relative overflow-hidden rounded-3xl border-2 border-blue-200 bg-gradient-to-br from-blue-900 via-blue-700 to-sky-500 p-6 sm:p-8 text-white shadow-lg">
              <div className="grid gap-6 md:grid-cols-[1.3fr_0.7fr] items-center">
                <div className="space-y-4">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-300 px-3.5 py-1 text-xs sm:text-sm font-extrabold text-blue-950 shadow-xs">
                    <Sparkles className="h-4 w-4" />
                    {activeCourse.subject} • ระดับชั้น {activeCourse.grade}
                  </span>
                  <h1 className="text-2xl sm:text-4xl font-extrabold leading-snug">
                    {activeCourse.title}
                    <span className="block text-amber-300 text-xl sm:text-2xl mt-1">
                      กดดูสไลด์ทีละขั้น หรือเปิดเล่นอัตโนมัติเหมือนวิดีโอ!
                    </span>
                  </h1>
                  <p className="font-itim text-base sm:text-lg text-blue-100 leading-relaxed max-w-2xl">
                    {activeCourse.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => navigateTo(nextUnfinishedDrill.id, "lesson")}
                      className="inline-flex items-center gap-2 rounded-2xl bg-amber-400 px-5 py-3 text-sm sm:text-base font-extrabold text-blue-950 shadow-md hover:bg-amber-300 transition cursor-pointer"
                    >
                      <PlayCircle className="h-5 w-5" />
                      {completedInCourse > 0
                        ? `เรียนต่อ: Drill ${String(nextUnfinishedDrill.number).padStart(2, "0")}`
                        : "เริ่มเรียน Drill 01 ทันที"}
                    </button>

                    <div className="rounded-2xl bg-white/15 px-4 py-2.5 text-xs sm:text-sm font-semibold text-blue-50 backdrop-blur-xs">
                      ตอนที่ 1 ปรนัย 11 บท • ตอนที่ 2 ระบายเลข 4 บท
                    </div>
                  </div>
                </div>

                {/* Figma Cover Preview */}
                <div className="flex justify-center">
                  <div className="w-48 sm:w-56 overflow-hidden rounded-2xl border-4 border-amber-300/90 bg-white shadow-2xl rotate-1 hover:rotate-0 transition">
                    <img
                      src={activeCourse.coverUrl}
                      alt={`ปกหนังสือ${activeCourse.title}`}
                      className="w-full h-auto block"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Filter & Summary Row */}
            <section className="flex flex-wrap items-center justify-between gap-3">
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
                        ? "bg-blue-800 text-white shadow-sm"
                        : "bg-white text-slate-700 border border-blue-200 hover:bg-blue-50"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="sm:hidden flex items-center gap-2 text-xs font-bold text-blue-900 bg-white border border-blue-200 rounded-xl px-3 py-1.5">
                <span>
                  เรียนแล้ว {completedInCourse}/{courseLessons.length}
                </span>
                <span>•</span>
                <span>
                  ถูก {totalCorrect}/{totalQuestionsInCourse}
                </span>
              </div>
            </section>

            {/* 15 Drills Cards Grid */}
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredDrills.map((d) => {
                const isDone = progress.completedDrills.includes(d.id);
                const qMap = progress.quizAnswers[d.id] ?? {};
                const qDone = Object.keys(qMap).length;
                const qRight = Object.values(qMap).filter((x) => x.correct).length;

                return (
                  <div
                    key={d.id}
                    className="group flex flex-col justify-between rounded-2xl border-2 border-blue-100 bg-white p-5 shadow-xs hover:border-blue-400 hover:shadow-md transition"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                            d.part === 1
                              ? "bg-[#1e3a8a] text-white"
                              : "bg-amber-400 text-blue-950"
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

                      <h3 className="text-base font-bold text-blue-950 leading-snug group-hover:text-blue-700 transition">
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
                          className="rounded-xl border border-blue-200 bg-sky-50 px-3 py-1.5 text-xs font-bold text-blue-900 hover:bg-sky-100 cursor-pointer"
                        >
                          ฝึกโจทย์
                        </button>
                        <button
                          type="button"
                          onClick={() => navigateTo(d.id, "lesson")}
                          className="inline-flex items-center gap-1 rounded-xl bg-blue-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-800 cursor-pointer"
                        >
                          <PlayCircle className="h-3.5 w-3.5" />
                          เข้าเรียน
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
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
                className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-bold text-blue-900 hover:bg-blue-50 cursor-pointer"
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

            {/* Master Theme Solid Blue Rounded Banner (NO border-left!) */}
            <div className="master-blue-banner rounded-2xl p-5 sm:p-6 shadow-md flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-[#1e3a8a] border border-blue-300/40 px-2.5 py-0.5 text-xs font-extrabold text-white">
                    Drill {String(activeDrill.number).padStart(2, "0")} • ตอนที่ {activeDrill.part}
                  </span>
                  <span className="text-xs font-semibold text-[#bfdbfe]">
                    ตัวชี้วัด {activeDrill.indicator}
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-white">
                  {activeDrill.shortTitle}
                </h1>
              </div>

              <div className="rounded-xl bg-white/15 px-4 py-2 text-right">
                <div className="text-xs text-[#bfdbfe]">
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
                    ? "bg-blue-800 text-white shadow-sm"
                    : "bg-white text-slate-700 border border-blue-200 hover:bg-blue-50"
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
                    : "bg-white text-slate-700 border border-emerald-200 hover:bg-emerald-50"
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

      <footer className="mt-10 border-t border-blue-100 bg-white/80 py-5 text-center text-xs sm:text-sm text-slate-600">
        <span className="font-bold text-blue-900">StudyFlow</span> • จัดทำโดย{" "}
        <span className="font-bold text-blue-900">นายนภรัฐ อุดเต็น (ครูนภรัฐ)</span> •
        โรงเรียนบ้านส้อเด่นพัฒนา
      </footer>
    </div>
  );
}

export default App;
