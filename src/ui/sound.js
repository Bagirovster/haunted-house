// Every sound is synthesized. No audio files. Off by default (R10.1).
const VOLUME = 0.07;

/**
 * @param {HTMLButtonElement} toggle a button with aria-pressed
 */
export function createSound(toggle) {
  /** @type {AudioContext | null} */
  let ctx = null;
  let enabled = false;

  function context() {
    if (!ctx) {
      const Ctor = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctor) {
        return null;
      }
      // Created lazily, inside the click that enables sound, so no autoplay rules are broken.
      ctx = new Ctor();
    }
    if (ctx.state === 'suspended') {
      ctx.resume();
    }
    return ctx;
  }

  function envelope(ac, start, attack, hold, release, peak = VOLUME) {
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(peak, start + attack);
    gain.gain.setValueAtTime(peak, start + attack + hold);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + attack + hold + release);
    gain.connect(ac.destination);
    return gain;
  }

  function tone(ac, { type = 'sine', from, to = from, start, length, peak }) {
    const osc = ac.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + length);
    osc.connect(envelope(ac, start, 0.02, length * 0.3, length * 0.7, peak));
    osc.start(start);
    osc.stop(start + length + 0.05);
  }

  // The name stays "Sound"; aria-pressed carries the state. The on/off word is visual only.
  const state = document.createElement('span');
  state.className = 'sound-state';
  state.setAttribute('aria-hidden', 'true');
  toggle.replaceChildren('Sound ', state);

  function render() {
    toggle.setAttribute('aria-pressed', String(enabled));
    state.textContent = enabled ? 'on' : 'off';
  }

  toggle.addEventListener('click', () => {
    enabled = !enabled;
    if (enabled && !context()) {
      enabled = false;
    }
    render();
    if (enabled) {
      // A soft confirmation so the user knows sound works.
      tone(ctx, { from: 660, start: ctx.currentTime, length: 0.25, peak: VOLUME * 0.6 });
    }
  });
  render();

  /** Plays only when enabled; otherwise a no-op. */
  const whenOn = (play) => () => {
    if (enabled && ctx) {
      play(ctx, ctx.currentTime + 0.01);
    }
  };

  return {
    /** A low, sinking tone when a service goes down (R10.3). */
    playDown: whenOn((ac, t) => {
      tone(ac, { type: 'triangle', from: 196, to: 82, start: t, length: 0.9 });
      tone(ac, { from: 98, to: 55, start: t, length: 1.1, peak: VOLUME * 0.8 });
    }),
    /** A three-note chime for the ritual. */
    playRitual: whenOn((ac, t) => {
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        tone(ac, { from: freq, start: t + i * 0.12, length: 0.9, peak: VOLUME * 0.7 });
        tone(ac, { from: freq * 2, start: t + i * 0.12, length: 0.5, peak: VOLUME * 0.2 });
      });
    }),
    /** Filtered noise for thunder. */
    playStorm: whenOn((ac, t) => {
      const length = 1.8;
      const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * length), ac.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < data.length; i += 1) {
        // Brown-ish noise: a running sum keeps it rumbly instead of hissy.
        last = (last + 0.04 * (Math.random() * 2 - 1)) / 1.02;
        data[i] = last * 3.5;
      }
      const source = ac.createBufferSource();
      source.buffer = buffer;
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, t);
      filter.frequency.exponentialRampToValueAtTime(120, t + length);
      source.connect(filter);
      filter.connect(envelope(ac, t, 0.03, 0.2, length - 0.25, VOLUME * 1.4));
      source.start(t);
      source.stop(t + length);
    }),
  };
}
