"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { ThumbsUp, MessageCircle, UserRound } from "lucide-react";
import QuestionForm from "@/components/QuestionForm";
import UserQuestionsSheet from "@/components/UserQuestionsSheet";
import { Sheet, SheetTrigger, SheetContent } from "@/components/ui/sheet";
import { useToast } from "@/hooks/use-toast";
import { API_BASE, getJSON } from "@/lib/api";
import type { Question } from "@/type/Question";
import type { RunningSessionResponse } from "@/types/Admin";
import type { User as UserType } from "@/types/User";

const POLL_MS = 3000;

export default function Home() {
  const router = useRouter();
  const { toast } = useToast();

  const [user, setUser] = useState<UserType | null>(null);
  const [allQuestions, setAllQuestions] = useState<Question[]>([]);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [sessionTitle, setSessionTitle] = useState("");
  const [isAccepting, setIsAccepting] = useState(true);
  const [votedQuestions, setVotedQuestions] = useState<number[]>([]);
  const [votingId, setVotingId] = useState<number | null>(null);

  // Remember which session is live, so a switch in admin clears the old
  // session's questions straight away instead of after a page refresh.
  const sessionIdRef = useRef<number | null>(null);

  useEffect(() => {
    const storedUser = localStorage.getItem("user");
    if (!storedUser) {
      router.push("/login");
      return;
    }
    setUser(JSON.parse(storedUser));
    setVotedQuestions(
      JSON.parse(localStorage.getItem("votedQuestions") || "[]")
    );
  }, [router]);

  const load = useCallback(async () => {
    try {
      const sessionData = await getJSON<RunningSessionResponse>(
        "/running-sessions/"
      );
      const running = sessionData.results[0]?.session;
      const runningId = running?.id ?? null;

      if (runningId !== sessionIdRef.current) {
        sessionIdRef.current = runningId;
        setAllQuestions([]);
        setHasLoaded(false);
      }
      setSessionTitle(running?.title ?? "");
      setIsAccepting(running ? running.is_acepting_questions !== false : false);

      const questionData = await getJSON<{ results: Question[] }>(
        "/running-session/questions/"
      );
      // Ignore a late answer for a session that is no longer live.
      if (sessionIdRef.current === runningId) {
        setAllQuestions(questionData.results ?? []);
        setHasLoaded(true);
      }
    } catch (error) {
      console.error("Error loading questions:", error);
      setHasLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    load();
    const interval = setInterval(load, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [user, load]);

  const myQuestions = user
    ? allQuestions.filter((q) => q.name === user.name)
    : [];
  const otherQuestions = user
    ? allQuestions.filter((q) => q.name !== user.name)
    : [];
  // Questions you haven't voted on come first.
  const questions = [
    ...otherQuestions.filter((q) => !votedQuestions.includes(q.id)),
    ...otherQuestions.filter((q) => votedQuestions.includes(q.id)),
  ];

  const handleAddQuestion = async (text: string): Promise<boolean> => {
    if (!user) return false;
    try {
      const response = await fetch(`${API_BASE}/questions/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question_text: text,
          vote_count: 0,
          name: user.name,
          phone_number: user.phone_number,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        toast({
          variant: "destructive",
          title: "Question not sent",
          description: errorData.error || "Please try again.",
        });
        return false;
      }

      const added: Question = await response.json();
      setAllQuestions((prev) => [added, ...prev]);
      toast({ title: "Question sent", duration: 2500 });
      return true;
    } catch {
      toast({
        variant: "destructive",
        title: "Question not sent",
        description: "Check your connection and try again.",
      });
      return false;
    }
  };

  const handleVote = async (id: number) => {
    if (!user || votedQuestions.includes(id) || votingId !== null) return;
    setVotingId(id);
    try {
      const response = await fetch(`${API_BASE}/questions/${id}/vote/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.id,
          name: user.name,
          phone_number: user.phone_number,
        }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        toast({
          variant: "destructive",
          title: "Vote not counted",
          description: data.error || "Please try again.",
        });
        return;
      }

      setAllQuestions((prev) =>
        prev.map((q) =>
          q.id === id ? { ...q, vote_count: q.vote_count + 1 } : q
        )
      );
      const next = [...votedQuestions, id];
      setVotedQuestions(next);
      localStorage.setItem("votedQuestions", JSON.stringify(next));
    } catch {
      toast({
        variant: "destructive",
        title: "Vote not counted",
        description: "Check your connection and try again.",
      });
    } finally {
      setVotingId(null);
    }
  };

  if (!user) return null;

  return (
    <div className="min-h-dvh bg-gray-50 pb-32">
      <header className="sticky top-0 z-30 border-b bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs font-medium text-blue-600">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-blue-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-blue-600" />
              </span>
              Live Q&amp;A
            </div>
            <h1 className="mt-0.5 line-clamp-2 text-base font-semibold leading-snug text-gray-900 sm:text-lg">
              {sessionTitle || "Conference Q&A"}
            </h1>
          </div>

          <Sheet>
            <SheetTrigger asChild>
              <button className="flex shrink-0 items-center gap-1.5 rounded-full border bg-white px-3 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50">
                <UserRound className="h-4 w-4" />
                Mine
                {myQuestions.length > 0 && (
                  <span className="rounded-full bg-blue-600 px-1.5 text-xs text-white">
                    {myQuestions.length}
                  </span>
                )}
              </button>
            </SheetTrigger>
            <SheetContent
              side="bottom"
              className="h-[80dvh] overflow-y-auto rounded-t-2xl sm:h-[60dvh]"
            >
              <UserQuestionsSheet questions={myQuestions} />
            </SheetContent>
          </Sheet>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-4">
        <p className="mb-3 text-sm text-gray-500">
          {questions.length > 0
            ? `${questions.length} question${questions.length === 1 ? "" : "s"} · vote for the ones you want answered`
            : "\u00A0"}
        </p>

        {!hasLoaded ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-24 animate-pulse rounded-xl border bg-white"
              />
            ))}
          </div>
        ) : questions.length === 0 ? (
          <div className="flex flex-col items-center rounded-xl border border-dashed bg-white px-6 py-12 text-center">
            <MessageCircle className="h-8 w-8 text-gray-300" />
            <p className="mt-3 font-medium text-gray-900">No questions yet</p>
            <p className="mt-1 text-sm text-gray-500">
              {isAccepting
                ? "Be the first to ask one."
                : "Questions will show here when the session opens."}
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            <AnimatePresence initial={false}>
              {questions.map((question) => {
                const hasVoted = votedQuestions.includes(question.id);
                return (
                  <motion.li
                    key={question.id}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="flex items-start gap-3 rounded-xl border bg-white p-4 shadow-sm"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="whitespace-pre-line break-words text-[15px] leading-relaxed text-gray-900">
                        {question.question_text}
                      </p>
                      <p className="mt-2 text-sm text-gray-500">
                        {question.name}
                      </p>
                    </div>
                    <button
                      onClick={() => handleVote(question.id)}
                      disabled={hasVoted || votingId === question.id}
                      aria-pressed={hasVoted}
                      aria-label={hasVoted ? "You voted" : "Vote"}
                      className={`flex w-14 shrink-0 flex-col items-center gap-0.5 rounded-xl border py-2 text-sm font-semibold transition-colors ${
                        hasVoted
                          ? "border-blue-600 bg-blue-600 text-white"
                          : "border-gray-200 bg-white text-gray-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                      }`}
                    >
                      <ThumbsUp
                        className={`h-4 w-4 ${hasVoted ? "fill-white" : ""}`}
                      />
                      <span className="tabular-nums">
                        {question.vote_count}
                      </span>
                    </button>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        )}
      </main>

      <QuestionForm
        onAddQuestion={handleAddQuestion}
        askingAs={user.name}
        disabled={!isAccepting}
      />
    </div>
  );
}
