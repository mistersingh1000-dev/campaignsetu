"use client";

import { useState } from "react";
import type { BriefField, FileKind } from "@/lib/maker/brief";
import type { MakerFile } from "@/lib/maker/kinds";
import { fileProblem, maxChars, MAX_FILES } from "@/lib/maker/limits";
import type { MakerProject } from "@/lib/maker/store";
import { fileUrl, ghostButton, hintClass, inputClass, makerApi, Problem } from "./shared";

const LONGEST: Record<FileKind, number> = { logo: 600, photo: 1600, sample: 1600, document: 0 };

const readAsDataUrl = (file: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(new Error("Ye file nahi khuli. Dusri file chunein."));
  reader.readAsDataURL(file);
});

/** Shrinks a phone photo. Logos stay PNG so a clear background survives. */
async function shrink(file: File, kind: FileKind): Promise<string> {
  const picture = await createImageBitmap(file).catch(() => { throw new Error(`${file.name} nahi khuli. JPG ya PNG photo chunein.`); });
  let longest = LONGEST[kind];
  for (let tries = 0; tries < 5; tries++, longest *= 0.75) {
    const scale = Math.min(1, longest / Math.max(picture.width, picture.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(picture.width * scale));
    canvas.height = Math.max(1, Math.round(picture.height * scale));
    const draw = canvas.getContext("2d");
    if (!draw) break;
    if (kind !== "logo") { draw.fillStyle = "#fff"; draw.fillRect(0, 0, canvas.width, canvas.height); }
    draw.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const url = kind === "logo" ? canvas.toDataURL("image/png") : canvas.toDataURL("image/jpeg", 0.82);
    if (url.split(",")[1].length <= maxChars(kind)) return url;
  }
  throw new Error("Photo bahut badi hai. Chhoti photo chunein.");
}

function FileRow({ project, file, onProject }: { project: MakerProject; file: MakerFile; onProject: (p: MakerProject) => void }) {
  const [note, setNote] = useState(file.note);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const path = `projects/${project.id}/files/${file.id}`;
  const run = async (method: string, body?: unknown) => {
    setBusy(true);
    setError("");
    try { onProject((await makerApi(path, method, body)).project); } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  return (
    <li className="rounded-xl border border-slate-300 p-3 dark:border-white/20">
      <div className="flex items-center gap-3">
        {file.mime.startsWith("image/")
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={fileUrl(project.id, file.id)} alt="" className="h-16 w-16 shrink-0 rounded-lg bg-slate-100 object-contain dark:bg-white/10" />
          : <span className="grid h-16 w-16 shrink-0 place-items-center rounded-lg bg-slate-100 text-xs font-bold dark:bg-white/10">{file.mime === "text/plain" ? "TXT" : "PDF"}</span>}
        <span className="min-w-0 flex-1 break-words text-sm font-medium">{file.name}</span>
        <button type="button" disabled={busy} onClick={() => void run("DELETE")} className="min-h-[44px] shrink-0 px-2 text-sm font-semibold text-red-600 dark:text-red-300">Hatayein</button>
      </div>
      {file.kind === "photo" && (
        <input aria-label={`${file.name} me kya hai?`} className={inputClass} maxLength={150} placeholder="Is photo me kya hai? Jaise: 3 seater sofa" value={note}
          onChange={(e) => setNote(e.target.value)} onBlur={() => { if (note !== file.note) void run("PUT", { note }); }} />
      )}
      {error && <div className="mt-2"><Problem>{error}</Problem></div>}
    </li>
  );
}

export default function FileUpload({ field, project, onProject }: { field: Extract<BriefField, { kind: "files" }>; project: MakerProject; onProject: (p: MakerProject) => void }) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const kind = field.accepts;
  const files = project.files.filter((f) => f.kind === kind);
  const single = kind === "logo";

  async function add(chosen: File[]) {
    setError("");
    try {
      for (const [i, file] of (single ? chosen.slice(0, 1) : chosen).entries()) {
        setBusy(chosen.length > 1 ? `${i + 1} / ${chosen.length} lag rahi hai…` : "Lag rahi hai…");
        const mime = kind === "document" ? (/\.txt$/i.test(file.name) ? "text/plain" : file.type) : single ? "image/png" : "image/jpeg";
        const data = (kind === "document" ? await readAsDataUrl(file) : await shrink(file, kind)).split(",")[1] || "";
        const problem = fileProblem(kind, mime, data);
        if (problem) throw new Error(`${file.name}: ${problem}`);
        onProject((await makerApi(`projects/${project.id}/files`, "POST", { kind, mime, name: file.name, data })).project);
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }

  return (
    <div>
      <h2 className="font-semibold">{field.label}</h2>
      {field.hint && <p className={`mt-1 ${hintClass}`}>{field.hint}</p>}
      {files.length > 0 && <ul className="mt-3 space-y-2">{files.map((f) => <FileRow key={f.id} project={project} file={f} onProject={onProject} />)}</ul>}
      {!(single && files.length > 0) && project.files.length < MAX_FILES && (
        <label className={`${ghostButton} mt-3 w-full cursor-pointer focus-within:ring-2 focus-within:ring-emerald-500`}>
          {busy || (kind === "document" ? "File chunein" : single ? "Logo chunein" : "Photo chunein")}
          <input type="file" className="sr-only" disabled={busy !== ""} multiple={!single} accept={kind === "document" ? "application/pdf,text/plain,.pdf,.txt" : "image/*"}
            onChange={(e) => { const chosen = [...(e.target.files || [])]; e.target.value = ""; void add(chosen); }} />
        </label>
      )}
      {error && <div className="mt-2"><Problem>{error}</Problem></div>}
    </div>
  );
}
