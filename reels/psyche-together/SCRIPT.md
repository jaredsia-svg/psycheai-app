# Psyche Together reel (55.7 s, 9:16, with narration and music)

For couples who want to know themselves better, see how compatible they are, grow closer and grow together. It positions Psyche Together as *your AI relationship coach* and ends on psycheai.io/psyche-together.

- `psyche-together-reel.mp4`: the finished reel, with narration, music and sound effects, normalised to -14 LUFS. It has no captions.
- `reel.html`: the visuals. Open it in a browser to watch them silently.
- `tts.py`: makes the narration (`audio/vo1..9.wav`) with Kokoro, an open neural voice (`af_heart`).
- `audio.py`: synthesises the music and sound effects, places the narration and mixes them to `audio/mix.wav`.
- `render.mjs`: renders the frames and puts the soundtrack in (`node render.mjs`, or `--stills 9.5,27` for single frames).

The music is original, made in code by `audio.py` from no samples, so it carries no licence. It's a soft pad, a piano-like arpeggio and a bass on D–A–Bm–G at 80 bpm, and it dips under the narration.

## Narration and visuals

| Time | Narration | On screen |
|---|---|---|
| 0–8.7 s | "Do you respond to each other's bids? A bid is any little reach for attention." | **Do you respond to each other's *bids?*** Then three bids, each with its answer: |
| | | 1. Emily: "Worst day at work 😩". Lucas: "Oh no. Call you in 5? ❤️" (✓) |
| | | 2. Lucas sends a sunset photo, "Look at this sky 🌅". Emily: "Wow 😍 wish I was there" (✓) |
| | | 3. Lucas: "My presentation went really well!! 🙌". Emily: "nice. can you get the groceries today?" (✗) |
| 8.7–15.2 | "Couples who stay together respond to eighty six out of a hundred. Couples who split? Just thirty three." | Bids answered, *out of 100*: 86 💞 stayed together · 33 💔 broke up · Gottman study. The 86 counts up from the moment its box lands, reaching 86 as it's said. |
| 15.2–17.2 | "Meet Psyche Together." | Psyche *Together* · Your AI relationship coach · both Psyche Cards, leaning in towards each other |
| 17.2–24.4 | "It reads you both three ways: your two Psyche reports, your chats, and a private questionnaire for each of you." | A glowing triangle with a soft PsycheAI mark at its centre, and three sources: |
| | | 📄 Your two *Psyche reports*: the report's five sections as pills (Who you are · What drives you · How you connect · How you work · Putting it together) |
| | | 💬 Your *chats*: Instagram and WhatsApp |
| | | 📋 A private *questionnaire*, for each of you |
| 24.4–39.5 | "Where they don't match, there's a blind spot. You both say you always make up. But your chats show the same fight, again and again. And your Psyche reports show why: she goes quiet to keep the peace, he needs to talk it out." | All three sources disagree, then a **Blind spot 👀 · "It's fine" isn't fine** stamp: |
| | | Questionnaire: "We always make up" (you both said) |
| | | Your chats: the same fight, 9 times since 2023 |
| | | Your Psyche reports: she goes quiet to keep the peace, he needs to talk it out |
| 39.5–46.1 | "Then you get one report on how you love, share a home, plan your future, feel safe, and fight." | One report, *5 chapters*, each backed by relationship science (below this table). On screen, only the chapter titles and their science (Care & Connection · Living together · Shared meaning · Feeling secure · Conflict & Repair); each slides in as the narrator names it. |
| 46.1–49.8 | "Plus four weeks of small steps, to grow together." | 4 weeks to *grow together*: 28 days fill with hearts, then three example steps, the last one held for a second: Week 1 A 10-minute walk after dinner, phones left at home · Week 2 Good news? Drop everything and ask “tell me everything!” · Week 3 Mid-fight, say “pause, back in 20”, then come back |
| 49.8–55.7 | "Psyche Together. Your AI relationship coach. Send this to your person." | A report cover (both cards leaning in towards each other, a heart medal between them, and their names) · Psyche *Together* · Your AI relationship coach · **psycheai.io/psyche-together** · Send this to your person 💌 |

**The science behind each chapter** (from the report's own research table, `RESEARCH` in `together/bin/together.py`)
- 💞 How you love (Care & Connection): turning toward bids, Gottman.
- 🏡 Sharing a home (Living together): fairness and coping as a team, Bodenmann.
- 🧭 Your future (Shared meaning): deciding, not sliding, Stanley & Rhoades.
- 🤝 Feeling safe (Feeling secure): the #1 predictor in 11,196 couples, Joel et al.
- 🔁 How you fight (Conflict & Repair): repair matters more than rows, Gottman.

## Caption

> Do you respond to each other's bids? 💬
> Psyche Together is your AI relationship coach. It reads you both three ways (your two Psyche reports, your chats and a private questionnaire for each of you) and finds your blind spots. One report on how you love, share a home, plan your future, feel safe and fight, backed by relationship science, plus 4 weeks of small steps to grow together. Your partner joins free.
> psycheai.io/psyche-together · Send this to your person 💌

## To change it

1. **Wording:** edit `LINES` in `tts.py` and run it.
2. **Timing:** if a line's length changes, move its start in `NARRATION` (`audio.py`) and the matching animation times in `reel.html`.
3. **Rebuild:** run `python3 audio.py`, then `node render.mjs`.

## Before posting

- If you add an install line to the caption, use the full https:// address, and don't add "paste this into Muse" wording (README, releases 201 and 202).
- The blind-spot example is the sample couple's (Emily and Lucas). There's no "sample" label on screen any more, so don't present the numbers as a real couple's results.
