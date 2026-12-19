"use client";

import Image from "next/image";
import useSWR from "swr";
import TopQuestions from "@/components/TopQuestions";
import { getJSON } from "@/lib/api";
import type { RunningSessionResponse } from "@/types/Admin";

// Public screen: anyone can open this page without logging in. It only reads
// the live session and its top questions, and has no way to change anything.
export default function TopQuestionPage() {
  const { data: running } = useSWR(
    "/running-sessions/",
    (path: string) => getJSON<RunningSessionResponse>(path),
    { refreshInterval: 3000 }
  );
  const session = running?.results[0]?.session ?? null;

  return (
    <div className="min-h-dvh bg-gray-50">
      <main className="mx-auto max-w-7xl px-4 py-6 sm:py-8 lg:px-8">
        <header className="mb-6 text-center lg:mb-8">
          <p className="text-sm font-medium text-blue-600 sm:text-base">
            Conference Q&amp;A
          </p>
          <h1 className="mx-auto mt-1 max-w-4xl text-2xl font-bold leading-tight text-gray-900 sm:text-3xl lg:text-4xl">
            {session?.title || "Top questions"}
          </h1>
        </header>

        <div className="flex flex-col gap-6 lg:flex-row">
          <div className="min-w-0 lg:w-2/3">
            <TopQuestions sessionId={session?.id ?? null} />
          </div>
          <aside className="lg:w-1/3">
            <div className="rounded-2xl border bg-white p-6 text-center shadow-sm lg:sticky lg:top-6">
              <Image
                src="/qr.png"
                alt="QR code to ask questions"
                width={300}
                height={300}
                className="mx-auto h-auto w-full max-w-[220px] lg:max-w-[300px]"
                priority
              />
              <p className="mt-4 text-xl font-bold text-gray-900 lg:text-3xl">
                Scan to ask a question
              </p>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
