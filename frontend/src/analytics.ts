// analytics.ts - Google Analytics 4, loaded only after the visitor accepts.
// Never pass emails, phone numbers, usernames or order ids into these events.
import { GA_MEASUREMENT_ID, SITE_NAME } from './site.config';
import type { Artwork } from './types';

type Params = Record<string, unknown>;
type Consent = 'granted' | 'denied';

declare global {
  interface Window {
    dataLayer?: unknown[];
  }
}

const CONSENT_KEY = 'kartz-analytics-consent';
export const CONSENT_OPEN_EVENT = 'kartz:open-consent';
export const analyticsConfigured = /^G-[A-Z0-9]+$/.test(GA_MEASUREMENT_ID);

let started = false;
let lastPage = '';
let currentPage: { path: string; title: string } | null = null;

export function getConsent(): Consent | null {
  try {
    const v = localStorage.getItem(CONSENT_KEY);
    return v === 'granted' || v === 'denied' ? v : null;
  } catch {
    return null;
  }
}

// gtag.js expects the raw `arguments` object, not an array.
function gtag(..._args: unknown[]): void {
  window.dataLayer = window.dataLayer || [];
  // eslint-disable-next-line prefer-rest-params
  window.dataLayer.push(arguments);
}

/** Order pages are private, so their ids never leave the browser. */
export function cleanPath(path: string): string {
  return path.replace(/^\/order\/[^/]+/, '/order/:id');
}

/** Keep campaign tags, drop everything else (reset tokens, ?next=, searches). */
function pageLocation(path: string): string {
  const keep = new URLSearchParams();
  new URLSearchParams(window.location.search).forEach((v, k) => {
    if (/^(utm_\w+|gclid|gbraid|wbraid)$/.test(k)) keep.set(k, v);
  });
  const qs = keep.toString();
  return window.location.origin + cleanPath(path) + (qs ? `?${qs}` : '');
}

function start(): void {
  if (started || !analyticsConfigured) return;
  started = true;
  gtag('consent', 'default', {
    analytics_storage: 'granted',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  });
  gtag('js', new Date());
  gtag('set', { page_location: pageLocation(window.location.pathname) });
  gtag('config', GA_MEASUREMENT_ID, { send_page_view: false });
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
  document.head.appendChild(s);
}

const active = (): boolean => started && getConsent() === 'granted';

export function initAnalytics(): void {
  if (getConsent() === 'granted') start();
  document.addEventListener('click', onClick, { capture: true });
}

export function setConsent(value: Consent): void {
  try {
    localStorage.setItem(CONSENT_KEY, value);
  } catch {
    // private mode: the choice lasts for this page only
  }
  if (value === 'granted') {
    start();
    gtag('consent', 'update', { analytics_storage: 'granted' });
    lastPage = '';
    if (currentPage) trackPageView(currentPage.path, currentPage.title);
  } else if (started) {
    gtag('consent', 'update', { analytics_storage: 'denied' });
  }
}

export function track(event: string, params: Params = {}): void {
  if (active()) gtag('event', event, params);
}

export function trackPageView(path: string, title: string): void {
  currentPage = { path, title };
  if (!active() || lastPage === path) return;
  lastPage = path;
  const page_location = pageLocation(path);
  gtag('set', { page_location, page_title: title });
  gtag('event', 'page_view', { page_location, page_title: title });
}

/** One listener covers every internal link, plus any button with data-track="name". */
function onClick(e: MouseEvent): void {
  if (!active() || !(e.target instanceof Element)) return;
  const el = e.target.closest<HTMLElement>('a[href], [data-track]');
  if (!el) return;
  const params: Params = { from_page: cleanPath(window.location.pathname) };
  if (el.dataset.track) params.click_name = el.dataset.track;
  if (el instanceof HTMLAnchorElement) {
    if (el.origin !== window.location.origin) return; // GA4 records outbound clicks itself
    params.click_target = cleanPath(el.pathname);
  }
  track('ui_click', params);
}

/** Artwork in GA4's e-commerce item shape, so the built-in reports work. */
export function trackArt(
  event: 'view_item' | 'select_item' | 'begin_checkout' | 'add_to_wishlist',
  art: Artwork,
): void {
  track(event, {
    currency: 'RWF',
    value: art.price,
    items: [
      {
        item_id: art._id || art.id,
        item_name: art.title,
        item_category: art.category,
        item_brand: SITE_NAME,
        price: art.price,
        quantity: 1,
      },
    ],
  });
}
