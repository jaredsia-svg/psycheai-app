// Pin PsycheAI's guides into the signed skill (README "The guide is signed").
//
//   node tools/pin-guide.mjs            # reads ../psycheai, or PSYCHEAI_REPO
//
// Writes skill/guide.json: the read guide (spec, MBTI rubric, schema), the
// Deep Psyche's added plan, and the Sync guide (spec, brief, schema), exactly
// as psycheai.io's lib/museimport.js guide() serves them. The skill uses this
// copy, signed with the rest, never the one a server sends, so a server
// someone got into can't change what Muse is asked to write. Run it after a
// guide changes on psycheai.io, then node tools/sign-skill.mjs.
const { createRequire } = await import('node:module');
const require = createRequire(import.meta.url);
const fs = require('node:fs');
const path = require('node:path');

const here = path.dirname(new URL(import.meta.url).pathname);
const repo = path.resolve(process.env.PSYCHEAI_REPO || path.join(here, '..', '..', 'psycheai'));
const museimport = require(path.join(repo, 'lib', 'museimport.js'));
const read = museimport.guide('read');
const deep = museimport.guide('read', 'deep');
const sync = museimport.guide('sync');
if (!deep.spec.startsWith(read.spec)) throw new Error('The deep guide no longer extends the read guide');
const musepdf = require(path.join(repo, 'lib', 'musepdf.js'));
// Release 272 (README "A shorter report, for Muse"): Muse's report is written by helpers against the clock, so its copy of
// the format asks for less where less reads as well: three pieces of evidence at most, "who suits you" as one paragraph
// (release 274), one other work strength and two kinds of draining work, and a regret of two
// short paragraphs. psycheai.io's own reads keep the full format: only the pinned copy changes.
const trimmed = (() => {
  const schema = JSON.parse(JSON.stringify(read.schema));
  const P = schema.properties, D = schema.$defs;
  const say = (node, from, to) => { if (!node.description.includes(from)) throw new Error('trim: "' + from + '" is gone from ' + node.description.slice(0, 60)); node.description = node.description.replace(from, to); };
  const most = (node, n) => { node.maxItems = n; if (node.minItems > n) node.minItems = n; };
  say(P.patterns.items.properties.evidence, 'Two to four moments', 'Two or three moments'); most(P.patterns.items.properties.evidence, 3);
  say(P.mbti.properties.letters.items.properties.evidence, 'Three or four of', 'Three of'); most(P.mbti.properties.letters.items.properties.evidence, 3);
  say(P.attachment.properties.derivedFrom, 'Two to four specific signals', 'Two or three specific signals'); most(P.attachment.properties.derivedFrom, 3);
  say(P.careerAssessment.properties.edge.properties.evidence, 'Two to four specific things', 'Two or three specific things'); most(P.careerAssessment.properties.edge.properties.evidence, 3);
  // Release 274 (README "Every wellbeing area alike; who suits you in a paragraph"): every area, steady or not, the same:
  // two or three sentences and two or three pieces of evidence.
  say(D.wellnessDimension.properties.evidence, 'Two to four specific things', 'Two or three specific things'); most(D.wellnessDimension.properties.evidence, 3);
  say(P.wellness.properties.overall, 'Two or three sentences drawing', 'Two sentences drawing');
  // Release 274: "Who suits you" is one short paragraph; the needs and warnings lists go from Muse's report.
  if (!P.idealPartner.properties.needs || !P.idealPartner.properties.carefulOf) throw new Error('trim: idealPartner.needs or carefulOf is gone');
  delete P.idealPartner.properties.needs; delete P.idealPartner.properties.carefulOf;
  P.idealPartner.required = ['summary'];
  P.idealPartner.properties.summary.description = 'A short paragraph, three or four sentences, on what kind of partner truly suits this person: what they need in one, and the kind of partner or dynamic that would predictably go wrong for them, argued from their attachment style, love languages and relationship strengths and weaknesses. Specific to them, direct enough to be useful on its own; no lists.';
  say(P.career.properties.strengths, 'One or two work strengths', 'One work strength'); most(P.career.properties.strengths, 1);
  say(P.careerAssessment.properties.fit.properties.draining, 'Two or three kinds of work', 'Two kinds of work'); most(P.careerAssessment.properties.fit.properties.draining, 2);
  say(P.regret, 'Two or three short paragraphs', 'Two short paragraphs');
  // Release 275, agreed with Jared: the card keeps only its headline. Muse's card is drawn from the rest of the read and
  // shows none of its other lines (career, relationship, conflict, energy, rhythm); psycheai.io's card still does.
  for (const k of Object.keys(P.card.properties)) if (k !== 'headline') delete P.card.properties[k];
  if (!P.card.properties.headline) throw new Error('trim: card.headline is gone');
  P.card.required = ['headline'];
  // Release 275, agreed with Jared: one early sign per area to develop, not two (growth, the last part, writes less).
  say(P.development.properties.develop.items.properties.earlySigns, 'Two observable behaviours', 'One observable behaviour'); most(P.development.properties.develop.items.properties.earlySigns, 1);
  let spec = read.spec;
  for (const [from, to] of [
    ['`needs`: three to five requirements that follow from their attachment, love languages and relationship strengths and weaknesses, each with its evidence, not pleasant adjectives. `carefulOf`: two to four partner types or dynamics that would predictably go wrong for this person, and what that would look like, not universal red flags. The test: if a line would fit a stranger with a different attachment style, it has not used the read. `summary`: the honest verdict in two or three sentences, not a recap.',
     '`summary`: one short paragraph, three or four sentences: what they need in a partner, from their attachment, love languages and relationship strengths and weaknesses, and the kind of partner or dynamic that would predictably go wrong for them, not universal red flags. The test: if a sentence would fit a stranger with a different attachment style, it has not used the read.'],
    // Release 273 (README "Four helpers, nothing waiting"): five places for a moment, agreed with Jared (four writers can't see each other's).
    ['at most three times in the whole read', 'at most five times in the whole read'], ['**A moment cited three times at most**', '**A moment cited five times at most**'],
    ['two or three short paragraphs, kind and candid', 'two short paragraphs, kind and candid'],
    ['`earlySigns`, two behaviours someone could notice early', '`earlySigns`, one behaviour someone could notice early']]) {
    if (!spec.includes(from)) throw new Error('trim: "' + from + '" is gone from the read spec');
    spec = spec.replace(from, to);
  }
  return { spec, rubric: read.rubric, schema };
})();
const pinned = {
  read: trimmed,
  deepSpec: deep.spec.slice(read.spec.length),
  sync: { spec: sync.spec, brief: sync.brief, schema: sync.schema },
  // The quiz's guide is this repo's own (lib/quizguide.js, README "The quiz"): psycheai.io has no quiz.
  quiz: require(path.join(here, '..', 'lib', 'quizguide.js')),
  // The report's fixed wording (motivator names, labels, icons), so the skill lays out the report
  // itself and the read never leaves Muse (README "The report stays in Muse").
  labels: musepdf.labels(),
};
fs.writeFileSync(path.join(here, '..', 'skill', 'guide.json'), JSON.stringify(pinned, null, 1) + '\n');

// What psycheai.io makes of two sample reads (the report's layout, and the card summary this
// server keeps), for the selftest to hold the skill's own layout to: the site's docs/sample.json
// and its mock read, with the mock's evidence dated as a Muse read's must be.
const psyche = require(path.join(here, '..', 'lib', 'psyche.js'));
const dated = a => { const d = JSON.parse(JSON.stringify(a)); const fix = l => Array.isArray(l) ? l.map((x, i) => typeof x === 'string' ? 'Your May 2025 story, moment ' + (i + 1) : x) : l;
  (d.patterns || []).forEach(p => { p.evidence = fix(p.evidence); }); ((d.mbti || {}).letters || []).forEach(l => { l.evidence = fix(l.evidence); });
  Object.values(d.wellness || {}).forEach(v => { if (v && Array.isArray(v.evidence)) v.evidence = fix(v.evidence); }); if (d.attachment) d.attachment.derivedFrom = fix(d.attachment.derivedFrom); return d; };
const samples = [['Emily Carter', dated(JSON.parse(fs.readFileSync(path.join(repo, 'docs', 'sample.json'), 'utf8')))],
  ['Mei Tan', dated((await require(path.join(repo, 'lib', 'mock.js')).analyseMerged({})).data)]];
const fixture = samples.map(([name, answer]) => {
  const b = museimport.bundleFrom(answer);
  if (!b.ok) throw new Error(name + "'s sample no longer imports: " + JSON.stringify(b.problems).slice(0, 300));
  return { name, answer, full: musepdf.fullView(b.bundle.data, name, b.answer), card: psyche.summarize(answer, name) };
});
fs.mkdirSync(path.join(here, 'fixtures'), { recursive: true });
fs.writeFileSync(path.join(here, 'fixtures', 'report-view.json'), JSON.stringify(fixture, null, 1) + '\n');
console.log('Pinned the guides from', repo, '(' + JSON.stringify(pinned).length + ' characters)');
