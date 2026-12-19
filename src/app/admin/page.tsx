"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Plus, Radio, RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { API_BASE, getJSON } from "@/lib/api";
import {
  Session,
  RunningSessionResponse,
  SessionsResponse,
} from "@/types/Admin";

type Busy = null | "load" | "live" | "toggle" | "create" | "delete";

async function errorMessage(response: Response, fallback: string) {
  const data = await response.json().catch(() => null);
  if (!data) return fallback;
  if (typeof data === "string") return data;
  if (data.message || data.error || data.detail) {
    return data.message || data.error || data.detail;
  }
  // Django REST field errors, e.g. { title: ["This field is required."] }
  const first = Object.values(data)[0];
  return Array.isArray(first) ? String(first[0]) : fallback;
}

export default function AdminPage() {
  const { toast } = useToast();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [liveId, setLiveId] = useState<number | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [busy, setBusy] = useState<Busy>("load");
  const [newTitle, setNewTitle] = useState("");

  const selected = sessions.find((s) => s.id === selectedId) ?? null;
  const live = sessions.find((s) => s.id === liveId) ?? null;
  const isSelectedLive = selected !== null && selected.id === liveId;

  const load = useCallback(
    async (keepSelection = true) => {
      try {
        const [sessionsData, runningData] = await Promise.all([
          getJSON<SessionsResponse>("/sessions/"),
          getJSON<RunningSessionResponse>("/running-sessions/"),
        ]);
        const runningId = runningData.results[0]?.session.id ?? null;
        setSessions(sessionsData.results);
        setLiveId(runningId);
        setSelectedId((current) => {
          const stillThere = sessionsData.results.some((s) => s.id === current);
          if (keepSelection && current !== null && stillThere) return current;
          return runningId ?? sessionsData.results[0]?.id ?? null;
        });
      } catch {
        toast({
          variant: "destructive",
          title: "Couldn't load sessions",
          description: "Check the connection and try again.",
        });
      }
    },
    [toast]
  );

  useEffect(() => {
    load(false).finally(() => setBusy(null));
  }, [load]);

  const run = async (kind: Busy, action: () => Promise<void>) => {
    setBusy(kind);
    try {
      await action();
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Something went wrong",
        description: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setBusy(null);
    }
  };

  // Makes the selected session the live one. The people's page and the top
  // questions screen pick up the switch on their next poll (within 3 seconds),
  // with no page refresh needed.
  const goLive = () =>
    run("live", async () => {
      if (!selected) return;
      const response = await fetch(
        `${API_BASE}/running-session/${selected.id}/`,
        { method: "PATCH", headers: { "Content-Type": "application/json" } }
      );
      if (!response.ok) {
        throw new Error(await errorMessage(response, "Couldn't switch session"));
      }
      await load();
      toast({ title: `"${selected.title}" is now live`, duration: 2500 });
    });

  const toggleQuestions = () =>
    run("toggle", async () => {
      if (!selected) return;
      const next = !selected.is_acepting_questions;
      const response = await fetch(
        `${API_BASE}/running-session/toggle-questions/`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ session_id: selected.id, is_active: next }),
        }
      );
      if (!response.ok) {
        throw new Error(
          await errorMessage(response, "Couldn't change question setting")
        );
      }
      await load();
      toast({
        title: next ? "Questions are open" : "Questions are closed",
        duration: 2500,
      });
    });

  const createSession = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    run("create", async () => {
      const response = await fetch(`${API_BASE}/sessions/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      if (!response.ok) {
        throw new Error(await errorMessage(response, "Couldn't add session"));
      }
      const created: Session = await response.json().catch(() => null);
      setNewTitle("");
      await load();
      if (created?.id) setSelectedId(created.id);
      toast({ title: "Session added", duration: 2500 });
    });
  };

  const deleteSession = () =>
    run("delete", async () => {
      if (!selected) return;
      const response = await fetch(`${API_BASE}/sessions/${selected.id}/`, {
        method: "DELETE",
      });
      if (!response.ok) {
        throw new Error(await errorMessage(response, "Couldn't delete session"));
      }
      setSelectedId(null);
      await load(false);
      toast({ title: "Session deleted", duration: 2500 });
    });

  const isBusy = busy !== null;

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-6">
      {/* Live now */}
      <section className="rounded-2xl bg-gradient-to-br from-blue-600 to-purple-600 p-5 text-white shadow-md">
        <div className="flex items-center gap-2 text-sm font-medium text-white/80">
          <Radio className="h-4 w-4" />
          Live now
        </div>
        <p className="mt-1 text-xl font-semibold leading-snug">
          {busy === "load" ? "Loading…" : live?.title || "No live session"}
        </p>
        {live && (
          <p className="mt-2 text-sm text-white/80">
            {live.is_acepting_questions
              ? "People can send questions"
              : "Questions are closed"}
          </p>
        )}
      </section>

      {/* Sessions list */}
      <section className="rounded-2xl border bg-white shadow-sm">
        <div className="flex items-center justify-between border-b px-5 py-4">
          <div>
            <h2 className="font-semibold text-gray-900">Sessions</h2>
            <p className="text-sm text-gray-500">Pick a session to manage it</p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => run("load", () => load())}
            disabled={isBusy}
            aria-label="Reload sessions"
          >
            <RefreshCw
              className={`h-4 w-4 ${busy === "load" ? "animate-spin" : ""}`}
            />
            <span className="hidden sm:inline">Reload</span>
          </Button>
        </div>

        {sessions.length === 0 && busy !== "load" ? (
          <p className="px-5 py-8 text-center text-sm text-gray-500">
            No sessions yet. Add one below.
          </p>
        ) : (
          <ul className="divide-y">
            {sessions.map((session) => {
              const isSelected = session.id === selectedId;
              const isLive = session.id === liveId;
              return (
                <li key={session.id}>
                  <button
                    onClick={() => setSelectedId(session.id)}
                    className={`flex w-full items-center gap-3 px-5 py-3.5 text-left transition-colors ${
                      isSelected ? "bg-blue-50" : "hover:bg-gray-50"
                    }`}
                  >
                    <span
                      className={`h-4 w-4 shrink-0 rounded-full border-2 ${
                        isSelected
                          ? "border-blue-600 bg-blue-600 shadow-[inset_0_0_0_2px_white]"
                          : "border-gray-300"
                      }`}
                    />
                    <span className="min-w-0 flex-1 text-[15px] leading-snug text-gray-900">
                      {session.title}
                    </span>
                    {isLive && (
                      <span className="shrink-0 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
                        Live
                      </span>
                    )}
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                        session.is_acepting_questions
                          ? "bg-blue-100 text-blue-700"
                          : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {session.is_acepting_questions ? "Open" : "Closed"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <form
          onSubmit={createSession}
          className="flex gap-2 border-t bg-gray-50/60 px-5 py-4"
        >
          <Input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="New session title"
            className="h-10 bg-white text-base"
            disabled={isBusy}
          />
          <Button
            type="submit"
            disabled={!newTitle.trim() || isBusy}
            className="h-10 shrink-0"
          >
            {busy === "create" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            Add
          </Button>
        </form>
      </section>

      {/* Selected session controls */}
      {selected && (
        <section className="rounded-2xl border bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-500">Selected session</p>
          <h2 className="mt-1 text-lg font-semibold leading-snug text-gray-900">
            {selected.title}
          </h2>

          <div className="mt-5 space-y-4">
            <div className="flex items-center justify-between gap-4 rounded-xl border p-4">
              <div>
                <p className="font-medium text-gray-900">Live session</p>
                <p className="text-sm text-gray-500">
                  {isSelectedLive
                    ? "This is what people see right now"
                    : "Switch the people's page and screen to this session"}
                </p>
              </div>
              <Button
                onClick={goLive}
                disabled={isBusy || isSelectedLive}
                className="shrink-0 bg-gradient-to-r from-blue-600 to-purple-600 text-white hover:from-blue-700 hover:to-purple-700 disabled:opacity-60"
              >
                {busy === "live" && <Loader2 className="h-4 w-4 animate-spin" />}
                {isSelectedLive ? "Live" : "Go live"}
              </Button>
            </div>

            <div className="flex items-center justify-between gap-4 rounded-xl border p-4">
              <label htmlFor="accepting" className="cursor-pointer">
                <p className="font-medium text-gray-900">Accept questions</p>
                <p className="text-sm text-gray-500">
                  {selected.is_acepting_questions
                    ? "People can send new questions"
                    : "New questions are turned off"}
                </p>
              </label>
              <div className="flex items-center gap-2">
                {busy === "toggle" && (
                  <Loader2 className="h-4 w-4 animate-spin text-gray-400" />
                )}
                <Switch
                  id="accepting"
                  checked={selected.is_acepting_questions}
                  onCheckedChange={toggleQuestions}
                  disabled={isBusy}
                  className="h-6 w-11 data-[state=checked]:bg-blue-600"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 pt-1">
              <p className="text-sm text-gray-500">
                Deleting a session can&apos;t be undone.
              </p>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={isBusy}
                    className="shrink-0 border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
                  >
                    {busy === "delete" ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                    Delete
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent className="w-[calc(100%-2rem)] rounded-2xl">
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete this session?</AlertDialogTitle>
                    <AlertDialogDescription>
                      &ldquo;{selected.title}&rdquo; will be removed for good.
                      {isSelectedLive &&
                        " It's the live session, so people will lose their question page until you put another session live."}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Keep it</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={deleteSession}
                      className="bg-red-600 text-white hover:bg-red-700"
                    >
                      Delete session
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
