import React, { useState, useEffect } from "react";
import {
  CheckCircle2,
  XCircle,
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  Award,
  Send,
} from "lucide-react";
import { DrillLesson } from "../types/lesson";
import { MathText } from "./MathText";

interface PracticeQuizProps {
  drill: DrillLesson;
  savedAnswers: Record<number, { userAnswer: string; correct: boolean }>;
  onAnswerSubmit: (drillId: string, questionNumber: number, userAnswer: string, correct: boolean) => void;
  onResetDrill: (drillId: string) => void;
  onGoNextDrill?: () => void;
}

function normalizeNumeric(val: string): string {
  const cleaned = val.trim().replace(/,/g, "").replace(/\s+/g, "");
  if (!cleaned) return "";
  if (/^-?\d+(\.\d+)?$/.test(cleaned)) {
    return String(Number(cleaned));
  }
  return cleaned;
}

export const PracticeQuiz: React.FC<PracticeQuizProps> = ({
  drill,
  savedAnswers,
  onAnswerSubmit,
  onResetDrill,
  onGoNextDrill,
}) => {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [numericInput, setNumericInput] = useState("");

  const questions = drill.questions;
  const q = questions[currentIdx] ?? questions[0];
  const record = savedAnswers[q.number];

  useEffect(() => {
    setCurrentIdx(0);
    setNumericInput("");
  }, [drill.id]);

  useEffect(() => {
    const rec = savedAnswers[q.number];
    setNumericInput(rec ? rec.userAnswer : "");
  }, [q.number, savedAnswers]);

  const answeredCount = Object.keys(savedAnswers).length;
  const correctCount = Object.values(savedAnswers).filter((a) => a.correct).length;

  const handleSelectChoice = (choiceNum: number) => {
    const userVal = String(choiceNum);
    const isCorrect = userVal === q.answer.trim();
    onAnswerSubmit(drill.id, q.number, userVal, isCorrect);
  };

  const handleSubmitNumeric = (e: React.FormEvent) => {
    e.preventDefault();
    const normUser = normalizeNumeric(numericInput);
    if (!normUser) return;
    const normAns = normalizeNumeric(q.answer);
    const normCode = q.answerCode ? normalizeNumeric(q.answerCode) : normAns;
    const isCorrect = normUser === normAns || normUser === normCode;
    onAnswerSubmit(drill.id, q.number, numericInput.trim(), isCorrect);
  };

  return (
    <div className="space-y-4">
      {/* Progress & Question Navigator */}
      <div className="rounded-2xl border-2 border-blue-100 bg-white p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded-lg bg-blue-900 px-3 py-1 text-xs font-bold text-white">
              ฝึกทำโจทย์จริง • 10 ข้อ
            </span>
            <span className="text-sm font-semibold text-slate-700">
              ทำแล้ว {answeredCount}/10 ข้อ • ถูก{" "}
              <span className="text-emerald-700 font-bold">{correctCount}</span> ข้อ
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              onResetDrill(drill.id);
              setNumericInput("");
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            รีเซ็ตทำใหม่
          </button>
        </div>

        {/* 1..10 pills */}
        <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
          {questions.map((item, idx) => {
            const rec = savedAnswers[item.number];
            const isCurrent = idx === currentIdx;
            let cls = "bg-slate-100 text-slate-700 border-slate-200 hover:bg-blue-50";
            if (rec?.correct) {
              cls = "bg-emerald-100 text-emerald-800 border-emerald-400";
            } else if (rec && !rec.correct) {
              cls = "bg-rose-100 text-rose-800 border-rose-400";
            }
            return (
              <button
                key={item.number}
                type="button"
                onClick={() => setCurrentIdx(idx)}
                className={`rounded-xl border py-1.5 text-xs font-bold transition cursor-pointer ${cls} ${
                  isCurrent ? "ring-2 ring-blue-700 ring-offset-1" : ""
                }`}
              >
                ข้อ {item.number}
              </button>
            );
          })}
        </div>
      </div>

      {/* Question Card */}
      <div className="rounded-2xl border-2 border-blue-200 bg-white p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex items-start gap-3">
          <span className="shrink-0 rounded-xl bg-blue-900 px-3.5 py-1.5 text-sm font-extrabold text-white">
            ข้อที่ {q.number}
          </span>
          <div className="text-base sm:text-lg font-medium text-slate-900 leading-relaxed pt-0.5">
            <MathText text={q.prompt} />
          </div>
        </div>

        {q.figureUrl && (
          <div className="flex justify-center rounded-2xl border border-slate-200 bg-sky-50/40 p-4">
            <img
              src={q.figureUrl}
              alt={`ภาพประกอบข้อที่ ${q.number}`}
              className="max-h-64 w-auto object-contain rounded-lg bg-white p-2 shadow-xs"
            />
          </div>
        )}

        {/* Part 1: 4 Choices (No redundant "คำตอบ: ..." blank line!) */}
        {drill.questionType === "choice" && q.choices && (
          <div className="grid gap-3 sm:grid-cols-2">
            {q.choices.map((choiceText, idx) => {
              const choiceNum = idx + 1;
              const isSelected = record?.userAnswer === String(choiceNum);
              const isTrueAns = q.answer.trim() === String(choiceNum);

              let cardCls =
                "border-slate-200 bg-slate-50/60 hover:border-blue-400 hover:bg-blue-50/70";
              let badgeCls = "bg-blue-100 text-blue-900";

              if (record) {
                if (isTrueAns) {
                  cardCls = "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-200";
                  badgeCls = "bg-emerald-600 text-white";
                } else if (isSelected && !record.correct) {
                  cardCls = "border-rose-400 bg-rose-50";
                  badgeCls = "bg-rose-600 text-white";
                } else {
                  cardCls = "border-slate-200 bg-white opacity-70";
                }
              }

              return (
                <button
                  key={choiceNum}
                  type="button"
                  onClick={() => handleSelectChoice(choiceNum)}
                  className={`flex items-center gap-3 rounded-xl border-2 p-3.5 text-left transition cursor-pointer ${cardCls}`}
                >
                  <span
                    className={`shrink-0 flex h-8 w-8 items-center justify-center rounded-lg text-sm font-extrabold ${badgeCls}`}
                  >
                    {choiceNum}
                  </span>
                  <span className="text-sm sm:text-base font-medium text-slate-900 flex-1">
                    <MathText text={choiceText} />
                  </span>
                  {record && isTrueAns && (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                  )}
                  {record && isSelected && !record.correct && (
                    <XCircle className="h-5 w-5 shrink-0 text-rose-600" />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Part 2: Numeric Input (แบบระบายตัวเลข) */}
        {drill.questionType === "numeric" && (
          <form onSubmit={handleSubmitNumeric} className="space-y-3">
            <div className="rounded-xl border-2 border-amber-200 bg-amber-50/60 p-4 space-y-2.5">
              <label className="block text-sm font-bold text-amber-950">
                พิมพ์คำตอบเป็นตัวเลข (ตอนที่ 2 แบบระบายตัวเลข):
              </label>
              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  type="text"
                  inputMode="decimal"
                  value={numericInput}
                  onChange={(e) => setNumericInput(e.target.value)}
                  placeholder="เช่น 14 หรือ 014"
                  className="w-48 rounded-xl border-2 border-amber-300 bg-white px-4 py-2.5 text-lg font-bold text-blue-950 focus:border-blue-600 focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-800 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-blue-900 cursor-pointer"
                >
                  <Send className="h-4 w-4" />
                  ตรวจคำตอบ
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Master Theme Solid Emerald Green Solution Banner upon answer */}
        {record && (
          <div className="rounded-2xl overflow-hidden border-2 border-emerald-500 bg-white shadow-sm">
            <div className="master-emerald-banner px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-sm sm:text-base">
                {record.correct ? (
                  <>
                    <CheckCircle2 className="h-5 w-5 text-emerald-100" />
                    <span>เก่งมาก! คำตอบถูกต้อง</span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-5 w-5 text-amber-200" />
                    <span>ยังไม่ถูกนะครับ ลองดูเฉลยและวิธีทำด้านล่าง</span>
                  </>
                )}
              </div>
              <span className="rounded-lg bg-white/20 px-3 py-0.5 text-xs sm:text-sm font-bold text-emerald-50">
                เฉลย: {drill.questionType === "choice" ? `ตัวเลือกที่ ${q.answer}` : q.answer}
                {q.answerCode ? ` (รหัสฝน ${q.answerCode})` : ""}
              </span>
            </div>
            <div className="bg-emerald-50/50 p-4 text-sm sm:text-base leading-relaxed text-slate-800 space-y-1">
              <div className="text-xs font-bold uppercase tracking-wide text-emerald-800 mb-1">
                เฉลยและวิธีทำอย่างละเอียด:
              </div>
              <MathText text={q.solution} />
            </div>
          </div>
        )}

        {/* Navigation Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
            disabled={currentIdx === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <ArrowLeft className="h-4 w-4" />
            ข้อก่อนหน้า
          </button>

          {currentIdx < questions.length - 1 ? (
            <button
              type="button"
              onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-5 py-2 text-sm font-bold text-white shadow-xs hover:bg-blue-800 cursor-pointer"
            >
              ข้อถัดไป
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            onGoNextDrill && (
              <button
                type="button"
                onClick={onGoNextDrill}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-bold text-white shadow-xs hover:bg-emerald-700 cursor-pointer"
              >
                <Award className="h-4 w-4" />
                ไปบทถัดไป →
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
};
