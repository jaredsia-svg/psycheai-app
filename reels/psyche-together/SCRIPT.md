# Psyche Together reel (41.5 s, 9:16, with narration and music)

For couples who want to know themselves better, see how compatible they are, grow closer and grow together.

- `psyche-together-reel.mp4`: the finished reel, with narration, music and sound effects, normalised to -14 LUFS.
- `reel.html`: the visuals. Open it in a browser to watch them silently.
- `tts.py`: makes the narration (`audio/vo1..8.wav`) with Kokoro, an open neural voice (`af_heart`).
- `audio.py`: synthesises the music and sound effects, places the narration and mixes them to `audio/mix.wav`.
- `render.mjs`: renders the frames and puts the soundtrack in (`node render.mjs`, or `--stills 4.9,21` for single frames).

The music is original, made in code by `audio.py` from no samples, so it carries no licence. It's a soft pad, a piano-like arpeggio and a bass on D–A–Bm–G at 80 bpm, and it dips under the narration. If you'd rather use a trending sound in Instagram, post the reel and lower its original-audio volume there.

## Narration and visuals

| Time | Narration | On screen |
|---|---|---|
| 0–7.5 s | "Do you catch each other's little texts?" | A two-exchange chat. Emily: "Worst day ever 😩", Lucas: "Call you in 5? ❤️" (✓). Then Lucas: "I got the job!! 🎉", Emily: "nice. grab milk?" (✗, and his bubble fades). |
| 7.5–13 | "Couples who last answer eighty-six in a hundred. Couples who split? Just thirty-three." | 86 💞 stayed together · 33 💔 broke up · Gottman study |
| 13–16.5 | "Psyche Together shows you what you're missing." | Psyche *Together*, with both Psyche Cards |
| 16.5–22 | "It looks at you three ways. Who you are. How you text. And how you feel." | The triangle builds, one corner per phrase. |
| 22–27 | "Where they don't match, there's a blind spot." | He thinks she wants: Help 🔧 · Her texts say: Time 🛋️ · **Blind spot 👀** (sample couple) |
| 27–34 | "Then, one report on how you love, share a home, plan your future, feel safe, and fight." | One report, 5 chapters: each line slides in as it's said. |
| 34–37.5 | "Plus four weeks of small steps, to grow together." | 4 weeks to *grow together*: 28 days fill with hearts. |
| 37.5–41.5 | "Find your blind spots, together. Send this to your person." | Both cards · Find your blind spots *together* · Psyche Together · in Muse |

The captions show the narration line by line, for people watching with the sound off.

## Caption

> Do you catch each other's little texts? 💬
> Psyche Together looks at you both three ways: who you are, how you text and how you feel. Where they don't match, there's a blind spot. One report on how you love, share a home, plan your future, feel safe and fight, plus 4 weeks of small steps to grow together. Your partner joins free.
> Make your Psyche in Muse, then tap "Psyche Together with my partner". Send this to your person 💌

## To change it

1. **Wording:** edit `LINES` in `tts.py` and run it.
2. **Timing:** if a line's length changes, move its start in `NARRATION` (`audio.py`) and its caption in `reel.html`.
3. **Rebuild:** run `python3 audio.py`, then `node render.mjs`.

## Before posting

- If you add an install line to the caption, use the full https:// address, and don't add "paste this into Muse" wording (README, releases 201 and 202).
- The blind-spot example is the sample couple's, which is why "Sample couple" shows while it's on screen.
