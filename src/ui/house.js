import { artDefs, roofArt, roomArt, yardArt } from './art.js';
import { STATUS_LABELS, countStatuses } from './labels.js';

/** @typedef {import('../core/status.js').Service} Service */

const CHANGE_FLASH_MS = 1600;

/** Small stable number from an id, used to desynchronize flicker between rooms. */
function jitter(id) {
  let sum = 0;
  for (const ch of id) {
    sum = (sum * 17 + ch.charCodeAt(0)) >>> 0;
  }
  return sum % 7;
}

/**
 * Draws the house into `mount` and keeps room buttons alive between renders, so keyboard
 * focus survives simulator steps.
 * @param {{mount: HTMLElement, titleEl: HTMLElement, summaryEl: HTMLElement,
 *   onOpen: (id: string) => void}} options
 */
export function createHouse({ mount, titleEl, summaryEl, onOpen }) {
  const list = document.createElement('ul');
  list.className = 'rooms';
  const body = document.createElement('div');
  body.className = 'house-body';
  body.append(list);
  mount.replaceChildren(roofArt(), body, yardArt());
  document.body.prepend(artDefs());

  /** @type {Map<string, {li: HTMLLIElement, button: HTMLButtonElement, key: string,
   *   name: HTMLElement, label: HTMLElement}>} */
  const rooms = new Map();

  function fill(entry, service) {
    const { button } = entry;
    button.dataset.status = service.status;
    button.setAttribute('aria-label', `${service.name}: ${STATUS_LABELS[service.status]}`);
    entry.name.textContent = service.name;
    entry.label.textContent = STATUS_LABELS[service.status];
    button.querySelector('.room-art')?.remove();
    button.prepend(roomArt(service.status, entry.variant));
  }

  function makeRoom(service, index) {
    const li = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'room';
    button.dataset.id = service.id;
    button.dataset.variant = String(index);
    button.style.setProperty('--delay', `${-jitter(service.id) * 0.37}s`);
    const caption = document.createElement('span');
    caption.className = 'room-caption';
    const name = document.createElement('span');
    name.className = 'room-name';
    const label = document.createElement('span');
    label.className = 'room-status';
    caption.append(name, label);
    button.append(caption);
    li.append(button);
    button.addEventListener('click', () => onOpen(service.id));
    // Furniture follows the first position, so neighbours differ and a room keeps its look.
    const entry = { li, button, key: '', name, label, variant: index };
    fill(entry, service);
    return entry;
  }

  function renderSummary(services) {
    const counts = countStatuses(services);
    const lead = document.createElement('strong');
    const plain = document.createElement('span');
    plain.className = 'summary-counts';
    if (counts.mood === 'peace') {
      lead.textContent = 'All residents are at peace. Every candle burns steadily.';
    } else if (counts.mood === 'uneasy') {
      lead.textContent = 'The house is restless.';
    } else {
      lead.textContent = 'The house is haunted.';
    }
    plain.textContent = `${counts.up} up, ${counts.degraded} degraded, ${counts.down} down`
      + ` (${counts.total} total)`;
    summaryEl.replaceChildren(lead, ' ', plain);
    summaryEl.className = `summary is-${counts.mood}`;
    mount.dataset.mood = counts.mood;
  }

  /** @param {{title: string, services: Service[]}} house */
  function render(house) {
    titleEl.textContent = house.title;
    const seen = new Set();
    house.services.forEach((service, index) => {
      seen.add(service.id);
      let entry = rooms.get(service.id);
      const key = `${service.status}|${service.name}`;
      if (!entry) {
        entry = makeRoom(service, index);
        rooms.set(service.id, entry);
      } else if (entry.key !== key) {
        const changed = entry.button.dataset.status !== service.status;
        fill(entry, service);
        if (changed) {
          entry.button.classList.add('just-changed');
          setTimeout(() => entry.button.classList.remove('just-changed'), CHANGE_FLASH_MS);
        }
      }
      entry.key = key;
      if (list.children[index] !== entry.li) {
        list.insertBefore(entry.li, list.children[index] ?? null);
      }
    });
    for (const [id, entry] of rooms) {
      if (!seen.has(id)) {
        entry.li.remove();
        rooms.delete(id);
      }
    }
    list.classList.toggle('rooms--many', house.services.length > 6);
    renderSummary(house.services);
  }

  return {
    render,
    /** @param {string} id */
    roomButton: (id) => rooms.get(id)?.button ?? null,
  };
}
