import { demoHouse, makePrng, ritualSuccess, step, storm } from './core/simulator.js';
import { ritual } from './core/status.js';
import { createHouse } from './ui/house.js';
import { createDiary } from './ui/diary.js';
import { loadFile, loadUrl } from './io/load.js';
import { createSound } from './ui/sound.js';

const DEMO_SEED = 16;
const STEP_MS = 4000;
const STORM_FLASH_MS = 1500;

const $ = (id) => document.getElementById(id);
const els = {
  pause: $('pause'),
  storm: $('storm'),
  announcer: $('announcer'),
  house: $('house'),
  title: $('house-title'),
  controls: $('demo-controls'),
  modeNote: $('mode-note'),
  file: $('file'),
  urlForm: $('url-form'),
  url: $('url'),
  urlLoad: $('url-load'),
  feedback: $('load-feedback'),
  back: $('back-to-demo'),
};

const DEMO_NOTE = 'Demo mode: invented residents, a seeded story.';

const state = {
  /** @type {import('./core/simulator.js').House} */
  house: demoHouse(DEMO_SEED),
  rng: makePrng(DEMO_SEED),
  paused: false,
  /** @type {ReturnType<typeof setInterval> | null} */
  timer: null,
};

const now = () => new Date().toISOString();
const findService = (id) => state.house.services.find((s) => s.id === id);
const announce = (text) => {
  els.announcer.textContent = text;
};

function setHouse(next) {
  if (next === state.house) {
    return;
  }
  const wasDown = new Set(state.house.services.filter((s) => s.status === 'down').map((s) => s.id));
  const sameHouse = next.mode === state.house.mode;
  state.house = next;
  if (sameHouse && next.services.some((s) => s.status === 'down' && !wasDown.has(s.id))) {
    sound.playDown();
  }
  view.render(next);
  const openId = diary.openId;
  const open = openId ? findService(openId) : null;
  if (open) {
    diary.update(open);
  }
}

function tick() {
  setHouse(step(state.house, state.rng, now()));
}

function startTimer() {
  stopTimer();
  if (state.house.mode === 'demo' && !state.paused) {
    state.timer = setInterval(tick, STEP_MS);
  }
}

function stopTimer() {
  if (state.timer !== null) {
    clearInterval(state.timer);
    state.timer = null;
  }
}

function setPaused(paused, { quiet = false } = {}) {
  state.paused = paused;
  els.pause.textContent = paused ? 'Resume the night' : 'Pause the night';
  els.pause.dataset.paused = String(paused);
  if (!quiet) {
    announce(paused ? 'The night is paused.' : 'The night goes on.');
  }
  startTimer();
}

function summonStorm() {
  if (state.house.mode !== 'demo') {
    return;
  }
  const before = state.house.services;
  sound.playStorm();
  setHouse(storm(state.house, state.rng, now()));
  const struck = state.house.services.filter((s, i) => s !== before[i]).map((s) => s.name);
  announce(struck.length
    ? `A storm hits the house. Struck: ${struck.join(', ')}.`
    : 'Thunder rolls, but every resident is already a ghost.');
  els.house.classList.remove('is-storm');
  void els.house.offsetWidth;
  els.house.classList.add('is-storm');
  setTimeout(() => els.house.classList.remove('is-storm'), STORM_FLASH_MS);
}

function performRitual(id) {
  const service = findService(id);
  if (!service) {
    return;
  }
  if (state.house.mode === 'own') {
    sound.playRitual();
    diary.say('The candles bow. Your real service is untouched.');
    return;
  }
  if (service.status === 'up') {
    diary.say('This resident is already at peace. Nothing changes.');
    return;
  }
  const success = ritualSuccess(state.rng);
  if (success) {
    sound.playRitual();
  }
  diary.say(success
    ? 'The ritual worked. The resident takes one step toward peace.'
    : 'The spirits ignored you this time. Try again.');
  setHouse({
    ...state.house,
    services: state.house.services.map((s) =>
      s.id === id ? ritual(s, { success, at: now() }) : s,
    ),
  });
}

/** Shows a load failure. The current house stays on screen (R6.5, R6.6). */
function showFailure(result) {
  const heading = document.createElement('p');
  heading.className = 'load-error-title';
  heading.textContent = `Could not load: ${result.message}`;
  const nodes = [heading];
  if (result.errors.length > 0) {
    const list = document.createElement('ul');
    list.className = 'load-errors';
    for (const error of result.errors) {
      const li = document.createElement('li');
      const path = document.createElement('code');
      path.textContent = error.path;
      li.append(path, ` ${error.message}`);
      list.append(li);
    }
    nodes.push(list);
  }
  els.feedback.className = 'load-feedback is-error';
  els.feedback.replaceChildren(...nodes);
}

function enterOwnMode(data, source) {
  stopTimer();
  diary.close();
  setHouse(data);
  const count = data.services.length;
  els.controls.hidden = false;
  els.pause.hidden = true;
  els.storm.hidden = true;
  els.modeNote.textContent = `Your own data: ${count} ${count === 1 ? 'resident' : 'residents'}`
    + ` from ${source}. Nothing leaves your browser.`;
  els.back.hidden = false;
  els.feedback.className = 'load-feedback is-ok';
  els.feedback.textContent = `Loaded ${count} ${count === 1 ? 'resident' : 'residents'}.`;
}

function enterDemoMode() {
  diary.close();
  state.rng = makePrng(DEMO_SEED);
  setHouse(demoHouse(DEMO_SEED));
  els.pause.hidden = false;
  els.storm.hidden = false;
  els.modeNote.textContent = DEMO_NOTE;
  els.back.hidden = true;
  els.feedback.className = 'load-feedback';
  els.feedback.textContent = 'Back in the demo house.';
  setPaused(false, { quiet: true });
  els.title.focus();
}

async function handleLoad(promise, source, busy) {
  busy.setAttribute('aria-disabled', 'true');
  els.feedback.className = 'load-feedback';
  els.feedback.textContent = 'Listening at the door...';
  try {
    const result = await promise;
    if (result.ok) {
      enterOwnMode(result.data, source);
    } else {
      showFailure(result);
    }
  } finally {
    busy.removeAttribute('aria-disabled');
  }
}

const sound = createSound($('sound'));
const view = createHouse({
  mount: els.house,
  titleEl: els.title,
  summaryEl: $('summary'),
  onOpen: (id) => {
    const service = findService(id);
    if (service) {
      diary.open(service, state.house.mode);
    }
  },
});
const diary = createDiary({ onRitual: performRitual, getOpener: (id) => view.roomButton(id) });

els.pause.addEventListener('click', () => setPaused(!state.paused));
els.storm.addEventListener('click', summonStorm);
els.file.addEventListener('change', () => {
  const file = els.file.files?.[0];
  if (file) {
    // The file name is the user's own, shown back as text only.
    handleLoad(loadFile(file), `the file ${file.name}`, els.file);
  }
  els.file.value = '';
});
els.urlForm.addEventListener('submit', (event) => {
  event.preventDefault();
  if (els.urlLoad.getAttribute('aria-disabled') === 'true') {
    return;
  }
  let host = 'the address';
  try {
    host = new URL(els.url.value.trim()).host || host;
  } catch {
    // loadUrl reports the problem.
  }
  handleLoad(loadUrl(els.url.value), host, els.urlLoad);
});
els.back.addEventListener('click', enterDemoMode);

view.render(state.house);
startTimer();
