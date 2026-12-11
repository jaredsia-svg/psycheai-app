import soundfile as sf, json
from kokoro_onnx import Kokoro
k = Kokoro('kokoro-v1.0.onnx', 'voices-v1.0.bin')
L = ["Think you know your friends?",
     "Most party games ask everyone the same questions.",
     "Psyche Party writes questions about each of you, from your own Instagram.",
     "So only real friends get them right.",
     "Stump the room, and you score.",
     "Plus group rounds for everyone.",
     "Then see who knows you best.",
     "Psyche Party. The party game that's about you."]
out = []
for i, t in enumerate(L):
    a, sr = k.create(t, voice='af_heart', speed=1.12, lang='en-us')
    # trim silence
    import numpy as np
    nz = np.where(np.abs(a) > 0.01)[0]; a = a[max(0, nz[0]-200):nz[-1]+800]
    sf.write(f'vo{i}.wav', a, sr); out.append(round(len(a)/sr, 2))
print(json.dumps(out), sr)
