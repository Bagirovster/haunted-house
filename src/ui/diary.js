import { roomArt } from './art.js';
import { STATUS_LABELS, formatTime } from './labels.js';

/** @typedef {import('../core/status.js').Service} Service */

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) {
    node.className = className;
  }
  if (text !== undefined) {
    node.textContent = text;
  }
  return node;
};

const STATUS_WORD = { up: 'up', degraded: 'degraded', down: 'down' };

/**
 * The death diary: a native modal dialog, so focus trapping and Escape come for free.
 * @param {{onRitual: (id: string) => void, getOpener: (id: string) => HTMLElement | null}} options
 */
export function createDiary({ onRitual, getOpener }) {
  const dialog = el('dialog', 'diary');
  dialog.setAttribute('aria-labelledby', 'diary-name');
  dialog.setAttribute('aria-describedby', 'diary-status');

  const close = el('button', 'diary-close', 'Close');
  close.type = 'button';
  close.setAttribute('aria-label', 'Close the diary');

  const art = el('div', 'diary-art');
  const glow = el('div', 'ritual-glow');
  glow.setAttribute('aria-hidden', 'true');
  art.append(glow);

  const name = el('h2', 'diary-name');
  name.id = 'diary-name';
  const status = el('p', 'diary-status');
  status.id = 'diary-status';
  const description = el('p', 'diary-description');

  const ritualButton = el('button', 'ritual', 'Perform the ritual');
  ritualButton.type = 'button';
  const ritualNote = el('p', 'ritual-note');
  const ritualResult = el('p', 'ritual-result');
  ritualResult.setAttribute('role', 'status');

  const heading = el('h3', 'diary-heading', 'Death diary');
  const entries = el('ol', 'diary-entries');
  entries.setAttribute('aria-label', 'Diary entries, newest first');
  const quiet = el('p', 'diary-quiet');

  const header = el('div', 'diary-header');
  const titles = el('div', 'diary-titles');
  titles.append(name, status);
  header.append(titles, close);

  const ritualBox = el('div', 'ritual-box');
  ritualBox.append(ritualButton, ritualNote, ritualResult);

  const body = el('div', 'diary-body');
  body.append(header, art, description, ritualBox, heading, entries, quiet);
  dialog.append(body);
  document.body.append(dialog);

  /** @type {string | null} */
  let currentId = null;
  /** @type {'demo' | 'own'} */
  let currentMode = 'demo';

  function fill(service) {
    dialog.dataset.status = service.status;
    name.textContent = service.name;
    status.textContent = STATUS_LABELS[service.status];
    description.textContent = service.description ?? '';
    description.hidden = !service.description;
    art.querySelector('.room-art')?.remove();
    art.prepend(roomArt(service.status, Number(getOpener(service.id)?.dataset.variant ?? 0)));

    ritualNote.textContent = currentMode === 'own'
      ? 'Your own data: the ritual is for show and never touches a real service.'
      : 'Demo: the ritual may coax this resident one step back toward peace.';

    // Sorting stays in the UI, as the design says. Stable sort keeps file order for equal times.
    const sorted = service.incidents
      .map((incident, index) => ({ incident, index }))
      .sort((a, b) => Date.parse(b.incident.at) - Date.parse(a.incident.at) || b.index - a.index)
      .map(({ incident }) => incident);

    entries.replaceChildren(
      ...sorted.map((incident) => {
        const li = el('li', `entry entry--${incident.status}`);
        const time = el('time', 'entry-time', formatTime(incident.at));
        time.dateTime = incident.at;
        const title = el('p', 'entry-title', incident.title);
        const plain = el('p', 'entry-status', `Status: ${STATUS_WORD[incident.status]}`);
        li.append(time, title, plain);
        if (incident.detail) {
          li.append(el('p', 'entry-detail', incident.detail));
        }
        return li;
      }),
    );
    entries.hidden = sorted.length === 0;
    quiet.hidden = sorted.length > 0;
    quiet.textContent = 'All quiet. Nothing has troubled this resident yet.';
  }

  // showModal() makes the page inert, but Tab can still leave for the browser UI. Wrap it.
  dialog.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') {
      return;
    }
    const focusable = [...dialog.querySelectorAll('button, [href], [tabindex]:not([tabindex="-1"])')]
      .filter((node) => !node.closest('[hidden]') && !node.disabled);
    const first = focusable[0];
    const last = focusable.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  close.addEventListener('click', () => dialog.close());
  // A click on the backdrop lands on the dialog element itself.
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) {
      dialog.close();
    }
  });
  dialog.addEventListener('close', () => {
    const opener = currentId ? getOpener(currentId) : null;
    currentId = null;
    opener?.focus();
  });
  ritualButton.addEventListener('click', () => {
    if (currentId) {
      glow.classList.remove('is-lit');
      // Force a reflow so the animation restarts on every press.
      void glow.offsetWidth;
      glow.classList.add('is-lit');
      onRitual(currentId);
    }
  });

  return {
    /**
     * @param {Service} service
     * @param {'demo' | 'own'} mode
     */
    open(service, mode) {
      currentId = service.id;
      currentMode = mode;
      ritualResult.textContent = '';
      fill(service);
      if (!dialog.open) {
        dialog.showModal();
      }
      close.focus();
    },
    /** Refresh if this service is on screen. */
    update(service) {
      if (dialog.open && service.id === currentId) {
        fill(service);
      }
    },
    /** @param {string} text */
    say(text) {
      ritualResult.textContent = text;
    },
    close() {
      if (dialog.open) {
        dialog.close();
      }
    },
    get openId() {
      return dialog.open ? currentId : null;
    },
  };
}
