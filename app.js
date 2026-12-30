import { fetchMods, zip } from './zip.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const text = {
  sv: {
    copy: 'Kopiera', copied: 'Kopierat! Klistra in med Ctrl + V.', byHand: 'Tryck Ctrl + C för att kopiera.',
    score: (n, all) => (n === all ? 'Alla klara!' : `${n} av ${all} klara.`),
    fetching: (n, all) => `Hämtar ${n} av ${all} …`, fetched: 'Klart! Filen ligger i Hämtade filer.',
    failed: 'Det gick inte. Försök igen, eller hämta moddarna en och en här under.',
  },
  en: {
    copy: 'Copy', copied: 'Copied! Now paste it with Ctrl + V.', byHand: 'Press Ctrl + C to copy.',
    score: (n, all) => (n === all ? 'All done!' : `${n} of ${all} done.`),
    fetching: (n, all) => `Getting ${n} of ${all} …`, fetched: 'Done! The file is in your Downloads.',
    failed: 'That didn’t work. Try again, or get the mods one by one below.',
  },
}[document.documentElement.lang];

let timer;
function toast(message, ms = 2500) {
  $('#toast').textContent = message;
  clearTimeout(timer);
  timer = setTimeout(() => { $('#toast').textContent = ''; }, ms);
}

for (const box of $$('[data-copy]')) {
  const code = document.createElement('code');
  code.textContent = box.dataset.copy;
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = text.copy;
  button.setAttribute('aria-label', `${text.copy} ${box.dataset.copy}`);
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(box.dataset.copy);
      toast(text.copied);
    } catch {
      // No clipboard access: select the text so it can be copied by hand.
      getSelection().selectAllChildren(code);
      toast(text.byHand);
    }
  });
  box.append(code, button);
}

// Tabs: which world, and with or without the Modrinth App.
const panelOf = (tab) => tab.getAttribute('aria-controls');
let islands;
function select(tab) {
  if (tab.closest('.picker')) {
    document.documentElement.dataset.world = panelOf(tab);
    islands?.show(panelOf(tab));
  }
  for (const other of $$('[role=tab]', tab.parentElement)) {
    const on = other === tab;
    other.setAttribute('aria-selected', on);
    other.tabIndex = on ? 0 : -1;
    $(`#${panelOf(other)}`).hidden = !on;
  }
}
for (const tab of $$('[role=tab]')) {
  tab.addEventListener('click', () => {
    select(tab);
    if (tab.closest('.picker')) history.replaceState(null, '', `#${panelOf(tab)}`);
  });
  tab.addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const next = e.key === 'ArrowRight'
      ? (tab.nextElementSibling ?? tab.parentElement.firstElementChild)
      : (tab.previousElementSibling ?? tab.parentElement.lastElementChild);
    next.focus();
    next.click();
  });
}
const linked = $$('.picker [role=tab]').find((tab) => `#${panelOf(tab)}` === location.hash);
select(linked ?? $('#tab-create'));
// Keep the chosen world when switching language.
$('#lang').addEventListener('click', (e) => { e.currentTarget.hash = location.hash; });

// The 3D scene is extra. Without WebGL the drawn picture stays.
import('./scene.js').then(({ start }) => {
  islands = start($('#world'), document.documentElement.dataset.world);
  $('header').classList.add('live');
  $('#hint').hidden = false;
}).catch((error) => console.warn('No 3D scene:', error));

const mods = await fetch('mods.json').then((r) => r.json()).catch(() => []);
$('#mod-links').append(...mods.map(({ file, url }) => {
  const li = document.createElement('li');
  const a = document.createElement('a');
  a.href = url;
  a.textContent = file;
  li.append(a);
  return li;
}));
$('#get-mods').addEventListener('click', async (e) => {
  const button = e.currentTarget;
  const label = button.textContent;
  button.disabled = true;
  try {
    if (!mods.length) throw new Error('mods.json did not load');
    const files = await fetchMods(mods, (n) => { button.textContent = text.fetching(n, mods.length); });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(zip(files));
    link.download = 'Foxtrot-Create-mods.zip';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
    toast(text.fetched, 5000);
  } catch (error) {
    console.error(error);
    $('#one-by-one').open = true;
    toast(text.failed, 6000);
  }
  button.textContent = label;
  button.disabled = false;
});

const KEY = 'minecraft-missions';
const boxes = $$('.missions input');
let done = [];
try { done = JSON.parse(localStorage.getItem(KEY)) ?? []; } catch { /* storage is off or broken */ }
const score = () => { $('#score').textContent = text.score(boxes.filter((b) => b.checked).length, boxes.length); };
for (const box of boxes) {
  box.checked = done.includes(box.value);
  box.addEventListener('change', () => {
    score();
    try { localStorage.setItem(KEY, JSON.stringify(boxes.filter((b) => b.checked).map((b) => b.value))); } catch { /* ticks just won't be remembered */ }
  });
}
score();
