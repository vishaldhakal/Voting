"use client";

import { useEffect, useRef, useState } from "react";
import useSWR from "swr";
import { Award, ThumbsUp } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { getJSON } from "@/lib/api";

interface Question {
  id: number;
  name: string;
  question_text: string;
  vote_count: number;
}

const fetchTop = async ([path]: [string, number | null]) => {
  const data = await getJSON<{ results: Question[] }>(path);
  return [...(data.results ?? [])].sort((a, b) => b.vote_count - a.vote_count);
};

interface TopQuestionsProps {
  // The live session's id. When it changes, the list starts fresh so the
  // old session's questions never linger on screen.
  sessionId: number | null;
}

export default function TopQuestions({ sessionId }: TopQuestionsProps) {
  const { data, error } = useSWR(
    ["/top-questions/", sessionId] as [string, number | null],
    fetchTop,
    {
      refreshInterval: 3000,
      revalidateOnFocus: true,
      revalidateOnReconnect: true,
      keepPreviousData: false,
    }
  );

  // Briefly highlight a question whose vote count just went up.
  const previous = useRef<Map<number, number>>(new Map());
  const [changedId, setChangedId] = useState<number | null>(null);

  useEffect(() => {
    if (!data) return;
    const changed = data.find((q) => {
      const old = previous.current.get(q.id);
      return old !== undefined && old !== q.vote_count;
    });
    previous.current = new Map(data.map((q) => [q.id, q.vote_count]));
    if (changed) {
      setChangedId(changed.id);
      const timer = setTimeout(() => setChangedId(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [data]);

  useEffect(() => {
    previous.current = new Map();
  }, [sessionId]);

  return (
    <section className="rounded-2xl bg-gradient-to-br from-blue-600 to-purple-600 p-4 shadow-lg sm:p-6 lg:p-8">
      <h2 className="mb-4 flex items-center gap-2 text-xl font-bold text-white sm:mb-6 sm:text-2xl lg:text-3xl">
        <Award className="h-6 w-6 lg:h-8 lg:w-8" /> Top questions
      </h2>

      {error && !data ? (
        <p className="rounded-xl bg-white/15 p-6 text-center text-white">
          Can&apos;t load questions right now. Retrying…
        </p>
      ) : !data ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-xl bg-white/20" />
          ))}
        </div>
      ) : data.length === 0 ? (
        <p className="rounded-xl bg-white/15 p-8 text-center text-lg text-white">
          No questions yet
        </p>
      ) : (
        <ol className="space-y-3">
          <AnimatePresence initial={false}>
            {data.map((question, index) => {
              const isChanged = question.id === changedId;
              return (
                <motion.li
                  key={question.id}
                  layout
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0, scale: isChanged ? [1, 1.02, 1] : 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.3, layout: { duration: 0.4 } }}
                  className={`flex items-start gap-3 rounded-xl bg-white p-4 shadow-sm transition-shadow sm:gap-4 sm:p-5 ${
                    isChanged ? "ring-4 ring-yellow-300" : ""
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold sm:h-10 sm:w-10 sm:text-base ${
                      index === 0
                        ? "bg-yellow-400 text-yellow-950"
                        : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="whitespace-pre-line break-words text-base font-medium leading-snug text-gray-900 sm:text-lg lg:text-xl">
                      {question.question_text}
                    </p>
                  </div>
                  <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1.5 text-base font-semibold text-blue-700 sm:text-lg">
                    <ThumbsUp className="h-4 w-4 sm:h-5 sm:w-5" />
                    <span className="tabular-nums">{question.vote_count}</span>
                  </span>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ol>
      )}
    </section>
  );
}
