import type { Metadata } from "next";
import { Suspense } from "react";
import { SiteDetail } from "@/components/site-detail";

export const metadata: Metadata = { title: "Site history" };

export default function SiteDetailPage({ params }: { params: Promise<{ id: string }> }) {
  // With Cache Components the id in the URL is only known at request time,
  // so reading it has to happen inside a Suspense boundary.
  return (
    <Suspense fallback={<p className="text-sm text-zinc-500">Loading...</p>}>
      <SiteDetailLoader params={params} />
    </Suspense>
  );
}

async function SiteDetailLoader({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SiteDetail siteId={id} />;
}
