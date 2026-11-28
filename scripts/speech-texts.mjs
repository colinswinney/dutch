// Every Dutch string the app can speak, built the same way the app builds it.
import { readFile } from 'node:fs/promises';
import { speechKey, TEST_PHRASE } from '../js/util.js';
import { allDrillSayings } from '../js/drills.js';

const clean = (texts) => [...new Set([...texts].map(speechKey))].filter(Boolean);

async function readLessons() {
  const root = new URL('../lessons/', import.meta.url);
  const index = JSON.parse(await readFile(new URL('index.json', root), 'utf8'));
  return Promise.all(index.lessons.map(async (id) => JSON.parse(await readFile(new URL(`${id}.json`, root), 'utf8'))));
}

// Lines for the main voice, plus a list per extra voice for dialog roles that ask for one.
export async function collectSpeech() {
  const main = new Set([TEST_PHRASE, ...allDrillSayings()]);
  const extra = {};
  for (const lesson of await readLessons()) {
    for (const card of lesson.cards) {
      main.add(card.nl);
      if (card.reply) main.add(card.reply.nl);
    }
    for (const note of lesson.notes ?? []) for (const ex of note.examples ?? []) main.add(ex.nl);
    for (const reading of lesson.readings ?? []) main.add(reading.text.join('\n'));
    for (const dialog of lesson.dialogs ?? []) {
      const voiceOf = Object.fromEntries((dialog.roles ?? []).map((r) => [r.id, r.voice]));
      for (const line of dialog.lines ?? []) {
        const voice = voiceOf[line.who];
        if (voice) (extra[voice] ??= new Set()).add(line.nl);
        else main.add(line.nl);
      }
    }
  }
  return { main: clean(main), extra: Object.fromEntries(Object.entries(extra).map(([v, set]) => [v, clean(set)])) };
}
