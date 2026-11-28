// Records every Dutch line with Google Cloud Text-to-Speech and saves it under audio/.
// Only new or changed lines are sent to Google. Run: node scripts/make-audio.mjs [--prune]
// The API key comes from GOOGLE_TTS_KEY or ~/.config/dutch-practice/google-tts-key.
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir, readdir, unlink, access } from 'node:fs/promises';
import { homedir } from 'node:os';
import { collectSpeech } from './speech-texts.mjs';
import { EXTRA_VOICES } from '../js/util.js';

const VOICE = { languageCode: 'nl-NL', name: 'nl-NL-Chirp3-HD-Achernar' };
const dir = new URL('../audio/', import.meta.url);
const prune = process.argv.includes('--prune');

const key = (process.env.GOOGLE_TTS_KEY ?? (await readFile(`${homedir()}/.config/dutch-practice/google-tts-key`, 'utf8').catch(() => ''))).trim();
if (!key) {
  console.error('No API key. Set GOOGLE_TTS_KEY or save it to ~/.config/dutch-practice/google-tts-key.');
  process.exit(1);
}

await mkdir(dir, { recursive: true });
const fileFor = (text, voice) => `${createHash('sha1').update(`${voice}|${text}`).digest('hex').slice(0, 16)}.mp3`;
const exists = (name) => access(new URL(name, dir)).then(() => true, () => false);

const speech = await collectSpeech();
const unknown = Object.keys(speech.extra).filter((v) => !EXTRA_VOICES[v]);
if (unknown.length) {
  console.error(`Unknown dialog voice(s): ${unknown.join(', ')}. Add them to EXTRA_VOICES in js/util.js.`);
  process.exit(1);
}
// One file map per voice. The main voice keeps the top-level "files" so older pages still find it.
const voices = [
  { id: null, name: VOICE.name, texts: speech.main },
  ...Object.entries(speech.extra).map(([id, texts]) => ({ id, name: EXTRA_VOICES[id], texts })),
];
const todo = [];
let total = 0;
for (const voice of voices) {
  voice.files = {};
  for (const text of voice.texts) {
    const name = fileFor(text, voice.name);
    voice.files[text] = name;
    total++;
    if (!(await exists(name))) todo.push({ text, name, voice: voice.name });
  }
}

let sent = 0;
const failed = [];
// Chirp 3 HD voices have a per-minute request quota, so requests go out at a steady pace.
const PACE_MS = 450;
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

async function record({ text, name, voice }) {
  for (let attempt = 1; attempt <= 6; attempt++) {
    const res = await fetch('https://texttospeech.googleapis.com/v1/text:synthesize', {
      method: 'POST',
      headers: { 'X-Goog-Api-Key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ input: { text }, voice: { languageCode: VOICE.languageCode, name: voice }, audioConfig: { audioEncoding: 'MP3' } }),
    });
    const body = await res.json().catch(() => ({}));
    if (res.ok) {
      sent += text.length;
      await writeFile(new URL(name, dir), Buffer.from(body.audioContent, 'base64'));
      return true;
    }
    if (res.status !== 429 && res.status < 500) {
      failed.push(`"${text}": ${body.error?.message ?? res.status}`);
      return false;
    }
    await sleep(Math.min(60000, 5000 * attempt));
  }
  failed.push(`"${text}": still rate-limited after retries`);
  return false;
}

for (const [i, job] of todo.entries()) {
  const started = Date.now();
  await record(job);
  if ((i + 1) % 50 === 0) console.log(`${i + 1} of ${todo.length}…`);
  await sleep(Math.max(0, PACE_MS - (Date.now() - started)));
}

// Only list lines whose file exists, so the app never asks for audio that failed.
for (const voice of voices) {
  for (const [text, name] of Object.entries(voice.files)) if (!(await exists(name))) delete voice.files[text];
  voice.files = Object.fromEntries(Object.entries(voice.files).sort(([a], [b]) => a.localeCompare(b, 'nl')));
}
const [main, ...extra] = voices;
const manifest = { voice: main.name, files: main.files };
if (extra.length) manifest.voices = Object.fromEntries(extra.map((v) => [v.id, { voice: v.name, files: v.files }]));
await writeFile(new URL('manifest.json', dir), `${JSON.stringify(manifest)}\n`);

let removed = 0;
if (prune) {
  const keep = new Set(voices.flatMap((v) => Object.values(v.files)));
  for (const name of await readdir(dir)) {
    if (name.endsWith('.mp3') && !keep.has(name)) {
      await unlink(new URL(name, dir));
      removed++;
    }
  }
}

if (failed.length) console.error(`${failed.length} lines failed; run the script again to retry them:\n  ${failed.slice(0, 10).join('\n  ')}`);
console.log(`${total} lines · ${todo.length - failed.length} recorded now (${sent} characters sent) · ${total - todo.length} already there${prune ? ` · ${removed} old files removed` : ''}`);
