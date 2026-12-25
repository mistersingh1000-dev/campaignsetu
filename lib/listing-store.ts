import type { Firestore } from "firebase-admin/firestore";
import { AdStoreError } from "./ad-store";
import { cleanListing, isMapsLink, listingProgress, type ListingInput, type ListingStatus } from "./maps-listing";

/** Google Maps listings of one workspace. userId is the account email, as in the CRM. */

export type SavedListing = {
  id: string;
  userId: string;
  status: ListingStatus;
  input: ListingInput;
  mapsUrl: string;
  createdAt: string;
  updatedAt: string;
};

const listings = (db: Firestore) => db.collection("maps_listings");

export async function createListing(db: Firestore, userId: string): Promise<SavedListing> {
  const now = new Date().toISOString();
  const ref = listings(db).doc();
  const listing: SavedListing = { id: ref.id, userId, status: "draft", input: cleanListing(null), mapsUrl: "", createdAt: now, updatedAt: now };
  await ref.set(listing);
  return listing;
}

export async function getListing(db: Firestore, userId: string, id: string): Promise<SavedListing> {
  const listing = /^[A-Za-z0-9]{1,40}$/.test(id) ? ((await listings(db).doc(id).get()).data() as SavedListing | undefined) : undefined;
  if (!listing || listing.userId !== userId) throw new AdStoreError("Ye listing nahi mili.", 404);
  return listing;
}

export async function listListings(db: Firestore, userId: string): Promise<SavedListing[]> {
  const found = await listings(db).where("userId", "==", userId).get();
  return found.docs.map((d) => d.data() as SavedListing).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Saves the answers and, when sent, the stage the customer has reached on Google. */
export async function updateListing(db: Firestore, userId: string, id: string, body: any): Promise<SavedListing> {
  const current = await getListing(db, userId, id);
  const input = body?.input ? cleanListing(body.input) : current.input;
  const change: Partial<SavedListing> = { input, updatedAt: new Date().toISOString() };
  if (body?.status !== undefined) {
    if (!["draft", "submitted", "live"].includes(body.status)) throw new AdStoreError("Status sahi nahi hai.");
    if (body.status !== "draft" && !listingProgress(input).ready) throw new AdStoreError("Pehle listing ki saari jaankari puri karein.", 409);
    change.status = body.status;
    if (body.status === "live") {
      const mapsUrl = String(body.mapsUrl || "").trim().slice(0, 1000);
      if (!isMapsLink(mapsUrl)) throw new AdStoreError("Google Maps ka Share wala link paste karein, jaise https://maps.app.goo.gl/...");
      change.mapsUrl = mapsUrl;
    }
  }
  await listings(db).doc(id).update(change);
  return { ...current, ...change };
}

export async function deleteListing(db: Firestore, userId: string, id: string) {
  await getListing(db, userId, id);
  await listings(db).doc(id).delete();
}
