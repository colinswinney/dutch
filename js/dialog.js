import { h } from './util.js';
import { store } from './store.js';
import { hasTts, speak, togglePlay, stopSpeaking } from './speech.js';
import { icon, miniPlay, announce } from './ui.js';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const GAP_MS = 450;
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

// The script of a dialog with per-line audio, a "play it all" sequence, and role-play:
// the app plays the other part and waits at each of your lines until you tap Next.
export function dialogView(dialog) {
  const roles = Object.fromEntries(dialog.roles.map((r) => [r.id, r]));
  const lines = dialog.lines;
  const state = {
    role: null,
    pos: 0,
    started: false,
    running: false,
    waiting: false,
    finished: false,
    slow: false,
    english: store.settings.dialogEnglish ?? true,
    hide: store.settings.dialogHide ?? false,
  };
  let runId = 0;

  // Visible only: announce() speaks every change, so a second live region would read it twice.
  const status = h('p', { class: 'note dialog-status' });

  /* ---------- Script ---------- */
  const items = lines.map((line, i) => {
    const role = roles[line.who];
    const reveal = h('button', { type: 'button', class: 'btn btn-quiet btn-small reveal' }, icon('eye'), 'Show the Dutch');
    const li = h(
      'li',
      { class: 'bubble', 'data-who': line.who, 'data-side': line.who === dialog.roles[0].id ? 'start' : 'end' },
      h('span', { class: 'who' }, h('span', { lang: 'nl' }, role.name), h('span', { class: 'visually-hidden' }, `, line ${i + 1}`)),
      h(
        'div',
        { class: 'line' },
        miniPlay(line.nl, { voice: role.voice, label: `Play line ${i + 1}, ${role.name}`, onPlay: () => playOne(i) }),
        h(
          'div',
          { class: 'line-text' },
          h('span', { class: 'nl', lang: 'nl', tabindex: '-1' }, line.nl),
          h('span', { class: 'en' }, line.en),
          reveal,
        ),
      ),
    );
    reveal.addEventListener('click', () => {
      li.classList.add('is-revealed');
      li.querySelector('.nl').focus();
    });
    return li;
  });
  const script = h('ol', { class: 'dialog-script', 'aria-label': 'The dialog' }, items);

  function markCurrent(i, { scroll = true } = {}) {
    items.forEach((li, j) => {
      if (j === i) li.setAttribute('aria-current', 'step');
      else li.removeAttribute('aria-current');
    });
    if (scroll && items[i]) items[i].scrollIntoView({ block: 'center', behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  }

  function applyView() {
    script.dataset.english = String(state.english);
    script.dataset.hide = String(Boolean(state.role) && state.hide);
    items.forEach((li, i) => {
      const mine = lines[i].who === state.role;
      li.classList.toggle('is-mine', mine);
      if (!mine) li.classList.remove('is-revealed');
    });
    hideToggle.hidden = !state.role;
    modeNote.textContent = state.role
      ? `The app plays ${otherRole().name}’s lines and stops at yours. Say your line out loud, then tap Next. Nothing is timed.`
      : 'Tap the play button next to any line to hear just that line, or play the whole dialog. Two people can each read one part.';
  }

  const otherRole = () => dialog.roles.find((r) => r.id !== state.role);

  /* ---------- Playback ---------- */
  function stopRun() {
    runId++;
    state.running = false;
    state.waiting = false;
  }

  async function runFrom(start) {
    const run = ++runId;
    Object.assign(state, { running: true, waiting: false, finished: false, started: true });
    for (let i = start; i < lines.length; i++) {
      if (run !== runId || !script.isConnected) return;
      state.pos = i;
      markCurrent(i);
      const line = lines[i];
      if (line.who === state.role) {
        state.waiting = true;
        updateBar();
        announce(`Your turn, line ${i + 1}. ${line.en}`);
        return;
      }
      updateBar();
      const reason = await speak(line.nl, { slow: state.slow, voice: roles[line.who].voice });
      if (run !== runId) return;
      if (reason !== 'ended') {
        state.running = false;
        updateBar();
        if (reason === 'blocked' || reason === 'error') {
          const message = reason === 'blocked' ? 'The browser blocked the sound. Tap Play to try again.' : `Line ${i + 1} could not play.`;
          status.textContent = message;
          announce(message);
        }
        return;
      }
      await sleep(GAP_MS);
    }
    if (run !== runId) return;
    Object.assign(state, { running: false, waiting: false, finished: true, pos: 0 });
    updateBar();
    announce('End of the dialog.');
  }

  function playOne(i) {
    stopRun();
    state.pos = i;
    state.started = true;
    state.finished = false;
    markCurrent(i, { scroll: false });
    updateBar();
    const line = lines[i];
    // Pressing a line that is already playing pauses it, like every other play button on the site.
    togglePlay(line.nl, { slow: state.slow, voice: roles[line.who].voice });
  }

  /* ---------- Bottom bar ---------- */
  const main = h('button', { type: 'button', class: 'btn btn-big' });
  const hear = h('button', { type: 'button', class: 'btn btn-quiet btn-big' }, icon('play'), 'Hear my line');
  const restart = h('button', { type: 'button', class: 'btn btn-quiet btn-big' }, icon('restart'), 'From the start');
  const bar = h('div', { class: 'actions dialog-bar' }, restart, hear, main);

  function updateBar() {
    let label;
    let glyph = 'play';
    if (state.waiting) {
      label = state.pos + 1 < lines.length ? 'Next' : 'Finish';
      glyph = 'arrow';
    } else if (state.running) {
      label = 'Pause';
      glyph = 'pause';
    } else if (state.finished) label = 'Play again';
    else if (state.started && state.pos > 0) label = `Continue from line ${state.pos + 1}`;
    else label = state.role ? 'Start role-play' : 'Play the whole dialog';
    main.replaceChildren(icon(glyph), label);
    hear.hidden = !state.waiting;
    // Hidden during your turn too, so the bar stays one row of quiet buttons and never covers focused controls.
    restart.hidden = !(state.started && state.pos > 0) || state.finished || state.waiting;
    status.textContent = state.waiting ? 'Your turn. Say your line, then tap Next.' : '';
  }

  main.addEventListener('click', () => {
    if (state.waiting) return runFrom(state.pos + 1);
    if (state.running) {
      stopRun();
      stopSpeaking();
      updateBar();
      announce('Paused');
      return;
    }
    runFrom(state.finished ? 0 : state.pos);
  });
  hear.addEventListener('click', () => {
    const line = lines[state.pos];
    speak(line.nl, { slow: state.slow, voice: roles[line.who].voice });
  });
  restart.addEventListener('click', () => {
    main.focus();
    stopRun();
    stopSpeaking();
    runFrom(0);
  });

  /* ---------- Setup: part and view toggles ---------- */
  const name = `part-${dialog.id}`;
  const choice = (value, label) =>
    h(
      'label',
      { class: 'choice' },
      h('input', { type: 'radio', name, value, checked: value === '' }),
      h('span', {}, ...label),
    );
  const parts = h(
    'fieldset',
    { class: 'parts' },
    h('legend', {}, 'Your part'),
    choice('', ['Listen to both parts']),
    dialog.roles.map((r) => choice(r.id, ['Speak as ', h('span', { lang: 'nl' }, r.name), r.en ? ` (${r.en})` : ''])),
  );
  parts.addEventListener('change', (event) => {
    stopRun();
    stopSpeaking();
    state.role = event.target.value || null;
    Object.assign(state, { pos: 0, started: false, finished: false });
    markCurrent(-1, { scroll: false });
    applyView();
    updateBar();
  });

  const toggle = (label, glyph, pressed, onChange) => {
    const button = h('button', { type: 'button', class: 'btn btn-quiet toggle', 'aria-pressed': String(pressed) }, glyph ? icon(glyph) : null, label);
    button.addEventListener('click', () => {
      const on = button.getAttribute('aria-pressed') !== 'true';
      button.setAttribute('aria-pressed', String(on));
      onChange(on);
    });
    return button;
  };
  const englishToggle = toggle('English', null, state.english, (on) => {
    state.english = on;
    store.setSettings({ dialogEnglish: on });
    applyView();
  });
  const hideToggle = toggle('Hide my lines', null, state.hide, (on) => {
    state.hide = on;
    store.setSettings({ dialogHide: on });
    applyView();
  });
  const slowToggle = toggle('Slow', 'slow', false, (on) => {
    state.slow = on;
  });
  const modeNote = h('p', { class: 'note', style: 'margin:0' });

  const setup = h(
    'section',
    { class: 'card stack dialog-setup', 'aria-label': 'How to practise' },
    parts,
    modeNote,
    h('div', { class: 'row toggles' }, englishToggle, hideToggle, hasTts() ? slowToggle : null),
  );

  applyView();
  updateBar();

  return [
    setup,
    hasTts() ? null : h('p', { class: 'note' }, 'This device has no Dutch voice, so the dialog has no sound here. You can still read it together.'),
    script,
    status,
    hasTts() ? bar : null,
  ];
}
