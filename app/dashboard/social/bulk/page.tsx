import BulkUpload from "@/components/social/BulkUpload";

export const metadata = { title: "Bulk Upload" };

export default async function BulkUploadPage({ searchParams }: { searchParams: Promise<{ to?: string }> }) {
  const { to } = await searchParams;
  return <BulkUpload to={to === "instagram" || to === "youtube" ? to : "facebook"} />;
}
