'use strict';
const preference = matchMedia('(prefers-reduced-motion: reduce)');
const sections = [...document.querySelectorAll('main section[id]')];
const links = [...document.querySelectorAll('.nav a')];
const typeLines = [...document.querySelectorAll('[data-type]')];
const cards = [...document.querySelectorAll('[data-tilt]')];
let revealObserver, typeTimer, activePending = false;

function resetName() {
  clearTimeout(typeTimer);
  for (const line of typeLines) {
    line.textContent = line.dataset.type;
    line.classList.remove('typing');
  }
}
function typeName() {
  if (!typeLines.length || document.hidden || matchMedia('print').matches) return;
  let line = 0, char = 0;
  for (const el of typeLines) el.textContent = '';
  function step() {
    const el = typeLines[line];
    if (!el) return resetName();
    el.classList.add('typing');
    el.textContent = el.dataset.type.slice(0, ++char);
    if (char < el.dataset.type.length) typeTimer = setTimeout(step, 55);
    else {
      el.classList.remove('typing');
      line++;
      char = 0;
      typeTimer = setTimeout(step, 78);
    }
  }
  step();
}
function resetCard(card) {
  card.classList.remove('is-tilting');
  for (const name of ['--rx','--ry','--px','--py']) card.style.removeProperty(name);
}
for (const card of cards) {
  card.addEventListener('pointermove', event => {
    if (preference.matches || event.pointerType !== 'mouse') return;
    const rect = card.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    card.classList.add('is-tilting');
    card.style.setProperty('--rx', `${(0.5 - y) * 8}deg`);
    card.style.setProperty('--ry', `${(x - 0.5) * 8}deg`);
    card.style.setProperty('--px', `${x * 100}%`);
    card.style.setProperty('--py', `${y * 100}%`);
  });
  for (const event of ['pointerleave','pointercancel']) card.addEventListener(event, () => resetCard(card));
}
function syncNavigation() {
  let current = sections[0]?.id;
  const readingLine = Math.min(innerHeight * 0.34, 210);
  for (const section of sections) if (section.getBoundingClientRect().top <= readingLine) current = section.id;
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) current = sections.at(-1)?.id;
  for (const link of links) {
    if (link.hash === '#' + current) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
  activePending = false;
}
function scheduleNav() {
  if (!activePending) {
    activePending = true;
    requestAnimationFrame(syncNavigation);
  }
}
function show(section) {
  section.classList.remove('waiting');
  section.classList.add('awake');
  revealObserver?.unobserve(section);
}
function revealHash() {
  const target = sections.find(section => '#' + section.id === location.hash);
  if (target) show(target);
}
function initMotion() {
  if (preference.matches) return;
  document.documentElement.classList.add('motion');
  typeName();
  if (!('IntersectionObserver' in window)) return;
  revealObserver = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) show(entry.target);
  }, { rootMargin: '0px 0px -26px 0px', threshold: 0 });
  for (const section of sections) {
    if (section.classList.contains("reveal") && section.getBoundingClientRect().top > innerHeight - 26) section.classList.add('waiting');
    section.addEventListener('focusin', () => show(section), { once: true });
    revealObserver.observe(section);
  }
  revealHash();
}
preference.addEventListener('change', () => {
  if (preference.matches) {
    revealObserver?.disconnect();
    document.documentElement.classList.remove('motion');
    resetName();
    for (const section of sections) show(section);
    for (const card of cards) resetCard(card);
  } else initMotion();
});
addEventListener('scroll', scheduleNav, { passive: true });
addEventListener('resize', scheduleNav);
addEventListener('hashchange', () => { revealHash(); scheduleNav(); });
initMotion();
syncNavigation();

// System theme is the default. A manual choice persists until reset.
const root = document.documentElement;
const systemTheme = matchMedia('(prefers-color-scheme: dark)');
const toggle = document.querySelector('#theme-switch');
const resetTheme = document.querySelector('#theme-system');
const chosenTheme = () => root.dataset.theme || (systemTheme.matches ? 'dark' : 'light');
function syncTheme() {
  const dark = chosenTheme() === 'dark';
  toggle.dataset.current = dark ? 'dark' : 'light';
  toggle.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
  toggle.title = toggle.getAttribute('aria-label');
  resetTheme.hidden = !root.dataset.theme;
}
function setTheme(mode) {
  if (mode) root.dataset.theme = mode;
  else delete root.dataset.theme;
  try {
    if (mode) localStorage.setItem('ms-theme', mode);
    else localStorage.removeItem('ms-theme');
  } catch { /* Device setting still works when storage is unavailable. */ }
  syncTheme();
}
function transitionTheme(mode, trigger) {
  if (preference.matches || !document.startViewTransition) return setTheme(mode);
  const {x,y,width,height} = trigger.getBoundingClientRect();
  const cx = x + width/2, cy = y + height/2;
  const radius = Math.hypot(Math.max(cx, innerWidth-cx), Math.max(cy, innerHeight-cy));
  const transition = document.startViewTransition(() => setTheme(mode));
  transition.ready.then(() => root.animate({ clipPath: [`circle(0px at ${cx}px ${cy}px)`, `circle(${radius}px at ${cx}px ${cy}px)`] }, {duration:480, easing:'cubic-bezier(.23,1,.32,1)', pseudoElement:'::view-transition-new(root)'})).catch(() => {});
}
toggle.closest('.theme-group').hidden = false;
toggle.addEventListener('click', () => transitionTheme(chosenTheme() === 'dark' ? 'light' : 'dark', toggle));
resetTheme.addEventListener('click', () => { transitionTheme(null, resetTheme); toggle.focus(); });
systemTheme.addEventListener('change', syncTheme);
syncTheme();

// Use data-scan="./assets/certificates/example.webp" to add a reviewed scan.
const preview = document.querySelector('#certificate-dialog');
const scanImage = document.querySelector('#certificate-image');
const scanEmpty = document.querySelector('#certificate-empty');
for (const btn of document.querySelectorAll('[data-scan]')) {
  btn.addEventListener('click', () => {
    const title = btn.dataset.cert;
    document.querySelector('#certificate-title').textContent = title;
    scanImage.hidden = !btn.dataset.scan;
    scanEmpty.hidden = Boolean(btn.dataset.scan);
    scanEmpty.textContent = 'No scan has been added yet.';
    if (btn.dataset.scan) { scanImage.alt = title; scanImage.src = btn.dataset.scan; }
    else scanImage.removeAttribute('src');
    preview.showModal();
  });
}
scanImage.addEventListener('error', () => { scanImage.hidden = true; scanEmpty.hidden = false; scanEmpty.textContent = 'This document could not be loaded.'; });
preview.addEventListener('click', e => { if (e.target === preview) preview.close(); });
