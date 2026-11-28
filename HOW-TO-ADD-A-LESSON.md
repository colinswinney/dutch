# How to add a lesson

Each lesson is one JSON file in `lessons/`. The app builds every exercise from it. You do not write quiz questions by hand.

## Quickest way: ask Claude

Open this folder in Claude Code and describe the situation. For example:

> Add a lesson for taekwondo class: talking to the instructor, belt exams, what to bring. A1 level.

> Add a reading to the school lesson: a message about the class party before the Christmas holiday.

> Add a dialog to the restaurant lesson: ordering takeaway on the phone. About 25 lines.

Claude writes the file, adds it to `lessons/index.json`, records the audio, and runs the checker.

## Doing it yourself

1. Copy `lessons/swimming.json` to a new file, such as `lessons/dance.json`.
2. Change `"id"` to match the file name: `"dance"`.
3. Add the id to the list in `lessons/index.json`. The order there is the order on the home page.
4. Run `node scripts/make-audio.mjs` to record the new lines in the Google voice.
5. Run `node scripts/check-lessons.mjs` to catch mistakes.

## The fields

```jsonc
{
  "id": "dance",                    // must match the file name
  "group": "Hobbies and sport",     // optional: the heading it sits under on the home page
  "title": "Dance class",           // English title
  "titleNl": "Dansles",             // Dutch title, shown big
  "level": "A1",
  "intro": "One or two sentences about the lesson.",
  "modes": ["listen", "build"],     // optional: limit the exercise types
  "preferredMode": "build",         // optional: use this type more often
  "notes": [                        // optional grammar or culture notes
    {
      "id": "likes",                  // optional: lets cards point to this note
      "title": "Short heading",
      "body": ["Paragraph one.", "Paragraph two."],
      "examples": [{ "nl": "Ze [danst] graag.", "en": "She likes dancing." }],
      "links": [                      // optional: "Further reading" under the note
        { "label": "Wikibooks Dutch, lesson 11: Word order", "url": "https://en.wikibooks.org/wiki/Dutch/Lesson_11#Word_order" }
      ]
    }
  ],
  "cards": [
    {
      "id": "uitvoering",                      // optional but recommended: keeps progress if you edit the sentence
      "nl": "Wanneer is de uitvoering?",
      "en": "When is the show?",
      "who": "You",                            // optional: who says it
      "reply": { "nl": "In juni.", "en": "In June." },  // optional: enables the "pick a reply" exercise
      "alts": [],                               // optional: other correct word orders, same words only
      "rule": "Question word first, verb second.",  // optional: shown after the answer
      "note": "questions"                        // optional: the note behind the rule, shown as "Explain this rule".
                                                 // Use "lesson-id/note-id" for a rule taught in another lesson, such as "past/zijn".
    }
  ],
  "readings": [                     // optional: texts with comprehension questions
    {
      "id": "show",
      "kind": "Message from the dance school",
      "title": "De uitvoering",
      "text": ["Paragraph in Dutch.", "Another paragraph."],
      "translation": ["English paragraph.", "Another one."],
      "glossary": [{ "nl": "de uitvoering", "en": "the show, recital" }],
      "questions": [
        { "q": "When is the show?", "options": ["May", "June", "July"], "answer": 1 }
      ]
    }
  ],
  "dialogs": [                      // optional: two-part conversations to act out
    {
      "id": "show-day",
      "title": "Op de dag van de uitvoering",   // Dutch title, shown big
      "titleEn": "On the day of the show",
      "level": "A1",                             // optional: defaults to the lesson's level
      "setting": "One or two sentences in English: where you are and who you talk to.",
      "roles": [                                 // exactly two. The first one's lines sit on the left.
        { "id": "meester", "name": "Meester Tom", "en": "dance teacher", "voice": "male" },  // "voice" is optional
        { "id": "jij", "name": "Jij", "en": "you" }
      ],
      "lines": [
        { "who": "meester", "nl": "Hoi! Is ze er klaar voor?", "en": "Hi! Is she ready?" },
        { "who": "jij", "nl": "Ja, maar ze is een beetje zenuwachtig.", "en": "Yes, but she's a bit nervous." }
      ]
    }
  ]
}
```

## Tips

- In `notes`, put `[square brackets]` around words you want highlighted. The brackets are removed for audio and checking.
- Keep each card to one sentence. Short cards are better for listening and word tiles.
- Only link pages you have opened and checked. The free Wikibooks Dutch course (https://en.wikibooks.org/wiki/Dutch) has stable section links.
- Hobby lessons can point their cards at the grammar lessons: `"note": "split-verbs/present"`. Then the grammar explanation opens right after the exercise.
- Groups on the home page follow the order in `lessons/index.json`. A group appears where its first lesson is listed.
- Give a card an `id` once people have practised it. Without one, editing the Dutch text resets its progress.
- Dialog lines are separate from cards. They don't go into the exercises or spaced repetition. Keep each line to one or two short sentences, so playing one line stays useful.
- A role without `"voice"` uses the main voice. `"voice": "male"` gives that role a second voice, so the two parts sound like two people. The voices are listed in `EXTRA_VOICES` in `js/util.js`.
- Exercise types: `listen` (hear Dutch, pick the meaning), `respond` (hear a line, pick a reply; needs `reply`), `build` (word tiles), `speak` (say it, record yourself), `dictation` (type what you hear).
