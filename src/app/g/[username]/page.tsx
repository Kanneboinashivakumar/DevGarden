import type { Metadata } from "next";
import GardenExplorer from "@/components/GardenExplorer";

export async function generateMetadata({ params }: { params: Promise<{ username: string }> }): Promise<Metadata> {
  const { username } = await params;
  return {
    title: `@${username}'s DevGarden`,
    openGraph: { images: [`/api/garden/${username}.png?scale=3`] },
  };
}

export default async function Page({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  return <GardenExplorer username={decodeURIComponent(username)} />;
}
