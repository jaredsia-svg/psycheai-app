"""Make the reel's narration lines (audio/vo1..9.wav) with Kokoro, an open neural voice (Apache 2.0).

One-time setup, in a virtualenv:
    pip install kokoro-onnx soundfile numpy
    download from huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX: onnx/model.onnx and voices/af_heart.bin
Then:  python tts.py <folder with model.onnx and af_heart.bin>
Each line is its own file so audio.py can place it on the timeline (NARRATION there). Change a line here, run
this, then audio.py, then render.mjs; if a line gets longer or shorter, move the times in audio.py and reel.html.
"""
import subprocess
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

LINES = [
    "Do you respond to each other's bids?",
    "A bid is any little reach for attention.",
    # numbers spelt with spaces: "eighty-six" with a hyphen runs together as one word
    "Couples who stay together respond to eighty six out of a hundred. Couples who split? Just thirty three.",
    "Meet Psyche Together.",
    # "Psyche reports", not "Psyches": the plural is mispronounced
    "It reads you both three ways: your two Psyche reports, your chats, and a private questionnaire for each of you.",
    "Where they don't match, there's a blind spot. You both say you always make up. But your chats show the same fight, again and again. And your Psyche reports show why: she goes quiet to keep the peace, he needs to talk it out.",
    "Then you get one report on how you love, share a home, plan your future, feel safe, and fight.",
    "Plus four weeks of small steps, to grow together.",
    "Psyche Together. Your AI relationship coach. Send this to your person.",
]
VOICE, SPEED = 'af_heart', 0.95

model = Path(sys.argv[1])
voices = model / 'voices.npz'
np.savez(voices, **{VOICE: np.fromfile(model / f'{VOICE}.bin', dtype=np.float32).reshape(510, 1, 256)})
kokoro = Kokoro(str(model / 'model.onnx'), str(voices))
out = Path(__file__).parent / 'audio'
out.mkdir(exist_ok=True)
for i, line in enumerate(LINES, 1):
    audio, sr = kokoro.create(line, voice=VOICE, speed=SPEED, lang='en-us')
    raw = out / f'vo{i}-24k.wav'
    sf.write(raw, audio, sr)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', raw, '-af', 'aresample=48000:resampler=soxr', '-ac', '1', out / f'vo{i}.wav'], check=True)
    raw.unlink()
    print(i, round(len(audio) / sr, 2), 's', line)
