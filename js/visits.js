// Counts visits and pages on the theory site, without cookies (supabase/visits.sql keeps only daily totals).
// The landing page has its own copy of this in index.html (repo everythingsound-site): keep the two alike.
// Not counted: the teacher, reloads, going back, and the site running on this computer.

import { myProfile } from './auth.js?v=202612221003';

const SEND_TO = 'https://joiozvkdjhgmgrlsbooy.supabase.co/rest/v1/rpc/count_site?apikey=sb_publishable_XA9xQHE9c_juWcnk2V7y5g_hTS0pIIb';
const LIVE = 'theory.everythingsoundacademy.com';

/** Where a visit came from. In-app browsers often hide the address, so their name is checked as well. */
export function sourceOf(referrer, userAgent = '') {
  let host = '';
  try { host = new URL(referrer).hostname; } catch { /* no address: typed, a bookmark, or an app */ }
  const from = (...names) => names.some((n) => host === n || host.endsWith(`.${n}`));
  if (from('everythingsoundacademy.com')) return 'inside';
  if (from('tiktok.com') || /musical_ly|bytedance|tiktok/i.test(userAgent)) return 'tiktok';
  if (from('instagram.com') || /instagram/i.test(userAgent)) return 'instagram';
  if (from('youtube.com', 'youtu.be')) return 'youtube';
  if (/\.ac\.uk$/.test(host)) return 'university';
  if (from('bing.com', 'duckduckgo.com', 'ecosia.org') || /(^|\.)(google|yahoo)\./.test(host)) return 'search';
  return host ? 'other' : 'direct';
}

/** The page's name in the report: "lesson-mt-01-pitch", "sandbox"… or '' for pages that aren't counted. */
export function pageItem(pathname, search = '') {
  const page = pathname.split('/').pop().replace(/\.html$/, '') || 'index';
  if (page === 'index') return 'course';
  if (page === 'lesson') return `lesson-${new URLSearchParams(search).get('lesson') || 'first'}`.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40);
  return ['sandbox', 'membership', 'account', 'zen'].includes(page) ? page : '';
}

async function countPage() {
  if (location.hostname !== LIVE || navigator.webdriver) return;
  const how = performance.getEntriesByType('navigation')[0]?.type;
  if (how === 'reload' || how === 'back_forward') return;
  const item = pageItem(location.pathname, location.search);
  if (!item) return;
  const source = sourceOf(document.referrer, document.referrer ? '' : navigator.userAgent);
  const me = await myProfile().catch(() => null);
  if (me?.role === 'teacher') return;
  const send = (kind) => navigator.sendBeacon(SEND_TO, JSON.stringify({ site: 'theory', kind, item, source }));
  if (source !== 'inside') send('visit');
  send('view');
}

if (typeof location !== 'undefined') countPage();
