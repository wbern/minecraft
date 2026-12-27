const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

let timer;
function toast(text) {
  $('#toast').textContent = text;
  clearTimeout(timer);
  timer = setTimeout(() => { $('#toast').textContent = ''; }, 2500);
}

async function copy(text, node) {
  try {
    await navigator.clipboard.writeText(text);
    toast('Copied! Now paste it with Ctrl + V.');
  } catch {
    // No clipboard access: select the text so it can be copied by hand.
    if (node) getSelection().selectAllChildren(node);
    toast(node ? 'Press Ctrl + C to copy.' : text);
  }
}

for (const box of $$('[data-copy]')) {
  const code = document.createElement('code');
  code.textContent = box.dataset.copy;
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Copy';
  button.setAttribute('aria-label', `Copy ${box.dataset.copy}`);
  button.addEventListener('click', () => copy(box.dataset.copy, code));
  box.append(code, button);
}

$('#copy-ask').addEventListener('click', () => {
  const name = $('#name').value.trim();
  if (!/^\w{3,16}$/.test(name)) {
    toast('Write your Minecraft name first. Only letters, numbers and _');
    $('#name').focus();
    return;
  }
  copy(`Hi! Can you let me into the Minecraft servers? My Minecraft Java name is: ${name}`);
});

const tabs = $$('[role=tab]');
function show(id) {
  for (const tab of tabs) {
    const on = tab.getAttribute('aria-controls') === id;
    tab.setAttribute('aria-selected', on);
    tab.tabIndex = on ? 0 : -1;
    $(`#${tab.getAttribute('aria-controls')}`).hidden = !on;
  }
}
for (const [i, tab] of tabs.entries()) {
  const id = tab.getAttribute('aria-controls');
  tab.addEventListener('click', () => { show(id); history.replaceState(null, '', `#${id}`); });
  tab.addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const next = tabs[(i + 1) % tabs.length];
    next.focus();
    next.click();
  });
}
if (['#create', '#rellow'].includes(location.hash)) show(location.hash.slice(1));

const boxes = $$('.missions input');
let done = [];
try { done = JSON.parse(localStorage.getItem('minecraft-missions')) ?? []; } catch { /* storage is off or broken */ }
function score() {
  const n = boxes.filter((b) => b.checked).length;
  $('#score').textContent = n === boxes.length ? 'All done. You’re an engineer!' : `${n} of ${boxes.length} done.`;
}
for (const box of boxes) {
  box.checked = done.includes(box.value);
  box.addEventListener('change', () => {
    score();
    try { localStorage.setItem('minecraft-missions', JSON.stringify(boxes.filter((b) => b.checked).map((b) => b.value))); } catch { /* ticks just won't be remembered */ }
  });
}
score();
