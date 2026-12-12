import type { MetadataRoute } from 'next';
import { env } from '@/lib/env';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // Order and payment pages are private (token-protected) and must not be indexed.
      disallow: ['/api/', '/checkout', '/payment/', '/order/'],
    },
    sitemap: new URL('/sitemap.xml', env.APP_URL).toString(),
  };
}
