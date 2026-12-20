# Pendekar Matematik

A 3D maths fighting game for school pupils. Two chibi *pesilat* face off on a silat mat, and you attack by answering maths questions. Answer correctly to attack, fill your **SPECIAL MOVE ENERGY**, then unleash a special move. While a special move plays, both players wait, so nobody can line up attacks behind it (you can switch this off in **⚙ Tetapan → Serang semasa jurus istimewa**).

- **Satu Peranti** (one device): two players share one screen, or play against the **Komputer**.
- **Dalam Talian** (online): play on two devices with a 6-letter room code, using Firebase Realtime Database (set it up yourself, see below).
- **Skrin Besar** (big screen): show the fight on a projector or TV, while two pupils play with their phones as controllers. They join by scanning a QR code. It uses the same Firebase setup (see [Skrin Besar](#skrin-besar-projector-or-tv)).
- Bahasa Melayu (default) and English.
- Plain HTML, CSS and JavaScript ES modules. There is no build step, and it runs on GitHub Pages as is.
- Works offline (PWA) in one-device mode.

![The four special moves](docs/special-moves.png)

Everything is built in. The models, textures and sounds are made in code, and you can optionally replace them with your own files (see [Adding things](#adding-things)).

---

## Run it locally

ES modules do not load from `file://`, so use any local web server from the project folder:

```bash
cd pendekar-matematik
python3 -m http.server 8000
```

Then open <http://localhost:8000/>.

Useful URL options:

| URL | What it does |
| --- | --- |
| `?debug=1` | Debug panel: FPS counter, quality, fill energy, trigger each special, force a KO |
| `?transport=local` | Online mode with the **local test transport**: open the game in **two tabs of the same browser** (three for Skrin Besar: the screen and two "phones") to test create, join, lobby, match, rematch, disconnect and rejoin, with no Firebase |
| `?nosw=1` | Do not register the service worker (handy while editing files) |
| `?room=ABC234` | Join that room straight away (this is the share link, and what the Skrin Besar QR code opens) |

> Tip: while you edit files, use `?nosw=1` or a private window so the service worker does not serve you an older copy. The worker is network-first, so a normal reload already fetches the newest files whenever the server can be reached.

## Put it on GitHub Pages

1. Create a GitHub repository and push this folder to it, with `index.html` at the repository root.
2. On GitHub, open **Settings → Pages**. Under **Build and deployment**, choose **Deploy from a branch**, pick your branch (e.g. `main`) and the `/ (root)` folder, then click **Save**.
3. After a minute the game is live at `https://<your-user>.github.io/<repository>/`.

Every path is relative and every file name is lowercase, so the game also works from a sub-folder. The `.nojekyll` file stops GitHub from running Jekyll on the files.

After you add, rename or remove files, refresh the offline file list in `sw.js` (this is optional, but it keeps offline mode complete):

```bash
python3 tools/update-precache.py
```

You can also change `VERSION` in `sw.js` when you publish a release.

## Online mode: Firebase setup

Online mode uses **Firebase Realtime Database** with **Anonymous sign-in**. Until you fill in `js/online/firebase-config.js`, the **Dalam Talian** button shows *"Mod dalam talian belum disediakan"*, and the rest of the game works normally.

1. **Create a project.** Go to <https://console.firebase.google.com>, click **Add project**, give it a name (e.g. `pendekar-matematik`) and finish the wizard. You can turn off Google Analytics.
2. **Turn on Anonymous sign-in.** Go to **Build → Authentication → Get started → Sign-in method**, choose **Anonymous**, **Enable**, then **Save**.
3. **Create the database.** Go to **Build → Realtime Database → Create Database**. Pick a location near your players (e.g. *Singapore, asia-southeast1*), then start in **locked mode**.
4. **Paste the rules.** In Realtime Database, open the **Rules** tab and replace everything with the contents of [`database.rules.json`](database.rules.json), then click **Publish**. The rules make sure that:
   - only signed-in players of a room can write to it,
   - each player writes only their own player data and their own events,
   - only the host writes the room settings, status and match state (the host is the referee),
   - in a Skrin Besar room the screen is the host, and both seats start empty: a phone can take only a free seat, and only the screen can free a seat.

   **Set up online mode before Skrin Besar was added?** The rules have changed since then (Skrin Besar, and the *Serang semasa jurus istimewa* setting), so paste [`database.rules.json`](database.rules.json) into the **Rules** tab again and click **Publish**. Until you do, **Skrin Besar** and rooms with *Serang semasa jurus istimewa* switched on show *"Firebase menolak…"*, and other two-phone rooms keep working.
5. **Register a web app.** Go to **Project settings** (the gear icon) **→ General → Your apps**, click the **`</>`** (Web) icon, give it a nickname, and do **not** tick Firebase Hosting. Firebase shows a `firebaseConfig` object.
6. **Fill in the config.** Copy `apiKey`, `authDomain`, `databaseURL`, `projectId` and `appId` into `js/online/firebase-config.js`. The `databaseURL` is shown at the top of the Realtime Database page, and looks like `https://<project>-default-rtdb.<region>.firebasedatabase.app`.
7. **Authorise your domain.** Go to **Authentication → Settings → Authorized domains → Add domain**, and add `<your-user>.github.io` (`localhost` is already there).
8. Push the change. Open the game on two devices: one taps **Cipta Bilik** and the other types the code under **Sertai Bilik**, or opens the shared link. For a projector, see [Skrin Besar](#skrin-besar-projector-or-tv).

**Is the config a secret?** No. The Firebase web config only identifies your project, and it is meant to be in the page. Your data is protected by the **security rules** (step 4) and by sign-in, not by hiding the config.

**Free plan limits.** The free *Spark* plan allows **100 simultaneous connections** to the Realtime Database. Each online player uses one, so that is about **50 matches at the same time** (a Skrin Besar room uses three: the screen and two phones), which is plenty for a class or a school. Storage and download limits are far above what this game uses: a room is a few kilobytes, and each player deletes it when the match is over and both players have left. If you need more, upgrade to the pay-as-you-go *Blaze* plan.

The Firebase SDK (version 10.14.1) loads from Google's CDN through the import map in `index.html`, and only when online mode is used. The service worker never caches Firebase traffic.

### How online play works

- The **host** (the player who creates the room) is player 1 on the left, and the guest is player 2 on the right.
- Each device makes its own questions and checks its own answers, then sends **events** (answer, special move, leave) stamped with the **server time**.
- The host is the **referee**. It applies the same rules as one-device mode, decides clashes (both correct within 1 second) by server timestamp, and writes the official outcomes. Both devices play the same outcomes.
- While a special move plays, both players' answer buttons are locked, and the other player sees *"Lawan guna JURUS ISTIMEWA! Tunggu sekejap..."*. Each device locks as soon as it hears of the special, so an answer tapped a fraction of a second before that still counts.
- The room uses the settings of the player who creates it: arena, topic, level, round timer and **Serang semasa jurus istimewa** (attack during special moves). Every device follows the same rules.
- **Presence**: if a player disconnects, the other sees *"Lawan terputus... menunggu (20)"*. Refreshing the page or reopening the link with the same code rejoins the match. After 20 seconds the remaining player wins.

### Skrin Besar (projector or TV)

For a class: one computer shows the fight on the projector, and two pupils play on their phones.

1. On the computer connected to the projector, choose **Dalam Talian → 📺 Skrin Besar → Cipta Bilik**. The screen shows a **QR code**, the **room code** and two empty seats.
2. A pupil scans the QR code with a phone, or opens the game and types the code under **Sertai Bilik**. The first phone to join is **Pemain 1** and the second is **Pemain 2**. On the phone they type a name, pick a fighter and tap **Sedia**.
3. When both players are ready, the match starts by itself. The projector shows the fight, the health bars and the special moves, but not the questions. Each phone shows only its own question, the four answers and the **SPECIAL MOVE!** button.
4. After the match the screen shows the results and goes back to its lobby after a few seconds (or tap **⏭ Seterusnya**). The **room code stays the same**. A pupil who taps **Keluar Bilik** frees the seat for the next pupil, and one who taps **Main Lagi** stays for the next fight, so the winner can stay on.

- The screen is the referee. If a phone disconnects, the screen waits 20 seconds, gives the match to the other player and frees the seat. If the screen disconnects, the phones wait for it to come back.
- On the screen, **✖** on a seat frees that seat, **⚙ Tetapan Bilik** changes the arena, topic, level, timer and *attack during special moves* between fights, and **✖ Tutup Bilik** closes the room.
- If the screen page is refreshed, it opens the same room again as the screen.

## Settings

Tap **⚙ Tetapan** at the top right of the title screen:

- **❓ Cara Bermain**: how to play.
- **Serang semasa jurus istimewa** (attack during special moves): off by default, so both players wait while a special move plays. Switch it on to let the other player keep answering and attacking during a special move.
- **Masa Pusingan** (round timer): no limit, or 90 seconds.
- **Bahasa** (BM/EN), **Grafik** (graphics quality, see below), **Muzik**, **Bunyi** (sound) and **Getaran** (vibration).

Online, the room uses the settings of the player who creates it.

## Controls

| | Answers (1–4) | Special |
| --- | --- | --- |
| Touch or mouse | tap the answer buttons (multitouch: both players can tap at once) | **SPECIAL MOVE!** button |
| Keyboard, player 1 (one device) | `Q` `W` / `A` `S` | `E` |
| Keyboard, player 2 (one device) | `O` `P` / `K` `L` | `I` |
| Keyboard, online | `1` `2` `3` `4` | `Space` |

Drag the small joystick on the left of the arena to look around. The camera snaps back when you let go.

## Project layout

```
index.html              page + import map (three, firebase)
css/                    base, HUD and menu styles
js/main.js              app: boot, screens, local/online start
js/config.js            ALL tunable numbers (damage, energy, timers, CPU, camera, quality presets...)
js/settings.js          saved settings (localStorage)
js/assets.js            optional asset overrides (reads assets/assets.json)
js/lang/                bm.js, en.js: every piece of text
js/questions/           one file per topic + options.js (believable wrong answers)
js/game/                match rules (match.js), presenter (animations for outcomes), clock, queue, CPU, input
js/render/              renderer, toon materials, canvas textures, camera rig, post-processing
js/fighters/            roster, procedural chibi model, face, poses, moves, animator, portraits
js/specials/            one file per special move
js/vfx/                 particles, mesh effects, trails, lightning, cut-in, overlay text
js/arenas/              one file per arena (+ common.js helpers)
js/ui/                  panels, HUD, menus, announcer, transitions, joystick, debug panel
js/audio/               WebAudio engine, synthesized sounds, gendang music loop
js/online/              room flow (incl. Skrin Besar), match sync, transports (firebase + local test), firebase-config.js
assets/                 fonts, icons, optional models/ and audio/ overrides, assets.json
vendor/three/           Three.js r170 (self-hosted)
vendor/qrcode/          qrcode-generator 2.0.4 (QR code on the Skrin Besar lobby)
database.rules.json     Firebase security rules
sw.js                   service worker (network-first, offline fallback)
manifest.webmanifest    PWA manifest
tools/                  icon drawing page, precache updater
```

Game numbers such as damage, energy per correct answer, clash window, lock-out time, timer length, CPU speed and quality presets live in **`js/config.js`**.

## Adding things

### A maths topic

1. Create `js/questions/mytopic.js`:
   ```js
   import { randInt, makeOptions } from './options.js';
   export default {
     id: 'mytopic',
     generate(level) {               // level: 'mudah' | 'sederhana' | 'sukar'
       const a = randInt(2, 9), b = randInt(2, 9), ans = a + b;
       return {
         key: `${a}+${b}`,           // used to avoid repeats
         text: `${a} + ${b} = ?`,
         answer: ans,
         options: makeOptions(ans, [ans + 1, ans - 1, ans + 10, a * b]), // 4 unique options incl. the answer
       };
     },
   };
   ```
2. Register it in `js/questions/index.js` by importing it and adding it to `TOPICS`.
3. Add its name as `t_mytopic` in `js/lang/bm.js` and `js/lang/en.js`.

### An arena

1. Copy `js/arenas/kampung.js` to `js/arenas/myarena.js`, then change `id`, `nameKey` and `preview` (two colours for the menu chip), and edit `build()`. The helpers in `js/arenas/common.js` (`addSky`, `addLights`, `addMat`, `addGrass`, `makeTree`, `addClouds`, `addHills`, `addFlyers`, `Crowd`...) do most of the work. Use `A.onUpdate((dt, t) => ...)` for anything that moves.
2. Register it in `js/arenas/index.js`.
3. Add `a_myarena` to both language files.

### A fighter

1. Add an entry to `ROSTER` in `js/fighters/roster.js` with an id, colours, skin, hair (`tudung` | `bun` | `headband` | `short`), eye colour, `special` (the id of a special move) and `specialName`.
2. Add `f_<id>` (name) and `fd_<id>` (short description) to both language files.
3. For a new special move, copy one of `js/specials/*.js`, give it a new `id`, and register it in `js/specials/index.js`. A special is an `async play(ctx)` that uses the effect helpers in `ctx.fx` and the camera helpers in `js/specials/common.js`.

### Your own 3D model (optional)

1. Export a glTF binary to `assets/models/<fighter-id>.glb` (e.g. `assets/models/aisyah.glb`). It should be about 1.6 units tall, with its feet at the origin, facing **+Z**.
2. Name the nodes so the built-in animations can move them: `body`, `hips`, `spine`, `neck`, `head`, `shL`, `elL`, `haL`, `shR`, `elR`, `haR`, `thL`, `knL`, `ftL`, `thR`, `knR`, `ftR` (shoulder, elbow, hand, thigh, knee, foot; L/R), and optionally `handTipL`, `handTipR`, `footTipL`, `footTipR`, `headCenter` (where hit effects appear). A missing node is simply not animated.
3. List the id in `assets/assets.json`:
   ```json
   { "models": ["aisyah"], "audio": [] }
   ```

GitHub Pages cannot list folders, so the game reads `assets/assets.json` to learn which optional files exist, instead of trying every file name and getting 404 errors. If a file fails to load, the built-in model is used.

### Your own sounds (optional)

Put an MP3 in `assets/audio/<sound-name>.mp3` and list the name under `"audio"` in `assets/assets.json`. Sound names:

`punch`, `kick`, `whoosh`, `correct`, `wrong`, `clash`, `impactBig`, `fire`, `thunder`, `rumble`, `wind`, `charge`, `special`, `cheer`, `gasp`, `ko`, `victory`, `beep`, `go`, `click`, `ready`, `step`, `land`, and `music` (the background loop).

## Graphics quality

**Auto** (the default) picks a level from the device and steps down while the frame rate stays below about 45 FPS. You can also choose **Tinggi** (high: bloom on glowing effects, vignette, warm grade, soft shadows), **Sederhana** (medium) or **Rendah** (low: no bloom, blob shadows, fewer particles, smaller crowd and grass, lower pixel ratio). The presets are in `js/config.js`.

## Credits and licences

- [Three.js](https://threejs.org) r170, MIT licence (`vendor/three/`).
- [Fredoka](https://github.com/hafontia-zz/Fredoka) font, SIL Open Font License (`assets/fonts/OFL.txt`).
- [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 2.0.4 by Kazuhiko Arase, MIT licence (`vendor/qrcode/`).
- Firebase JS SDK, loaded from Google's CDN when online mode is used.
