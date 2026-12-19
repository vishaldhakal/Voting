"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  Loader2,
  Pencil,
  Plus,
  Radio,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { API_BASE, getJSON } from "@/lib/api";
import {
  Session,
  RunningSessionResponse,
  SessionsResponse,
} from "@/types/Admin";

type Busy =
  | null
  | "load"
  | "create"
  | "rename"
  | "delete"
  | "live"
  | "toggle";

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

function StepTitle({ n, title, hint }: { n: number; title: string; hint: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-600 text-sm font-semibold text-white">
        {n}
      </span>
      <div>
        <h2 className="font-semibold text-gray-900">{title}</h2>
        <p className="text-sm text-gray-500">{hint}</p>
      </div>
    </div>
  );
}

export default function AdminPage() {
  const { toast } = useToast();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [liveId, setLiveId] = useState<number | null>(null);
  const [busy, setBusy] = useState<Busy>("load");

  const [newTitle, setNewTitle] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [toDelete, setToDelete] = useState<Session | null>(null);
  const [pickedId, setPickedId] = useState<string>("");
  const [justWentLive, setJustWentLive] = useState(false);

  const live = sessions.find((s) => s.id === liveId) ?? null;
  const picked = sessions.find((s) => String(s.id) === pickedId) ?? null;
  const canGoLive = picked !== null && picked.id !== liveId;

  const load = useCallback(async () => {
    try {
      const [sessionsData, runningData] = await Promise.all([
        getJSON<SessionsResponse>("/sessions/"),
        getJSON<RunningSessionResponse>("/running-sessions/"),
      ]);
      setSessions(sessionsData.results);
      setLiveId(runningData.results[0]?.session.id ?? null);
    } catch {
      toast({
        variant: "destructive",
        title: "Couldn't load sessions",
        description: "Check the connection and try again.",
      });
    }
  }, [toast]);

  useEffect(() => {
    load().finally(() => setBusy(null));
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
      setNewTitle("");
      await load();
      toast({ title: "Session added", duration: 2500 });
    });
  };

  const startRename = (session: Session) => {
    setEditingId(session.id);
    setEditTitle(session.title);
  };

  const saveRename = (session: Session) => {
    const title = editTitle.trim();
    if (!title || title === session.title) {
      setEditingId(null);
      return;
    }
    run("rename", async () => {
      const response = await fetch(`${API_BASE}/sessions/${session.id}/`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      if (!response.ok) {
        throw new Error(await errorMessage(response, "Couldn't rename session"));
      }
      setEditingId(null);
      await load();
      toast({ title: "Session renamed", duration: 2500 });
    });
  };

  const deleteSession = () => {
    const session = toDelete;
    if (!session) return;
    run("delete", async () => {
      const response = await fetch(`${API_BASE}/sessions/${session.id}/`, {
        method: "DELETE",
      });
      if (!response.ok) {
        throw new Error(await errorMessage(response, "Couldn't delete session"));
      }
      if (pickedId === String(session.id)) setPickedId("");
      setToDelete(null);
      await load();
      toast({ title: "Session deleted", duration: 2500 });
    });
  };

  // Makes the picked session the live one. The people's page and the top
  // questions screen switch on their next check, within 3 seconds.
  const goLive = () =>
    run("live", async () => {
      if (!picked) return;
      const response = await fetch(
        `${API_BASE}/running-session/${picked.id}/`,
        { method: "PATCH", headers: { "Content-Type": "application/json" } }
      );
      if (!response.ok) {
        throw new Error(await errorMessage(response, "Couldn't switch session"));
      }
      await load();
      setPickedId("");
      setJustWentLive(true);
    });

  const toggleQuestions = (next: boolean) =>
    run("toggle", async () => {
      if (!live) return;
      const response = await fetch(
        `${API_BASE}/running-session/toggle-questions/`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ session_id: live.id, is_active: next }),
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

  const isBusy = busy !== null;

  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-6">
      {/* Live now */}
      <section className="rounded-2xl bg-gradient-to-br from-blue-600 to-purple-600 p-5 text-white shadow-md">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-medium text-white/80">
            <Radio className="h-4 w-4" />
            Live now
          </div>
          <button
            onClick={() => run("load", load)}
            disabled={isBusy}
            className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium hover:bg-white/25"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${busy === "load" ? "animate-spin" : ""}`}
            />
            Reload
          </button>
        </div>
        <p className="mt-1 text-xl font-semibold leading-snug">
          {busy === "load" && !live
            ? "Loading…"
            : live?.title || "No session is live"}
        </p>
        {live && (
          <p className="mt-2 text-sm text-white/80">
            {live.is_acepting_questions
              ? "People can send questions"
              : "Questions are closed"}
          </p>
        )}
      </section>

      {/* 1. Add a session */}
      <section className="space-y-4 rounded-2xl border bg-white p-5 shadow-sm">
        <StepTitle
          n={1}
          title="Add a session"
          hint="Type the session's title and press Add"
        />
        <form onSubmit={createSession} className="flex gap-2">
          <Input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Session title"
            className="h-11 text-base"
            disabled={isBusy}
          />
          <Button
            type="submit"
            disabled={!newTitle.trim() || isBusy}
            className="h-11 shrink-0 px-5"
          >
            {busy === "create" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            Add
          </Button>
        </form>

        <div className="overflow-hidden rounded-xl border">
          {sessions.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-gray-500">
              {busy === "load" ? "Loading sessions…" : "No sessions yet"}
            </p>
          ) : (
            <ul className="divide-y">
              {sessions.map((session) => {
                const isLive = session.id === liveId;
                const isEditing = session.id === editingId;
                return (
                  <li
                    key={session.id}
                    className="flex items-center gap-2 px-4 py-2.5"
                  >
                    {isEditing ? (
                      <form
                        className="flex flex-1 items-center gap-2"
                        onSubmit={(e) => {
                          e.preventDefault();
                          saveRename(session);
                        }}
                      >
                        <Input
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          autoFocus
                          className="h-10 text-base"
                          disabled={busy === "rename"}
                          onKeyDown={(e) => {
                            if (e.key === "Escape") setEditingId(null);
                          }}
                        />
                        <Button
                          type="submit"
                          size="icon"
                          className="h-10 w-10 shrink-0"
                          disabled={!editTitle.trim() || busy === "rename"}
                          aria-label="Save name"
                        >
                          {busy === "rename" ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Check className="h-4 w-4" />
                          )}
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-10 w-10 shrink-0"
                          onClick={() => setEditingId(null)}
                          aria-label="Cancel rename"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </form>
                    ) : (
                      <>
                        <span className="min-w-0 flex-1 py-1 text-[15px] leading-snug text-gray-900">
                          {session.title}
                        </span>
                        {isLive && (
                          <span className="shrink-0 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
                            Live
                          </span>
                        )}
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-9 w-9 shrink-0 text-gray-500 hover:text-gray-900"
                          onClick={() => startRename(session)}
                          disabled={isBusy}
                          aria-label={`Rename ${session.title}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-9 w-9 shrink-0 text-gray-500 hover:bg-red-50 hover:text-red-600"
                          onClick={() => setToDelete(session)}
                          disabled={isBusy}
                          aria-label={`Delete ${session.title}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {/* 2. Go live */}
      <section className="space-y-4 rounded-2xl border bg-white p-5 shadow-sm">
        <StepTitle
          n={2}
          title="Choose the live session"
          hint="Pick a session, then press Go live. Everyone switches to it."
        />
        <div className="flex flex-col gap-2 sm:flex-row">
          <Select
            value={pickedId}
            onValueChange={(value) => {
              setPickedId(value);
              setJustWentLive(false);
            }}
            disabled={isBusy || sessions.length === 0}
          >
            <SelectTrigger className="h-11 flex-1 text-base">
              <SelectValue placeholder="Select session" />
            </SelectTrigger>
            <SelectContent>
              {sessions.map((session) => (
                <SelectItem
                  key={session.id}
                  value={String(session.id)}
                  className="py-2.5 text-base"
                >
                  {session.title}
                  {session.id === liveId ? " (live now)" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            onClick={goLive}
            disabled={!canGoLive || isBusy}
            className="h-11 shrink-0 bg-gradient-to-r from-blue-600 to-purple-600 px-6 text-base font-semibold text-white hover:from-blue-700 hover:to-purple-700 disabled:from-gray-200 disabled:to-gray-200 disabled:text-gray-500 disabled:opacity-100"
          >
            {busy === "live" && <Loader2 className="h-4 w-4 animate-spin" />}
            Go live
          </Button>
        </div>
        {picked && picked.id === liveId && (
          <p className="text-sm text-gray-500">This session is already live.</p>
        )}
        {justWentLive && live && (
          <div className="flex items-start gap-2 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <strong>{live.title}</strong> is live. The people&apos;s page and
              the top questions screen have switched to it.
            </span>
          </div>
        )}
      </section>

      {/* 3. Accept questions */}
      <section className="rounded-2xl border bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <StepTitle
            n={3}
            title="Accept questions"
            hint={
              !live
                ? "Put a session live first"
                : live.is_acepting_questions
                ? "On: people can send questions"
                : "Off: people can't send new questions"
            }
          />
          <div className="flex shrink-0 items-center gap-2">
            {busy === "toggle" && (
              <Loader2 className="h-4 w-4 animate-spin text-gray-400" />
            )}
            <Switch
              checked={live?.is_acepting_questions ?? false}
              onCheckedChange={toggleQuestions}
              disabled={!live || isBusy}
              aria-label="Accept questions"
              className="h-7 w-12 data-[state=checked]:bg-green-600 [&>span]:h-6 [&>span]:w-6 [&>span]:data-[state=checked]:translate-x-5"
            />
          </div>
        </div>
      </section>

      <AlertDialog
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
      >
        <AlertDialogContent className="w-[calc(100%-2rem)] rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this session?</AlertDialogTitle>
            <AlertDialogDescription>
              &ldquo;{toDelete?.title}&rdquo; will be removed for good.
              {toDelete?.id === liveId &&
                " It's the live session, so people won't see any questions until you put another session live."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                deleteSession();
              }}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {busy === "delete" && <Loader2 className="h-4 w-4 animate-spin" />}
              Delete session
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
