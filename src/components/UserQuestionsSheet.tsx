"use client";

import { ThumbsUp } from "lucide-react";
import { Question } from "@/type/Question";
import { SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";

interface UserQuestionsSheetProps {
  questions: Question[];
}

export default function UserQuestionsSheet({
  questions,
}: UserQuestionsSheetProps) {
  return (
    <div className="mx-auto max-w-2xl">
      <SheetHeader className="mb-4 text-left">
        <SheetTitle>My questions</SheetTitle>
        <SheetDescription>Questions you asked in this session</SheetDescription>
      </SheetHeader>

      {questions.length === 0 ? (
        <p className="rounded-xl border border-dashed py-10 text-center text-sm text-gray-500">
          You haven&apos;t asked anything yet
        </p>
      ) : (
        <ul className="space-y-3">
          {questions.map((question) => (
            <li
              key={question.id}
              className="flex items-start gap-3 rounded-xl border bg-white p-4"
            >
              <div className="min-w-0 flex-1">
                <p className="whitespace-pre-line break-words text-gray-900">
                  {question.question_text}
                </p>
                {question.created_at && (
                  <p className="mt-2 text-sm text-gray-500">
                    {new Date(question.created_at).toLocaleTimeString([], {
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </p>
                )}
              </div>
              <span className="flex shrink-0 items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-sm font-semibold text-blue-700">
                <ThumbsUp className="h-3.5 w-3.5" />
                <span className="tabular-nums">{question.vote_count}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
