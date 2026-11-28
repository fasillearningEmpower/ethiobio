import type { MetadataRoute } from "next";
import { listPeople } from "@/lib/repo";
import { config } from "@/lib/config";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return [
    { url: `${config.siteUrl}/`, changeFrequency: "daily" },
    { url: `${config.siteUrl}/people` },
    { url: `${config.siteUrl}/connections` },
    { url: `${config.siteUrl}/methodology` },
    ...(await listPeople({ limit: 5000 })).map((p) => ({ url: `${config.siteUrl}/people/${p.slug}`, lastModified: p.updated_at })),
  ];
}
