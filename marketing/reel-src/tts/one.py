import soundfile as sf, numpy as np, sys
from kokoro_onnx import Kokoro
k = Kokoro('kokoro-v1.0.onnx', 'voices-v1.0.bin')
a, sr = k.create(sys.argv[1], voice='af_heart', speed=1.12, lang='en-us')
nz = np.where(np.abs(a) > 0.01)[0]; a = a[max(0, nz[0]-200):nz[-1]+800]
sf.write(sys.argv[2], a, sr); print(round(len(a)/sr, 2))
