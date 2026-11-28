# Dutch practice

A small static site for practising A1–A2 Dutch for family life in the Netherlands: the supermarket, restaurants, school, and after-school clubs. It works best on a phone.

## What it does

- **Lessons** of everyday phrases. Each lesson has grammar or culture notes and a phrase list with audio.
- **Five exercise types**, made automatically from the phrases:
  - listen and pick the meaning
  - hear a line and pick a good reply
  - build the sentence from word tiles
  - say it, record yourself, or let the browser check your Dutch
  - dictation: type what you hear
- **Spaced repetition** for each person. Phrases you miss come back sooner. Phrases you know come back less often.
- **Explain this rule:** after each grammar exercise, the rule behind it opens in place, with links to further reading.
- **Reading practice** with messages like the ones from school and the class group chat.
- **Het nieuws:** short practice texts in the style of easy-Dutch news, with questions. They are written for this site, not real reports.
- **Dagboek:** a daily writing prompt and a checker for common learner mistakes, such as the verb in second place, heb or heeft, and liggen or leggen. Entries are saved per person, and Copy progress takes them along. The checker is in `js/journal.js`. It only flags patterns it is sure about, so it misses some mistakes.
- **Dialogs:** longer conversations in two parts, for acting out. Each line has its own play button, so you can hear one phrase without playing the whole dialog. Play the whole dialog, or pick a part: the app then plays the other person and waits at each of your lines until you tap Next. You can turn the English on or off, and hide your own lines to practise from memory. The two parts use two different Google voices.
- **Listening drills** for numbers, prices and times, with new items every round.

Audio is recorded in advance with Google's Achernar voice (Google Cloud Text-to-Speech, Chirp 3 HD), so it sounds the same on every phone and plays even in Silent mode. Any line without a recording falls back to the device's own Dutch voice. Progress is saved in the browser, per person. To move progress between devices, use Settings → Copy progress.

## Run it locally

Run the small server in `scripts/`:

```sh
node scripts/serve.mjs
```

Other static servers work too, but the audio skip buttons need a server that answers range requests. `python3 -m http.server` doesn't, so skipping jumps back to the start there.

Then open http://localhost:8000. The microphone only works on `localhost` or on `https`.

To try it on your phone over Wi-Fi, run the server, then open `http://<your-computer-ip>:8000`. The microphone features need https, so test those on the GitHub Pages site.

## Add lessons

See [HOW-TO-ADD-A-LESSON.md](HOW-TO-ADD-A-LESSON.md). After editing lessons, record the new lines and check everything:

```sh
node scripts/make-audio.mjs      # records only new or changed lines
node scripts/check-lessons.mjs   # checks the files and warns about lines without audio
```

After changing anything in `js/` or `css/`, run `node scripts/stamp.mjs`. It adds a version tag to each script and the stylesheet in `index.html`. Without it, a phone can keep an old cached script next to a new one and break. `npm run check` fails when the tags are out of date.

## Recorded audio

`scripts/make-audio.mjs` sends each Dutch line to Google Cloud Text-to-Speech once and saves an MP3 in `audio/`, plus `audio/manifest.json`, which maps each line to its file. The script needs an API key in `GOOGLE_TTS_KEY` or in `~/.config/dutch-practice/google-tts-key`. Never commit the key.

- The whole site is about 36,000 characters, across both voices. Google's free allowance for this voice is 1 million characters a month, and billing must be turned on.
- Run with `--prune` to delete recordings for lines that no longer exist.
- To change the voice, edit `VOICE` at the top of the script and run it again. Every line is recorded again in the new voice.
- Dialog roles can use a second voice. A role with `"voice": "male"` uses the voice listed under `EXTRA_VOICES` in `js/util.js`, which is Charon now. Its recordings sit under `voices` in the manifest.

## Publish with GitHub Pages

1. Create a GitHub repo and push this folder to it.
2. In the repo, go to Settings → Pages.
3. Under "Build and deployment", choose "Deploy from a branch", then `main` and `/ (root)`.
4. The site appears at `https://<your-username>.github.io/<repo-name>/` after a minute or two.

The site is public. Keep personal details, like your child's school name or voice recordings, out of the lesson files.

## Browser notes

- **Audio:** recordings play everywhere. The backup device voice is only used for lines without a recording. It follows the iPhone Silent switch, and you can choose it in Settings.
- **"Check my Dutch"** uses the browser's speech recognition. It works in Chrome and Safari. Chrome sends the audio to Google to recognise it.
- **Add to home screen:** in Safari, tap Share → Add to Home Screen. The app then opens full screen.
