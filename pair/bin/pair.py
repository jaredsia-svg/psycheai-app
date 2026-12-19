#!/usr/bin/env python3
"""Psyche Pair's own skill script (PLAN.md "Psyche Pair from the website", build step 2; docs/pair-principles.md).

Muse's part of Psyche Pair is only to read. The person pastes a line from their Psyche Pair page on the website; this
script checks the key their browser made, reads their Instagram with PsycheAI's own reader (bin/psyche.py, the same
file as PsycheAI's skill and Psyche Party's: its collect and its standout moments), and later locks the read Muse wrote
with that key and puts it on their page. The private half of the key never leaves their browser, so neither Muse nor
the server can open what is sent.

  python3 bin/pair.py start "<their line>" [--account "<button>"]
        checks the line's key, reads their Instagram (posts, stories, highlights, bio, comments they wrote, the kinds
        of page they follow, and the topics of what they save, like and are tagged in; never messages), and writes work/pair-task.json beside digest/digest.md
  python3 bin/pair.py send [@work/pair-read.json]
        checks the read, locks it with their browser's key and puts it on their page; the digest and the read stay here
  python3 bin/pair.py photos
        only after they tap or write Pick my photos (their line can say it): finds them in their own posts and stories from the last 6 years with
        bin/photos.py (already under way when their line asked for them) and writes numbered contact sheets in work/photos for Muse to look at
  python3 bin/pair.py photos-send [@work/pair-photos.json]
        only after they tap or write Pick my photos (their line can say it): locks the photos Muse picked with their browser's key and puts them on their page
  python3 bin/pair.py version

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
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date

RELEASE = 64
BASE = os.environ.get('PSYCHE_BASE_URL', 'https://app.psycheai.io').rstrip('/')
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORK = os.path.join(HERE, 'work')
LINK_FILE = os.path.join(WORK, 'pair-link.json')      # the line's code and their browser's public key: nothing secret
TASK = os.path.join(WORK, 'pair-task.json')
WHO = os.path.join(WORK, 'pair-who.json')             # their name and handle, kept here only, to check nothing names them
READ = os.path.join(WORK, 'pair-read.json')
DIGEST_DIR = os.path.join(HERE, 'digest')
# A link ending .p comes from a line that also asks for their photos (pair release 46, asked by Jared: their read and
# their photos in one go, from the one line they paste).
LINK = re.compile(r'(https?://[^/\s#]+)/pair/skill#([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{22})(\.p\b)?')
MIN_BITS = 3072
# The line may name psycheai.io (its server passes /pair on to app.psycheai.io) or app.psycheai.io; the script talks only to BASE.
_BASE_HOST = urllib.parse.urlsplit(BASE).netloc
HOSTS = {_BASE_HOST} | ({'psycheai.io', 'app.psycheai.io'} if _BASE_HOST.endswith('psycheai.io') else set())

# ---------- the read's lists: the website's own (lib/pairschema.js), sent with the key for this line ----------
# Release 15 (16 Dec 2026, Jared's review: "anything repeated"): one copy of each list, on the server. `start` keeps them
# with the line and in work/pair-task.json, so the read and the check below always use the website's current lists.

LISTS = {'motivations': 'MOTIVATIONS', 'interests': 'INTEREST_ITEMS', 'care': 'CARE', 'traits': 'TRAITS', 'characters': 'CHARACTERS',
         'women': 'CHAR_WOMEN', 'men': 'CHAR_MEN', 'does': 'DOES', 'qualifications': 'QUALIFICATIONS', 'languages': 'LANGUAGES'}
MOTIVATIONS, INTEREST_ITEMS, CARE, TRAITS, CHARACTERS, CHAR_WOMEN, CHAR_MEN, DOES, QUALIFICATIONS, LANGUAGES = [], [], [], [], [], [], [], [], [], []


INTEREST_WORDS = {}      # the website's words for each interest (pair release 61), sent with the lists


def use_lists(lists):
    """The website's lists, as /pair/web/key gave them: each a list of strings, or left empty."""
    lists = lists if isinstance(lists, dict) else {}
    for k, name in LISTS.items():
        v = lists.get(k)
        globals()[name] = [x for x in v if isinstance(x, str)] if isinstance(v, list) else []
    w = lists.get('interestWords')
    INTEREST_WORDS.clear()
    INTEREST_WORDS.update({k: [x.lower() for x in v if isinstance(x, str) and x.strip()] for k, v in (w if isinstance(w, dict) else {}).items()
                           if isinstance(v, list) and k in INTEREST_ITEMS})


def lists_now():
    return dict({k: globals()[name] for k, name in LISTS.items()}, interestWords=dict(INTEREST_WORDS))


MBTI_PAIRS = {'ei': ['E', 'I'], 'ns': ['N', 'S'], 'tf': ['T', 'F'], 'jp': ['J', 'P']}
MBTI_AXES = {'ei': 'E/I', 'ns': 'N/S', 'tf': 'T/F', 'jp': 'J/P'}
# Rows of the report's rubric that need their messages, which Pair never reads (17 Dec 2026).
ROWS_NEED_MESSAGES = {'initiates', 'private-softening'}


def rubric_rows(rubric):
    """The row ids of the Psyche report's MBTI rubric (lib/pairweb.js rubric, from skill/guide.json), by axis."""
    out, axis = {}, None
    for line in str(rubric or '').splitlines():
        m = re.match(r'^\*\*([ENTJ])/([ISFP])\*\*', line.strip())
        if m:
            axis = next((k for k, v in MBTI_PAIRS.items() if v == [m.group(1), m.group(2)]), None)
            continue
        m = re.match(r'^\|\s*`([a-z0-9-]+)`\s*\|', line.strip())
        if m and axis and m.group(1) not in ROWS_NEED_MESSAGES:
            out.setdefault(axis, []).append(m.group(1))
    return out
STRENGTHS = ['slight', 'moderate', 'clear']
FROM = ['posts', 'stories', 'saves', 'likes', 'tagged', 'follows']
READ_FIELDS = ['motivations', 'mbti', 'interests', 'care', 'traits']     # activity and travel went in release 36
WORD_MAX, INTERESTS_MOST, SOURCE_MAX = 30, 30, 80
# How the profile is written (17 Dec 2026, asked by Jared: "look at how it's written in the psyche card / report… All in 3rd
# person… give each user a character and a one liner"): the website's limits (lib/pairschema.js), the same here.
CHARACTER_PICKS, CHAR_WHY_MAX = (2, 3), 110
PATTERNS_MAX, PATTERN_NAME_MAX, PATTERN_LINE_MAX = 2, 40, 160      # signature patterns (18 Dec 2026)
DETAIL_MAX, INTEREST_DETAILS, HEADING_MAX = 160, 4, 40
MOTIVATION_LINE_MAX, TRAIT_EVIDENCE = 200, 3
# How sure a field must be to be sent (pair release 55): counted here. A top-3 motivation or a love language needs
# EVIDENCE_MIN separate posts or stories; MBTI needs MBTI_SURE of its four letters moderate or clear, and a letter's
# strength is its ledger's net count (MBTI_NET), never more than the read says.
EVIDENCE_MIN, MBTI_SURE, SHOW_MIN = 3, 3, 0.7
MBTI_NET = {'moderate': 2, 'clear': 4}
LINE_MAX, READING_MAX, NOTE_MAX = 160, 220, 120
# Answers the website may fill in for them to confirm (16 Dec 2026, asked by Jared): only these, each from its list.
ANSWERS = ('does', 'qualification', 'languages', 'city', 'pets', 'politics')
POLITICS_SUGGEST = ('left', 'centre', 'right')      # pair release 51: a suggestion they confirm, never filled without their tap
PHOTOS_YEARS, PHOTOS_MOST = 3, 200      # 16 Dec 2026: every wordless photo of the last 3 years, newest first, up to 200
STANDOUT_YEARS, STANDOUT_YEARS_BACK, COUNT_MONTHS = 5, 10, 36
# 15 Dec 2026 (Jared's third read: 239 highlight items, 0 posts, and Party's quiz caps of 6 highlights and 4 posts left half
# the standouts to his latest stories, his app launch among them). Pair keeps more of each, and drops a post that promotes
# something (try it, use a code, message me, give feedback, sign up) before numbering: their own work is never a fact.
STANDOUT_HIGHLIGHTS, STANDOUT_POSTS = 20, 10
PROMO = re.compile(r'\b(use (this|my|the) code|codes?:|referral|free tokens?|message me|dm me|try (it|this|me)|feel free to try|give me (your |any )?feedback|'
                   r'any feedback|happy to get (any )?feedback|soft[- ]?launch\w*|link (below|in (my |the )?bio)|discount\w*|promo|sign[- ]?ups?|download|'
                   r'subscribe|giveaway|order now|shop now|buy now)\b', re.I)
# Free words never carry a handle, an address, a long number or someone else's call to action (lib/pairschema.js IDENT);
# a line about them never touches the people in their life, health, looks, weight or diet (FACT_NEVER); their own work only
# described, never named, and a place only by area (16 Dec 2026, Jared: READ.md). Friends in general may be named as friends.
IDENT = re.compile(r'@[a-z0-9_.]{2,}|https?://|www\.|\.(com|io|net|org|sg)\b|\b\d{6,}\b|\b(dm|follow|subscribe|link in bio|use code|click|swipe up)\b', re.I)
FACT_NEVER = [re.compile(x, re.I) for x in (
    r'\b(wife|husband|boyfriend|girlfriend|partner|fianc[eé]e?|ex|son|daughter|baby|babies|kids?|children|mum|mom|dad|father|mother|brother|sister|cousin|grand\w*|boss|wedding|engage\w*|divorc\w*|pregnan\w*|funeral|passed away)\b',
    r'\b(hospital|surgery|cancer|diagnos\w*|therap\w*|depress\w*|anxiety|illness|disab\w*|rehab|medic\w*)\b',
    r'\b(weight|kg|kilos?|pounds|lbs|diet\w*|fasting|calories|body|abs|looks?(?!\s+(?:after|out|for|forward|into|up|back|like|at))|pretty|handsome|beautiful)\b')]
FACT_NEVER_WHY = ['a person in their life, a family event or a relationship', 'health', 'looks, weight or diet']
# Third person (17 Dec 2026): never "I", "my", "he" or "she", never a quote. An MBTI reading may name the letter I.
NOT_THIRD = re.compile(r'["\u201c\u201d]|\b(my|me|mine|myself|i\'m|i\'ve|i\'d|we|our|he|she|his|her|hers|him|himself|herself)\b', re.I)
NOT_THIRD_I = re.compile(r'\bI\b')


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


def _keep(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)


def _load(path):
    try:
        with open(path, encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


# ---------- what may leave Muse ----------

def _names(who):
    """Their own name and handle, in the forms a line might hold them: never in what is sent."""
    who = who or {}
    parts = [p for p in re.split(r'[\s.]+', str(who.get('name') or '')) if len(p) >= 3]
    handle = str(who.get('handle') or '').lstrip('@')
    return [re.compile(r'\b%s\b' % re.escape(x), re.I) for x in parts + ([handle] if len(handle) >= 3 else [])]


def problems(read, who=None):
    """Why this read can't be sent yet, or []. Only the read's own fields, in the shapes the website takes, and nothing
    that names them or anyone else: no handle, address or long number anywhere, and the rules for Things about me."""
    if not isinstance(read, dict):
        return ['The read must be one JSON object with "read" and "character".']
    if not all(lists_now().values()):
        return ["The website's lists aren't here. Copy a new line from your Psyche Pair page and paste it here again."]
    found = ['"%s" is not part of the read.' % k for k in sorted(set(read) - {'read', 'character', 'patterns', 'answers'})]
    fields = read.get('read') if isinstance(read.get('read'), dict) else {}
    found += ['read.%s is not one of the five fields.' % k for k in sorted(set(fields) - set(READ_FIELDS))]
    names = _names(who)

    def text_ok(at, x):
        if IDENT.search(x):
            found.append('%s looks like a handle, address, number or call to action: "%s".' % (at, x[:60]))
        elif any(rx.search(x) for rx in names):
            found.append('%s names them: "%s".' % (at, x[:60]))

    def line_ok(at, x, most, letter_i=False):
        """One line about them: third person, short, never touching what a profile never holds."""
        t = ' '.join(x.split()) if isinstance(x, str) else ''
        if not t:
            found.append('%s must be a line of text.' % at)
            return
        if len(t) > most:
            found.append('%s is %d characters; %d at most.' % (at, len(t), most))
        if NOT_THIRD.search(t) or (not letter_i and NOT_THIRD_I.search(t)):
            found.append('%s is about them in the third person, without "I", "my", "he" or "she", and with no quote: "%s".' % (at, t[:60]))
        text_ok(at, t)
        for rx, why in zip(FACT_NEVER, FACT_NEVER_WHY):
            if rx.search(t):
                found.append('%s touches %s, which the profile never does: "%s".' % (at, why, t[:60]))

    def cell(k):
        c = fields.get(k)
        if c is None:
            return None
        if not isinstance(c, dict):
            found.append('read.%s must be an object.' % k)
            return None
        # How sure each field is is counted here from its evidence (pair release 55), so the read no longer gives one.
        conf = c.get('confidence')
        if conf is not None and (not isinstance(conf, (int, float)) or not 0.3 <= conf <= 1):
            found.append('read.%s.confidence: leave it out; it is counted from the evidence.' % k)
        src = c.get('source')
        if src is not None:
            if not isinstance(src, str) or len(src) > SOURCE_MAX:
                found.append('read.%s.source must be a short phrase (%d characters at most).' % (k, SOURCE_MAX))
            else:
                text_ok('read.%s.source' % k, src)
        return c

    c = cell('motivations')
    if c is not None:
        v = c.get('value')
        if not (isinstance(v, list) and sorted(v) == sorted(MOTIVATIONS)):
            found.append('read.motivations.value must be all ten, each once, strongest first: %s.' % ', '.join(MOTIVATIONS))
        else:
            ls = c.get('lines') if isinstance(c.get('lines'), dict) else {}
            want = v[:3] + [v[-1]]
            if sorted(ls) != sorted(want):
                found.append('read.motivations.lines must have a line for each of the top 3 and the lowest, by name: %s.' % ', '.join(want))
            for m, t in ls.items():
                line_ok('read.motivations.lines["%s"]' % m, t, MOTIVATION_LINE_MAX)
            # The posts behind each of the top 3 (pair release 55): counted, and shown only with EVIDENCE_MIN each.
            ev = c.get('evidence')
            if not isinstance(ev, dict) or sorted(ev) != sorted(v[:3]) or not all(notes_shape(ev[m]) for m in ev):
                found.append('read.motivations.evidence must list, for each of the top 3 by name, the separate posts or stories that show it, each {"when": "YYYY-MM", "note": %d characters at most} (as many as there are, even fewer than %d).' % (NOTE_MAX, EVIDENCE_MIN))
    c = cell('mbti')
    if c is not None:
        v = c.get('value') if isinstance(c.get('value'), dict) else {}
        rows = rubric_rows(RUBRIC)
        for k, letters in MBTI_PAIRS.items():
            g = v.get(k) if isinstance(v.get(k), dict) else {}
            at = 'read.mbti.value.%s' % k
            if g.get('letter') not in letters or g.get('strength') not in STRENGTHS:
                found.append('%s must be {"ledger", "letter": %s or %s, "strength": slight, moderate or clear, "reading"}.' % (at, letters[0], letters[1]))
                continue
            # The Psyche report's way (17 Dec 2026, asked by Jared): every piece of evidence for either letter, each on a row
            # of the rubric for this axis, then the letter. The ledger is checked here and never sent.
            led = g.get('ledger')
            if not isinstance(led, list) or not led:
                found.append('%s.ledger must list the evidence for either letter, each {"row", "pointsTo", "note"}, from the %s rows of work/pair-task.json\'s mbtiRubric.' % (at, MBTI_AXES[k]))
                led = []
            good = []
            for j, x in enumerate(led):
                if not isinstance(x, dict) or (rows.get(k) and x.get('row') not in rows[k]) or x.get('pointsTo') not in letters + ['neutral'] \
                        or not isinstance(x.get('note'), str) or not 0 < len(x['note']) <= NOTE_MAX:
                    found.append('%s.ledger[%d] must be {"row": one of %s, "pointsTo": %s, %s or neutral, "note": %d characters at most}.' % (at, j, ', '.join(rows.get(k) or ['the rubric\'s rows']), letters[0], letters[1], NOTE_MAX))
                else:
                    good.append(x)
            if good and g['strength'] != 'slight' and not any(x['pointsTo'] == g['letter'] for x in good):
                found.append('%s: nothing in the ledger points to %s, so it is slight at most.' % (at, g['letter']))
            if k == 'ei' and good and g['strength'] != 'slight' and not any(x['row'] == 'own-words' for x in good):
                found.append('%s: without their own words about their energy (own-words), E/I is slight at most.' % at)
            line_ok('%s.reading' % at, g.get('reading'), READING_MAX, letter_i=True)
    c = cell('interests')
    if c is not None:
        v = c.get('value')
        if not isinstance(v, list) or not 1 <= len(v) <= INTERESTS_MOST:
            found.append('read.interests.value must be 1 to %d interests.' % INTERESTS_MOST)
            v = []
        for i, x in enumerate(v):
            at = 'read.interests.value[%d]' % i
            if not isinstance(x, dict) or not isinstance(x.get('word'), str) or not 0 < len(x['word']) <= WORD_MAX:
                found.append('%s must be {"word": ..., "item": ..., "from": ..., "posts": ..., "years": ...}, its word %d characters at most.' % (at, WORD_MAX))
                continue
            if x.get('item') is not None and x.get('item') not in INTEREST_ITEMS:
                found.append('%s.item "%s" is not on the interests list (null when none is close).' % (at, x.get('item')))
            if x.get('from') not in FROM:
                found.append('%s.from must be one of %s.' % (at, ', '.join(FROM)))
            # How strong it is comes from these two counts, worked out by the website with fixed cut-offs.
            if not (type(x.get('posts')) is int and 0 <= x['posts'] <= 999):
                found.append('%s.posts must be how many of their own posts, stories and highlight items show it (0 when none).' % at)
            if not (type(x.get('years')) is int and 0 <= x['years'] <= 3):
                found.append('%s.years must be in how many of the last 3 years it shows, 0 to 3.' % at)
            if 'others' in x and not (type(x['others']) is int and 0 <= x['others'] <= 999):
                found.append('%s.others must be how many of what they save, like and the pages they follow are about it (0 when none).' % at)
            text_ok(at, x['word'])
            if 'detail' in x:
                line_ok('%s.detail' % at, x['detail'], DETAIL_MAX)
                # A top interest's heading: its theme, broader than the word (19 Dec 2026, Jared: "Ramen would be too specific").
                h = x.get('heading')
                if not isinstance(h, str) or not 0 < len(h.strip()) <= HEADING_MAX or h.strip()[:1] != h.strip()[:1].upper():
                    found.append('%s.heading must name its theme, broader than the word, %d characters at most with a capital first letter ("Racket sports" for tennis).' % (at, HEADING_MAX))
                else:
                    line_ok('%s.heading' % at, h, HEADING_MAX)
            elif 'heading' in x:
                found.append('%s.heading goes only with a detail, on a top interest.' % at)
        heads = [str(x.get('heading', '')).strip().lower() for x in v if isinstance(x, dict) and x.get('heading')]
        if len(heads) != len(set(heads)):
            found.append('read.interests: two top interests share a heading; give each its own theme.')
        if sum(1 for x in v if isinstance(x, dict) and 'detail' in x) > INTEREST_DETAILS:
            found.append('read.interests: a detail on %d of them at most, the ones their posts show most.' % INTEREST_DETAILS)
    c = cell('care')
    if c is not None:
        # Love languages: their top two ways of showing care, primary first, each with a line (19 Dec 2026: giving only).
        if 'receiving' in c:
            found.append('read.care.receiving is not part of the read: only giving, how they show care.')
        for side in ('giving',):
            v = c.get(side)
            if not isinstance(v, list) or not 1 <= len(v) <= 2 or not all(isinstance(x, dict) and x.get('language') in CARE for x in v) \
                    or len({x['language'] for x in v}) != len(v):
                found.append('read.care.%s must be 1 or 2 {"language", "line"}, primary first, language one of: %s.' % (side, ', '.join(CARE)))
                continue
            for j, x in enumerate(v):
                line_ok('read.care.%s[%d].line' % (side, j), x.get('line'), LINE_MAX)
                if not notes_shape(x.get('evidence')):
                    found.append('read.care.%s[%d].evidence must list the separate posts or stories that show it, each {"when": "YYYY-MM", "note": %d characters at most} (as many as there are).' % (side, j, NOTE_MAX))
    c = cell('traits')
    if c is not None:
        v = c.get('value')
        if not isinstance(v, list) or not 1 <= len(v) <= 3 or len(set(v)) != len(v) or not all(x in TRAITS for x in v):
            found.append('read.traits.value must be 1 to 3 of: %s (leave traits out when none has %d posts behind it).' % (', '.join(TRAITS), TRAIT_EVIDENCE))
        else:
            # Each trait needs at least TRAIT_EVIDENCE separate posts or stories showing it (18 Dec 2026, Jared: only clear
            # evidence counts). The evidence is checked here and never sent.
            ev = c.get('evidence') if isinstance(c.get('evidence'), dict) else {}
            for t in v:
                notes = ev.get(t)
                ok = isinstance(notes, list) and all(isinstance(x, dict) and isinstance(x.get('when'), str) and re.match(r'^\d{4}-\d\d', x['when'])
                                                     and isinstance(x.get('note'), str) and 0 < len(x['note']) <= NOTE_MAX for x in notes)
                if not ok or len({(x['when'], x['note'].strip().lower()) for x in notes}) < TRAIT_EVIDENCE:
                    found.append('read.traits: "%s" needs read.traits.evidence["%s"], at least %d separate posts or stories that show it, each {"when": "YYYY-MM", "note": %d characters at most}; keep it only if they are there.' % (t, t, TRAIT_EVIDENCE, NOTE_MAX))

    chars = read.get('character', [] if 'read' not in read else None)
    if 'read' not in read and not chars:
        pass
    elif not isinstance(chars, list) or not CHARACTER_PICKS[0] <= len(chars) <= CHARACTER_PICKS[1]:
        found.append('character must be %d or %d {"name", "why"}, closest first.' % CHARACTER_PICKS)
        chars = []
    picked = [x.get('name') for x in chars if isinstance(x, dict)]
    for j, x in enumerate(chars):
        if not isinstance(x, dict) or x.get('name') not in CHARACTERS:
            found.append('character[%d].name must be one of: %s.' % (j, ', '.join(CHARACTERS)))
            continue
        line_ok('character[%d].why' % j, x.get('why'), CHAR_WHY_MAX)
    if len(set(picked)) != len(picked):
        found.append('character: each one once.')
    if chars and not (any(n in CHAR_WOMEN for n in picked) and any(n in CHAR_MEN for n in picked)):
        found.append('character: at least one open to women and one open to men (one open to everyone counts for both), since their gender is asked on the website, never guessed.')
    pats = read.get('patterns')
    if pats is not None:
        if not isinstance(pats, list) or not 1 <= len(pats) <= PATTERNS_MAX:
            found.append('patterns must be 1 or %d {"name", "line"}, strongest first.' % PATTERNS_MAX)
            pats = []
        for j, x in enumerate(pats):
            n = ' '.join(x.get('name', '').split()) if isinstance(x, dict) and isinstance(x.get('name'), str) else ''
            if not re.match(r'^The \S', n) or len(n) > PATTERN_NAME_MAX:
                found.append('patterns[%d].name must be "The" and a noun, %d characters at most, like "The weekend planner".' % (j, PATTERN_NAME_MAX))
                continue
            text_ok('patterns[%d].name' % j, n)
            line_ok('patterns[%d].line' % j, x.get('line'), PATTERN_LINE_MAX)
            # The posts behind each pattern (pair release 62): counted, and shown only with EVIDENCE_MIN.
            if not notes_shape(x.get('evidence')):
                found.append('patterns[%d].evidence must list the separate posts or stories that show it, each {"when": "YYYY-MM", "note": %d characters at most} (as many as there are, even fewer than %d).' % (j, NOTE_MAX, EVIDENCE_MIN))
    ans = read.get('answers')
    if ans is not None:
        if not isinstance(ans, dict):
            found.append('answers must be an object.')
            ans = {}
        found += ['answers.%s is not one of: %s.' % (k, ', '.join(ANSWERS)) for k in sorted(set(ans) - set(ANSWERS))]
        if 'does' in ans and ans['does'] not in DOES:
            found.append('answers.does must be one of: %s.' % ', '.join(DOES))
        if 'qualification' in ans and ans['qualification'] not in QUALIFICATIONS:
            found.append('answers.qualification must be one of: %s.' % ', '.join(QUALIFICATIONS))
        if 'politics' in ans and ans['politics'] not in POLITICS_SUGGEST:
            found.append('answers.politics is one of: %s, or left out.' % ', '.join(POLITICS_SUGGEST))
        if 'pets' in ans and ans['pets'] != 'have':
            found.append('answers.pets is "have" or left out.')
        if 'languages' in ans:
            ls = ans['languages']
            if not isinstance(ls, list) or not 1 <= len(ls) <= 5 or len(set(ls)) != len(ls) or any(x not in LANGUAGES for x in ls):
                found.append('answers.languages is 1 to 5 of: %s.' % ', '.join(LANGUAGES))
        if 'city' in ans:
            c = ans['city'].strip() if isinstance(ans['city'], str) else ''
            if not c or len(c) > 40 or len(c.split()) > 4:
                found.append('answers.city is a city name, 40 characters at most.')
            else:
                text_ok('answers.city', c)
    return found


def notes_shape(notes):
    """A list of {"when": "YYYY-MM", "note"}: the posts or stories behind a field, kept here and never sent."""
    return isinstance(notes, list) and all(isinstance(x, dict) and isinstance(x.get('when'), str) and re.match(r'^\d{4}-\d\d', x['when'])
                                           and isinstance(x.get('note'), str) and 0 < len(x['note']) <= NOTE_MAX for x in notes)


def notes_count(notes):
    """How many separate posts or stories: the same month and note count once."""
    return len({(x['when'], x['note'].strip().lower()) for x in notes}) if notes_shape(notes) else 0


def mbti_counted(g, letters):
    """A letter's strength from its ledger (pair release 55): pieces pointing to it less those pointing to the other.
    Never more than the read says."""
    led = [x for x in g.get('ledger') or [] if isinstance(x, dict)]
    other = letters[1] if g.get('letter') == letters[0] else letters[0]
    net = sum(1 for x in led if x.get('pointsTo') == g.get('letter')) - sum(1 for x in led if x.get('pointsTo') == other)
    counted = 'clear' if net >= MBTI_NET['clear'] else 'moderate' if net >= MBTI_NET['moderate'] else 'slight'
    said = g.get('strength') if g.get('strength') in STRENGTHS else 'slight'
    return STRENGTHS[min(STRENGTHS.index(said), STRENGTHS.index(counted))]


def confident(fields):
    """How sure each field is, counted from its evidence here, never the read's own guess (pair release 55, Jared: "if the
    confidence score of the data is low, do not show them at all"). 0.9 clear, 0.7 enough, 0.5 too little: a field under
    SHOW_MIN isn't sent, so it is neither shown nor matched on."""
    out = {}
    for k, c in fields.items():
        c = dict(c)
        if k == 'mbti' and isinstance(c.get('value'), dict):
            c['value'] = {a: {**g, 'strength': mbti_counted(g, MBTI_PAIRS[a])} for a, g in c['value'].items() if a in MBTI_PAIRS and isinstance(g, dict)}
            sure = sum(1 for g in c['value'].values() if g['strength'] != 'slight')
            c['confidence'] = 0.9 if sure == 4 else 0.7 if sure >= MBTI_SURE else 0.5
        elif k == 'motivations':
            ev = c.get('evidence') if isinstance(c.get('evidence'), dict) else {}
            n = [notes_count(ev.get(m)) for m in (c.get('value') or [])[:3]]
            c['confidence'] = 0.9 if n and min(n) >= EVIDENCE_MIN + 2 else 0.7 if n and min(n) >= EVIDENCE_MIN else 0.5
        elif k == 'care':
            g = [x for x in c.get('giving') or [] if isinstance(x, dict) and notes_count(x.get('evidence')) >= EVIDENCE_MIN]
            c['giving'] = g
            c['confidence'] = 0.9 if g else 0.5
        else:
            c['confidence'] = 0.9      # interests are marked by their counts on the website; traits need TRAIT_EVIDENCE each
        out[k] = c
    return {k: c for k, c in out.items() if c['confidence'] >= SHOW_MIN}


def to_send(read, task):
    """What is locked: the five fields with their lines, their character and signature patterns, and the suggested answers, nothing else The MBTI ledger stays here."""
    fields = confident({k: dict(v) for k, v in (read.get('read') or {}).items() if k in READ_FIELDS and v is not None})
    if 'mbti' in fields and isinstance(fields['mbti'].get('value'), dict):
        fields['mbti']['value'] = {k: {x: g[x] for x in ('letter', 'strength', 'reading') if x in g} for k, g in fields['mbti']['value'].items() if isinstance(g, dict)}
    # Each interest named by its list item counts at least what the fixed rules counted (pair release 61): only ever raised.
    counted = (task or {}).get('interestCounts') or {}
    if isinstance((fields.get('interests') or {}).get('value'), list):
        for x in fields['interests']['value']:
            c = counted.get(x.get('item')) if isinstance(x, dict) and isinstance(x.get('word'), str) and isinstance(x.get('item'), str) and x['word'].strip().lower() == x['item'].lower() else None
            if isinstance(c, dict):
                for f in ('posts', 'years', 'others'):
                    if isinstance(c.get(f), int):
                        x[f] = max(c[f], x[f] if isinstance(x.get(f), int) else 0)
    if 'care' in fields:
        fields['care']['giving'] = [{x: g[x] for x in ('language', 'line') if x in g} for g in fields['care']['giving']]
    keep = lambda c: {k: c[k] for k in ('value', 'counts', 'confidence', 'source', 'lines', 'giving') if k in c}
    # A signature pattern goes only with EVIDENCE_MIN separate posts behind it (pair release 62, Jared: "if not high
    # enough confidence for one part, then no need to show that"); its evidence stays here.
    pats = [{'name': ' '.join(x['name'].split()), 'line': ' '.join(x['line'].split())} for x in read.get('patterns') or []
            if isinstance(x, dict) and notes_count(x.get('evidence')) >= EVIDENCE_MIN] if isinstance(read.get('patterns'), list) else []
    return {'kind': 'psyche-pair-read', 'release': RELEASE, 'read': {k: keep(v) for k, v in fields.items()},
            'character': [{'name': x['name'], 'why': ' '.join(x['why'].split())} for x in read.get('character') or []],
            **({'patterns': pats} if pats else {}),
            **({'answers': {k: (v.strip() if isinstance(v, str) else v) for k, v in read['answers'].items() if k in ANSWERS}}
               if isinstance(read.get('answers'), dict) and read['answers'] else {}),
            'summary': (task or {}).get('summary') or {}}


# ---------- the line and the key ----------

def connect(line):
    """The public key for this line, checked against the fingerprint the browser put in it: (code, spki) or an error dict."""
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
    except ValueError:
        spki = b''
    k = checked(spki, fp)
    return k if isinstance(k, dict) else (code, spki, got.get('lists') or {}, got.get('rubric') or '')


def checked(spki, fp):
    """(n, e) for a key their browser made, or an error dict."""
    try:
        n, e = rsa_public(spki)
    except ValueError:
        return {'error': "The website's key couldn't be read. Open your Psyche Pair page again and copy a new line."}
    # The line carries the key's fingerprint from their browser, so a key the browser didn't make is never used.
    if b64e(hashlib.sha256(spki).digest()[:16]) != fp:
        return {'error': "This key isn't the one your browser made, so nothing was sent. Open your Psyche Pair page again and copy a new line."}
    if n.bit_length() < MIN_BITS or e != 65537:
        return {'error': 'That key is too weak to lock your read with, so nothing was sent.'}
    return n, e


# ---------- reading: PsycheAI's own reader, as Psyche Party uses it ----------

def recent_photos(photos, short, must=(), now=None):
    """Pair's photos to describe: wordless or short-caption posts and stories from the last PHOTOS_YEARS years, newest
    first, up to PHOTOS_MOST, leaving out any already in must."""
    since = (now or time.time()) - PHOTOS_YEARS * 365.25 * 86400
    seen, out = {pid for pid, *_ in must}, []
    for ph in sorted(list(photos) + list(short), key=lambda ph: -ph[1].timestamp()):
        if ph[1].timestamp() >= since and ph[0] not in seen:
            seen.add(ph[0])
            out.append((ph[0], ph[1]))
    return out[:PHOTOS_MOST]


def reader():
    """bin/psyche.py, PsycheAI's reader, beside this script. Its party read is what Pair reads: posts, stories, highlights,
    bio, the comments they wrote, the kinds of page they follow and the topics of saves, likes and tags, with photo
    descriptions, never messages, and no PsycheAI account."""
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import psyche
    who = _load(WHO) or {}
    psyche.party_read = lambda: {'name': (who.get('name') or 'them').split(' ')[0]}
    psyche.party_read_due = lambda: True      # the account question skips the messages account list
    # 15 Dec 2026 (Jared's first read in Muse): a party read asks Instagram to describe no photos, to stay near two minutes
    # (psyche.py release 296), so his wordless tennis and trip stories said nothing. Pair reads once, so it keeps PsycheAI's
    # own sliding scale (PHOTO_SCALE: 120 photos when their own words are few, 50, then none).
    # 16 Dec 2026 (Jared's fifth read): with the story archive his own words passed 30,000 characters, the scale gave 0 and
    # only the 12 photos Instagram had described came through (Hong Kong in Sep 2026 was a place with no picture). Pair keeps
    # at least PHOTOS_LEAST: wordless trips and courts are what interests are read from (travel and activity were counted from them until release 36).
    # Then (asked by Jared, 16 Dec 2026: the cost is low and the time small): every photo with no words of their own, or a
    # short caption, from the last PHOTOS_YEARS years, newest first, up to PHOTOS_MOST, after their most liked wordless posts.
    # PsycheAI and Psyche Party keep PHOTO_SCALE.
    psyche.photo_target = lambda own_chars: PHOTOS_MOST
    read_ = psyche.read_photos

    def read_photos(igc, account, photos, target=PHOTOS_MOST, engaged=(), must=(), short=()):
        return read_(igc, account, [], 0, (), list(must) + recent_photos(photos, short, must), ())
    psyche.read_photos = read_photos
    # Party's second helper opens a few undescribed top posts by their image address; Pair has no such helper, so no image
    # address is kept on disk.
    psyche.party_look_save = lambda *a, **k: None
    return psyche


def _section(text, head):
    m = re.search(r'^%s[^\n]*\n(.*?)(?=^## |\Z)' % re.escape(head), text, re.M | re.S)
    return m.group(1) if m else ''


def standouts(psyche, today=None):
    """Their standout moments, numbered, from the last 5 years, or 10 if the last 5 have none: Psyche Party's
    (quiz_standouts: one post, story or highlight item each, never a whole highlight) and posts where only they are tagged."""
    today = today or date.today()
    try:
        with open(psyche.DIGEST, encoding='utf-8') as f:
            digest = f.read()
    except OSError:
        return [], ''
    psyche.QUIZ_STANDOUT_HIGHLIGHTS, psyche.QUIZ_STANDOUT_POSTS = STANDOUT_HIGHLIGHTS, STANDOUT_POSTS
    rows = [r for r in psyche.quiz_standouts() if not PROMO.search(str(r['quote']))]
    if len(rows) < 6:
        seen = {(r['post'], r['quote']) for r in rows}
        rows += [r for r in psyche.quiz_standouts(loose=True) if (r['post'], r['quote']) not in seen and not PROMO.search(str(r['quote']))]
    kinds = {}
    for line in _section(digest, '## Posts and stories').splitlines():
        m = re.match(r'(\d{4}-\d{2}-\d{2})\s*(?:\d{1,2}:\d{2}\s*)?\[([a-z]+)\]\s*(.*)', line.strip())
        if m:
            kinds.setdefault((m.group(1), m.group(3)[:30]), m.group(2))
    got = [{'when': r['post'], 'kind': kinds.get((r['post'], str(r['quote'])[:30]), 'post').replace('highlight', 'highlight item'), 'text': r['quote']} for r in rows]
    for line in _section(digest, '## Tagged by others').splitlines():
        m = re.match(r'- (\d{4}-\d{2}-\d{2}) · only them tagged · (.*)', line.strip())
        if m:
            got.append({'when': m.group(1), 'kind': 'tagged, only them', 'text': m.group(2)})
    for years in (STANDOUT_YEARS, STANDOUT_YEARS_BACK):
        since = '%04d-%02d-%02d' % (today.year - years, today.month, min(today.day, 28))
        kept = [g for g in got if g['when'] >= since]
        if kept:
            break
    kept.sort(key=lambda g: g['when'], reverse=True)
    for i, g in enumerate(kept, 1):
        g['n'] = i
    return [{'n': g['n'], 'when': g['when'][:7], 'kind': g['kind'], 'text': g['text']} for g in kept], since


def places_by_month(digest, today=None):
    """Every place they tagged in the last 3 years, by month, from their own lines (16 Dec 2026: the digest header lists 15 of
    76, so trips were missed). A post they're tagged in is dated when its poster posted it, often weeks after the trip."""
    today = today or date.today()
    since = '%04d-01' % (today.year - 2)
    out = []
    for m in re.finditer(r'^(\d{4}-\d{2})-\d{2}[^\n]*?\(place: ([^)]{1,80})\)', _section(digest, '## Posts and stories'), re.M):
        row = {'when': m.group(1), 'place': m.group(2).strip()}
        if m.group(1) >= since and row not in out:
            out.append(row)
    return sorted(out, key=lambda r: r['when'])


def _part(digest, head):
    """The lines under one heading of the digest, up to the next heading of any level."""
    out, on = [], False
    for ln in digest.split('\n'):
        if ln.startswith('#'):
            on = ln.lstrip('# ').startswith(head)
            continue
        if on:
            out.append(ln)
    return out


def interest_counts(digest, today=None):
    """How many of their own posts and stories from the last 3 years name each interest in their own words, in how many
    of those years, and how many of what they save and like are about it (pair release 61, Jared: in his run of 19 Dec
    2026 Muse counted with a script of its own, swollen by Instagram's photo descriptions). Fixed rules, the website's
    words (INTEREST_WORDS): a word or phrase, whole, an s or es after it allowed; photo descriptions, places, handles and
    names left out; the same words on the same day once. What they save and like: the lines shown, or the hashtags
    counted, whichever is more."""
    today = today or date.today()
    since = '%04d-01' % (today.year - 2)
    pats = {k: re.compile(r'(?<![a-z0-9])(?:%s)(?:e?s)?(?![a-z0-9])' % '|'.join(re.escape(w) for w in sorted(v, key=len, reverse=True)))
            for k, v in INTEREST_WORDS.items() if v}
    own, seen = {}, set()
    for ln in _part(digest, 'Posts and stories'):
        m = re.match(r'^(\d{4})-(\d{2})-(\d{2})[^\[]*\[[a-z ]+\]\s*(.*)$', ln)
        if not m or '%s-%s' % (m.group(1), m.group(2)) < since:
            continue
        text = re.sub(r'\s*\(photo:.*$', '', m.group(4))
        text = re.sub(r'\(place: [^)]*\)|\[(handle|name|you)\]', ' ', text).lower().strip()
        key = (m.group(1) + m.group(2) + m.group(3), text)
        if not text or key in seen:
            continue
        seen.add(key)
        for k, p in pats.items():
            if p.search(text):
                o = own.setdefault(k, {'posts': 0, 'years': set()})
                o['posts'] += 1
                o['years'].add(m.group(1))
    others = {}
    for head in ('What they save', 'What they like'):
        lines, tags = _part(digest, head), {}
        for ln in lines:
            if ln.startswith('hashtags:'):
                for t, n in re.findall(r'#(\w+) (\d+)', ln):
                    for k, v in INTEREST_WORDS.items():
                        if any(t.lower().startswith(w.replace(' ', '').replace('-', '')) for w in v):
                            tags[k] = tags.get(k, 0) + int(n)
        shown = {}
        for ln in lines:
            if ln.startswith('- '):
                for k, p in pats.items():
                    if p.search(ln[2:].lower()):
                        shown[k] = shown.get(k, 0) + 1
        for k in set(tags) | set(shown):
            others[k] = others.get(k, 0) + max(tags.get(k, 0), shown.get(k, 0))
    got = {}
    for k in INTEREST_ITEMS:
        o = own.get(k)
        if o or others.get(k):
            got[k] = {'posts': o['posts'] if o else 0, 'years': len(o['years']) if o else 0, 'others': others.get(k, 0)}
    return got


def digest_lines(digest, today=None):
    """Where each part of the digest starts, and where the last 3 years begin in their posts and stories, by line (pair
    release 60: Jared's run of 19 Dec 2026 spent a step finding where 2024 began in a 641-line digest)."""
    today = today or date.today()
    since = '%04d-01' % (today.year - 2)
    got, posts = {}, False
    for i, ln in enumerate(digest.split('\n'), 1):
        if ln.startswith('## ') or ln.startswith('### '):
            got[ln.lstrip('# ').split(' (')[0].strip()] = i
            posts = ln.startswith('## Posts and stories')
        elif posts and 'lastThreeYears' not in got and re.match(r'^\d{4}-\d{2}', ln) and ln[:7] >= since:
            got['lastThreeYears'] = i
    return got


def start(line, account=None):
    if line:
        k = connect(line)
        if isinstance(k, dict):
            return out(k)
        code, spki, lists, rubric = k
        m = LINK.search(line)
        use_lists(lists)
        global RUBRIC
        RUBRIC = rubric
        _keep(LINK_FILE, {'code': code, 'publicKey': b64e(spki), 'fp': m.group(3), 'lists': lists_now(), 'rubric': rubric, 'photos': bool(m.group(4))})
    elif not _load(LINK_FILE):
        return out({'error': "There's no Psyche Pair line here yet. Copy the line from your Psyche Pair page on the website."})
    psyche = reader()
    try:
        choice = psyche.account_choice()
    except Exception as err:
        return out({'error': "Your Instagram accounts couldn't be read here (%s)." % type(err).__name__})
    buttons = choice.get('buttons') or []
    if not buttons:
        return out({'error': 'No personal Instagram account is connected to Muse, so there is nothing to read yet.'})
    label = re.sub(r'\s*\((Recommended|last time)\)\s*$', '', account or '').strip()
    pick = next((b for b in buttons if re.sub(r'\s*\((Recommended|last time)\)\s*$', '', b['label']) == label), None) if label else None
    if not pick and len(buttons) == 1:
        pick = buttons[0]
    if not pick:
        return out({'question': 'Which Instagram should I read for Psyche Pair?', 'buttons': [b['label'] for b in buttons]})
    _keep(WHO, {'name': pick.get('name') or '', 'handle': pick['label'].split(' ')[0]})
    psyche = reader()
    got = psyche.collect(pick['account_id'], me=pick.get('name') or None, with_messages=False)
    # What was read, kept beside the digest as psyche.py's own collect command keeps it (counts, notes and their offset from
    # UTC, no ID or cursor), so `python3 bin/psyche.py last-collect` shows it here too and dates are on their own clock.
    if got.get('read'):
        psyche.write_private([psyche.LAST_COLLECT], dict({'at': psyche.local_now().strftime('%Y-%m-%d %H:%M'), 'account': psyche.account_tag(pick['account_id']), 'messages': False},
                                                         **({'utcOffset': psyche.SEEN_OFFSET[0]} if psyche.SEEN_OFFSET[0] is not None else {}),
                                                         **{k: got[k] for k in ('ok', 'read', 'notes', 'stopped', 'problems', 'characters') if k in got}))
    if not got.get('ok'):
        return out({'error': got.get('stopped') or "Your Instagram couldn't be read just now, so nothing was read.", 'problems': got.get('problems') or []})
    # 15 Dec 2026 (Jared's first read in Muse took 19 seconds: 239 highlight stories, none of his 645 archived, 76 of 86
    # saves): when Instagram says too many requests, the reader stops every call and still answers ok, with stopped. A read
    # missing part of their Instagram would become their profile, so nothing goes on from it.
    if got.get('stopped'):
        return out({'error': 'Instagram asked to slow down partway through your read, so it would be missing parts of your Instagram. Nothing was sent. In an hour or so, paste your Psyche Pair line here again.',
                    'read': got.get('read') or {}})
    with open(psyche.DIGEST, encoding='utf-8') as f:
        digest = f.read()
    today = psyche.local_now().date()
    moments, since = standouts(psyche, today)
    r = got.get('read') or {}
    # 15 Dec 2026 (Jared's first read in Muse: 239 stories, his highlights, and none of the 645 in his archive): how many
    # archived stories came back, and the reader's own notes on what it couldn't read, so a short read says why.
    arch = re.search(r'(\d+) archived stories', digest)
    arch_p = re.search(r'(\d+) archived posts', digest)
    summary = {'posts': r.get('posts', 0), 'stories': r.get('stories', 0), 'archived stories': int(arch.group(1)) if arch else None,
               'archived posts': int(arch_p.group(1)) if arch_p else 0, 'span': got.get('span')}
    notes = [str(n)[:200] for n in (got.get('notes') or [])][:8]
    # Pair release 60 (Jared's run, 19 Dec 2026: "Posts couldn't be read: none on the account" though 20 archived posts were
    # read): nothing on the profile is no gap when the archive came back.
    if summary['archived posts']:
        notes = [n for n in notes if not re.match(r'^posts: none on the account', n)]
    _keep(TASK, {'about': 'Their Instagram, read for Psyche Pair: digest/digest.md holds it; these are their standout moments, for the lines about them, and the Psyche report\'s MBTI rubric.',
                 'today': today.isoformat(), 'standoutsSince': since,
                 'standouts': moments, 'places': places_by_month(digest, today), 'summary': summary,
                 'digestLines': digest_lines(digest, today), 'interestCounts': interest_counts(digest, today),
                 'lists': lists_now(), 'mbtiRubric': RUBRIC})
    # Their line asked for their photos too (they said Pick my photos): the photo pass starts now, on its own, while the read
    # is written, and `photos` collects its result (pair release 60: it took 2½ minutes after the read in Jared's run).
    if (_load(LINK_FILE) or {}).get('photos'):
        photos_early()
    return out(dict({'ok': True, 'read': summary, 'standouts': len(moments)}, **({'notes': notes} if notes else {})))


def send(arg=None):
    link = _load(LINK_FILE)
    if not link:
        return out({'error': "There's no Psyche Pair line here yet. Copy the line from your Psyche Pair page on the website."})
    read = _load(arg[1:] if arg and arg.startswith('@') else (arg or READ))
    if read is None:
        return out({'error': "The read couldn't be opened as JSON, so nothing was sent."})
    task = _load(TASK) or {}
    found = problems(read, _load(WHO))
    if found:
        return out({'error': 'Nothing was sent yet.', 'problems': found})
    try:
        spki = b64d(link['publicKey'])
    except (KeyError, ValueError):
        spki = b''
    k = checked(spki, link.get('fp'))
    if isinstance(k, dict):
        return out(k)
    n, e = k
    blocks = lock(n, e, json.dumps(to_send(read, task), ensure_ascii=False, separators=(',', ':')).encode())
    got = post('/pair/web/sealed', {'code': link['code'], 'blocks': blocks})
    if got.get('error'):
        return out({'error': got['error']})
    # Sent. The digest and the read stay in their own folder until their next read replaces them (asked by Jared, 15 Dec
    # 2026: "no need to delete straight away"), so they can look at what the read came from. The line's code and key stay
    # until photos are sent or the next read (16 Dec 2026, asked by Jared: Muse picks photos only after they tap).
    said = 'Done. Your read is on your Psyche Pair page, locked so only your browser can open it. Nothing is shared until you choose.'
    # Their line asked for their photos too: they already said Pick my photos, so there is nothing to ask.
    if link.get('photos'):
        return out({'ok': True, 'sent': len(blocks), 'say': said, 'photosAsked': True})
    return out({'ok': True, 'sent': len(blocks), 'say': said, 'question': PHOTOS_ASK, 'buttons': PHOTOS_BUTTONS})


# ---------- photos, only after they tap Pick my photos (16 Dec 2026, asked by Jared) ----------
PHOTOS_ASK = ("Want me to pick photos of you for your profile? Only if you tap Pick my photos, I look through your own posts and stories "
              "from the last 6 years, find you in them by your face, here in Muse, and add 6 where you're the main person to your "
              "Psyche Pair profile, locked so only your browser can open them. You remove any you don't want.")
PHOTOS_BUTTONS = ['Pick my photos', 'Not now']


def _photos():
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import photos
    return photos


PHOTOS_FOUND = os.path.join(WORK, 'photos-found.json')    # the early photo pass's result, until `photos` collects it
PHOTOS_RUN = os.path.join(WORK, 'photos-run.json')        # its process number, while it runs
PHOTOS_WAIT = 100                                         # seconds `photos` waits for it, inside one command's time


def photos_early():
    for f in (PHOTOS_FOUND, PHOTOS_RUN):
        try:
            os.remove(f)
        except OSError:
            pass
    try:
        import subprocess
        p = subprocess.Popen([sys.executable, os.path.abspath(__file__), 'photos-early'], cwd=HERE, start_new_session=True,
                             stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        _keep(PHOTOS_RUN, {'pid': p.pid})
    except Exception:
        pass      # `photos` then runs the pass itself


def _alive(pid):
    try:
        os.kill(pid, 0)
    except OSError:
        return False
    try:      # a finished child not yet collected still answers: read its state
        with open('/proc/%d/stat' % pid) as f:
            return f.read().split(')')[-1].split()[0] != 'Z'
    except OSError:
        return True


def photos_found():
    """The early pass's result: waits for it while it runs, None when there is none."""
    run = _load(PHOTOS_RUN)
    end = time.time() + PHOTOS_WAIT
    while run and not os.path.exists(PHOTOS_FOUND) and _alive(int(run.get('pid') or 0)) and time.time() < end:
        time.sleep(2)
    got = _load(PHOTOS_FOUND) if os.path.exists(PHOTOS_FOUND) else None
    if got is None and run and _alive(int(run.get('pid') or 0)):
        return {'error': 'Still looking through your photos.', 'running': True}
    for f in (PHOTOS_FOUND, PHOTOS_RUN):
        try:
            os.remove(f)
        except OSError:
            pass
    return got


def photos_pick(early=False):
    if not early:
        got = photos_found()
        if got is not None:
            return out(got)
    link, who = _load(LINK_FILE), _load(WHO) or {}
    if not link or not who.get('handle'):
        return out({'error': "There's no Psyche Pair line here now. Open your Psyche Pair page for a new line to read again, or add photos there."})
    psyche = reader()
    try:
        buttons = psyche.account_choice().get('buttons') or []
    except Exception as err:
        return out({'error': "Your Instagram accounts couldn't be read here (%s)." % type(err).__name__})
    pick = next((b for b in buttons if b['label'].split(' ')[0] == who['handle']), None)
    if not pick:
        return out({'error': "The Instagram account that was read isn't connected to Muse now, so no photos were picked."})
    got = _photos().pick(psyche, pick['account_id'], who['handle'].lstrip('@'))
    if early:
        _keep(PHOTOS_FOUND, got)
        return 0
    return out(got)


def photos_send(arg=None):
    link = _load(LINK_FILE)
    if not link:
        return out({'error': "There's no Psyche Pair line here now, so nothing was sent. You can add photos on your Psyche Pair page."})
    try:
        spki = b64d(link['publicKey'])
    except (KeyError, ValueError):
        spki = b''
    k = checked(spki, link.get('fp'))
    if isinstance(k, dict):
        return out(k)
    n, e = k
    ph = _photos()
    if arg and arg.startswith('@'):
        ph.PICKS = os.path.join(HERE, arg[1:]) if not os.path.isabs(arg[1:]) else arg[1:]
    got = ph.send(link['code'], lambda b: oaep_encrypt(n, e, b), post)
    if got.get('ok'):      # sent: the line's code and key go
        for f in (LINK_FILE, WHO):
            try:
                os.remove(f)
            except OSError:
                pass
    return out(got)


def main(argv):
    cmd, rest = (argv[0] if argv else ''), argv[1:]
    if cmd == 'start':
        account = rest[rest.index('--account') + 1] if '--account' in rest and rest.index('--account') + 1 < len(rest) else None
        words = [a for i, a in enumerate(rest) if a != '--account' and (i == 0 or rest[i - 1] != '--account')]
        return start(' '.join(words), account)
    if cmd == 'send':
        return send(rest[0] if rest else None)
    if cmd == 'photos':
        return photos_pick()
    if cmd == 'photos-early':      # started by `start` when their line asked for their photos too
        return photos_pick(early=True)
    if cmd == 'photos-send':
        return photos_send(rest[0] if rest else None)
    if cmd == 'version':
        return out({'release': RELEASE})
    return out({'error': 'Commands: start "<your line>" [--account "<account>"], send, photos, photos-send, version.'})


use_lists((_load(LINK_FILE) or {}).get('lists'))
RUBRIC = (_load(LINK_FILE) or {}).get('rubric') or ''

if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
