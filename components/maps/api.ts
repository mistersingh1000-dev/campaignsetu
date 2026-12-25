import type { ListingInput, ListingStatus } from "@/lib/maps-listing";

export type Listing = { id: string; status: ListingStatus; input: ListingInput; mapsUrl: string };

export async function listingApi<T = any>(path = "", method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(`/api/maps-listings${path}`, {
    method,
    cache: "no-store",
    ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Abhi ye kaam nahi hua. Dobara try karein.");
  return data;
}
