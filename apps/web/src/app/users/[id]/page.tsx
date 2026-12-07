import type { Metadata } from "next";
import { getUserProfilePreview, siteUrl, socialImageUrl } from "@/lib/server-api";
import { PublicProfileView } from "./profile-view";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const profile = await getUserProfilePreview(id);
  if (!profile) {
    return { title: "Cook profile — CookRoots" };
  }

  const title = `${profile.name} — CookRoots`;
  const description = (
    profile.bio?.trim() ||
    (profile.location
      ? `Recipes and kitchen stories from ${profile.name} in ${profile.location}.`
      : `Explore recipes shared by ${profile.name} on CookRoots.`)
  ).slice(0, 200);
  const url = `${siteUrl()}/users/${id}`;
  const image = profile.profileImage ? socialImageUrl(profile.profileImage) : undefined;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "profile",
      siteName: "CookRoots",
      url,
      title,
      description,
      ...(image ? { images: [{ url: image, width: 1200, height: 630, alt: profile.name }] } : {}),
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title,
      description,
      ...(image ? { images: [image] } : {}),
    },
  };
}

export default function PublicProfilePage() {
  return <PublicProfileView />;
}
