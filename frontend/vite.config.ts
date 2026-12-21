/// <reference types="node" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_TITLE,
  GOOGLE_SITE_VERIFICATION,
  SITE_URL,
} from './src/site.config';

const PROJECT_ID = process.env.VITE_FIREBASE_PROJECT_ID || 'kartz-a40d9';

// Artworks are publicly readable, so the build can list them without a key.
// If Firestore cannot be reached the sitemap just has the main pages.
async function artworkUrls(): Promise<string[]> {
  const base = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/artworks`;
  const urls: string[] = [];
  let pageToken = '';
  try {
    do {
      const res = await fetch(
        `${base}?pageSize=300&mask.fieldPaths=sold${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`,
        { signal: AbortSignal.timeout(8000) },
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { documents?: { name: string }[]; nextPageToken?: string };
      for (const d of data.documents || []) urls.push(`/art/${d.name.split('/').pop()}`);
      pageToken = data.nextPageToken || '';
    } while (pageToken);
  } catch (e) {
    console.warn('sitemap: could not list every artwork:', (e as Error).message);
  }
  return urls;
}

/** Fills in index.html and writes robots.txt + sitemap.xml on every build. */
function google(): Plugin {
  return {
    name: 'kartz-google',
    transformIndexHtml(html) {
      return {
        html: html
          .replaceAll('%SITE_URL%', SITE_URL)
          .replaceAll('%SITE_TITLE%', DEFAULT_TITLE)
          .replaceAll('%SITE_DESCRIPTION%', DEFAULT_DESCRIPTION),
        tags: GOOGLE_SITE_VERIFICATION
          ? [{
              tag: 'meta',
              attrs: { name: 'google-site-verification', content: GOOGLE_SITE_VERIFICATION },
              injectTo: 'head',
            }]
          : [],
      };
    },
    async generateBundle() {
      const paths = ['/', '/explore', ...(await artworkUrls())];
      const body = paths.map((p) => `  <url><loc>${SITE_URL}${p}</loc></url>`).join('\n');
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`,
      });
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`,
      });
    },
  };
}

// Firebase deployment - no proxy needed, the app talks to Firebase directly
export default defineConfig({
  plugins: [react(), google()],
  server: {
    host: '127.0.0.1',
    strictPort: false,
    open: true,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
