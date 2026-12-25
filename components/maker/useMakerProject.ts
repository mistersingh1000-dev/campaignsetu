"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Brief } from "@/lib/maker/brief";
import type { CodeFile } from "@/lib/maker/code";
import type { MakerProject } from "@/lib/maker/store";
import { LostConnection, makerApi, makerBuild, type Opened } from "./shared";

type Change = { brief?: Brief; prompt?: string; live?: MakerProject["live"] };

/** Loads one project, saves edits a moment after typing stops, and runs the build. */
export function useMakerProject(id: string) {
  const [project, setProject] = useState<MakerProject | null>(null);
  const [code, setCode] = useState<CodeFile[]>([]);
  const [error, setError] = useState("");
  const [saveState, setSaveState] = useState<"saved" | "saving" | "failed">("saved");
  /** What the AI has written so far. null = no build is running. */
  const [written, setWritten] = useState<string | null>(null);
  const waiting = useRef<Change>({});
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const here = useRef(true);

  const open = useCallback((d: Opened) => { setProject(d.project); setCode(d.code); }, []);
  const load = useCallback(async () => {
    const d = await makerApi<Opened>(`projects/${id}`);
    open(d);
    return d;
  }, [id, open]);

  // Saves run one after another, so an older answer can never overwrite a newer one.
  const save = useCallback(() => {
    clearTimeout(timer.current);
    const next = queue.current.catch(() => {}).then(async () => {
      const change = waiting.current;
      if (Object.keys(change).length === 0) return;
      waiting.current = {};
      setSaveState("saving");
      try {
        await makerApi(`projects/${id}`, "PUT", change);
        setSaveState(Object.keys(waiting.current).length ? "saving" : "saved");
      } catch (e) {
        waiting.current = { ...change, ...waiting.current };
        setSaveState("failed");
        throw e;
      }
    });
    queue.current = next;
    return next;
  }, [id]);

  const edit = useCallback((change: Change) => {
    waiting.current = { ...waiting.current, ...change };
    setProject((p) => (p ? { ...p, ...change } : p));
    setSaveState("saving");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void save().catch(() => {}), 800);
  }, [save]);

  /** Files are saved by their own requests, so only take the file list from those answers. */
  const setFiles = useCallback((p: MakerProject) => setProject((now) => (now ? { ...now, files: p.files } : now)), []);

  useEffect(() => {
    here.current = true;
    const leave = () => { if (document.visibilityState === "hidden") void save().catch(() => {}); };
    document.addEventListener("visibilitychange", leave);
    return () => { here.current = false; document.removeEventListener("visibilitychange", leave); void save().catch(() => {}); };
  }, [save]);

  /** Asks every few seconds until a build that this page is not connected to has finished. */
  const follow = useCallback(async () => {
    setWritten((w) => w ?? "");
    // The server gives up on a stuck build after 6 minutes, so 8 minutes always covers it.
    for (let tries = 0; tries < 120 && here.current; tries++) {
      await new Promise((r) => setTimeout(r, 4000));
      const d = await makerApi<Opened>(`projects/${id}`).catch(() => null);
      if (d && d.project.status !== "building") {
        open(d);
        if (d.project.lastError) setError(d.project.lastError);
        return;
      }
    }
    if (here.current) setError("Website ka haal pata nahi chala. Internet check karke page dobara kholein.");
  }, [id, open]);

  useEffect(() => {
    load().then(async (d) => {
      if (d.project.status === "building") { await follow(); setWritten(null); }
      else if (d.project.lastError) setError(d.project.lastError);
    }).catch((e) => setError(e.message));
  }, [load, follow]);

  const build = useCallback(async (provider: string, change?: string): Promise<boolean> => {
    setError("");
    setWritten("");
    try {
      await save();
      open(await makerBuild(id, { provider, change }, (chunk) => setWritten((w) => (w || "") + chunk)));
      return true;
    } catch (e: any) {
      if (e instanceof LostConnection) await follow();
      else setError(e.message);
      return false;
    } finally {
      setWritten(null);
    }
  }, [id, save, open, follow]);

  /** Pasted code, or undo. */
  const replaceCode = useCallback(async (body: { answer: string } | { undo: true }) => {
    setError("");
    await save();
    open(await makerApi<Opened>(`projects/${id}/code`, "POST", body));
  }, [id, save, open]);

  return { project, code, error, setError, saveState, written, edit, setFiles, save, build, replaceCode };
}
export type MakerProjectState = ReturnType<typeof useMakerProject>;
