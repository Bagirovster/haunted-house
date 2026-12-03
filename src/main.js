import { demoHouse } from './core/simulator.js';
import { createHouse } from './ui/house.js';

const DEMO_SEED = 16;

const house = createHouse({
  mount: document.getElementById('house'),
  titleEl: document.getElementById('house-title'),
  summaryEl: document.getElementById('summary'),
  onOpen: () => {},
});
house.render(demoHouse(DEMO_SEED));
