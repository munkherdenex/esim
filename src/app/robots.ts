import type { MetadataRoute } from 'next';

// Rendered per request so the host comes from runtime APP_URL, not the build.
export const dynamic = 'force-dynamic';

const baseUrl = process.env.APP_URL ?? 'http://localhost:3000';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/admin', '/api/', '/order/', '/payment/', '/checkout', '/my-esim/'],
    },
    sitemap: new URL('/sitemap.xml', baseUrl).toString(),
  };
}
