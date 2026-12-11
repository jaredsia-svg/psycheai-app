import soundfile as sf, json, numpy as np
from kokoro_onnx import Kokoro
k = Kokoro('../../tts/kokoro-v1.0.onnx', '../../tts/voices-v1.0.bin')
L = ["Here's how to play Psyche Party!",
     "First, the host opens a party.",
     "Send friends the link or room code. They join on their phones.",
     "Tap Instagram through Muse, and copy your line.",
     "Paste it into Meta Muse.",
     "Then start the party. Have fun!",
     "Joining late? Load your questions any time, from Instagram, or type them in.",
     "Hosts can also add questions about friends, by their Instagram handle.",
     "Free, at Psyche AI dot eye oh slash party.",
     "Muse loads your questions into the party. Private to your party only."]
out = []
for i, t in enumerate(L):
    a, sr = k.create(t, voice='af_heart', speed=1.12, lang='en-us')
    nz = np.where(np.abs(a) > 0.01)[0]; a = a[max(0, nz[0]-200):nz[-1]+800]
    sf.write(f'vo{i}.wav', a, sr); out.append(round(len(a)/sr, 2))
print(json.dumps(out), sr)
