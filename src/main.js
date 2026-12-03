import { demoHouse, makePrng, ritualSuccess } from './core/simulator.js';
import { ritual } from './core/status.js';
import { createHouse } from './ui/house.js';
import { createDiary } from './ui/diary.js';

const DEMO_SEED = 16;

const state = {
  /** @type {import('./core/simulator.js').House} */
  house: demoHouse(DEMO_SEED),
  rng: makePrng(DEMO_SEED),
};

const findService = (id) => state.house.services.find((s) => s.id === id);

function setHouse(next) {
  state.house = next;
  view.render(next);
  const openId = diary.openId;
  const open = openId ? findService(openId) : null;
  if (open) {
    diary.update(open);
  }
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
  const next = ritual(service, { success, at: new Date().toISOString() });
  diary.say(success
    ? 'The ritual worked. The resident takes one step toward peace.'
    : 'The spirits ignored you this time. Try again.');
  setHouse({
    ...state.house,
    services: state.house.services.map((s) => (s.id === id ? next : s)),
  });
}

const view = createHouse({
  mount: document.getElementById('house'),
  titleEl: document.getElementById('house-title'),
  summaryEl: document.getElementById('summary'),
  onOpen: (id) => {
    const service = findService(id);
    if (service) {
      diary.open(service, state.house.mode);
    }
  },
});
const diary = createDiary({ onRitual: performRitual, getOpener: (id) => view.roomButton(id) });

view.render(state.house);
