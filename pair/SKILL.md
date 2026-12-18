---
name: "psyche-pair"
description: "Psyche Pair, the dating app that already knows you: Muse reads the person's own Instagram once and puts the read on their own Psyche Pair page, locked so only their browser can open it. Matching, choices and chat all happen on the website. Trigger phrases: psyche pair."
---

# Psyche Pair

Psyche Pair is a dating app on its website (https://psycheai.io/pair). Muse's part is only to read: once, from the person's own Instagram, when they paste the line from their Psyche Pair page. Everything else happens on the website, where they see the whole read and choose what is shown, used for matching only, or left out, before anyone sees anything.

## Installing
This skill lives in ~/workspace/skills/psyche-pair/ and is five files, each from https://app.psycheai.io/pair/skill/<file> at the same path: SKILL.md, READ.md, bin/pair.py, bin/psyche.py and bin/photos.py. bin/psyche.py is PsycheAI's own Instagram reader, the same file as PsycheAI's skill and Psyche Party's. pair.py and psyche.py are standard-library Python; bin/photos.py runs only after they tap or write Pick my photos, and installs OpenCV, NumPy and cryptography into work/pylibs the first time. Every command runs as `python3 bin/pair.py <command>` in that folder.

## From the website's line
The line they paste holds their own link (https://psycheai.io/pair/skill#<…>, or the same on app.psycheai.io). Once the skill is installed, in that same turn:
1. Run `python3 bin/pair.py start "<their link>"`. It checks that the key on their page is the one their browser made, then reads their Instagram: their posts, stories (archived ones too), highlights and bio, the comments they wrote, the kinds of page they follow, and the topics of what they save, like and are tagged in, never their messages. Its result has `question` with `buttons` (more than one Instagram account), `ok` (the read is done) or `error`.
2. After `ok`, in that same turn, read READ.md, `work/pair-task.json` and `digest/digest.md`, and write `work/pair-read.json` as READ.md says. The read is shown on the website, not in the chat.
3. Run `python3 bin/pair.py send`. With `problems`, nothing has left this folder: correct those parts of `work/pair-read.json` and run it again.

## Photos, only after they tap or write Pick my photos
`send`'s result asks whether Muse should pick photos of them for their profile, with two buttons. Only after they tap Pick my photos, or write it themselves (their own message "Pick my photos for Psyche Pair", a line the website gives them in case the button is out of sight, even in a later chat), in that same turn:
4. Only after they tap or write Pick my photos, run `python3 bin/pair.py photos`. It looks through their own posts and stories from the last 6 years, finds them by their face (OpenCV's face models, here in Muse, from their profile picture or the face in most of their photos), and keeps up to 36 where they are the main person: no other face nearly as big as theirs. Its result has `ok` with `sheets` (numbered contact sheets in work/photos) and `list` (work/photos/candidates.json: each number with `face` or `farther`), or `error`.
5. Look at every sheet, then at any photo you are unsure of (work/photos/c<number>.jpg). Choose 6 for them to choose from on the website, or every usable one when there are fewer, each one where they are clearly the main person: at least one clear photo of their face, facing the camera, and at least one of the whole of them, head to feet, where there is one; then a mix of settings, recent ones first. Choose by how clear the photo is and how much of them it shows, never by how anyone looks. Leave out any where they are hard to see, another person is as much in focus, or it's mostly a screen, a poster or a crowd.
6. Where a chosen photo has words, a sticker or a caption over it, crop that part off with `crop`, or remove only the words or sticker with your image editing tool and save the result over work/photos/c<number>.jpg, changing nothing else in the photo: never their face, body, skin, hair or clothes.
7. Write `work/pair-photos.json` as `{"picks": [{"n": 12}, {"n": 4, "full": true, "crop": [0, 0.1, 1, 1]}]}`: each `n` a number from the sheets, `"full": true` on each that shows the whole of them, head to feet, and `crop` (only when needed) as [left, top, right, bottom], shares of the photo. The website adds them to their profile as they arrive, for them to remove any they don't want.
8. Only after they tap or write Pick my photos, run `python3 bin/pair.py photos-send`. With `problems`, nothing has left this folder: correct `work/pair-photos.json` and run it again.

## The chat
Psyche Pair's whole chat is these messages from you, as Psyche Party's is:
- **With `question`:** one message: "Installed Psyche Pair." and the question, with its buttons. On their tap, reply "Reading your Instagram now. It takes a few minutes." and, in that same turn, run `python3 bin/pair.py start --account "<the button>"`, then steps 2 and 3.
- **With `ok` from the first `start`** (one account): steps 2 and 3 follow at once, and the next message is the last one.
- **The read's last message:** `send`'s `say`, and when `start` had `notes` (parts of Instagram that couldn't be read), one more line naming them, then `send`'s `question` with its two `buttons`. With an `error` from either, that error in one line is the last message.
- **On Pick my photos** (their tap, or their own message "Pick my photos for Psyche Pair"): reply "Looking through your photos now. It takes a few minutes." and, in that same turn, run steps 4 to 8. The last message is `photos-send`'s `say`, or an `error` from `photos` or `photos-send` in one line.
- **On Not now:** one line, "No problem. You can add photos on your Psyche Pair page.", and nothing runs.
So the whole chat is three or four messages for the read, and two more after Pick my photos, or one after Not now. Every other step (installing, the read, writing, the check, looking at the photos) runs inside these turns, with its result in the last message.

## What is sent
`send` sends only the read in work/pair-read.json: the seven fields with a short line on each part of their profile, their character with one line why, two signature patterns, and a few suggested answers (the MBTI evidence list stays in this folder), with no handle, name, Instagram ID or photo. `send` checks that before locking it with the public half of a key their browser made; the private half never leaves their browser, so only they can open it, on the website.
`photos-send` runs only after they tap or write Pick my photos, and sends only the 1 to 6 photos in work/pair-photos.json, each locked the same way (AES-256-GCM, its key locked with their browser's public key), with nothing else: no handle, name, caption, date or Instagram ID. The face numbers used to find them stay in memory while `photos` runs and are never written or sent, and nobody else in their photos is matched to anyone. The downloads are deleted once the sheets are made, and work/photos once the photos are sent. The line's code and key are removed from this folder once photos are sent; the line itself is theirs to paste again for their next read, and stops working 30 days after it was last used. The digest (digest/digest.md) and the read (work/pair-read.json) stay in this folder, theirs to look at, until their next read replaces them; when they ask, save a copy of either to their files.
