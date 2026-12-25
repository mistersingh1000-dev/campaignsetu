import type { Firestore } from "firebase-admin/firestore";
import { cleanBrief, type Brief } from "./brief";
import { allAppSteps, appMissing } from "./app-brief";
import { cleanDay, cleanDone } from "./app-guide";
import { AdStoreError } from "../ad-store";

/** Android app projects of one workspace. userId is the account email, as in the CRM. */

export const MAX_APPS = 30;

export type AppProject = {
  id: string;
  userId: string;
  brief: Brief;
  /** False while the questions are open, true once the customer is on the guide. */
  planned: boolean;
  done: string[];
  /** Day the twelfth tester joined, YYYY-MM-DD, or empty. */
  testStart: string;
  createdAt: string;
  updatedAt: string;
};

const apps = (db: Firestore) => db.collection("app_projects");

export async function listApps(db: Firestore, userId: string): Promise<AppProject[]> {
  const found = await apps(db).where("userId", "==", userId).get();
  return found.docs.map((d) => d.data() as AppProject).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createApp(db: Firestore, userId: string): Promise<AppProject> {
  if ((await listApps(db, userId)).length >= MAX_APPS) throw new AdStoreError(`Ek account me ${MAX_APPS} app tak ban sakti hain. Purani delete karein.`, 409);
  const now = new Date().toISOString();
  const ref = apps(db).doc();
  const app: AppProject = { id: ref.id, userId, brief: cleanBrief(allAppSteps, {}), planned: false, done: [], testStart: "", createdAt: now, updatedAt: now };
  await ref.set(app);
  return app;
}

export async function getApp(db: Firestore, userId: string, id: string): Promise<AppProject> {
  const app = /^[A-Za-z0-9]{1,40}$/.test(id) ? ((await apps(db).doc(id).get()).data() as AppProject | undefined) : undefined;
  if (!app || app.userId !== userId) throw new AdStoreError("Ye app nahi mili.", 404);
  return app;
}

/** Only the parts that were sent are changed. */
export async function updateApp(db: Firestore, userId: string, id: string, body: any): Promise<AppProject> {
  const app = await getApp(db, userId, id);
  const change: Partial<AppProject> = { updatedAt: new Date().toISOString() };
  if (body?.brief !== undefined) change.brief = cleanBrief(allAppSteps, body.brief);
  if (body?.done !== undefined) change.done = cleanDone(body.done);
  if (body?.testStart !== undefined) change.testStart = cleanDay(body.testStart);
  if (body?.planned !== undefined) change.planned = body.planned === true;
  const next = { ...app, ...change };
  if (next.planned && appMissing(next.brief).length) {
    if (body?.planned === true) throw new AdStoreError("Kuch zaroori jawab baaki hain.");
    change.planned = next.planned = false;
  }
  await apps(db).doc(id).update(change);
  return next;
}

export async function deleteApp(db: Firestore, userId: string, id: string) {
  await getApp(db, userId, id);
  await apps(db).doc(id).delete();
}
