import SocialHome from "@/components/social/SocialHome";

export const metadata = {
  title: "Social Media Manager",
  description: "Publish and schedule posts, reels and stories on Facebook, Instagram and YouTube.",
};

export default async function SocialPage({ searchParams }: { searchParams: Promise<{ google?: string }> }) {
  return <SocialHome google={(await searchParams).google} />;
}
