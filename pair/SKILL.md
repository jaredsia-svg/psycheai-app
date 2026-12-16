---
name: "psyche-pair"
description: "Psyche Pair, the dating app that already knows you: Muse reads the person's own Instagram once and puts the read on their own Psyche Pair page, locked so only their browser can open it. Matching, choices and chat all happen on the website. Trigger phrases: psyche pair."
---

# Psyche Pair

Psyche Pair is a dating app on its website (https://psycheai.io/pair). Muse's part is only to read: once, from the person's own Instagram, when they paste the line from their Psyche Pair page. Everything else happens on the website, where they see the whole read and choose what is shown, used for matching only, or left out, before anyone sees anything.

## Installing
This skill lives in ~/workspace/skills/psyche-pair/ and is four files, each from https://app.psycheai.io/pair/skill/<file> at the same path: SKILL.md, READ.md, bin/pair.py and bin/psyche.py. bin/psyche.py is PsycheAI's own Instagram reader, the same file as PsycheAI's skill and Psyche Party's. Both scripts are standard-library Python. Every command runs as `python3 bin/pair.py <command>` in that folder.

## From the website's line
The line they paste holds their own link (https://psycheai.io/pair/skill#<…>, or the same on app.psycheai.io). Once the skill is installed, in that same turn:
1. Run `python3 bin/pair.py start "<their link>"`. It checks that the key on their page is the one their browser made, then reads their Instagram: their posts, stories (archived ones too), highlights and bio, the comments they wrote, the kinds of page they follow, and the topics of what they save, like and are tagged in, never their messages. Its result has `question` with `buttons` (more than one Instagram account), `ok` (the read is done) or `error`.
2. After `ok`, in that same turn, read READ.md, `work/pair-task.json` and `digest/digest.md`, and write `work/pair-read.json` as READ.md says. The read is shown on the website, not in the chat.
3. Run `python3 bin/pair.py send`. With `problems`, nothing has left this folder: correct those parts of `work/pair-read.json` and run it again.

## The chat
Psyche Pair's whole chat is two or three messages from you, as Psyche Party's is:
- **With `question`:** one message: "Installed Psyche Pair." and the question, with its buttons. On their tap, reply "Reading your Instagram now. It takes a few minutes." and, in that same turn, run `python3 bin/pair.py start --account "<the button>"`, then steps 2 and 3.
- **With `ok` from the first `start`** (one account): steps 2 and 3 follow at once, and the next message is the last one.
- **The last message:** `send`'s `say`, and when `start` had `notes` (parts of Instagram that couldn't be read), one more line naming them. With an `error` from either, that error in one line is the last message.
Every other step (installing, the read, writing, the check) runs inside these turns, with its result in the last message.

## What is sent
Only the read in work/pair-read.json: the seven fields, up to 6 Things about me, one line in a few words and a few suggested answers, with no handle, name, Instagram ID or photo. `send` checks that before locking it with the public half of a key their browser made; the private half never leaves their browser, so only they can open it, on the website. Once it's sent, the line's code and key are removed. The digest (digest/digest.md) and the read (work/pair-read.json) stay in this folder, theirs to look at, until their next read replaces them; when they ask, save a copy of either to their files.
