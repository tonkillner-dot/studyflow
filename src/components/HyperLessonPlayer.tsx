import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";
import gsap from "gsap";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  RotateCcw,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  BookOpen,
  ClipboardCheck,
  Lightbulb,
} from "lucide-react";
import { DrillLesson, LessonSlide } from "../types/lesson";
import { MathText } from "./MathText";

declare global {
  interface Window {
    __timelines?: Record<string, gsap.core.Timeline>;
    __hf?: { activeComposition?: string };
  }
}

interface HyperLessonPlayerProps {
  drill: DrillLesson;
  onComplete: (drillId: string) => void;
  onStartQuiz: () => void;
}

function formatSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

export const HyperLessonPlayer: React.FC<HyperLessonPlayerProps> = ({
  drill,
  onComplete,
  onStartQuiz,
}) => {
  const stageWrapperRef = useRef<HTMLDivElement>(null);
  const stageCanvasRef = useRef<HTMLDivElement>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const slideIdxRef = useRef<number>(0);

  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [displayTime, setDisplayTime] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [voiceOn, setVoiceOn] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const slides = drill.slides;
  const totalDuration = useMemo(
    () => slides.reduce((acc, s) => acc + s.duration, 0),
    [slides]
  );

  const activeSlide: LessonSlide = slides[activeSlideIdx] ?? slides[0];

  const speakText = useCallback((text: string, rate: number) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "th-TH";
    utter.rate = Math.min(1.35, Math.max(0.85, rate));
    window.speechSynthesis.speak(utter);
  }, []);

  const stopSpeech = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  // Build deterministic HyperFrames GSAP master timeline for all slides of this drill
  useEffect(() => {
    setActiveSlideIdx(0);
    slideIdxRef.current = 0;
    setIsPlaying(false);
    setDisplayTime(0);
    stopSpeech();

    const canvas = stageCanvasRef.current;
    if (!canvas) return;

    const ctx = gsap.context(() => {
      const master = gsap.timeline({
        paused: true,
        onUpdate: () => {
          const t = master.time();
          if (progressBarRef.current) {
            const pct = totalDuration > 0 ? Math.min(100, (t / totalDuration) * 100) : 0;
            progressBarRef.current.style.width = `${pct}%`;
          }
          setDisplayTime((prev) => (Math.floor(prev) !== Math.floor(t) ? t : prev));

          // Determine current slide from master time
          let foundIdx = slides.length - 1;
          for (let i = 0; i < slides.length; i++) {
            const s = slides[i];
            if (t >= s.start && t < s.start + s.duration) {
              foundIdx = i;
              break;
            }
          }
          if (foundIdx !== slideIdxRef.current) {
            slideIdxRef.current = foundIdx;
            setActiveSlideIdx(foundIdx);
            if (foundIdx === slides.length - 1) {
              onComplete(drill.id);
            }
          }
        },
        onComplete: () => {
          setIsPlaying(false);
          onComplete(drill.id);
        },
      });

      slides.forEach((s, idx) => {
        const slideSel = `[data-slide-id="${s.id}"]`;
        const el = canvas.querySelector(slideSel);
        if (!el) return;

        // Show only this slide during its window
        master.set(slideSel, { autoAlpha: 1, zIndex: 2 }, s.start);
        if (idx > 0) {
          master.set(`[data-slide-id="${slides[idx - 1].id}"]`, { autoAlpha: 0, zIndex: 1 }, s.start);
        }

        // Entrance animations (composited opacity & transform only)
        const badges = el.querySelectorAll('[data-anim="badge"]');
        const titles = el.querySelectorAll('[data-anim="title"]');
        const pops = el.querySelectorAll('[data-anim="pop"]');
        const steps = el.querySelectorAll('[data-anim="step"]');

        if (badges.length) {
          master.fromTo(
            badges,
            { opacity: 0, y: -12, scale: 0.96 },
            { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: "power2.out" },
            s.start + 0.05
          );
        }
        if (titles.length) {
          master.fromTo(
            titles,
            { opacity: 0, y: 16 },
            { opacity: 1, y: 0, duration: 0.55, ease: "power3.out" },
            s.start + 0.15
          );
        }
        if (pops.length) {
          master.fromTo(
            pops,
            { opacity: 0, y: 20, scale: 0.97 },
            { opacity: 1, y: 0, scale: 1, duration: 0.55, stagger: 0.25, ease: "back.out(1.2)" },
            s.start + 0.4
          );
        }
        if (steps.length) {
          master.fromTo(
            steps,
            { opacity: 0, x: -16 },
            { opacity: 1, x: 0, duration: 0.5, stagger: 0.22, ease: "power2.out" },
            s.start + 0.35
          );
        }
      });

      // Initialize at slide 0 revealed state (t = 1.6s or end of intro reveal)
      const firstReveal = Math.min(slides[0].duration * 0.45, 1.8);
      master.time(firstReveal);
      master.timeScale(playbackRate);

      timelineRef.current = master;
      window.__timelines = window.__timelines || {};
      window.__timelines[drill.id] = master;
      window.__hf = { activeComposition: drill.id };
    }, stageCanvasRef);

    return () => {
      stopSpeech();
      ctx.revert();
    };
  }, [drill.id, slides, totalDuration, onComplete, stopSpeech]);

  // Sync playback rate
  useEffect(() => {
    if (timelineRef.current) {
      timelineRef.current.timeScale(playbackRate);
    }
  }, [playbackRate]);

  // Speak when slide changes while playing + voiceOn
  useEffect(() => {
    if (isPlaying && voiceOn && activeSlide) {
      speakText(activeSlide.narration, playbackRate);
    }
  }, [activeSlideIdx, isPlaying, voiceOn, activeSlide, playbackRate, speakText]);

  // Fullscreen listener
  useEffect(() => {
    const handler = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, []);

  const goToSlide = useCallback(
    (idx: number, autoPlayAfter = false) => {
      const clamped = Math.max(0, Math.min(slides.length - 1, idx));
      const target = slides[clamped];
      const tl = timelineRef.current;
      if (!tl || !target) return;

      slideIdxRef.current = clamped;
      setActiveSlideIdx(clamped);

      if (clamped === slides.length - 1) {
        onComplete(drill.id);
      }

      if (autoPlayAfter) {
        tl.time(target.start);
        setDisplayTime(target.start);
        tl.play();
        setIsPlaying(true);
      } else {
        tl.pause();
        setIsPlaying(false);
        stopSpeech();
        // Scrub smoothly from start of slide to revealed pose
        const revealOffset = Math.min(target.duration - 0.15, 2.2);
        tl.time(target.start);
        gsap.to(tl, {
          time: target.start + revealOffset,
          duration: 0.55,
          ease: "power2.out",
          overwrite: true,
        });
        setDisplayTime(target.start + revealOffset);
      }
    },
    [slides, drill.id, onComplete, stopSpeech]
  );

  const togglePlay = useCallback(() => {
    const tl = timelineRef.current;
    if (!tl) return;
    if (isPlaying) {
      tl.pause();
      setIsPlaying(false);
      stopSpeech();
    } else {
      // If at end, restart from beginning
      if (tl.time() >= totalDuration - 0.25) {
        tl.time(0);
        slideIdxRef.current = 0;
        setActiveSlideIdx(0);
      } else {
        // Rewind slightly to start of current slide if paused mid-way? Continue smoothly from current time
        const curSlide = slides[slideIdxRef.current];
        if (voiceOn && curSlide) {
          speakText(curSlide.narration, playbackRate);
        }
      }
      tl.play();
      setIsPlaying(true);
    }
  }, [isPlaying, totalDuration, slides, voiceOn, playbackRate, speakText, stopSpeech]);

  const handleScrub = (e: React.MouseEvent<HTMLDivElement>) => {
    const tl = timelineRef.current;
    if (!tl) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetTime = ratio * totalDuration;
    tl.time(targetTime);
    setDisplayTime(targetTime);
  };

  const toggleFullscreen = async () => {
    if (!stageWrapperRef.current) return;
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else {
      await stageWrapperRef.current.requestFullscreen();
    }
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === "Space") {
        e.preventDefault();
        togglePlay();
      } else if (e.code === "ArrowRight") {
        e.preventDefault();
        goToSlide(activeSlideIdx + 1, false);
      } else if (e.code === "ArrowLeft") {
        e.preventDefault();
        goToSlide(activeSlideIdx - 1, false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [togglePlay, goToSlide, activeSlideIdx]);

  return (
    <div className="space-y-4">
      {/* HyperFrames Composition Stage + Controls */}
      <div
        ref={stageWrapperRef}
        className={`rounded-2xl overflow-hidden border-2 border-blue-200 bg-white shadow-lg ${
          isFullscreen ? "flex flex-col justify-center bg-slate-950 p-4" : ""
        }`}
      >
        {/* 16:9 HyperFrames Stage */}
        <div
          ref={stageCanvasRef}
          data-composition-id={drill.id}
          data-start="0"
          data-duration={totalDuration}
          className={`relative w-full overflow-hidden bg-gradient-to-br from-sky-50 via-white to-amber-50/70 ${
            isFullscreen
              ? "aspect-video max-h-[82vh] mx-auto rounded-xl shadow-2xl"
              : "min-h-[430px] sm:min-h-[470px] md:aspect-video"
          }`}
        >
          {/* Persistent Top Bar Inside Stage */}
          <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-blue-900 via-blue-700 to-blue-600 px-4 py-2.5 text-white shadow-sm">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-extrabold text-blue-950">
                Drill {String(drill.number).padStart(2, "0")}
              </span>
              <span className="text-xs sm:text-sm font-semibold text-blue-50">
                สไลด์ {activeSlideIdx + 1} / {slides.length}
              </span>
            </div>
            <div className="flex items-center gap-3 text-xs sm:text-sm">
              <span className="font-medium text-blue-100">
                ครูนภรัฐ • โรงเรียนบ้านส้อเด่นพัฒนา
              </span>
              <span className="rounded-md bg-white/15 px-2 py-0.5 font-mono text-xs text-white">
                {formatSec(displayTime)} / {formatSec(totalDuration)}
              </span>
            </div>
          </div>

          {/* All HyperFrames Slide Layers */}
          <div className="relative h-[calc(100%-46px)] min-h-[384px] w-full">
            {slides.map((slide, idx) => (
              <div
                key={slide.id}
                data-slide-id={slide.id}
                data-start={slide.start}
                data-duration={slide.duration}
                className="absolute inset-0 flex flex-col justify-center p-4 sm:p-7 overflow-y-auto"
                style={{
                  opacity: idx === 0 ? 1 : 0,
                  visibility: idx === 0 ? "visible" : "hidden",
                  zIndex: idx === 0 ? 2 : 1,
                }}
              >
                <SlideContent
                  slide={slide}
                  drill={drill}
                  onStartQuiz={onStartQuiz}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Video Scrubber & Dual Mode Controls */}
        <div className="border-t border-blue-100 bg-slate-50 px-4 py-3 space-y-3">
          {/* Segmented Timeline Scrubber */}
          <div className="space-y-1.5">
            <div
              onClick={handleScrub}
              title="คลิกเพื่อเลื่อนช่วงเวลา"
              className="relative flex h-3.5 w-full cursor-pointer overflow-hidden rounded-full bg-blue-100 ring-1 ring-blue-200"
            >
              {slides.map((s, idx) => (
                <div
                  key={s.id}
                  style={{ width: `${(s.duration / totalDuration) * 100}%` }}
                  className={`h-full border-r border-white/80 last:border-r-0 transition-colors ${
                    idx === activeSlideIdx ? "bg-blue-200/70" : "hover:bg-blue-200/40"
                  }`}
                />
              ))}
              <div
                ref={progressBarRef}
                className="pointer-events-none absolute left-0 top-0 h-full rounded-full bg-gradient-to-r from-blue-700 via-blue-500 to-amber-400 transition-[width] duration-75"
                style={{ width: "0%" }}
              />
            </div>
          </div>

          {/* Primary Controls Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Play / Prev / Next */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={togglePlay}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold shadow-sm transition cursor-pointer ${
                  isPlaying
                    ? "bg-amber-400 text-blue-950 hover:bg-amber-300"
                    : "bg-blue-700 text-white hover:bg-blue-800"
                }`}
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {isPlaying ? "หยุดชั่วคราว" : "▶ เล่นเป็นวิดีโอ"}
              </button>

              <button
                type="button"
                onClick={() => goToSlide(activeSlideIdx - 1, false)}
                disabled={activeSlideIdx === 0}
                className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-white px-3 py-2 text-sm font-semibold text-blue-900 shadow-xs hover:bg-blue-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <SkipBack className="h-4 w-4" />
                <span className="hidden sm:inline">ก่อนหน้า</span>
              </button>

              <button
                type="button"
                onClick={() => goToSlide(activeSlideIdx + 1, false)}
                disabled={activeSlideIdx === slides.length - 1}
                className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-white px-3 py-2 text-sm font-semibold text-blue-900 shadow-xs hover:bg-blue-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <span className="hidden sm:inline">ถัดไป</span>
                <SkipForward className="h-4 w-4" />
              </button>
            </div>

            {/* Speed, Voiceover, Fullscreen */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center rounded-xl border border-blue-200 bg-white p-0.5 text-xs font-semibold">
                {[0.75, 1, 1.25, 1.5].map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => setPlaybackRate(rate)}
                    className={`rounded-lg px-2 py-1 transition cursor-pointer ${
                      playbackRate === rate
                        ? "bg-blue-700 text-white"
                        : "text-slate-600 hover:bg-blue-50"
                    }`}
                  >
                    {rate}x
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  const next = !voiceOn;
                  setVoiceOn(next);
                  if (!next) {
                    stopSpeech();
                  } else if (activeSlide) {
                    speakText(activeSlide.narration, playbackRate);
                  }
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs sm:text-sm font-semibold transition cursor-pointer ${
                  voiceOn
                    ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                }`}
              >
                {voiceOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                <span>เสียงครูอธิบาย</span>
              </button>

              <button
                type="button"
                onClick={toggleFullscreen}
                title="ขยายเต็มจอ"
                className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Slide Step Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {slides.map((s, idx) => {
              const active = idx === activeSlideIdx;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => goToSlide(idx, false)}
                  className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                    active
                      ? "bg-blue-800 text-white shadow-xs"
                      : idx < activeSlideIdx
                      ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                      : "bg-white text-slate-600 border border-slate-200 hover:bg-blue-50"
                  }`}
                >
                  {idx + 1}. {shortSlideTag(s)}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Detailed Step-by-Step Explanation Panel Below Player */}
      <div className="rounded-2xl border-2 border-sky-200 bg-white p-4 sm:p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <Lightbulb className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-blue-950">
                คำอธิบายทีละขั้น • {activeSlide.badge}
              </h3>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => goToSlide(activeSlideIdx, false)}
              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800 hover:bg-blue-100 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              ดูแอนิเมชันซ้ำ
            </button>
            <button
              type="button"
              onClick={() => speakText(activeSlide.narration, playbackRate)}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
            >
              <Volume2 className="h-3.5 w-3.5" />
              ฟังเสียงอ่านสไลด์นี้
            </button>
          </div>
        </div>
        <div className="rounded-xl bg-sky-50/80 border border-sky-100 p-3.5 text-sm sm:text-base leading-relaxed text-slate-800">
          <MathText text={activeSlide.explanation} />
        </div>
      </div>
    </div>
  );
};

function shortSlideTag(s: LessonSlide): string {
  switch (s.kind) {
    case "intro":
      return "บทนำ";
    case "concept":
      return "หลักคิด";
    case "trap":
      return "จุดตาย";
    case "example-problem":
      return "โจทย์";
    case "example-step":
      return s.activeStep ? `ขั้น ${s.activeStep.index}` : "วิธีทำ";
    case "example-answer":
      return "คำตอบ";
    case "recap":
      return "สรุป";
  }
}

const SlideContent: React.FC<{
  slide: LessonSlide;
  drill: DrillLesson;
  onStartQuiz: () => void;
}> = ({ slide, drill, onStartQuiz }) => {
  if (slide.kind === "intro") {
    return (
      <div className="mx-auto flex max-w-2xl flex-col items-center text-center space-y-4">
        <span
          data-anim="badge"
          className="inline-flex items-center gap-1.5 rounded-full bg-amber-300 px-4 py-1 text-xs sm:text-sm font-bold text-blue-950 shadow-xs"
        >
          <Sparkles className="h-4 w-4" />
          {slide.badge}
        </span>
        <h2
          data-anim="title"
          className="text-2xl sm:text-4xl font-extrabold text-blue-950 leading-snug"
        >
          {slide.title}
        </h2>
        <p
          data-anim="pop"
          className="font-itim text-base sm:text-lg text-blue-800 bg-sky-100/90 border border-sky-200 rounded-xl px-4 py-2"
        >
          {slide.subtitle}
        </p>
        <div data-anim="pop" className="grid grid-cols-3 gap-2.5 sm:gap-4 pt-2 w-full max-w-lg">
          <div className="rounded-xl bg-white border border-blue-200 p-3 shadow-xs">
            <div className="text-xs text-slate-500">ระดับข้อสอบ</div>
            <div className="text-sm sm:text-base font-bold text-blue-900">O-NET ป.6</div>
          </div>
          <div className="rounded-xl bg-amber-50 border border-amber-300 p-3 shadow-xs">
            <div className="text-xs text-amber-800">ค่าน้ำหนัก</div>
            <div className="text-sm sm:text-base font-bold text-amber-900">{drill.scoreLabel} คะแนน</div>
          </div>
          <div className="rounded-xl bg-emerald-50 border border-emerald-300 p-3 shadow-xs">
            <div className="text-xs text-emerald-700">แบบฝึกหัด</div>
            <div className="text-sm sm:text-base font-bold text-emerald-900">10 ข้อ + เฉลย</div>
          </div>
        </div>
      </div>
    );
  }

  if (slide.kind === "concept") {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-3">
        <div className="flex items-center gap-2" data-anim="badge">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-700 px-3.5 py-1 text-xs font-bold text-white">
            <BookOpen className="h-3.5 w-3.5" />
            {slide.badge}
          </span>
        </div>
        <h3 data-anim="title" className="text-lg sm:text-2xl font-extrabold text-blue-950">
          {slide.title}
        </h3>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {(slide.concepts ?? []).map((c, idx) => (
            <div
              key={idx}
              data-anim="pop"
              className="rounded-xl border-2 border-sky-200 bg-white p-3.5 shadow-xs space-y-1.5"
            >
              <div className="flex items-start gap-2">
                <span className="shrink-0 flex h-6 w-6 items-center justify-center rounded-lg bg-blue-700 text-xs font-bold text-white">
                  {idx + 1}
                </span>
                <div className="text-sm sm:text-base font-bold text-blue-950">
                  <MathText text={c.title} />
                </div>
              </div>
              {c.details.length > 0 && (
                <ul className="pl-8 space-y-1 text-xs sm:text-sm text-slate-700 list-disc">
                  {c.details.map((d, dIdx) => (
                    <li key={dIdx}>
                      <MathText text={d} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (slide.kind === "trap") {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-3">
        <div data-anim="badge">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-3.5 py-1 text-xs font-bold text-blue-950">
            <AlertTriangle className="h-3.5 w-3.5" />
            {slide.badge}
          </span>
        </div>
        <h3 data-anim="title" className="text-lg sm:text-2xl font-extrabold text-amber-950">
          {slide.title}
        </h3>
        <div className="space-y-2.5">
          {(slide.traps ?? []).map((tr, idx) => (
            <div
              key={idx}
              data-anim="pop"
              className="flex items-start gap-3 rounded-xl border-2 border-amber-300 bg-amber-50/95 p-3.5 shadow-xs"
            >
              <span className="shrink-0 mt-0.5 flex h-7 w-7 items-center justify-center rounded-lg bg-amber-400 text-sm font-extrabold text-blue-950">
                !
              </span>
              <div className="space-y-0.5">
                <div className="text-sm sm:text-base font-bold text-amber-950">
                  <MathText text={tr.title} />
                </div>
                <div className="text-xs sm:text-sm text-slate-800 leading-relaxed">
                  <MathText text={tr.detail} />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (slide.kind === "example-problem") {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2" data-anim="badge">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-800 px-3.5 py-1 text-xs font-bold text-white">
            {slide.badge}
          </span>
          <span className="text-xs font-semibold text-blue-700">{slide.title}</span>
        </div>
        <div
          data-anim="title"
          className={`grid gap-4 rounded-2xl border-2 border-blue-200 bg-white p-4 shadow-sm ${
            slide.figureUrl ? "md:grid-cols-[1.2fr_0.8fr] items-center" : ""
          }`}
        >
          <div className="space-y-3">
            <div className="text-sm sm:text-base font-medium text-slate-900 leading-relaxed">
              <MathText text={slide.problemText ?? ""} />
            </div>
            {slide.choices && slide.choices.length > 0 && (
              <div className="grid grid-cols-2 gap-2" data-anim="pop">
                {slide.choices.map((ch, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-sky-200 bg-sky-50/70 px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-800"
                  >
                    <span className="font-bold text-blue-800 mr-1.5">{idx + 1}.</span>
                    <MathText text={ch} />
                  </div>
                ))}
              </div>
            )}
          </div>
          {slide.figureUrl && (
            <div
              data-anim="pop"
              className="flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2"
            >
              <img
                src={slide.figureUrl}
                alt="รูปประกอบตัวอย่าง"
                className="max-h-44 w-auto object-contain"
              />
            </div>
          )}
        </div>
      </div>
    );
  }

  if (slide.kind === "example-step") {
    const active = slide.activeStep;
    return (
      <div className="mx-auto w-full max-w-3xl space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2" data-anim="badge">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-700 px-3.5 py-1 text-xs font-bold text-white">
            {slide.badge}
          </span>
        </div>

        {/* Compact Problem Reminder */}
        <div className="flex items-center gap-3 rounded-xl border border-blue-100 bg-white/90 px-3.5 py-2 text-xs text-slate-600">
          <div className="flex-1 line-clamp-2">
            <span className="font-bold text-blue-900 mr-1">โจทย์:</span>
            <MathText text={slide.problemText ?? ""} />
          </div>
          {slide.figureUrl && (
            <img
              src={slide.figureUrl}
              alt="รูปประกอบ"
              className="h-14 w-auto shrink-0 rounded border border-slate-200 bg-white p-0.5 object-contain"
            />
          )}
        </div>

        {/* Previous completed steps */}
        {(slide.completedSteps ?? []).length > 0 && (
          <div className="space-y-1.5">
            {(slide.completedSteps ?? []).map((st, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs text-emerald-950"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                <div>
                  <span className="font-bold mr-1.5">{st.title}:</span>
                  <MathText text={st.detail} />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Active Step Highlighted Card */}
        {active && (
          <div
            data-anim="step"
            className="rounded-2xl border-2 border-amber-400 bg-gradient-to-br from-amber-50 to-white p-4 shadow-md space-y-1.5"
          >
            <div className="flex items-center gap-2">
              <span className="rounded-lg bg-amber-400 px-2.5 py-0.5 text-xs font-extrabold text-blue-950">
                กำลังทำขั้นที่ {active.index} / {active.total}
              </span>
              <span className="text-sm sm:text-base font-bold text-blue-950">
                <MathText text={active.title} />
              </span>
            </div>
            <div className="text-sm sm:text-base font-medium text-slate-900 leading-relaxed pt-1">
              <MathText text={active.detail} />
            </div>
          </div>
        )}
      </div>
    );
  }

  if (slide.kind === "example-answer") {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-3">
        <div data-anim="badge">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-3.5 py-1 text-xs font-bold text-white">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {slide.badge}
          </span>
        </div>

        {/* All steps recap */}
        <div className="space-y-1.5" data-anim="step">
          {(slide.completedSteps ?? []).map((st, idx) => (
            <div
              key={idx}
              className="flex items-start gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm text-slate-800"
            >
              <span className="shrink-0 flex h-5 w-5 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-800">
                {idx + 1}
              </span>
              <div>
                <span className="font-bold text-blue-950 mr-1.5">{st.title}:</span>
                <MathText text={st.detail} />
              </div>
            </div>
          ))}
        </div>

        {/* Master Theme Solid Emerald Green Answer Banner */}
        <div
          data-anim="pop"
          className="master-emerald-banner rounded-2xl px-5 py-3.5 shadow-md flex flex-wrap items-center justify-between gap-2"
        >
          <div>
            <div className="text-xs font-semibold text-emerald-100">สรุปคำตอบที่ถูกต้อง</div>
            <div className="text-lg sm:text-2xl font-extrabold text-white">
              <MathText text={slide.answerText ?? ""} />
            </div>
          </div>
          <span className="rounded-xl bg-white/20 px-3 py-1 text-xs font-bold text-emerald-50">
            ✓ ครบทุกขั้นตอน
          </span>
        </div>
      </div>
    );
  }

  // Recap slide
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-center text-center space-y-4">
      <span
        data-anim="badge"
        className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-1 text-xs sm:text-sm font-bold text-white"
      >
        <ClipboardCheck className="h-4 w-4" />
        {slide.badge}
      </span>
      <h2 data-anim="title" className="text-xl sm:text-3xl font-extrabold text-blue-950">
        {slide.title}
      </h2>
      <div className="w-full space-y-2 text-left" data-anim="pop">
        {(slide.recapPoints ?? []).map((pt, idx) => (
          <div
            key={idx}
            className="flex items-center gap-2.5 rounded-xl border border-sky-200 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-slate-800 shadow-xs"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <MathText text={pt} />
          </div>
        ))}
      </div>
      <button
        type="button"
        data-anim="pop"
        onClick={onStartQuiz}
        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-800 to-blue-600 px-6 py-3 text-sm sm:text-base font-bold text-white shadow-md hover:brightness-110 transition cursor-pointer"
      >
        <ClipboardCheck className="h-5 w-5" />
        ไปฝึกทำโจทย์จริง (10 ข้อ) →
      </button>
    </div>
  );
};
