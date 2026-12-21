// Seo.tsx - per-page title, description, canonical, robots, share tags and JSON-LD.
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { trackPageView } from '../analytics';
import { DEFAULT_DESCRIPTION, SITE_URL } from '../site.config';

interface SeoProps {
  title: string;
  description?: string;
  image?: string;
  /** Private or empty pages: keep them out of Google. */
  noindex?: boolean;
  jsonLd?: object;
}

function meta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.content = content;
}

export default function Seo({
  title,
  description = DEFAULT_DESCRIPTION,
  image = `${SITE_URL}/og.png`,
  noindex = false,
  jsonLd,
}: SeoProps): null {
  const { pathname } = useLocation();
  const ld = jsonLd ? JSON.stringify(jsonLd) : '';

  useEffect(() => {
    const url = SITE_URL + pathname;
    document.title = title;
    meta('name', 'description', description);
    meta('name', 'robots', noindex ? 'noindex' : 'index, follow, max-image-preview:large');
    meta('property', 'og:title', title);
    meta('property', 'og:description', description);
    meta('property', 'og:url', url);
    meta('property', 'og:image', image);

    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (noindex) {
      canonical?.remove();
    } else {
      if (!canonical) {
        canonical = document.createElement('link');
        canonical.rel = 'canonical';
        document.head.appendChild(canonical);
      }
      canonical.href = url;
    }
    trackPageView(pathname, title);
  }, [title, description, image, noindex, pathname]);

  useEffect(() => {
    if (!ld) return;
    const s = document.createElement('script');
    s.type = 'application/ld+json';
    s.textContent = ld;
    document.head.appendChild(s);
    return () => s.remove();
  }, [ld]);

  return null;
}
