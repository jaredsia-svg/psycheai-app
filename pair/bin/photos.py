#!/usr/bin/env python3
"""Psyche Pair's photo picker (16 Dec 2026, asked by Jared: "let Muse pick the photos … get the user to allow that to
happen as their decision then proceed with extracting the right photos and editing them"; docs/pair-principles.md
"Photos Muse picks").

Runs only after they tap Pick my photos, through `python3 bin/pair.py photos` and `python3 bin/pair.py photos-send`.

  gather   their own posts and stories from the last PHOTOS_YEARS years (instagram-cli own-archive), and their profile
           picture, downloaded into work/photos/raw
  find     OpenCV's open face models (YuNet finds faces, SFace tells whether two faces are the same person), here in
           Muse only: their profile picture's face, or else the face that appears in most of their photos, is them.
           Their face's numbers stay in memory and are never written or sent; nobody else's face is matched to anyone.
  choose   photos where they are the main person (no other face nearly as big), by clarity only: face size, facing the
           camera, sharpness. Never a judgement of a face, a body or looks.
  sheet    the candidates, numbered, on contact sheets for Muse to look at (work/photos/sheet-<k>.jpg); the downloads go
  send     the photos Muse picked, cropped of plain caption bands, locked in Muse (AES-256-GCM, its key locked with their
           browser's public key, RSA-OAEP) and put on their page; then work/photos is deleted

OpenCV, NumPy and cryptography are installed into work/pylibs on first use; the two models are fetched from OpenCV's own
model zoo and checked against the fingerprints below.
"""
import base64
import hashlib
import importlib
import json
import os
import shutil
import subprocess
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORK = os.path.join(HERE, 'work')
LIBS = os.path.join(WORK, 'pylibs')
MODELS = os.path.join(WORK, 'models')
DIR = os.path.join(WORK, 'photos')
RAW = os.path.join(DIR, 'raw')
CANDIDATES = os.path.join(DIR, 'candidates.json')
PICKS = os.path.join(WORK, 'pair-photos.json')
PACKAGES = ['opencv-python-headless>=4.8', 'numpy', 'cryptography']
ZOO = 'opencv/opencv_zoo/main/models/'
MODEL = {
    'yunet': {'file': 'face_detection_yunet_2023mar.onnx', 'path': ZOO + 'face_detection_yunet/face_detection_yunet_2023mar.onnx',
              'sha256': '8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4'},
    'sface': {'file': 'face_recognition_sface_2021dec.onnx', 'path': ZOO + 'face_recognition_sface/face_recognition_sface_2021dec.onnx',
              'sha256': '0ba9fbfa01b5270c96627c4ef784da859931e02f04419c829e83484087c34e79'},
}
# 17 Dec 2026 (Jared's first run: nothing in 3 years until two bugs were fixed in Muse, then 600 photos looked at over 6
# years and 4 kept): 6 years, and every story in them.
PHOTOS_YEARS = 6
POSTS_MOST, STORIES_MOST = 300, 800
THREADS = 16
SIDE = 1280                # each photo is looked at no bigger than this
FACE_SCORE = 0.55
SAME = 0.363               # SFace's own cosine threshold for the same person
IN_FOCUS = 0.4             # another face at least this share of their face's width means they aren't the main person
FACE_SHOT = 0.12           # their face at least this share of the photo's width: a face photo
FACE_LEAST = 36            # a face narrower than this, in pixels, is too small to tell who it is
LIGHT_LEAST = 50           # a face darker than this on average (0 to 255) is too dark to see (pair release 60: Muse left out 2 of 11 as too dark)
CANDIDATES_MOST, PER_SHEET, TILE = 36, 12, 320
PICKS_LEAST, PICKS_MOST = 1, 6      # 17 Dec 2026 (Jared): 6 to choose from on the website, or every usable one if fewer
SEND_SIDE, SEND_BYTES = 1280, 380 * 1024


def out(obj):
    print(json.dumps(obj, ensure_ascii=False))
    return 0 if not obj.get('error') else 1


# ---------- tools ----------

def tools():
    """cv2, numpy and AESGCM, installed into work/pylibs if Muse doesn't have them: (cv2, np, AESGCM) or an error string."""
    if LIBS not in sys.path:
        sys.path.insert(0, LIBS)
    try:
        import cv2, numpy as np
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
        return cv2, np, AESGCM
    except ImportError:
        pass
    os.makedirs(LIBS, exist_ok=True)
    done = subprocess.run([sys.executable, '-m', 'pip', 'install', '-q', '--disable-pip-version-check', '--target', LIBS] + PACKAGES,
                          capture_output=True, timeout=600)
    if done.returncode != 0:
        return "The photo tools couldn't be installed here (pip said: %s)." % (done.stderr or b'').decode('utf-8', 'replace').strip().splitlines()[-1:]
    importlib.invalidate_caches()
    try:
        import cv2, numpy as np
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
        return cv2, np, AESGCM
    except ImportError as err:
        return "The photo tools couldn't be loaded here (%s)." % err


def model(name):
    """The model's file, fetched once and checked against its fingerprint, or an error string."""
    m = MODEL[name]
    path = os.path.join(MODELS, m['file'])
    if os.path.exists(path) and hashlib.sha256(open(path, 'rb').read()).hexdigest() == m['sha256']:
        return path
    os.makedirs(MODELS, exist_ok=True)
    for url in ('https://media.githubusercontent.com/media/' + m['path'], 'https://github.com/' + m['path'].replace('/main/', '/raw/main/', 1)):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'psyche-pair'}), timeout=120) as r:
                body = r.read()
        except Exception:
            continue
        if hashlib.sha256(body).hexdigest() == m['sha256']:
            with open(path, 'wb') as f:
                f.write(body)
            return path
    return "OpenCV's %s model couldn't be fetched, or didn't match its fingerprint." % name


# ---------- gather: their own photos ----------

ORDER = {'image_url': 0, 'display_url': 1, 'media_thumbnail_url': 2, 'thumbnail_url': 3, 'media_url': 4, 'url': 5}      # stills first


def _image_url(item):
    """The picture of one archive item: a still image's address (a video's poster frame for a video), never a video file."""
    # 17 Dec 2026 (Jared's run): own-archive puts the picture in media[] beside unified_media (stories: media[].image_url,
    # a poster image for a video too; posts: media_url and media_thumbnail_url), so the whole item is searched.
    seen = []

    def walk(v):
        if isinstance(v, dict):
            for k, x in v.items():
                if k in ORDER and isinstance(x, str) and x.startswith('https://'):
                    seen.append((k, x))
                walk(x)
        elif isinstance(v, list):
            for x in v:
                walk(x)
    walk(item)
    still = [u for k, u in seen if not any(e in u.split('?')[0].lower() for e in ('.mp4', '.mov', '.m3u8', '.webm'))]
    still.sort(key=lambda u: min(ORDER[k] for k, x in seen if x == u))
    return still[0] if still else None


def gather(psyche, account, now=None):
    """Their own posts and stories from the last PHOTOS_YEARS years, newest first: [(kind, when, url)], and notes."""
    since = (now or time.time()) - PHOTOS_YEARS * 365.25 * 86400
    found, notes = [], []
    for kind, most in (('posts', POSTS_MOST), ('stories', STORIES_MOST)):
        got = []
        try:
            for page in psyche.pages(lambda after: psyche.ig(psyche.IG_CLI, 'own-archive', '--account-id', account, '--type', kind, '--count', 100,
                                                             *(('--after', after) if after else ())),
                                     lambda p: p.get('next_max_id') if p.get('has_more', True) else None, limit=20):
                # psyche.pages never reuses a cursor (17 Dec 2026: a second check here stopped after the first page)
                old = False
                for it in psyche.archive_stories(page):
                    um = it.get('unified_media') if isinstance(it.get('unified_media'), dict) else it
                    t = psyche.local_time(it.get('source_record_created_at') if isinstance(it.get('source_record_created_at'), dict) else None,
                                          it.get('created_at') or um.get('created_at') or it.get('taken_at'))
                    if not t:
                        continue
                    if t.timestamp() < since:
                        old = True
                        continue
                    url = _image_url(it)
                    if url:
                        got.append(({'posts': 'post', 'stories': 'story'}[kind], t.strftime('%Y-%m'), url))
                if old or len(got) >= most:
                    break
        except Exception as err:
            notes.append('%s: %s' % (kind, type(err).__name__))
        found += got[:most]
    return found, notes


def profile_picture(psyche, handle):
    try:
        raw = psyche.ig(psyche.IG_CLI, 'accounts')
    except Exception:
        return None

    def walk(v):
        if isinstance(v, dict):
            if str(v.get('username') or '').lstrip('@').lower() == handle.lower():
                for k in ('profile_picture_url', 'profile_pic_url', 'profile_pic_url_hd'):
                    if isinstance(v.get(k), str) and v[k].startswith('https://'):
                        return v[k]
            for x in v.values():
                r = walk(x)
                if r:
                    return r
        elif isinstance(v, list):
            for x in v:
                r = walk(x)
                if r:
                    return r
        return None
    return walk(raw)


def download(items):
    """Each picture into work/photos/raw/<n>.img, 16 at a time: {n: path} for the ones that came as an image."""
    os.makedirs(RAW, exist_ok=True)

    def one(n_url):
        n, url = n_url
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'psyche-pair'}), timeout=30) as r:
                body = r.read(12 * 1024 * 1024)
        except Exception:
            return n, None
        if not (body[:3] == b'\xff\xd8\xff' or body[:8] == b'\x89PNG\r\n\x1a\n' or body[8:12] == b'WEBP'):
            return n, None
        path = os.path.join(RAW, '%d.img' % n)
        with open(path, 'wb') as f:
            f.write(body)
        return n, path
    with ThreadPoolExecutor(THREADS) as ex:
        return {n: p for n, p in ex.map(one, items) if p}


# ---------- find them, choose by clarity ----------

def _load(cv2, np, path):
    im = cv2.imdecode(np.fromfile(path, dtype=np.uint8), cv2.IMREAD_COLOR)
    if im is None:
        return None
    h, w = im.shape[:2]
    s = min(1.0, SIDE / max(h, w))
    return cv2.resize(im, (round(w * s), round(h * s)), interpolation=cv2.INTER_AREA) if s < 1 else im


def faces_in(cv2, np, det, rec, im):
    """Each face in a photo: its box and landmarks (YuNet) and SFace's numbers for it, kept in memory only."""
    h, w = im.shape[:2]
    det.setInputSize((w, h))
    _, found = det.detect(im)
    got = []
    for f in (found if found is not None else []):
        if f[14] < FACE_SCORE:
            continue
        feat = rec.feature(rec.alignCrop(im, f)).flatten()
        got.append({'box': [float(x) for x in f[:4]], 'marks': [float(x) for x in f[4:14]], 'feat': feat / (np.linalg.norm(feat) or 1)})
    return got


def them_face(np, photos, seed):
    """Their face's numbers: the face that appears in the most of their photos, among those that match their profile
    picture's face when it has one (17 Dec 2026: a small profile picture alone found only 4 of 600). Then the middle of
    every face that matches it, which is steadier than any one photo."""
    every = [f for p in photos.values() for f in p['faces'] if f['box'][2] >= FACE_LEAST]
    if not every:
        return None
    feats = np.array([f['feat'] for f in every])
    sims = feats @ feats.T
    near = (sims >= SAME).sum(axis=1)
    pool = list(range(len(every)))
    if seed is not None:
        like = [i for i in pool if float(feats[i] @ seed) >= SAME]
        pool = like or pool
    best = max(pool, key=lambda i: near[i])
    if near[best] < 2 and seed is None:
        return None
    members = feats[sims[best] >= SAME]
    c = members.mean(axis=0)
    return c / (np.linalg.norm(c) or 1)


def facing(marks):
    """The nose between the eyes and the eyes nearly level: facing the camera."""
    rx, ry, lx, ly, nx = marks[0], marks[1], marks[2], marks[3], marks[4]
    lo, hi = min(rx, lx), max(rx, lx)
    span = hi - lo or 1
    return lo + 0.2 * span < nx < hi - 0.2 * span and abs(ly - ry) < 0.3 * span


def bands(np, gray):
    """Rows to keep once caption bands at the top and bottom are cut: rows that are nearly all one colour (a story's caption
    strip or a repost's frame), with words on them or not, from the edge inward."""
    h = gray.shape[0]
    med = np.median(gray, axis=1, keepdims=True)
    plain = (np.abs(gray.astype(np.int16) - med) <= 14).mean(axis=1) >= 0.82
    # a short run of busier rows (a line of words) inside a band still counts as the band
    def edge(rows):
        cut, gap = 0, 0
        for i, r in enumerate(rows[:h // 3]):
            if r:
                cut, gap = i + 1, 0
            else:
                gap += 1
                if gap > max(4, h // 40) or cut == 0 and i > 2:
                    break
        return cut
    top, bot = edge(plain), h - edge(plain[::-1])

    def sharp_edge(band, nxt):
        # a caption strip ends at a hard line across the photo; a plain wall or sky above a head does not
        return float((np.abs(gray[nxt].astype(np.int16) - np.median(gray[band])) > 25).mean()) >= 0.6
    top = top if top >= 0.03 * h and top + 2 < h and sharp_edge(top - 1, top + 2) else 0
    bot = bot if h - bot >= 0.03 * h and bot - 3 >= 0 and sharp_edge(bot, bot - 3) else h
    return top, bot


def choose(cv2, np, photos, me):
    """The photos where they are the main person, by clarity: face photos (their face big and facing the camera) and
    farther ones (their face small, so more of them shows), sharpest first."""
    rows = []
    for n, p in photos.items():
        mine = [f for f in p['faces'] if f['box'][2] >= FACE_LEAST and float(np.dot(me, f['feat'])) >= SAME]
        if not mine:
            continue
        f = max(mine, key=lambda f: f['box'][2])
        if f.get('light', 255) < LIGHT_LEAST:
            continue      # too dark to see them
        if any(g is not f and g['box'][2] >= IN_FOCUS * f['box'][2] for g in p['faces']):
            continue      # someone else is as much in focus
        sharp = f['sharp']
        share = f['box'][2] / p['w']
        kind = 'face' if share >= FACE_SHOT and facing(f['marks']) else 'farther' if share < FACE_SHOT else None
        if kind:
            rows.append({'n': n, 'kind': kind, 'sharp': sharp, 'share': share, 'hash': p['hash']})
    rows.sort(key=lambda r: -r['sharp'])
    kept, hashes = [], []
    for r in rows:
        if any(bin(r['hash'] ^ h).count('1') <= 6 for h in hashes):
            continue      # nearly the same picture as one already kept
        hashes.append(r['hash'])
        kept.append(r)
    faces = [r for r in kept if r['kind'] == 'face'][:CANDIDATES_MOST // 2]
    farther = [r for r in kept if r['kind'] == 'farther'][:CANDIDATES_MOST - len(faces)]
    return faces + farther


def dhash(cv2, gray):
    small = cv2.resize(gray, (9, 8), interpolation=cv2.INTER_AREA)
    bits = (small[:, 1:] > small[:, :-1]).flatten()
    return sum(1 << i for i, b in enumerate(bits) if b)


def sheets(cv2, np, chosen):
    """Contact sheets: each candidate numbered, PER_SHEET to a sheet."""
    paths = []
    for k in range(0, len(chosen), PER_SHEET):
        group = chosen[k:k + PER_SHEET]
        cols = 4
        rows_ = (len(group) + cols - 1) // cols
        sheet = np.full((rows_ * (TILE + 40), cols * TILE, 3), 255, np.uint8)
        for j, c in enumerate(group):
            im = cv2.imread(c['file'])
            h, w = im.shape[:2]
            s = TILE / max(h, w)
            im = cv2.resize(im, (max(1, round(w * s)), max(1, round(h * s))), interpolation=cv2.INTER_AREA)
            r, q = divmod(j, cols)
            y0, x0 = r * (TILE + 40) + 40 + (TILE - im.shape[0]) // 2, q * TILE + (TILE - im.shape[1]) // 2
            sheet[y0:y0 + im.shape[0], x0:x0 + im.shape[1]] = im
            cv2.putText(sheet, '%d %s' % (c['n'], c['kind']), (q * TILE + 8, r * (TILE + 40) + 28), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 0, 0), 2)
        path = os.path.join(DIR, 'sheet-%d.jpg' % (k // PER_SHEET + 1))
        cv2.imwrite(path, sheet, [cv2.IMWRITE_JPEG_QUALITY, 85])
        paths.append(os.path.relpath(path, HERE))
    return paths


def pick(psyche, account, handle):
    """Gather, find them, choose and write the contact sheets: the result for `python3 bin/pair.py photos`."""
    got = tools()
    if isinstance(got, str):
        return {'error': got}
    cv2, np, _ = got
    paths = [model('yunet'), model('sface')]
    bad = next((p for p in paths if not os.path.exists(p)), None)
    if bad:
        return {'error': bad}
    shutil.rmtree(DIR, ignore_errors=True)
    items, notes = gather(psyche, account)
    if not items:
        return {'error': "No photos from the last %d years came back from your Instagram, so none were picked." % PHOTOS_YEARS, 'notes': notes}
    pic = profile_picture(psyche, handle)
    files = download(list(enumerate([u for _, _, u in items])) + ([(-1, pic)] if pic else []))
    det = cv2.FaceDetectorYN.create(paths[0], '', (320, 320), FACE_SCORE, 0.3, 50)
    rec = cv2.FaceRecognizerSF.create(paths[1], '')
    photos, seed = {}, None
    for n, path in files.items():
        im = _load(cv2, np, path)
        if im is None:
            continue
        faces = faces_in(cv2, np, det, rec, im)
        if n == -1:
            seed = max(faces, key=lambda f: f['box'][2])['feat'] if faces else None
            continue
        if not faces:
            continue
        gray = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
        for f in faces:      # how sharp the face is: clarity, nothing else
            x, y, w, h = [int(max(0, v)) for v in f['box']]
            crop = gray[y:y + max(h, 1), x:x + max(w, 1)]
            f['sharp'] = float(cv2.Laplacian(crop, cv2.CV_64F).var()) if crop.size else 0.0
            f['light'] = float(crop.mean()) if crop.size else 0.0
        photos[n] = {'faces': faces, 'w': im.shape[1], 'h': im.shape[0], 'hash': dhash(cv2, gray), 'path': path}
    me = them_face(np, photos, seed)
    if me is None:
        shutil.rmtree(DIR, ignore_errors=True)
        return {'error': "I couldn't tell which face is yours in your photos, so none were picked. You can add photos on your Psyche Pair page.", 'notes': notes}
    chosen = choose(cv2, np, photos, me)
    for c in chosen:      # each candidate written once, with plain caption bands cut off
        full = cv2.imdecode(np.fromfile(photos[c['n']]['path'], dtype=np.uint8), cv2.IMREAD_COLOR)
        top, bot = bands(np, cv2.cvtColor(full, cv2.COLOR_BGR2GRAY))
        c['file'] = os.path.join(DIR, 'c%d.jpg' % c['n'])
        cv2.imwrite(c['file'], full[top:bot], [cv2.IMWRITE_JPEG_QUALITY, 92])
    shutil.rmtree(RAW, ignore_errors=True)      # the downloads go; only the candidates stay, until send
    me = None
    photos.clear()
    if not chosen:
        shutil.rmtree(DIR, ignore_errors=True)
        return {'error': "None of your recent photos had you as the main person, clear enough to use, so none were picked. You can add photos on your Psyche Pair page."}
    with open(CANDIDATES, 'w', encoding='utf-8') as f:
        json.dump([{'n': c['n'], 'kind': c['kind'], 'when': items[c['n']][1], 'from': items[c['n']][0], 'file': os.path.relpath(c['file'], HERE)} for c in chosen], f, indent=1)
    return dict({'ok': True, 'looked': len(files) - (1 if -1 in files else 0), 'candidates': len(chosen),
                 'faces': sum(1 for c in chosen if c['kind'] == 'face'), 'farther': sum(1 for c in chosen if c['kind'] == 'farther'),
                 'sheets': sheets(cv2, np, chosen), 'list': os.path.relpath(CANDIDATES, HERE)}, **({'notes': notes} if notes else {}))


# ---------- send: the picks, locked for their browser ----------

def picks_problems(picks, numbers):
    if not isinstance(picks, dict) or not isinstance(picks.get('picks'), list):
        return ['work/pair-photos.json must be {"picks": [{"n": <number>}, …]}.']
    found, seen = [], set()
    ps = picks['picks']
    if not PICKS_LEAST <= len(ps) <= PICKS_MOST:
        found.append('Pick %d to %d photos.' % (PICKS_LEAST, PICKS_MOST))
    for p in ps:
        n = p.get('n') if isinstance(p, dict) else None
        if n not in numbers:
            found.append('%r is not one of the numbered photos.' % (n,))
        elif n in seen:
            found.append('%d is picked twice.' % n)
        seen.add(n)
        c = p.get('crop') if isinstance(p, dict) else None
        if c is not None and not (isinstance(c, list) and len(c) == 4 and all(isinstance(v, (int, float)) for v in c)
                                  and 0 <= c[0] < c[2] <= 1 and 0 <= c[1] < c[3] <= 1 and (c[2] - c[0]) * (c[3] - c[1]) >= 0.25):
            found.append('crop for %r must be [left, top, right, bottom] as shares of the photo, keeping at least a quarter of it.' % (n,))
        if isinstance(p, dict) and set(p) - {'n', 'crop', 'full'}:
            found.append('A pick has only "n", "full" and, if needed, "crop".')
        if isinstance(p, dict) and 'full' in p and not isinstance(p['full'], bool):
            found.append('"full" for %r must be true or false.' % (n,))
    return found


def seal_photo(cv2, np, AESGCM, oaep, path, crop):
    im = cv2.imdecode(np.fromfile(path, dtype=np.uint8), cv2.IMREAD_COLOR)
    if im is None:
        return None
    h, w = im.shape[:2]
    if crop:
        im = im[round(crop[1] * h):round(crop[3] * h), round(crop[0] * w):round(crop[2] * w)]
        h, w = im.shape[:2]
    s = min(1.0, SEND_SIDE / max(h, w))
    if s < 1:
        im = cv2.resize(im, (round(w * s), round(h * s)), interpolation=cv2.INTER_AREA)
    for q in (88, 80, 72, 64, 56):
        ok, buf = cv2.imencode('.jpg', im, [cv2.IMWRITE_JPEG_QUALITY, q])
        if ok and len(buf) <= SEND_BYTES:
            break
    body = buf.tobytes()
    key, iv = AESGCM.generate_key(bit_length=256), os.urandom(12)
    b64 = lambda b: base64.urlsafe_b64encode(b).rstrip(b'=').decode()
    return {'key': b64(oaep(key)), 'iv': b64(iv), 'data': b64(AESGCM(key).encrypt(iv, body, None))}


def send(code, oaep, post):
    """The picks in work/pair-photos.json, each locked and put on their page; then work/photos goes."""
    try:
        with open(CANDIDATES, encoding='utf-8') as f:
            cands = {c['n']: c for c in json.load(f)}
    except (OSError, ValueError):
        return {'error': "There are no numbered photos here to send."}
    try:
        with open(PICKS, encoding='utf-8') as f:
            picks = json.load(f)
    except (OSError, ValueError):
        return {'error': "work/pair-photos.json couldn't be opened as JSON, so nothing was sent."}
    found = picks_problems(picks, set(cands))
    if found:
        return {'error': 'Nothing was sent yet.', 'problems': found}
    got = tools()
    if isinstance(got, str):
        return {'error': got}
    cv2, np, AESGCM = got
    sealed = []
    for p in picks['picks']:
        s = seal_photo(cv2, np, AESGCM, oaep, os.path.join(HERE, cands[p['n']]['file']), p.get('crop'))
        if not s:
            return {'error': 'Photo %d couldn\'t be opened, so nothing was sent.' % p['n']}
        # Muse's marks, shown and used on the website: a face photo (the face check here) and head to feet (Muse looked)
        s['mark'] = {'face': cands[p['n']].get('kind') == 'face', 'full': p.get('full') is True}
        sealed.append(s)
    for i, s in enumerate(sealed):
        r = post('/pair/web/sealed-photo', dict(s, code=code, i=i, of=len(sealed)))
        if r.get('error'):
            return {'error': r['error']}
    shutil.rmtree(DIR, ignore_errors=True)
    try:
        os.remove(PICKS)
    except OSError:
        pass
    return {'ok': True, 'sent': len(sealed),
            'say': 'Done. %d photos of you are on your Psyche Pair page, locked so only your browser can open them. Remove any you don\'t want there.' % len(sealed)}
