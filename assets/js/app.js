// Page wiring: film, contact links, tracking, gallery, form.
import { createFilm } from './film-sequence.js';

const BIZ = { phoneTel: '+972546111155', whatsapp: 'https://wa.me/972546111155' };
const waLink = (text) => BIZ.whatsapp + '?text=' + encodeURIComponent(text);
const WA_MSG = {
  general: 'היי אבירן, אשמח להצעת מחיר למכונות מזון לאירוע',
  offer: 'היי, אשמח לפרטים על חבילת 4 מכונות במחיר 3',
  package: (name) => `היי אבירן, אשמח לפרטים על ${name}`,
};

// Fill these in when the accounts exist. Empty = nothing third-party is loaded.
const FORM_ENDPOINT = '';          // POSTs the lead as JSON; empty = the form opens WhatsApp instead
const GTM_ID = '';                 // GTM-XXXXXXX
const GA4_ID = '';                 // G-XXXXXXXXXX
const GOOGLE_ADS_ID = '';          // AW-XXXXXXXXX
const GOOGLE_ADS_LEAD_LABEL = '';  // conversion label for a submitted lead
const META_PIXEL_ID = '';          // Meta pixel number

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const idle = (fn) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 2000 }) : setTimeout(fn, 500));
// the device setting, or "stop animations" in the accessibility menu
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || !!document.documentElement.dataset.a11yMotion;
const params = new URLSearchParams(location.search);

/* ---------- tracking ---------- */
window.dataLayer = window.dataLayer || [];
const isDev = ['localhost', '127.0.0.1'].includes(location.hostname);
function track(event, data = {}) {
  window.dataLayer.push({ event, ...data });
  if (isDev) console.log('track', event, JSON.stringify(data));
}
const meta = (name) => { if (window.fbq) window.fbq('track', name); };

document.addEventListener('click', (e) => {
  if (e.target.closest('.skip-story')) track('skip_story');
  const a = e.target.closest('[data-track]');
  if (!a) return;
  if (a.dataset.package) track('package_click', { package: a.dataset.package });
  track(a.dataset.track + '_click', { location: a.dataset.loc });
  meta('Contact');
}, true);

$$('a[data-msg]').forEach((a) => {
  const m = WA_MSG[a.dataset.msg];
  a.href = waLink(typeof m === 'function' ? m(a.dataset.package) : m);
});

const script = (src) => { const s = document.createElement('script'); s.async = true; s.src = src; document.head.append(s); };
function loadTags() {
  if (GTM_ID) { window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' }); script('https://www.googletagmanager.com/gtm.js?id=' + GTM_ID); }
  if (GA4_ID || GOOGLE_ADS_ID) {
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    [GA4_ID, GOOGLE_ADS_ID].filter(Boolean).forEach((id) => window.gtag('config', id));
    script('https://www.googletagmanager.com/gtag/js?id=' + (GA4_ID || GOOGLE_ADS_ID));
  }
  if (META_PIXEL_ID) {
    const f = window.fbq = function () { f.callMethod ? f.callMethod.apply(f, arguments) : f.queue.push(arguments); };
    f.push = f; f.loaded = true; f.version = '2.0'; f.queue = [];
    f('init', META_PIXEL_ID); f('track', 'PageView');
    script('https://connect.facebook.net/en_US/fbevents.js');
  }
}
const afterLoad = () => idle(loadTags);
document.readyState === 'complete' ? afterLoad() : addEventListener('load', afterLoad, { once: true });

/* ---------- film ---------- */
const story = $('#story');
let completed = false;
const startFilm = () => {
  window.__film = createFilm({
    story, stage: $('.stage'), card: $('#card'), canvas: $('#film'), poster: $('#poster'),
    manifest: JSON.parse($('#film-manifest').textContent), base: 'assets/',
    lite: document.documentElement.dataset.a11yMotion ? true : undefined,
    onFrame({ s, t }) {
      story.classList.toggle('past-hero', s > 0.08);
      if (!completed && t >= 0.999) { completed = true; track('story_complete'); }
    },
  });
};
// start after the first paint, so the page's first layout and the engine's set-up are not one long task
requestAnimationFrame(() => setTimeout(startFilm));
// the card starts right under the hero copy, however many lines the headline takes
const copy = $('.hero-copy');
new ResizeObserver(() => copy.parentNode.style.setProperty('--copy-h', copy.offsetHeight + 'px')).observe(copy);

/* ---------- floating contact ---------- */
const sticky = $('#sticky'), fab = $('#fab');
let leadInView = false;
const floating = () => {
  const show = scrollY > 120 && !leadInView;
  sticky.classList.toggle('show', show);
  fab.classList.toggle('show', show);
};
addEventListener('scroll', floating, { passive: true });
new IntersectionObserver(([e]) => { leadInView = e.isIntersecting; floating(); }, { rootMargin: '0px 0px -15% 0px' }).observe($('#lead'));
floating();

/* ---------- reveal ---------- */
if (!reduced) {
  const io = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting).forEach((e, i) => {
      e.target.style.transitionDelay = i * 60 + 'ms';
      e.target.classList.add('in');
      io.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -8% 0px' });
  $$('.pkg, .cat, .steps li, .why li, .faq details').forEach((el) => { el.classList.add('reveal'); io.observe(el); });
}

/* ---------- gallery + lightbox ---------- */
const gal = $('.gal'), box = $('#lightbox'), boxImg = $('img', box), boxCap = $('figcaption', box), boxCount = $('.lb-count', box);
const shots = $$('[data-full]', gal);
let at = 0, opener = null;
function show(i) {
  at = (i + shots.length) % shots.length;
  const b = shots[at];
  boxImg.width = b.dataset.w; boxImg.height = b.dataset.h;
  boxImg.srcset = b.dataset.full; boxImg.sizes = '100vw';
  boxImg.alt = $('img', b).alt;
  boxCap.textContent = b.dataset.caption;
  boxCount.textContent = `${at + 1} / ${shots.length}`;
}
gal.addEventListener('click', (e) => {
  const b = e.target.closest('[data-full]');
  if (!b) return;
  opener = b;
  show(shots.indexOf(b));
  box.showModal();
  track('gallery_open', { image: at + 1 });
});
box.addEventListener('close', () => opener?.focus({ preventScroll: true }));
box.addEventListener('click', (e) => { if (e.target === box) box.close(); });
$('.lb-close', box).addEventListener('click', () => box.close());
$('.lb-next', box).addEventListener('click', () => show(at + 1));
$('.lb-prev', box).addEventListener('click', () => show(at - 1));
box.addEventListener('keydown', (e) => { // right-to-left: left is "next"
  if (e.key === 'ArrowLeft') show(at + 1);
  if (e.key === 'ArrowRight') show(at - 1);
});
let downX = null;
$('figure', box).addEventListener('pointerdown', (e) => { downX = e.clientX; });
$('figure', box).addEventListener('pointerup', (e) => {
  if (downX === null) return;
  const dx = e.clientX - downX; downX = null;
  if (Math.abs(dx) > 40) show(at + (dx > 0 ? 1 : -1));
});

const counter = $('.gal-count bdi');
let counting = false;
gal.addEventListener('scroll', () => {
  if (counting) return; counting = true;
  requestAnimationFrame(() => {
    counting = false;
    const items = $$('.g-item', gal), edge = gal.getBoundingClientRect().right;
    let best = 0, dist = Infinity;
    items.forEach((el, i) => { const d = Math.abs(el.getBoundingClientRect().right - edge); if (d < dist) { dist = d; best = i; } });
    counter.textContent = `${best + 1} / ${items.length}`;
  });
}, { passive: true });

// optional short videos: only fetched once the gallery is close
new IntersectionObserver(async ([e], io) => {
  if (!e.isIntersecting) return;
  io.disconnect();
  let list = [];
  try { list = await (await fetch('assets/videos/manifest.json')).json(); } catch { return; }
  const save = navigator.connection?.saveData || reduced;
  const play = new IntersectionObserver((entries) => entries.forEach((v) => {
    if (v.intersectionRatio >= 0.5 && !save) v.target.play().catch(() => {}); else v.target.pause();
  }), { threshold: [0, 0.5] });
  list.forEach((v) => {
    const fig = document.createElement('figure');
    fig.className = 'g-item';
    fig.style.setProperty('--ar', `${v.width}/${v.height}`);
    const video = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, preload: 'none', controls: !!save, poster: `assets/videos/${v.name}-poster.webp`, width: v.width, height: v.height });
    video.setAttribute('aria-label', v.alt);
    ['webm', 'mp4'].forEach((type) => video.append(Object.assign(document.createElement('source'), { src: `assets/videos/${v.name}.${type}`, type: 'video/' + type })));
    const badge = Object.assign(document.createElement('span'), { className: 'g-play', textContent: '▶' });
    badge.setAttribute('aria-hidden', 'true');
    fig.append(video, badge);
    gal.append(fig);
    play.observe(video);
  });
}, { rootMargin: '600px' }).observe(gal);

/* ---------- lead form ---------- */
const form = $('#lead-form'), status = $('#lead-status'), button = $('[type="submit"]', form);
const field = (n) => form.elements[n];
const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
field('date').min = today;
field('src_variant').value = document.documentElement.dataset.variant;
['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'fbclid'].forEach((k) => { field(k).value = params.get(k) || ''; });
$('#year').textContent = new Date().getFullYear();

const RULES = {
  name: (v) => (v.trim().length >= 2 ? '' : 'כתבו שם (לפחות שתי אותיות)'),
  phone: (v) => (/^05\d-?\d{7}$/.test(v.replace(/\s/g, '')) ? '' : 'הזינו מספר נייד תקין, למשל 052-1234567'),
  date: (v) => (!v ? 'בחרו את תאריך האירוע' : v < today ? 'התאריך כבר עבר' : ''),
};
function check(name) {
  const input = field(name), message = RULES[name](input.value);
  input.setAttribute('aria-invalid', String(!!message));
  $('#e-' + name).textContent = message;
  return !message;
}
Object.keys(RULES).forEach((n) => field(n).addEventListener('input', () => { if (field(n).getAttribute('aria-invalid') === 'true') check(n); }));
form.addEventListener('focusin', () => track('form_start'), { once: true });

function say(lines, link, label) {
  status.replaceChildren(...lines.map((text, i) => Object.assign(document.createElement('p'), { textContent: text, className: i ? '' : 'big' })));
  if (!link) return;
  const a = Object.assign(document.createElement('a'), { className: 'btn btn-wa', href: link, target: '_blank', rel: 'noopener', textContent: label });
  a.dataset.track = 'whatsapp'; a.dataset.loc = 'form';
  status.append(a);
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (button.disabled) return;
  const failed = Object.keys(RULES).filter((n) => !check(n));
  if (failed.length) { field(failed[0]).focus(); return; }
  const data = Object.fromEntries(new FormData(form));
  if (data.website) { form.hidden = true; say(['תודה! נחזור אליכם בהקדם 🎉']); return; }
  delete data.website;
  const text = [WA_MSG.general, `שם: ${data.name}`, `טלפון: ${data.phone}`, `תאריך: ${data.date.split('-').reverse().join('/')}`,
    `סוג אירוע: ${data.event_type || '-'}`, `חבילה: ${data.package}`].join('\n');
  const link = waLink(text);
  // open inside the click itself, before any await, so the browser does not block it
  if (!FORM_ENDPOINT) window.open(link, '_blank', 'noopener');
  button.disabled = true; button.setAttribute('aria-busy', 'true'); button.textContent = 'שולחים…';
  try {
    if (FORM_ENDPOINT) {
      const r = await fetch(FORM_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      if (!r.ok) throw new Error(r.status);
    } else await new Promise((r) => setTimeout(r, 600));
    const lead = { event_type: data.event_type, package: data.package };
    track('form_submit', lead); track('generate_lead', lead); meta('Lead');
    if (window.gtag && GOOGLE_ADS_ID && GOOGLE_ADS_LEAD_LABEL) window.gtag('event', 'conversion', { send_to: `${GOOGLE_ADS_ID}/${GOOGLE_ADS_LEAD_LABEL}` });
    form.hidden = true;
    say(FORM_ENDPOINT ? ['תודה! נחזור אליכם בהקדם 🎉'] : ['תודה! נחזור אליכם בהקדם 🎉', 'כדי שהפנייה תגיע אלינו, שלחו את ההודעה שנפתחה בוואטסאפ.'],
      link, FORM_ENDPOINT ? 'אפשר גם בוואטסאפ' : 'פתיחת וואטסאפ');
  } catch {
    button.disabled = false; button.removeAttribute('aria-busy'); button.textContent = 'שלחו לי הצעה';
    say(['השליחה לא הצליחה', 'אפשר לשלוח את הפרטים ישירות בוואטסאפ.'], link, 'שליחה בוואטסאפ');
  }
});
