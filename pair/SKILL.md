---
name: "psyche-pair"
description: "Psyche Pair, the dating app that already knows you. This test release sends a sample read from Muse to the person's own Psyche Pair page, locked so only their browser can open it. Trigger phrases: psyche pair."
---

# Psyche Pair (test release)

Psyche Pair is a dating app on its website (https://app.psycheai.io). Muse's part is only to read; everything else happens on the website. This test release reads nothing yet: it sends a made-up sample read, so the website can check that the lock works end to end.

## Installing
This skill lives in ~/workspace/skills/psyche-pair/ and is two files, each from https://app.psycheai.io/pair/skill/<file> at the same path: SKILL.md and bin/pair.py (standard-library Python). Every command runs as `python3 bin/pair.py <command>` in that folder.

## From the website's line
The Psyche Pair website gives each person their own line to paste here, with their link (https://psycheai.io/pair/skill#<…>, or the same on app.psycheai.io). Once the skill is installed, in that same turn:
1. Run `python3 bin/pair.py start "<their link>"`. It connects to their own page on the website and checks that the key it gets is the one their browser made. If its result has an error, reply with that error and stop.
2. Run `python3 bin/pair.py send`. Because they pasted their own line from the website, it locks the sample read with their browser's key and puts it on their page.
3. Reply with its say, in one line.

## What is sent
The sample read only: made-up values, with no handle, name, Instagram ID or photo. It is locked with the public half of a key their browser made; the private half never leaves their browser, so only they can open it, on the website, where they see everything before anything is shared with anyone.
