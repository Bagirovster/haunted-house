import { demoHouse, makePrng, ritualSuccess, step, storm } from './core/simulator.js';
import { ritual } from './core/status.js';
import { createHouse } from './ui/house.js';
import { createDiary } from './ui/diary.js';

const DEMO_SEED = 16;
const STEP_MS = 4000;
const STORM_FLASH_MS = 1500;

const $ = (id) => document.getElementById(id);
const els = {
  pause: $('pause'),
  storm: $('storm'),
  announcer: $('announcer'),
  house: $('house'),
};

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
  state.house = next;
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

function setPaused(paused) {
  state.paused = paused;
  els.pause.textContent = paused ? 'Resume the night' : 'Pause the night';
  els.pause.dataset.paused = String(paused);
  announce(paused ? 'The night is paused.' : 'The night goes on.');
  startTimer();
}

function summonStorm() {
  if (state.house.mode !== 'demo') {
    return;
  }
  const before = state.house.services;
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
    diary.say('The candles bow. Your real service is untouched.');
    return;
  }
  if (service.status === 'up') {
    diary.say('This resident is already at peace. Nothing changes.');
    return;
  }
  const success = ritualSuccess(state.rng);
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

const view = createHouse({
  mount: els.house,
  titleEl: $('house-title'),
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

view.render(state.house);
startTimer();
