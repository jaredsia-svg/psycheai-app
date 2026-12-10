# Psyche Together reel (51 s, 9:16, with narration and music)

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
| 0–11 s | "Do you respond to each other's bids? A bid is any little reach for attention." | **Do you respond to each other's *bids?*** Then three bids, each with its answer: |
| | | 1. Emily: "Worst day at work 😩". Lucas: "Oh no. Call you in 5? ❤️" (✓) |
| | | 2. Lucas sends a sunset photo, "Look at this sky 🌅". Emily: "Wow 😍 wish I was there" (✓) |
| | | 3. Lucas: "I got the job!! 🎉". Emily: "nice. can you grab milk?" (✗, and his bubble fades) |
| 11–17 | "Couples who last respond to eighty-six in a hundred. Couples who split? Just thirty-three." | Bids answered, *out of 100*: 86 💞 stayed together · 33 💔 broke up · Gottman study |
| 17–19.5 | "Meet Psyche Together." | Psyche *Together* · Your AI relationship coach · both Psyche Cards |
| 19.5–28.5 | "It reads you both three ways: your two Psyches, years of your texts, and a private check-in from each of you." | The triangle, with what each corner reads (below this table). |
| 28.5–33 | "Where they don't match, there's a blind spot." | He thinks she wants: Help 🔧 · Her texts say: Time 🛋️ · **Blind spot 👀** (sample couple) |
| 33–42.5 | "Then you get one report, backed by relationship science, on how you love, share a home, plan your future, feel safe, and fight." | One report, *5 chapters*, each backed by relationship science (below this table). |
| 42.5–45.5 | "Plus four weeks of small steps, to grow together." | 4 weeks to *grow together*: 28 days fill with hearts. |
| 45.5–51 | "Psyche Together. Your AI relationship coach. Send this to your person." | Both cards · Psyche *Together* · Your AI relationship coach · **psycheai.io/psyche-together** · Send this to your person 💌 |

**What each corner of the triangle reads**
- 📘 **Your two Psyches**, from each of your Instagrams (posts, stories, likes, saves, messages): personality, values, love languages, attachment.
- 💬 **Your texts together**, years of your conversation: reply times, bids, repairs, warm vs hard words.
- 💭 **A private check-in**, 8 quick screens each: closeness, fairness, security, big decisions.

**The science behind each chapter** (from the report's own research table, `RESEARCH` in `together/bin/together.py`)
- 💞 How you love (Care & Connection): turning toward bids, Gottman.
- 🏡 Sharing a home (Living together): fairness and coping as a team, Bodenmann.
- 🧭 Your future (Shared meaning): deciding, not sliding, Stanley & Rhoades.
- 🤝 Feeling safe (Feeling secure): the #1 predictor in 11,196 couples, Joel et al.
- 🔁 How you fight (Conflict & Repair): repair matters more than rows, Gottman.

## Caption

> Do you respond to each other's bids? 💬
> Psyche Together is your AI relationship coach. It reads you both three ways (your two Psyches, years of your texts and a private check-in from each of you) and finds your blind spots. One report on how you love, share a home, plan your future, feel safe and fight, backed by relationship science, plus 4 weeks of small steps to grow together. Your partner joins free.
> psycheai.io/psyche-together · Send this to your person 💌

## To change it

1. **Wording:** edit `LINES` in `tts.py` and run it.
2. **Timing:** if a line's length changes, move its start in `NARRATION` (`audio.py`) and the matching animation times in `reel.html`.
3. **Rebuild:** run `python3 audio.py`, then `node render.mjs`.

## Before posting

- If you add an install line to the caption, use the full https:// address, and don't add "paste this into Muse" wording (README, releases 201 and 202).
- The blind-spot example is the sample couple's, which is why "Sample couple" shows while it's on screen.
