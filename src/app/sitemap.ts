import type { MetadataRoute } from 'next';
import { countries } from '@/lib/catalog';

// Rendered per request so the host comes from runtime APP_URL, not the build.
export const dynamic = 'force-dynamic';

const baseUrl = process.env.APP_URL ?? 'http://localhost:3000';

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  const page = (path: string, priority: number) => ({
    url: new URL(path, baseUrl).toString(),
    lastModified,
    changeFrequency: 'weekly' as const,
    priority,
  });

  return [
    page('/', 1),
    ...countries.map((country) => page(`/${country.slug}`, 0.9)),
    page('/compatibility', 0.6),
    page('/guide', 0.6),
    page('/my-esim', 0.4),
    page('/terms', 0.2),
  ];
}
