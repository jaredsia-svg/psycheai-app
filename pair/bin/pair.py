#!/usr/bin/env python3
"""Psyche Pair's own skill script (PLAN.md "Psyche Pair from the website", build step 0).

Step 0 tests the riskiest step before any screens are built: the one line from the website installs this skill in Muse,
and a sample read goes back to that person's own page on the website, locked with the public half of a key pair their
browser made. The private half never leaves their browser, so neither Muse nor the server can open what is sent.

Standard-library Python. The lock is RSA-OAEP with SHA-256 (RFC 8017), done here with pow() and hashlib, in blocks,
which the browser opens with WebCrypto.
"""
import base64
import hashlib
import json
import os
import re
import secrets
import sys
import urllib.error
import urllib.parse
import urllib.request

RELEASE = 2
BASE = os.environ.get('PSYCHE_BASE_URL', 'https://app.psycheai.io').rstrip('/')
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LINK = re.compile(r'(https?://[^/\s#]+)/pair/skill#([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{22})')
MIN_BITS = 3072
# The line may name psycheai.io (its Worker passes /pair on to app.psycheai.io) or app.psycheai.io; the script talks only to BASE.
_BASE_HOST = urllib.parse.urlsplit(BASE).netloc
HOSTS = {_BASE_HOST} | ({'psycheai.io', 'app.psycheai.io'} if _BASE_HOST.endswith('psycheai.io') else set())

# What the sample read holds: made-up values in the shape of the real read, nothing about anyone.
SAMPLE = {
    'kind': 'psyche-pair-read', 'release': RELEASE, 'sample': True,
    'fields': {
        'motivations': {'value': ['excitement', 'freedom', 'enjoyment'], 'confidence': 0.7, 'source': 'from your travel stories'},
        'activity': {'value': 4, 'confidence': 0.9, 'source': 'from your tennis and hiking stories'},
        'travel': {'value': 4, 'confidence': 0.9, 'source': 'from your trip stories'},
        'interests': {'value': [{'word': 'bachata', 'item': 'dance'}, {'word': 'tennis', 'item': 'tennis'}], 'confidence': 0.9},
    },
    'facts': [{'fact': 'Tried bachata for the first time in 2024.', 'tags': [{'word': 'bachata', 'item': 'dance'}], 'kind': 'learning'}],
}
TOP_KEYS = {'kind', 'release', 'sample', 'fields', 'facts'}
# Nothing that could point to a person leaves Muse (CLAUDE.md "Pair data leaves Muse de-identified").
IDENT = re.compile(r'@[A-Za-z0-9_.]{2,}|https?://|www\.|\b\d{7,}\b|instagram\.com', re.I)


def b64e(b):
    return base64.urlsafe_b64encode(b).rstrip(b'=').decode()


def b64d(s):
    return base64.urlsafe_b64decode(s + '=' * (-len(s) % 4))


def out(obj):
    print(json.dumps(obj, ensure_ascii=False))
    return 0 if not obj.get('error') else 1


def post(path, body):
    req = urllib.request.Request(BASE + path, data=json.dumps(body).encode(), method='POST',
                                 headers={'Content-Type': 'application/json', 'User-Agent': 'psyche-pair/%d' % RELEASE})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        try:
            return json.loads(e.read().decode())
        except Exception:
            return {'error': 'The Psyche Pair website answered %d.' % e.code}
    except Exception as e:
        return {'error': "Couldn't reach the Psyche Pair website (%s)." % type(e).__name__}


# ---------- the lock: RSA-OAEP, SHA-256, empty label ----------

def _der(b, i):
    """One DER element at i: (tag, contents, index after it)."""
    tag, n = b[i], b[i + 1]
    i += 2
    if n & 0x80:
        k = n & 0x7f
        n = int.from_bytes(b[i:i + k], 'big')
        i += k
    return tag, b[i:i + n], i + n


def rsa_public(spki):
    """n and e from a SubjectPublicKeyInfo holding an RSA key, or ValueError."""
    try:
        tag, body, _ = _der(spki, 0)
        tag2, alg, j = _der(body, 0)
        if tag != 0x30 or tag2 != 0x30 or b'\x06\x09\x2a\x86\x48\x86\xf7\x0d\x01\x01\x01' not in alg:
            raise ValueError
        tag, bits, _ = _der(body, j)
        if tag != 0x03 or bits[0] != 0:
            raise ValueError
        tag, seq, _ = _der(bits[1:], 0)
        tn, nb, k = _der(seq, 0)
        te, eb, _ = _der(seq, k)
        if tag != 0x30 or tn != 0x02 or te != 0x02:
            raise ValueError
        return int.from_bytes(nb, 'big'), int.from_bytes(eb, 'big')
    except (IndexError, ValueError):
        raise ValueError('not an RSA public key')


def _mgf1(seed, length):
    got, c = b'', 0
    while len(got) < length:
        got += hashlib.sha256(seed + c.to_bytes(4, 'big')).digest()
        c += 1
    return got[:length]


def oaep_encrypt(n, e, msg):
    k, h = (n.bit_length() + 7) // 8, 32
    if len(msg) > k - 2 * h - 2:
        raise ValueError('block too long')
    db = hashlib.sha256(b'').digest() + b'\x00' * (k - len(msg) - 2 * h - 2) + b'\x01' + msg
    seed = secrets.token_bytes(h)
    mdb = bytes(a ^ b for a, b in zip(db, _mgf1(seed, k - h - 1)))
    ms = bytes(a ^ b for a, b in zip(seed, _mgf1(mdb, h)))
    return pow(int.from_bytes(b'\x00' + ms + mdb, 'big'), e, n).to_bytes(k, 'big')


def lock(n, e, data):
    """The read in blocks, each locked on its own; the browser opens them in order and joins them."""
    step = (n.bit_length() + 7) // 8 - 66
    return [b64e(oaep_encrypt(n, e, data[i:i + step])) for i in range(0, len(data), step)] or [b64e(oaep_encrypt(n, e, b''))]


# ---------- what may leave Muse ----------

def problems(read):
    """Why this read can't be sent, or []: only the read's own keys, and no handle, address or long number anywhere."""
    if not isinstance(read, dict):
        return ['The read must be one JSON object.']
    found = ['Not part of the read: %s.' % k for k in sorted(set(read) - TOP_KEYS)]

    def walk(x, at):
        if isinstance(x, dict):
            for k, v in x.items():
                walk(k, at)
                walk(v, at + '.' + str(k))
        elif isinstance(x, list):
            for i, v in enumerate(x):
                walk(v, '%s[%d]' % (at, i))
        elif isinstance(x, str) and IDENT.search(x):
            found.append('%s looks like a handle, address or number: take it out.' % at.lstrip('.'))
    walk(read, '')
    return found


# ---------- commands ----------

def connect(line):
    """The public key for this line, checked against the fingerprint the browser put in it: (code, n, e) or an error dict."""
    m = LINK.search(line or '')
    if not m:
        return {'error': "That isn't a Psyche Pair line. Copy the line from your Psyche Pair page on the website."}
    if urllib.parse.urlsplit(m.group(1)).netloc not in HOSTS:
        return {'error': 'That line names a different website. Psyche Pair lines come only from %s.' % ' or '.join(sorted(HOSTS))}
    code, fp = m.group(2), m.group(3)
    got = post('/pair/web/key', {'code': code})
    if got.get('error'):
        return {'error': got['error']}
    try:
        spki = b64d(str(got.get('publicKey') or ''))
        n, e = rsa_public(spki)
    except ValueError:
        return {'error': "The website's key couldn't be read. Open your Psyche Pair page again and copy a new line."}
    # The line carries the key's fingerprint from their browser, so a key the browser didn't make is never used.
    if b64e(hashlib.sha256(spki).digest()[:16]) != fp:
        return {'error': "This key isn't the one your browser made, so nothing was sent. Open your Psyche Pair page again and copy a new line."}
    if n.bit_length() < MIN_BITS or e != 65537:
        return {'error': 'That key is too weak to lock your read with, so nothing was sent.'}
    return code, n, e


# 15 Dec 2026 (Jared's first run in Muse): connecting was its own command, and its result named the next command to
# run; Muse's safety check flagged that as a tool result giving an instruction and stopped. Now one command connects,
# checks the key and sends, and its result says only what happened.
def send(line, arg=None):
    k = connect(line)
    if isinstance(k, dict):
        return out(k)
    code, n, e = k
    if arg:
        try:
            with open(arg[1:] if arg.startswith('@') else arg) as f:
                read = json.load(f)
        except (OSError, ValueError):
            return out({'error': "That read couldn't be opened as JSON."})
    else:
        read = SAMPLE
    found = problems(read)
    if found:
        return out({'error': 'Nothing was sent.', 'problems': found})
    blocks = lock(n, e, json.dumps(read, ensure_ascii=False, separators=(',', ':')).encode())
    got = post('/pair/web/sealed', {'code': code, 'blocks': blocks})
    if got.get('error'):
        return out({'error': got['error']})
    return out({'ok': True, 'sent': len(blocks), 'say': 'Done. Your sample read is on your Psyche Pair page.'})


def main(argv):
    cmd, rest = (argv[0] if argv else ''), argv[1:]
    if cmd == 'send':
        files = [a for a in rest if a.startswith('@')]
        return send(' '.join(a for a in rest if not a.startswith('@')), files[0] if files else None)
    if cmd == 'version':
        return out({'release': RELEASE})
    return out({'error': 'Commands: send "<your line>", version.'})


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
