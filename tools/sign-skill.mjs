// Sign the skill's release (README "Signed skill updates").
//
//   PSYCHE_SKILL_SIGNING_KEY=<base64 PKCS#8 Ed25519 private key> node tools/sign-skill.mjs
//
// Writes skill/SIGNATURE.json: the version, each served file's SHA-256 and an
// Ed25519 signature over them, for the files exactly as production serves them
// (its addresses are set here, so the hashes don't depend on where this runs).
// The private key lives only in the signer's own secrets, never in this repo or
// on the server: a server someone got into can't sign an update. Run it after
// any change to SKILL.md (lib/skill.js, lib/instructions.js) or bin/psyche.py;
// npm test fails while the signature is stale.
process.env.PSYCHE_BASE_URL = 'https://app.psycheai.io';
process.env.PSYCHEAI_URL = 'https://psycheai.io';
const { createRequire } = await import('node:module');
const require = createRequire(import.meta.url);
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const skill = require('../lib/skill.js');
const party = require('../lib/partyskill.js');

const raw = process.env.PSYCHE_SKILL_SIGNING_KEY || (process.env.PSYCHE_SKILL_SIGNING_KEY_FILE && fs.readFileSync(process.env.PSYCHE_SKILL_SIGNING_KEY_FILE, 'utf8'));
if (!raw) {
  console.error('No signing key: set PSYCHE_SKILL_SIGNING_KEY (or PSYCHE_SKILL_SIGNING_KEY_FILE).');
  process.exit(1);
}
const key = crypto.createPrivateKey({ key: Buffer.from(raw.trim(), 'base64'), format: 'der', type: 'pkcs8' });
const out = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'skill', 'SIGNATURE.json');
let before = {};
try { before = JSON.parse(fs.readFileSync(out, 'utf8')); } catch (err) { /* the first */ }
// Psyche Party's own skill (README "Psyche Party's own skill"): its SKILL.md with PsycheAI's script and guide, signed
// beside PsycheAI's with the same key, under its own first line. A change to either gets the next release.
const partyOut = path.join(path.dirname(out), 'PARTY-SIGNATURE.json');
let partyBefore = {};
try { partyBefore = JSON.parse(fs.readFileSync(partyOut, 'utf8')); } catch (err) { /* the first */ }
// A changed release gets the next number, written into bin/psyche.py before it's hashed,
// so installed copies can refuse anything older (README "Releases are numbered").
if (skill.version() !== before.version || party.version() !== partyBefore.version) {
  const script = path.join(path.dirname(out), 'bin', 'psyche.py');
  const next = Math.max(Number(before.release) || 0, skill.release()) + 1;
  fs.writeFileSync(script, fs.readFileSync(script, 'utf8').replace(/^RELEASE = \d+$/m, 'RELEASE = ' + next));
}
const version = skill.version();
const hashes = skill.hashes();
const release = skill.release();
const signature = crypto.sign(null, Buffer.from(skill.signedText(version, hashes)), key).toString('base64url');
const signature2 = crypto.sign(null, Buffer.from(skill.signedText(version, hashes, release)), key).toString('base64url');
fs.writeFileSync(out, JSON.stringify({ version, release, hashes, signature, signature2 }, null, 2) + '\n');
// The public list of releases (README "Check it yourself"): each release's SHA-256 per file, on GitHub, where
// anyone can compare an installed copy with \`sha256sum\` without trusting app.psycheai.io or this script.
const pub = Buffer.from(crypto.createPublicKey(key).export({ format: 'der', type: 'spki' })).subarray(-32).toString('hex');
const listPath = path.join(path.dirname(out), 'RELEASES.md');
let rows = [];
try { rows = fs.readFileSync(listPath, 'utf8').split('\n').filter(l => /^\| \d+ \|/.test(l)); } catch (err) { /* the first */ }
const row = '| ' + release + ' | ' + new Date().toISOString().slice(0, 10) + ' | ' + ['SKILL.md', 'bin/psyche.py', 'guide.json'].map(f => '`' + hashes[f] + '`').join(' | ') + ' |';
rows = [row].concat(rows.filter(l => !l.startsWith('| ' + release + ' |')));
fs.writeFileSync(listPath, `# PsycheAI skill releases

Every release of the PsycheAI skill for Muse, newest first, with the SHA-256 of each of its three files.
An installed copy lives in \`~/workspace/skills/psycheai/\`. To check yours, ask Muse:

> Run sha256sum on SKILL.md, bin/psyche.py and guide.json in ~/workspace/skills/psycheai, and compare them with github.com/jaredsia-svg/psycheai-app/blob/main/skill/RELEASES.md

All three must match one row. \`sha256sum\` is part of the system, not PsycheAI's code, and this list is on
GitHub, not on app.psycheai.io, so the check holds even if PsycheAI's server were in someone else's hands.
The release number is in bin/psyche.py (\`RELEASE = …\`).

Releases are signed with Ed25519. The public key, built into bin/psyche.py as \`SKILL_PUBLIC_KEY\`, is:

\`${pub}\`

| Release | Date | SKILL.md | bin/psyche.py | guide.json |
|---|---|---|---|---|
${rows.join('\n')}
`);
const pv = party.version(), ph = party.hashes();
fs.writeFileSync(partyOut, JSON.stringify({ version: pv, release, hashes: ph, signature2: crypto.sign(null, Buffer.from(party.signedText(pv, ph, release)), key).toString('base64url') }, null, 2) + '\n');
const partyList = path.join(path.dirname(out), 'PARTY-RELEASES.md');
let prow = [];
try { prow = fs.readFileSync(partyList, 'utf8').split('\n').filter(l => /^\| \d+ \|/.test(l)); } catch (err) { /* the first */ }
prow = ['| ' + release + ' | ' + new Date().toISOString().slice(0, 10) + ' | ' + party.FILES.map(f => '`' + ph[f] + '`').join(' | ') + ' |'].concat(prow.filter(l => !l.startsWith('| ' + release + ' |')));
fs.writeFileSync(partyList, `# Psyche Party skill releases

Every release of the Psyche Party skill for Muse, newest first, with the SHA-256 of each of its three files.
An installed copy lives in \`~/workspace/skills/psyche-party/\`. Its bin/psyche.py and guide.json are PsycheAI's own
(RELEASES.md), the same bytes; its SKILL.md is its own. To check yours, ask Muse:

> Run sha256sum on SKILL.md, bin/psyche.py and guide.json in ~/workspace/skills/psyche-party, and compare them with github.com/jaredsia-svg/psycheai-app/blob/main/skill/PARTY-RELEASES.md

All three must match one row. Signed with the same Ed25519 key as PsycheAI's skill:

\`${pub}\`

| Release | Date | SKILL.md | bin/psyche.py | guide.json |
|---|---|---|---|---|
${prow.join('\n')}
`);
console.log('Signed skill', version, 'release', release, Object.keys(hashes).join(', '), '· Psyche Party', pv);
