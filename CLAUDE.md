# Paddleout — Surf the Change (paddleout.life)

Static website hosted on Netlify. Every merge to `main` deploys automatically.
The main editor is Masa (Masayuki Ohno), who writes in Japanese or English and is
not a developer. Reply in the language he writes in, keep explanations short and
non-technical, and show him what changed in plain words.

## Where things live

- `content.json` — **all site content** (articles, videos, Q&A, drill, seminar,
  meetup, profile, books, global/impact, Connect promo, settings). Most requests
  are edits to this file only.
- `index.html` — layout, styles and code. Change only when the request is about
  design, layout or behavior.
- Cheer button (top of `index.html`, `#cheer`): shows "God bless you!" and counts one cheer per
  browser per day. The shared total is kept by `netlify/functions/cheer.mjs` (`/api/cheer`) in
  Netlify Blobs; deploy previews use a separate test total. `package.json` exists only for this.
- Animations (cheer button, world map, Connect badge, headline) run even when a visitor's
  computer has "reduce motion" turned on. Masa asked for this; don't add reduced-motion off-switches back.
- `puzzle.html` + `puzzles.json` — Bible spot-the-difference page ("find what's off"; a short brain
  break for business people). Linked from the "Break Time" section (`#puzzle`) on the main page,
  which shows the whole newest puzzle (top of `puzzles.json`: timer, picture, hints, answer, story, share) by embedding `puzzle.html?p=<id>&embed=1&lang=ja|en` (embed mode hides the puzzle page's own header, hero, archive and footer, and reports its height to the home page). Below it: a link to the puzzle's own page `/puzzle/<id>/` and the older puzzles. Labels there are Japanese unless English is chosen.
  The puzzle page has the same Google Analytics tag as `index.html`. To add a new puzzle: put the picture (without any answer panel) in
  `img/puzzles/`, then add a new entry at the TOP of `puzzles.json` (Japanese + `_en`). The top one is
  "this time's puzzle"; older ones automatically appear in the archive. Hints and answers stay hidden
  until the visitor taps them. `limit_sec` sets the time limit; the puzzle page has a countdown timer that
  shows “Time out!!” at 0. The number of things to find (counted from `answers`, one per line) is shown above the picture.
  After starting the timer, 「全部見つけた！」 stops it and shows the time with share buttons (X, LINE, Facebook, copy; the phone share menu where available), plus 「Instagram 用の画像を作る」: a 1080×1920 story image of the picture and the time (phone share menu, or a download on computers). Below the story, every puzzle page also has 「この間違い探しをシェア」 (X, LINE, Facebook, copy, Instagram invite image with the number of things to find).
- One page per article, cocktail and puzzle (`/daily/N/`, `/weekly/N/`, `/cocktail/N/`, `/puzzle/<id>/`) is made on every
  Netlify deploy by `scripts/build-pages.mjs` from `content.json` / `puzzles.json` (also rewrites `sitemap.xml` on Netlify).
  These folders are not in the repo; nothing to edit by hand. The page is `index.html` showing only that item (`window.PO_ONE`),
  with share buttons and older/newer links; the home page links to it ("記事ページ・シェア"). N = DAY/VOL./cocktail number.
- `img/` photos, `files/` PDFs, `books/*.json` booklet text (read in the on-page reader).

## content.json conventions

- `publish`: `"YES"` = shown, `"NO"` = hidden (draft). Never delete content just to hide it.
- English versions use the same field name plus `_en` (e.g. `title_en`, `body_en`).
  They show when a visitor presses the English button. **When you add or change
  Japanese text, also write or update the matching `_en` field** (natural, warm,
  clear English; translate Bible book names, e.g. マタイの福音書 7章 → Matthew 7),
  unless Masa says not to. Some sections use `_ja` for the Japanese version instead.
- `articles`: `kind` is `daily` or `weekly`. **Newest goes at the end of the list.**
  The latest two of each kind show on the page, newest on top; older ones go to the archive (also newest first).
  If every article has a `date` (e.g. `2026-11-16`) they sort by date instead.
  `label` can stay empty (it becomes DAY 3 / VOL. 2 automatically).
  Paragraphs in `body` are separated by a blank line (`\n\n`); the first paragraph
  is the lead shown on the page. `question` is an optional question to readers.
- `core` (“Paddleout が伝えたいこと”, `#core`, under the News block): the site's core message,
  Masa's essay on rowing and raising the sail (Proverbs 16:9). `lead` is always shown; `body` (full text, `## ` = subheading)
  opens with “全文を読む”; `points` = one per line.
- `news`: site announcements shown above the daily articles. **Newest at the top.** Only the latest 3 show; older ones go to “過去のお知らせ” automatically.
  When Masa says to archive one, set `"archive": "YES"` (it moves to “過去のお知らせ”). `link` jumps to a section (e.g. `#bar`).
- `cocktails` (Night Cap section `#bar`): **newest at the top**; older ones appear in “カクテルリスト” (styled like a drink menu). The newest is labeled “今宵の一杯”.
  Fields: name, image (`img/cocktails/`), taste, levels (`name|1-5` per line), mixed, concept, verse, verse_ref,
  meaning, recipe (`ingredient|amount` per line), steps, tips, abv_note (+ `_en` for each). Always imaginary cocktails.
- `questions` (“Your Answer” section `#question`, replaced the old Q&A, which is kept but hidden):
  a new question every two weeks, **newest at the top** with `start` (date) and `days` (14).
  The remaining days are shown; older questions and their answers move to the archive automatically.
  Visitors' answers (optional name; blank = 匿名; optional small icon image) are stored by `netlify/functions/answers.mjs` (Netlify Blobs); the founder can
  remove answers on `index.html?owner` with the `OWNER_KEY` password.
  Answers without an icon show the Paddleout logo. To give a posted answer a picture, put it in `img/answers/` and add
  `icons` to the question: one `answer number|image path` per line (1 = first answer posted), e.g. `1|img/answers/2037-01.jpg`.
  To take an answer off the page without the owner password, add `hide` to the question: answer numbers (or ids), one per line.
  `hide_before` (UTC time, e.g. `2026-12-08T23:30:00Z`) hides every answer posted before then.
  It stays in Netlify Blobs until removed on `index.html?owner`.
  `owner_answer` (+ `_en`, paragraphs separated by a blank line) is the founder's own answer; it shows with the
  visitors' answers in “Past questions & answers / 過去の質問と回答” (after a newer question starts; shown above ASK THE FOUNDER). Deploy previews show the live answers when the preview has none of its own. The old answer of `2026-12-2037` is hidden with `hide_before` (Masa's request).
- `videos`: paste a YouTube URL in `youtube_url`. Newest at the end.
  When no video is published, the Talk section shows "Coming soon" (the guide to watching dubbed in your language stays; texts `cc_*` in `index.html`).
- `qa`: **newest at the top.** In `answer`, a paragraph starting with `> ` is a Bible
  quote (next line `— Book chapter`), a paragraph starting with `## ` is a subheading.
- `drill_info`: the first published entry is "this month's drill".
- `seminar_events`: the first published entry shows on the seminar ticket.
  A non-empty `button` shows a registration button.
- Multi-line list fields use one item per line, with `|` between parts:
  `milestones` = `heading|text`, `timeline` = `year|heading|text`,
  `program` = `number|title|text`, `points` = `EN heading|heading|text`.
- `**text**` in some titles/quotes marks highlighted words.
- Keep the JSON valid. After editing, check it parses:
  `python3 -m json.tool content.json > /dev/null`

## Images and files

- New photos go in `img/`, PDFs in `files/`. Keep photos under ~400 KB and no wider
  than 1600 px; resize/compress before committing if needed.
- Reference them by relative path, e.g. `"photo": "img/new-photo.jpg"`.

## Forms (Netlify Forms)

Forms send to Netlify, which emails each submission to the address set in the
Netlify dashboard. `storeRow()` in `index.html` posts them. The hidden `<form>`
elements right after `<body>` list every form name and field so Netlify can detect
them: **if you add or rename a field, update both places**.

| storeRow collection | Netlify form name | Used by |
|---|---|---|
| `questions` | `anonymous-question` | "Ask us" anonymous question form |
| `talks` | `speaking-request` | "Request a talk" and seminar registration (`kind: join`) |
| `contacts` | `contact` | contact form, opened by the "Contact us" button |
| `consults` | `consultation` | "Ask the founder" button in Your Answer (question emailed to the founder; one reply by email; `publish` = OK/NG: whether the question and the founder's answer may be published, without name or email) |

## Rules

- Work on a branch and open a pull request; Netlify posts a preview link on the PR.
  Masa checks the preview and merges. Don't push straight to `main`.
- This site no longer runs inside Claude: don't add `window.claude` / `claude.use`
  code or Claude artifact links. Site links: https://paddleout.life,
  Connect: https://joinconnect.jp.
- Content is faith-based (Biblical wisdom for business people) and welcoming to
  everyone, whatever they believe. Keep that tone in anything you draft.

## Search engines

paddleout.life is registered in Google Search Console (managed by Matt).
- `index.html` `<head>` has the search description, canonical URL and share-preview
  (`og:`) tags. Keep the description short and in line with `hero_lead_ja` / `hero_lead`.
- `robots.txt` and `sitemap.xml` are for search engines. If you add a new public page,
  add it to `sitemap.xml`. Draft or sample pages should carry `noindex` and stay out of it.

## Google Analytics

The Google Analytics tag (G-JSS8DPC0CZ, managed by Matt) is the first thing in `<head>` of
`index.html`. It only runs on paddleout.life, so previews are not counted. Keep it at the top
of `<head>`. A new public page needs the same tag.
