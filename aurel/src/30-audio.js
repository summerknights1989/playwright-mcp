      function resize() {
        const w = window.innerWidth;
        const h = window.innerHeight;
        if (w <= 0 || h <= 0) return;
        document.body.classList.toggle('compact-touch',
          document.body.classList.contains('touch-device') && w > h && (window.visualViewport?.height || h) < 430);
        cssW = w;
        cssH = h;
        dpr = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = Math.max(1, Math.round(w * dpr));
        canvas.height = Math.max(1, Math.round(h * dpr));
        textCanvas.width = canvas.width;
        textCanvas.height = canvas.height;
        // Build 62 sharpening: integer device-pixels-per-game-pixel zoom (crisp, uniform pixels — no
        // fractional shimmer). The scene is sized UP to the next whole row/column (ceil) so the blit fills
        // the screen edge-to-edge with NO letterbox band. scene.height stays >= BASE_H so the floor + HUD
        // never crop; the extra rows below the floor are rendered as ground (renderers bound at scene.height).
        const z = Math.max(1, Math.floor(canvas.height / BASE_H));
        scene.width = Math.max(1, Math.ceil(canvas.width / z));
        scene.height = Math.max(BASE_H, Math.ceil(canvas.height / z));
        // Expand the playfield into the extra rows: drop the floor + platform band by (scene.height - 240).
        const oldFloor = FLOOR;
        relayoutVertical();
        shiftGameY(FLOOR - oldFloor);
        screen.imageSmoothingEnabled = false;
        g.imageSmoothingEnabled = false;
        camera = clamp(camera, 0, Math.max(0, game.worldWidth - scene.width));
        layoutHud();
      }

      // ---------- Audio: procedural SFX presets and adaptive music. No files; one context, one compressor.
      const Sound = (() => {
        let ctx = null;
        let master = null;
        let sfxBus = null;
        let musicBus = null;
        let musicFilter = null;
        let noiseBuf = null;
        let at = 0;
        let mutedAll = false;
        let musicOn = true;
        let musicLive = false;
        let nextStep = 0;
        let step = 0;
        let intensity = 0;
        const BPM = 100;
        const STEP16 = 60 / BPM / 4;
        // Both levels start at 100%. Levels saved before Build 12 carry no version and are ignored once.
        let sfxVolume = 1;
        let musicVolume = 1;
        let stingBus = null;
        try {
          const saved = JSON.parse(localStorage.getItem('aurel.settings') || '{}');
          if (saved.v === 2) {
            if (Number.isFinite(saved.sfx)) sfxVolume = clamp(saved.sfx, 0, 1);
            if (Number.isFinite(saved.music)) musicVolume = clamp(saved.music, 0, 1);
          }
        } catch (_) { /* Settings stay at defaults when storage is blocked. */ }
        // Music bus is 2.1x at 100% (was 0.85x). Phone speakers lose the low end, so the voices
        // below also carry more upper harmonics: a square octave over the bass, louder pads and arps.
        const MUSIC_GAIN = 2.1;
        const musicLevel = () => (musicOn ? musicVolume * MUSIC_GAIN : 0);
        const saveLevels = () => {
          try { localStorage.setItem('aurel.settings', JSON.stringify({ v: 2, sfx: sfxVolume, music: musicVolume })); } catch (_) { /* optional */ }
        };
        function ensure() {
          if (ctx) {
            if (ctx.state === 'suspended') ctx.resume();
            return ctx;
          }
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return null;
          ctx = new AC();
          const comp = ctx.createDynamicsCompressor();
          comp.threshold.value = -16;
          comp.ratio.value = 4;
          comp.attack.value = .004;
          comp.release.value = .2;
          master = ctx.createGain();
          master.gain.value = mutedAll ? 0 : .9;
          master.connect(comp).connect(ctx.destination);
          sfxBus = ctx.createGain();
          sfxBus.gain.value = sfxVolume * 2.2;
          sfxBus.connect(master);
          musicBus = ctx.createGain();
          musicBus.gain.value = musicLevel();
          musicBus.connect(master);
          musicFilter = ctx.createBiquadFilter();
          musicFilter.type = 'lowpass';
          musicFilter.frequency.value = 2300;
          musicFilter.connect(musicBus);
          const delay = ctx.createDelay(1);
          delay.delayTime.value = STEP16 * 3;
          const feedback = ctx.createGain();
          feedback.gain.value = .3;
          const wet = ctx.createGain();
          wet.gain.value = .24;
          musicFilter.connect(delay);
          delay.connect(feedback).connect(delay);
          delay.connect(wet).connect(musicBus);
          noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
          const data = noiseBuf.getChannelData(0);
          for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
          return ctx;
        }
        function tone(when, dest, type, f, f2, dur, vol, attack = .004) {
          const o = ctx.createOscillator();
          const gn = ctx.createGain();
          o.type = type;
          o.frequency.setValueAtTime(f, when);
          if (f2 !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), when + dur);
          gn.gain.setValueAtTime(0, when);
          gn.gain.linearRampToValueAtTime(vol, when + attack);
          gn.gain.exponentialRampToValueAtTime(.0005, when + dur);
          o.connect(gn).connect(dest);
          o.start(when);
          o.stop(when + dur + .03);
        }
        function noise(when, dest, dur, vol, type, f, f2 = f, q = 1) {
          const src = ctx.createBufferSource();
          src.buffer = noiseBuf;
          const filter = ctx.createBiquadFilter();
          filter.type = type;
          filter.Q.value = q;
          filter.frequency.setValueAtTime(f, when);
          if (f2 !== f) filter.frequency.exponentialRampToValueAtTime(Math.max(20, f2), when + dur);
          const gn = ctx.createGain();
          gn.gain.setValueAtTime(vol, when);
          gn.gain.exponentialRampToValueAtTime(.0005, when + dur);
          src.connect(filter).connect(gn).connect(dest);
          src.start(when, Math.random() * .5);
          src.stop(when + dur + .03);
        }
        function panned(pan, vol) {
          const gn = ctx.createGain();
          gn.gain.value = vol;
          if (ctx.createStereoPanner) {
            const panner = ctx.createStereoPanner();
            panner.pan.value = pan;
            gn.connect(panner).connect(sfxBus);
          } else gn.connect(sfxBus);
          return gn;
        }
        const chime = (notes, gap, type, dur, vol) => notes.forEach((f, i) => tone(at + i * gap, sfxBus, type, f, f, dur, vol));
        const SFX = {
          laser(tier = 0) {
            // A tight three-band bolt: a quiet sub thump, a warm mid body, then a bright snap.
            tone(at, sfxBus, 'sine', 105, 42, .1, .032, .002);
            noise(at, sfxBus, .045, .022, 'bandpass', 760, 310, 1.3);
            tone(at, sfxBus, 'square', 1800 + tier * 120, 1400, .025, .03);
            tone(at + .005, sfxBus, 'square', 980 + tier * 90, 220 + tier * 40, .1 + tier * .02, .045);
            tone(at, sfxBus, 'sawtooth', 2200 + tier * 160, 540, .06, .016);
            noise(at, sfxBus, .04, .028, 'highpass', 5200);
          },
          enemyShot() {
            tone(at, sfxBus, 'sawtooth', 230, 90, .22, .05);
            noise(at, sfxBus, .28, .06, 'bandpass', 950, 300, 2);
          },
          hit() {
            noise(at, sfxBus, .06, .08, 'bandpass', 2400, 900, 3);
            tone(at, sfxBus, 'square', 640, 300, .05, .028);
          },
          // Kill: sub thump, crunch, a metallic ring, a rising zing, and a late crackle; bigger for Moderate+.
          kill(big = false) {
            const v = big ? 1.35 : 1;
            tone(at, sfxBus, 'sine', 130, 28, .55, .2 * v, .003);
            noise(at, sfxBus, .5, .2 * v, 'lowpass', 2600, 120, 1);
            tone(at + .02, sfxBus, 'square', 440, 110, .26, .05 * v, .004);
            tone(at + .05, sfxBus, 'triangle', 520, 1900, .3, .035 * v, .02);
            noise(at + .09, sfxBus, .18, .06 * v, 'highpass', 3200, 6500);
            noise(at + .2, sfxBus, .3, .035 * v, 'bandpass', 900, 300, 1.2);
          },
          killBig() {
            tone(at + .04, sfxBus, 'sine', 60, 24, .9, .22, .01);
            noise(at + .04, sfxBus, .8, .12, 'lowpass', 700, 60, 1);
          },
          explode(big = false) {
            const v = big ? 1.3 : 1;
            noise(at, sfxBus, .55, .26 * v, 'lowpass', 4000, 90, 1);
            tone(at, sfxBus, 'sine', 100, 22, .7, .24 * v, .002);
            tone(at + .01, sfxBus, 'sawtooth', 300, 40, .3, .05 * v, .004);
            noise(at + .12, sfxBus, .5, .07 * v, 'bandpass', 1200, 200, 1.1);
          },
          hurt() {
            noise(at, sfxBus, .16, .1, 'bandpass', 1300, 380, 2.4);
            tone(at, sfxBus, 'square', 210, 70, .16, .045);
            tone(at, sfxBus, 'sine', 92, 44, .24, .085);
            noise(at + .05, sfxBus, .08, .035, 'highpass', 5200, 3000);
            tone(at + .07, sfxBus, 'square', 1800, 1200, .03, .011);
          },
          // Full jump only after a 2-second gap; quick re-jumps get a soft tick, so hopping never spams.
          jump(soft) {
            if (soft) {
              tone(at, sfxBus, 'triangle', 420, 560, .05, .012);
              return;
            }
            noise(at, sfxBus, .12, .032, 'bandpass', 900, 3200, 1.4);
            tone(at, sfxBus, 'triangle', 260, 600, .12, .034);
            tone(at, sfxBus, 'sine', 140, 90, .06, .028);
          },
          // Soft metal footfall; pitch wobbles so a run never sounds like a loop.
          step(foot = 0) {
            const k = 1 + (Math.random() - .5) * .18 + (foot ? .06 : 0);
            noise(at, sfxBus, .035, .02, 'bandpass', 2600 * k, 1500 * k, 2.2);
            tone(at, sfxBus, 'sine', 96 * k, 60, .05, .024);
          },
          dash() {
            noise(at, sfxBus, .22, .09, 'bandpass', 700, 4200, 1.8);
            tone(at, sfxBus, 'sawtooth', 140, 320, .16, .03);
            noise(at + .015, sfxBus, .12, .035, 'highpass', 4600, 7200);
            tone(at + .03, sfxBus, 'triangle', 980, 1500, .07, .018);
          },
          // Build 62 DASH: a crisp startup tick and a weighted recovery thud bracket the active whoosh.
          dashStart() {
            tone(at, sfxBus, 'square', 1320, 660, .05, .02);
            noise(at, sfxBus, .05, .03, 'highpass', 5200, 8000);
            tone(at, sfxBus, 'sine', 420, 880, .06, .018);
          },
          dashEnd() {
            tone(at, sfxBus, 'sine', 200, 70, .12, .05);
            noise(at, sfxBus, .08, .04, 'lowpass', 900, 400);
            tone(at + .01, sfxBus, 'triangle', 520, 300, .07, .02);
          },
          land() {
            tone(at, sfxBus, 'sine', 120, 50, .09, .06);
            noise(at, sfxBus, .05, .025, 'lowpass', 700);
            noise(at + .02, sfxBus, .09, .014, 'highpass', 2600, 5200); // cape/fabric rustle on touchdown
          },
          // Heal: a warm rising two-note chime with a soft shimmer — a bright mending, not a pickup blip.
          heal() {
            chime([660, 990], .06, 'triangle', .22, .035);
            tone(at + .12, sfxBus, 'sine', 1320, 1320, .3, .022);
            noise(at, sfxBus, .18, .018, 'highpass', 4000, 8000);
          },
          // Turn skid: a short shoe scrape on metal when planting to reverse at speed.
          skid() {
            noise(at, sfxBus, .07, .022, 'bandpass', 2200, 1200, 1.6);
            tone(at, sfxBus, 'sine', 180, 120, .05, .014);
          },
          thruster() {
            noise(at, sfxBus, .3, .07, 'bandpass', 500, 1700, 1.5);
            tone(at, sfxBus, 'sawtooth', 120, 270, .25, .028);
          },
          robotHop({ pan = 0, vol = 1 } = {}) {
            const out = panned(pan, vol);
            noise(at, out, .72, .045, 'bandpass', 380, 1500, 1.3);
            tone(at, out, 'sawtooth', 85, 170, .55, .01);
          },
          robotLand({ pan = 0, vol = 1 } = {}) {
            const out = panned(pan, vol);
            tone(at, out, 'square', 170, 70, .08, .026);
            noise(at, out, .07, .035, 'bandpass', 1800, 700, 2);
          },
          // Slot machine: teleport shimmer, lever clunk, ticking reels, a chime per stop, jackpot fanfare.
          slotBeam() {
            noise(at, sfxBus, .7, .05, 'bandpass', 400, 3600, 1.4);
            tone(at, sfxBus, 'sine', 300, 1200, .6, .03, .4);
          },
          slotLever() {
            tone(at, sfxBus, 'square', 220, 90, .09, .04);
            noise(at, sfxBus, .08, .05, 'bandpass', 1400, 600, 2);
          },
          reelTick() { tone(at, sfxBus, 'square', 1500 + Math.random() * 200, 1300, .02, .008); },
          reelStop(i = 1) {
            tone(at, sfxBus, 'square', 180, 80, .07, .04);
            tone(at + .02, sfxBus, 'triangle', 660 + i * 220, 660 + i * 220, .16, .03);
          },
          jackpot() { chime([784, 988, 1175, 1568, 1976], .07, 'square', .3, .03); tone(at + .4, sfxBus, 'triangle', 1568, 1568, .6, .03); },
          pickGun() { chime([523, 784, 1047], .05, 'triangle', .2, .04); noise(at, sfxBus, .2, .03, 'highpass', 3000, 6000); },
          discard() { tone(at, sfxBus, 'triangle', 520, 180, .25, .03); noise(at, sfxBus, .25, .025, 'lowpass', 900, 200); },
          // Build 65 courier: a swift teal whir on approach, a two-note lock, a claw release, a soft crate thud.
          droneIn() { tone(at, sfxBus, 'sawtooth', 180, 430, .5, .018, .5); noise(at, sfxBus, .5, .028, 'bandpass', 900, 2400, 1.2); },
          droneLock() { tone(at, sfxBus, 'triangle', 880, 880, .08, .03); tone(at + .07, sfxBus, 'triangle', 1175, 1175, .1, .025); },
          caseRelease() { tone(at, sfxBus, 'square', 300, 140, .08, .03); noise(at, sfxBus, .06, .03, 'highpass', 2000, 4000); },
          caseLand() { tone(at, sfxBus, 'sine', 120, 50, .16, .06); noise(at, sfxBus, .12, .05, 'lowpass', 700, 200); tone(at + .02, sfxBus, 'triangle', 520, 520, .1, .02); },
          // Heat Gun: rising whine while charging, a ping at full charge, a thump that grows with the charge.
          heatCharge() { tone(at, sfxBus, 'sawtooth', 160, 520, .8, .016, .7); },
          heatReady() { tone(at, sfxBus, 'triangle', 1320, 1320, .12, .03); tone(at + .06, sfxBus, 'triangle', 1760, 1760, .14, .025); },
          heatFire(k = 0) {
            // Beam: a searing noise sweep with a sine body that lasts as long as the beam glows.
            noise(at, sfxBus, .14 + k * .3, .06 + k * .07, 'bandpass', 2600 - k * 600, 300, 1.1);
            tone(at, sfxBus, 'sawtooth', 320 - k * 120, 70, .14 + k * .25, .035 + k * .05);
            tone(at, sfxBus, 'sine', 180 + k * 60, 60, .2 + k * .2, .05 + k * .05);
            if (k > .8) tone(at, sfxBus, 'sine', 90, 40, .35, .1);
          },
          arcZap(n = 0) {
            // A compact bass tick, buzzy mid zap, and a brittle high-voltage crack.
            const level = 1 + Math.min(3, n) * .08;
            tone(at, sfxBus, 'sine', 82, 34, .11, .055 * level, .002);
            noise(at, sfxBus, .045, .024 * level, 'bandpass', 950, 210, 2.2);
            tone(at, sfxBus, 'triangle', 620 + Math.random() * 260, 180, .07, .023 * level, .001);
            noise(at + .003, sfxBus, .055, .032 * level, 'highpass', 3400, 6200);
            if (n > 1) tone(at + .008, sfxBus, 'square', 1300, 430, .045, .012);
          },
          // Acid: suctiony bass, thick filtered goo, little pitched bubbles, and a wet splat on contact.
          acidFire() {
            tone(at, sfxBus, 'sine', 105, 37, .22, .075, .002);
            noise(at, sfxBus, .17, .065, 'lowpass', 1200, 160, 1.1);
            tone(at + .006, sfxBus, 'triangle', 320, 110, .14, .045);
            for (let i = 0; i < 3; i++) {
              const when = at + .025 + i * .035;
              tone(when, sfxBus, 'sine', 330 + i * 105, 105 + i * 17, .105, .026, .004);
              tone(when + .008, sfxBus, 'triangle', 640 + i * 120, 260, .055, .012);
            }
            noise(at + .045, sfxBus, .09, .016, 'highpass', 2600, 4600);
          },
          acidSplat(tier = 0) {
            const level = 1 + Math.min(2, tier) * .08;
            tone(at, sfxBus, 'sine', 118, 34, .24, .075 * level, .002);
            noise(at, sfxBus, .16, .055 * level, 'lowpass', 1000, 100, 1);
            tone(at + .01, sfxBus, 'triangle', 260, 86, .12, .025 * level);
            noise(at + .015, sfxBus, .1, .022, 'bandpass', 740, 250, 2);
            tone(at + .04, sfxBus, 'sine', 190, 90, .08, .016);
          },
          plasmaFire() {
            // Sub pulse under a detuned, singing orb, with a small crackle on its bright edge.
            tone(at, sfxBus, 'sine', 88, 32, .32, .085, .003);
            tone(at, sfxBus, 'sine', 250, 510, .23, .035, .03);
            tone(at, sfxBus, 'sine', 257, 530, .23, .03, .03);
            tone(at + .02, sfxBus, 'triangle', 160, 330, .24, .025, .03);
            noise(at, sfxBus, .1, .014, 'bandpass', 2300, 3400, 2);
            noise(at + .015, sfxBus, .045, .01, 'highpass', 4400, 7200);
          },
          starFire(hue = 0) {
            // A short pentatonic pluck: soft low click, warm note, and a clean octave sparkle.
            const notes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
            const note = notes[Math.abs(Math.floor(hue)) % notes.length];
            tone(at, sfxBus, 'sine', 118, 54, .1, .035, .002);
            tone(at, sfxBus, 'triangle', note, note * .82, .095, .025, .002);
            tone(at + .012, sfxBus, 'sine', note * 2, note * 2, .065, .012);
            tone(at + .028, sfxBus, 'triangle', note * 1.5, note * 1.5, .06, .01);
            noise(at + .004, sfxBus, .02, .014, 'highpass', 5200);
          },
          starBounce() { tone(at, sfxBus, 'triangle', 1320, 1980, .06, .022); },
          sparkFire(tier = 0) {
            // Shotgun report: sub kick, crunchy mid blast, sharp transient, and a fading pellet hiss.
            const level = 1 + Math.min(3, tier) * .04;
            tone(at, sfxBus, 'sine', 118, 34, .2, .1 * level, .002);
            noise(at, sfxBus, .11, .08 * level, 'bandpass', 1600, 300, .9);
            noise(at, sfxBus, .035, .09, 'highpass', 6200, 2400);
            tone(at + .002, sfxBus, 'triangle', 240, 72, .11, .035 * level);
            tone(at + .008, sfxBus, 'square', 780, 210, .055, .018);
            noise(at + .035, sfxBus, .16, .026, 'highpass', 4700, 7800);
          },
          voidFire() {
            // A swallowed bass thump and low-mid suction, capped with a thin spectral pull.
            tone(at, sfxBus, 'sine', 90, 28, .38, .08);
            tone(at + .005, sfxBus, 'triangle', 220, 70, .22, .03);
            noise(at, sfxBus, .25, .035, 'lowpass', 650, 120);
            noise(at + .025, sfxBus, .18, .012, 'highpass', 1200, 5200);
          },
          voidPull() {
            tone(at, sfxBus, 'sawtooth', 70, 140, .8, .022, .2);
            tone(at, sfxBus, 'sine', 900, 1800, .8, .012, .3);
            noise(at, sfxBus, .65, .018, 'bandpass', 360, 1100, 1.2);
          },
          voidCollapse() {
            noise(at, sfxBus, .4, .12, 'lowpass', 2500, 120, 1);
            tone(at, sfxBus, 'sine', 180, 30, .45, .14);
            tone(at + .02, sfxBus, 'square', 1200, 200, .12, .03);
            noise(at + .04, sfxBus, .16, .018, 'highpass', 3000, 5200);
          },
          // Slimes: gurgles, wet hops, a splat. Sentry: a short zap. Warden: shots clank off the plate.
          electrocute() {
            for (let i = 0; i < 6; i++) noise(at + i * .09, sfxBus, .07, .04, 'highpass', 3000 + i * 400, 6000);
            tone(at, sfxBus, 'square', 70, 55, .55, .03, .01);
          },
          splat() {
            noise(at, sfxBus, .22, .09, 'lowpass', 1400, 200, 1);
            tone(at, sfxBus, 'sine', 240, 50, .25, .05);
          },
          slimeAlert({ pan = 0, vol = 1 } = {}) {
            const out = panned(pan, vol * .8);
            tone(at, out, 'sine', 220, 440, .12, .03);
            noise(at, out, .14, .025, 'bandpass', 500, 1400, 1.5);
          },
          slimeGurgle({ pan = 0, vol = 1 } = {}) {
            const out = panned(pan, vol);
            for (let i = 0; i < 4; i++) tone(at + i * .09, out, 'sine', 150 + i * 60, 110 + i * 40, .08, .028);
            noise(at, out, .4, .02, 'bandpass', 400, 900, 2);
          },
          slimeTense({ pan = 0, vol = 1 } = {}) {
            const out = panned(pan, vol);
            tone(at, out, 'triangle', 90, 260, .45, .028, .3);
          },
          slimeSpit({ pan = 0, vol = 1 } = {}) {
            const out = panned(pan, vol);
            noise(at, out, .1, .05, 'bandpass', 900, 300, 1.2);
            tone(at, out, 'sine', 380, 140, .1, .03);
          },
          slimeHop({ pan = 0, vol = 1 } = {}) {
            const out = panned(pan, vol * .7);
            noise(at, out, .08, .03, 'bandpass', 600, 1600, 1.4);
            tone(at, out, 'sine', 180, 320, .08, .018);
          },
          slimeLand({ pan = 0, vol = 1 } = {}) {
            const out = panned(pan, vol);
            noise(at, out, .14, .06, 'lowpass', 1200, 200, 1);
            tone(at, out, 'sine', 140, 60, .12, .035);
          },
          sentryShot({ pan = 0, vol = 1 } = {}) {
            const out = panned(pan, vol * .8);
            tone(at, out, 'square', 1400, 500, .06, .022);
            noise(at, out, .05, .02, 'highpass', 4000, 6000);
          },
          ceilingDrop({ pan = 0, vol = 1 } = {}) {
            const out = panned(pan, vol);
            noise(at, out, .3, .035, 'bandpass', 300, 1500, 1.2);
            tone(at, out, 'sine', 500, 150, .3, .02);
          },
          clank() {
            tone(at, sfxBus, 'square', 1800, 900, .05, .02);
            noise(at, sfxBus, .08, .04, 'bandpass', 3000, 1200, 3);
          },
          bossRoar() {
            tone(at, sfxBus, 'sawtooth', 70, 140, 1.1, .06, .3);
            tone(at, sfxBus, 'square', 35, 60, 1.2, .05, .2);
            noise(at + .3, sfxBus, .9, .05, 'bandpass', 300, 1200, 1.2);
            chime([196, 233, 196, 147], .2, 'triangle', .5, .04);
          },
          slam() {
            tone(at, sfxBus, 'sine', 90, 25, .5, .22, .002);
            noise(at, sfxBus, .4, .16, 'lowpass', 1800, 100, 1);
            noise(at + .05, sfxBus, .3, .05, 'bandpass', 600, 200, 1);
          },
          bossDown() {
            for (let i = 0; i < 5; i++) { noise(at + i * .18, sfxBus, .5, .18 - i * .02, 'lowpass', 3000, 80, 1); tone(at + i * .18, sfxBus, 'sine', 120 - i * 10, 24, .6, .18, .002); }
            chime([392, 523, 659, 784, 1046], .12, 'triangle', .6, .05);
          },
          coinBounce(k = 1) { tone(at, sfxBus, 'triangle', 1900 + k * 400, 1500, .04, .012 + k * .012); },
          heartbeat() { tone(at, sfxBus, 'sine', 70, 40, .12, .05, .004); tone(at + .16, sfxBus, 'sine', 62, 36, .14, .04, .004); },
          // Aurel's voice: two grunts (a short 'uh' and a longer 'agh'), built from a sawtooth with a
          // falling pitch and a noisy breath.
          grunt(v = 0) {
            if (v === 0) { tone(at, sfxBus, 'sawtooth', 190, 120, .13, .05, .01); tone(at, sfxBus, 'square', 380, 240, .1, .018, .01); noise(at, sfxBus, .12, .03, 'bandpass', 900, 500, 1.2); }
            else { tone(at, sfxBus, 'sawtooth', 230, 110, .24, .055, .015); tone(at + .03, sfxBus, 'square', 460, 200, .18, .016, .01); noise(at + .02, sfxBus, .2, .035, 'bandpass', 1200, 500, 1.1); }
          },
          // Enemies: aggro calls, windups, deaths.
          slimeAlert2({ pan = 0, vol = 1 } = {}) {
            const out = panned(pan, vol * .8);
            for (let i = 0; i < 3; i++) tone(at + i * .07, out, 'sine', 160 + i * 90, 120 + i * 60, .09, .028);
            noise(at, out, .25, .025, 'lowpass', 900, 300, 1);
          },
          slimeStretch({ pan = 0, vol = 1 } = {}) {
            const out = panned(pan, vol);
            tone(at, out, 'triangle', 120, 520, .4, .03, .25);
            noise(at + .1, out, .3, .02, 'bandpass', 500, 1500, 1.4);
          },
          spike({ pan = 0, vol = 1 } = {}) {
            const out = panned(pan, vol);
            noise(at, out, .12, .07, 'bandpass', 1400, 400, 1);
            tone(at, out, 'sawtooth', 300, 90, .14, .035);
            tone(at + .02, out, 'square', 900, 300, .06, .02);
          },
          windupTick({ pan = 0, vol = 1 } = {}) {
            const out = panned(pan, vol * .7);
            for (let i = 0; i < 4; i++) tone(at + i * .11, out, 'square', 1500 + i * 150, 1500 + i * 150, .02, .014);
          },
          shortCircuit() {
            for (let i = 0; i < 7; i++) { noise(at + i * .05 + Math.random() * .02, sfxBus, .04, .05, 'highpass', 2500 + i * 300, 7000); tone(at + i * .05, sfxBus, 'square', 2200 - i * 200, 400, .03, .015); }
            tone(at, sfxBus, 'sawtooth', 110, 40, .4, .035, .01);
            noise(at + .25, sfxBus, .35, .06, 'lowpass', 1200, 100, 1);
          },
          splat2() {
            noise(at, sfxBus, .3, .1, 'lowpass', 2200, 150, 1);
            for (let i = 0; i < 3; i++) tone(at + i * .06, sfxBus, 'sine', 300 - i * 70, 60, .16, .04);
            noise(at + .18, sfxBus, .2, .03, 'bandpass', 600, 200, 1.5);
          },
          // A dark room powering on: relay clunks marching away and a rising mains hum.
          lightsOn() {
            for (let i = 0; i < 4; i++) {
              tone(at + i * .18, sfxBus, 'square', 1100 - i * 90, 700, .03, .018);
              noise(at + i * .18, sfxBus, .05, .026, 'bandpass', 2400, 900, 2);
            }
            tone(at, sfxBus, 'sawtooth', 55, 110, .9, .026, .5);
            tone(at + .15, sfxBus, 'sine', 220, 440, .75, .014, .5);
          },
          lift() {
            tone(at, sfxBus, 'sawtooth', 72, 48, 2.5, .03, .4);
            noise(at, sfxBus, 2.5, .026, 'lowpass', 420, 180, 1);
            chime([523.25, 659.25, 783.99], .12, 'triangle', .3, .028);
            tone(at + 2.2, sfxBus, 'triangle', 880, 880, .25, .02);
          },
          robotAlert({ pan = 0, vol = 1 } = {}) {
            const out = panned(pan, vol * .8);
            tone(at, out, 'square', 880, 880, .045, .018);
            tone(at + .07, out, 'square', 1320, 1320, .06, .016);
          },
          // Shot windup: a whine that builds for the whole 0.6s. Charge windup: a low motor rev.
          robotCharge({ pan = 0, vol = 1 } = {}) {
            const out = panned(pan, vol);
            tone(at, out, 'sawtooth', 300, 1250, .6, .02, .5);
            tone(at, out, 'sine', 600, 2500, .6, .012, .5);
          },
          robotRev({ pan = 0, vol = 1 } = {}) {
            const out = panned(pan, vol);
            tone(at, out, 'sawtooth', 62, 150, .78, .04, .6);
            noise(at, out, .78, .028, 'lowpass', 300, 900, 1);
          },
          charge() {
            tone(at, sfxBus, 'triangle', 115, 210, .16, .05);
            noise(at, sfxBus, .2, .04, 'lowpass', 400, 1300);
          },
          snap() {
            noise(at, sfxBus, .32, .09, 'bandpass', 600, 3400, 2);
            tone(at, sfxBus, 'sine', 520, 1260, .22, .06);
            tone(at + .06, sfxBus, 'triangle', 1260, 1260, .14, .03);
          },
          pickup() { chime([660, 880, 1320], .06, 'triangle', .16, .055); },
          shipFlyIn() {
            noise(at, sfxBus, 2.6, .07, 'bandpass', 2400, 260, 1.4);
            tone(at, sfxBus, 'sawtooth', 240, 62, 2.6, .04, .05);
            tone(at, sfxBus, 'sine', 70, 46, 2.4, .08, .2);
          },
          shipBrake() {
            noise(at, sfxBus, .55, .06, 'highpass', 3200, 900);
            tone(at, sfxBus, 'square', 320, 170, .3, .02);
          },
          titleChime() {
            chime([784, 988, 1175, 1568], .07, 'triangle', .5, .045);
            tone(at + .3, sfxBus, 'sine', 2093, 2093, .7, .022);
          },
          uiSwish() { noise(at, sfxBus, .14, .03, 'bandpass', 900, 3200, 1.6); },
          uiHover() { tone(at, sfxBus, 'triangle', 880, 990, .04, .018); },
          uiSelect() {
            tone(at, sfxBus, 'square', 660, 990, .08, .028);
            tone(at + .06, sfxBus, 'triangle', 1320, 1320, .12, .03);
          },
          uiBack() { tone(at, sfxBus, 'triangle', 660, 420, .09, .028); },
          shipLaunch() {
            noise(at, sfxBus, 1, .09, 'bandpass', 400, 3600, 1.4);
            tone(at, sfxBus, 'sawtooth', 110, 520, .9, .04, .02);
          },
          airlock(vol = 1) {
            tone(at, sfxBus, 'sawtooth', 70, 150, .45, .03 * vol);
            noise(at, sfxBus, .5, .05 * vol, 'highpass', 2400, 700);
            tone(at + .38, sfxBus, 'square', 140, 90, .07, .02 * vol);
          },
          door() {
            tone(at, sfxBus, 'sawtooth', 90, 180, .5, .035);
            noise(at + .08, sfxBus, .45, .05, 'highpass', 2600, 900);
            chime([523, 659, 784], .08, 'triangle', .22, .045);
          },
          overheat() {
            noise(at, sfxBus, .6, .08, 'highpass', 3200, 1100);
            chime([880, 660, 880, 660], .1, 'square', .08, .022);
          },
          start() { chime([392, 523, 659, 784], .07, 'triangle', .22, .045); },
          win() { chime([523, 659, 784, 1046], .12, 'triangle', .42, .065); },
          lose() { chime([392, 330, 262, 196], .16, 'sawtooth', .36, .045); },
          // ---------- Build 51 eldritch voices. Parametric per species (ELD[key].voice) so all fifteen
          // sound like one organism in different registers: detuned drones, wet formants, inharmonic
          // tolls, sub pulses. Positional ones pan through robotEar. Every key synthesizes on its own.
          eldAggro({ pan = 0, vol = 1, key = 'robot' } = {}) {
            const v = (ELD[key] || ELD.robot).voice, out = panned(pan, vol * .8);
            tone(at, out, 'sine', v.f, v.f * .98, .5, .03, .12);
            tone(at, out, 'sine', v.f * 1.5 + 3, v.f * 1.47, .5, .02, .12);
            tone(at, out, v.type, v.f * .5, v.f * .52, .55, .018, .2);
            noise(at, out, .5, .022 * v.wet, 'bandpass', v.form, v.form * .5, 2.5);
            tone(at, out, 'sine', v.f * .25, v.f * .2, .3, .03, .02);
          },
          eldWindup({ pan = 0, vol = 1, key = 'robot' } = {}) {
            const v = (ELD[key] || ELD.robot).voice, out = panned(pan, vol * .7);
            tone(at, out, v.type, v.f * .5, v.f * 2.1, .62, .02, .5);
            tone(at, out, 'sine', v.f * 1.01, v.f * 2.4, .62, .012, .5);
            noise(at + .1, out, .5, .014 * v.wet, 'bandpass', v.form * .6, v.form * 1.6, 3);
          },
          eldShard({ pan = 0, vol = 1, key = 'robot' } = {}) {
            const v = (ELD[key] || ELD.robot).voice, out = panned(pan, vol);
            tone(at, out, 'sine', v.f * .4, v.f * .2, .09, .04, .002);
            tone(at, out, 'sawtooth', v.f * 3, v.f, .12, .03);
            noise(at, out, .09, .03, 'bandpass', v.form * 1.5, v.form * .4, 2);
            tone(at + .004, out, 'square', v.f * 5, v.f * 2, .03, .014);
          },
          eldOrb({ pan = 0, vol = 1, key = 'robot' } = {}) {
            const v = (ELD[key] || ELD.robot).voice, out = panned(pan, vol * .85);
            tone(at, out, 'sine', v.f * 2, v.f * 1.1, .16, .035, .004);
            tone(at, out, 'triangle', v.f * 3 + 2, v.f * 1.6, .12, .014, .004);
            noise(at, out, .12, .018 * v.wet, 'bandpass', v.form, v.form * .5, 2);
          },
          eldBell({ pan = 0, vol = 1, key = 'robot' } = {}) {
            const v = (ELD[key] || ELD.robot).voice, out = panned(pan, vol);
            tone(at, out, 'triangle', v.f * 2, v.f, .7, .04, .003);
            tone(at, out, 'sine', v.f * 2.76, v.f * 1.4, .6, .02, .003);
            tone(at, out, 'sine', v.f * 5.4, v.f * 2.6, .4, .012, .003);
            tone(at, out, 'sine', v.f * .5, v.f * .3, .4, .03, .004);
          },
          eldRain({ pan = 0, vol = 1, key = 'robot' } = {}) {
            const v = (ELD[key] || ELD.robot).voice, out = panned(pan, vol * .7);
            noise(at, out, .3, .03, 'highpass', v.form * 2, v.form * .5, 1.5);
            tone(at, out, 'sine', v.f * 4, v.f * 1.5, .25, .016, .01);
          },
          eldWave({ pan = 0, vol = 1, key = 'robot' } = {}) {
            const v = (ELD[key] || ELD.robot).voice, out = panned(pan, vol);
            tone(at, out, 'sine', v.f * .6, v.f * .2, .4, .07, .003);
            noise(at, out, .35, .05, 'lowpass', v.form, 120, 1);
            noise(at + .04, out, .2, .03, 'bandpass', v.form * .7, 200, 1.5);
          },
          // Build 57 STEEL LEGION thruster: ignition whoosh + sustained burn for the T4/T5 hover skill.
          mechThrust({ pan = 0, vol = 1, key = 'robot' } = {}) {
            const v = (ELD[key] || ELD.robot).voice, out = panned(pan, vol * .8);
            noise(at, out, .5, .05, 'lowpass', v.form * 1.2, 200, 1);
            noise(at, out, .45, .03, 'bandpass', v.form * 2, v.form * .5, 1.5);
            tone(at, out, 'sawtooth', v.f * .5, v.f * .3, .5, .04, .02);
            tone(at, out, 'sine', v.f * .25, v.f * .2, .55, .05, .03);
          },
          eldMineTick({ pan = 0, vol = 1, key = 'robot' } = {}) {
            const v = (ELD[key] || ELD.robot).voice, out = panned(pan, vol * .6);
            tone(at, out, 'square', v.f * 4, v.f * 4, .025, .016);
          },
          eldMinePop({ pan = 0, vol = 1, key = 'robot' } = {}) {
            const v = (ELD[key] || ELD.robot).voice, out = panned(pan, vol);
            tone(at, out, 'sine', v.f * 1.5, v.f * .3, .3, .06, .002);
            noise(at, out, .25, .05, 'bandpass', v.form * 1.5, v.form * .3, 1.5);
            tone(at + .02, out, 'triangle', v.f * 3, v.f * 1.2, .2, .02);
          },
          eldDeath({ pan = 0, vol = 1, key = 'robot' } = {}) {
            const v = (ELD[key] || ELD.robot).voice, out = panned(pan, vol);
            tone(at, out, 'sine', v.f * 1.2, v.f * .25, .5, .05, .01);
            tone(at + .03, out, 'sine', v.f * 1.8 + 4, v.f * .3, .45, .03, .02);
            noise(at, out, .4, .05 * v.wet, 'lowpass', v.form * 1.5, 120, 1);
            noise(at + .12, out, .3, .02, 'bandpass', v.form, v.form * 2, 3);
            tone(at + .18, out, 'triangle', v.f * 3, v.f * 6, .25, .012, .1);
          },
          eldDeathBig({ pan = 0, vol = 1, key = 'robot' } = {}) {
            const v = (ELD[key] || ELD.robot).voice, out = panned(pan, vol);
            tone(at, out, 'sine', v.f * .8, v.f * .15, .9, .09, .01);
            tone(at + .05, out, v.type, v.f * 1.5, v.f * .2, .8, .04, .02);
            noise(at, out, .8, .08 * v.wet, 'lowpass', v.form * 1.5, 80, 1);
            noise(at + .2, out, .5, .03, 'bandpass', v.form, v.form * 2.5, 3);
            chime([v.f * 2, v.f * 3, v.f * 4.5], .1, 'sine', .4, .02);
          },
          eldBossFall() {
            for (let i = 0; i < 5; i++) {
              tone(at + i * .2, sfxBus, 'sine', 90 - i * 12, 26, .8, .12, .004);
              noise(at + i * .2, sfxBus, .6, .08 - i * .012, 'lowpass', 2400, 80, 1);
            }
            chime([196, 233, 294, 392], .16, 'triangle', .7, .035);
            tone(at + .8, sfxBus, 'sawtooth', 55, 28, 1.4, .05, .3);
          },
          eldWhisper({ pan = 0, vol = 1, key = 'robot' } = {}) {
            const v = (ELD[key] || ELD.robot).voice, out = panned(pan, vol * .4);
            noise(at, out, .6, .02, 'bandpass', v.form, v.form * .7, 4);
            noise(at + .15, out, .5, .014, 'bandpass', v.form * 1.7, v.form * 1.1, 5);
            tone(at, out, 'sine', v.f * 1.5, v.f * 1.48, .6, .008, .3);
          },
          // Build 61 HOLLOW CHOIR voices: a wet spore squelch and a dissonant choir wail. Parametric per
          // species so every infected unit sounds like the same organism in a lower, wetter register.
          infSpore({ pan = 0, vol = 1, key = 'robot' } = {}) {
            const v = (ELD[key] || ELD.robot).voice, out = panned(pan, vol * .9);
            noise(at, out, .18, .04 * v.wet + .02, 'bandpass', v.form * .8, v.form * .3, 2);
            tone(at, out, 'sine', v.f * 1.6, v.f * .5, .2, .04, .004);
            tone(at + .02, out, v.type, v.f * .9, v.f * .4, .16, .02, .004);
            tone(at, out, 'triangle', v.f * 2.3, v.f * 1.2, .1, .012);
          },
          infWail({ pan = 0, vol = 1, key = 'robot' } = {}) {
            const v = (ELD[key] || ELD.robot).voice, out = panned(pan, vol * .8);
            tone(at, out, 'sine', v.f, v.f * .97, .8, .03, .15);
            tone(at, out, 'sine', v.f * 1.414 + 3, v.f * 1.38, .8, .02, .15);
            tone(at, out, v.type, v.f * .5, v.f * .53, .85, .016, .2);
            noise(at, out, .7, .02 * v.wet + .008, 'bandpass', v.form, v.form * .5, 3);
            tone(at + .1, out, 'sine', v.f * 2.02, v.f * 1.98, .6, .008, .2);
          }
        };
        const SONGS = {
          blue: { root: 50, chords: [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]] },
          purple: { root: 52, chords: [[0, 3, 7], [1, 5, 8], [-2, 1, 5], [0, 3, 7]] },
          orange: { root: 45, chords: [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]] }
        };
        const BASS = [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0];
        const hz = n => 440 * Math.pow(2, (n - 69) / 12);
        function pad(when, f, dur) {
          for (const detune of [-7, 7]) {
            const o = ctx.createOscillator();
            const gn = ctx.createGain();
            o.type = 'triangle';
            o.frequency.value = f;
            o.detune.value = detune;
            gn.gain.setValueAtTime(0, when);
            gn.gain.linearRampToValueAtTime(.03, when + .6);
            gn.gain.linearRampToValueAtTime(.021, when + dur - .3);
            gn.gain.linearRampToValueAtTime(0, when + dur + .3);
            o.connect(gn).connect(musicFilter);
            o.start(when);
            o.stop(when + dur + .35);
          }
        }
        // In-game arrangement: a driving sawtooth bass on eighths with octave kicks, pumping off-beat
        // chord stabs, a sixteenth arpeggio, a lead motif every fourth bar, and a full kit (kick on 1
        // and 3, snare on 2 and 4, hats on eighths); combat adds sixteenth hats and an extra kick.
        const GAME_CHORDS = [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [-5, -2, 2]];
        const LEAD = [7, 10, 12, 10, 7, 5, 3, 5];
        function scheduleGameStep(when, s) {
          const song = SONGS[deckTheme] || SONGS.blue;
          const bar = Math.floor(s / 16) % 4;
          const pos = s % 16;
          const chord = GAME_CHORDS[bar].map(n => song.root + n);
          const hot = intensity;
          if (pos % 2 === 0) {
            const n = chord[0] - 12 + (pos % 8 === 6 ? 12 : 0);
            tone(when, musicFilter, 'sawtooth', hz(n), hz(n), STEP16 * 1.5, .06 + hot * .025, .005);
            tone(when, musicFilter, 'square', hz(n + 12), hz(n + 12), STEP16 * .8, .016, .004);
          }
          if (pos % 4 === 2) chord.forEach(n => tone(when, musicFilter, 'square', hz(n + 12), hz(n + 12), STEP16 * .7, .013 + hot * .006, .004));
          if (pos % (hot > .5 ? 1 : 2) === 0) {
            const n = chord[[0, 1, 2, 1, 0, 2, 1, 2][pos % 8]] + 24 + (pos >= 8 && bar % 2 ? 12 : 0);
            tone(when, musicFilter, 'square', hz(n), hz(n), STEP16 * .9, .018 + hot * .012, .003);
          }
          if (bar === 3 && pos % 2 === 0) {
            const n = song.root + 24 + LEAD[pos / 2];
            tone(when, musicFilter, 'triangle', hz(n), hz(n), STEP16 * 1.7, .04, .01);
          }
          if (pos === 0 || pos === 8 || (hot > .5 && pos === 6)) tone(when, musicFilter, 'sine', 160, 40, .2, .17, .002);
          if (pos === 4 || pos === 12) {
            noise(when, musicFilter, .16, .09, 'bandpass', 1800, 1100, .8);
            tone(when, musicFilter, 'triangle', 230, 150, .08, .04);
          }
          if (pos % 2 === 0 || hot > .5) noise(when, musicFilter, .035, .018 + hot * .012, 'highpass', 7500);
          if (pos === 14) noise(when, musicFilter, .12, .022, 'highpass', 6000);
        }
        function scheduleStep(when, s, menu = false) {
          if (!menu) return scheduleGameStep(when, s);
          const song = SONGS[deckTheme] || SONGS.blue;
          const bar = Math.floor(s / 16) % 4;
          const pos = s % 16;
          const chord = song.chords[bar].map(n => song.root + n);
          const hot = intensity;
          if (pos === 0) chord.forEach(n => pad(when, hz(n + 12), STEP16 * 16));
          if (BASS[pos] || (hot > .5 && pos % 2 === 0)) {
            const n = chord[0] - 12;
            tone(when, musicFilter, 'triangle', hz(n), hz(n), STEP16 * (hot > .5 ? 1.7 : 2.6), .085 + hot * .03, .01);
            tone(when, musicFilter, 'square', hz(n + 12), hz(n + 12), STEP16 * (hot > .5 ? 1.2 : 1.8), .02 + hot * .008, .008);
          }
          if (pos % (hot > .5 ? 1 : 2) === 0) {
            const n = chord[(hot > .5 ? pos : pos >> 1) % 3] + 24 + (pos >= 8 ? 12 : 0);
            tone(when, musicFilter, 'square', hz(n), hz(n), STEP16 * .9, .022 + hot * .01, .003);
          }
          if (hot > .35) {
            if (pos === 0 || pos === 8 || (pos === 10 && bar % 2)) tone(when, musicFilter, 'sine', 150, 42, .22, .17 * hot, .002);
            if (pos === 4 || pos === 12) {
              noise(when, musicFilter, .14, .085 * hot, 'bandpass', 1900, 1200, .8);
              tone(when, musicFilter, 'triangle', 220, 160, .08, .035 * hot);
            }
            if (pos % 2 === 1) noise(when, musicFilter, .04, .022 * hot, 'highpass', 7000);
          } else if (pos === 0 && bar % 2 === 0) tone(when, musicFilter, 'sine', 120, 40, .3, .05, .004);
        }
        return {
          sfx(name, arg) {
            if (mutedAll || !ensure()) return;
            try {
              at = ctx.currentTime + .005;
              SFX[name]?.(arg);
            } catch (_) { /* Audio stays optional. */ }
          },
          blip(freq, duration, type, volume, endFreq) {
            if (mutedAll || !ensure()) return;
            try { tone(ctx.currentTime, sfxBus, type, freq, endFreq, duration, volume, .002); } catch (_) { /* optional */ }
          },
          setMuted(value) {
            mutedAll = value;
            if (master) master.gain.setTargetAtTime(value ? 0 : .9, ctx.currentTime, .05);
          },
          setMusic(value) {
            musicOn = value;
            if (musicBus) musicBus.gain.setTargetAtTime(musicLevel(), ctx.currentTime, .1);
          },
          setSfxVolume(value) {
            sfxVolume = clamp(value, 0, 1);
            if (sfxBus) sfxBus.gain.setTargetAtTime(sfxVolume * 2.2, ctx.currentTime, .05);
            saveLevels();
          },
          setMusicVolume(value) {
            musicVolume = clamp(value, 0, 1);
            if (musicBus) musicBus.gain.setTargetAtTime(musicLevel(), ctx.currentTime, .08);
            saveLevels();
          },
          get sfxVolume() { return sfxVolume; },
          get musicVolume() { return musicVolume; },
          get musicGain() { return MUSIC_GAIN; },
          get musicOn() { return musicOn; },
          get intensity() { return intensity; },
          update(dt, state) {
            if (!ctx || mutedAll) return;
            intensity += ((state === 'combat' ? 1 : 0) - intensity) * Math.min(1, dt * .8);
            if (!musicOn || musicVolume <= 0 || state === 'off') {
              musicLive = false;
              return;
            }
            try {
              musicBus.gain.setTargetAtTime(state === 'paused' ? musicLevel() * .3 : musicLevel(), ctx.currentTime, .25);
              musicFilter.frequency.setTargetAtTime(state === 'paused' ? 650 : 2300 + intensity * 1500, ctx.currentTime, .3);
              if (!musicLive || nextStep < ctx.currentTime - .5) {
                musicLive = true;
                nextStep = ctx.currentTime + .06;
                step = 0;
              }
              while (nextStep < ctx.currentTime + .25) {
                scheduleStep(nextStep, step, state === 'menu');
                nextStep += STEP16;
                step++;
              }
            } catch (_) { /* optional */ }
          },
          // Mellowick signature from Sphere Rewind, scheduled on AUREL's context: match strike, candle,
          // galaxy pad, then the six-note sting. Follows the SOUND FX level and SOUND OFF.
          studioSting() {
            if (mutedAll || sfxVolume <= 0 || !ensure()) return false;
            try {
              const out = ctx.createGain();
              out.gain.value = Math.min(1.1, sfxVolume * 1.05);
              out.connect(master);
              stingBus = out;
              const dly = ctx.createDelay(.6);
              dly.delayTime.value = .27;
              const fb = ctx.createGain();
              fb.gain.value = .34;
              const wet = ctx.createGain();
              wet.gain.value = .3;
              dly.connect(fb);
              fb.connect(dly);
              dly.connect(wet);
              wet.connect(out);
              const noiseOf = dur => {
                const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
                const b = ctx.createBuffer(1, len, ctx.sampleRate);
                const d = b.getChannelData(0);
                for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
                return b;
              };
              const env = (ga, t, a, peak, dec) => {
                ga.gain.setValueAtTime(.0001, t);
                ga.gain.exponentialRampToValueAtTime(peak, t + a);
                ga.gain.exponentialRampToValueAtTime(.0001, t + dec);
              };
              const tn = (t, f, dur, type, peak, send) => {
                const o = ctx.createOscillator();
                const ga = ctx.createGain();
                o.type = type;
                o.frequency.value = f;
                env(ga, t, .012, peak, dur);
                o.connect(ga);
                ga.connect(out);
                if (send) {
                  const sd = ctx.createGain();
                  sd.gain.value = send;
                  ga.connect(sd);
                  sd.connect(dly);
                }
                o.start(t);
                o.stop(t + dur + .05);
              };
              const nz = (t, dur, f0, f1, q, peak, type) => {
                const b = ctx.createBufferSource();
                b.buffer = noiseOf(dur);
                const bp = ctx.createBiquadFilter();
                bp.type = type || 'bandpass';
                bp.frequency.setValueAtTime(f0, t);
                bp.frequency.exponentialRampToValueAtTime(f1, t + dur * .9);
                bp.Q.value = q;
                const ga = ctx.createGain();
                env(ga, t, .005, peak, dur);
                b.connect(bp);
                bp.connect(ga);
                ga.connect(out);
                b.start(t);
              };
              const hit = (t, f0, f1, dur, peak) => {
                const o = ctx.createOscillator();
                const ga = ctx.createGain();
                o.type = 'sine';
                o.frequency.setValueAtTime(f0, t);
                o.frequency.exponentialRampToValueAtTime(f1, t + dur * .85);
                env(ga, t, .004, peak, dur);
                o.connect(ga);
                ga.connect(out);
                o.start(t);
                o.stop(t + dur + .05);
              };
              const seq = (t0, notes, type, peak, send) => notes.forEach(n => tn(t0 + n[0], n[1], n[2], type, peak, send));
              const t = ctx.currentTime + .03;
              // 1. Match strike: two dry scrapes, then the ignition crack.
              nz(t + .78, .07, 800, 2400, .9, .14);
              nz(t + .87, .06, 1000, 3000, .9, .18);
              nz(t + .95, .28, 1600, 5200, 1, .46);
              nz(t + .95, .13, 320, 110, .7, .26, 'lowpass');
              tn(t + .96, 2600, .05, 'square', .07, 0);
              tn(t + 1.03, 3500, .035, 'square', .05, 0);
              // 2. Candle lights: whoosh, warm thump, the flame settling into a hiss.
              nz(t + 1.15, .62, 240, 2600, 1.1, .2);
              hit(t + 1.15, 175, 46, .5, .24);
              seq(t + 1.18, [[0, 392, .5], [.08, 523.25, .45], [.17, 659.25, .7]], 'triangle', .065, .45);
              nz(t + 1.5, .8, 520, 180, .5, .04);
              // 3. Galaxy bloom: a pad opening with the starfield.
              const pd = t + 1.45;
              [110, 164.81, 220, 329.63, 493.88].forEach((f, i) => {
                const o = ctx.createOscillator();
                const og = ctx.createGain();
                const lp = ctx.createBiquadFilter();
                o.type = i % 2 ? 'sawtooth' : 'triangle';
                o.frequency.value = f;
                o.detune.value = (i - 2) * 7;
                lp.type = 'lowpass';
                lp.frequency.setValueAtTime(380, pd);
                lp.frequency.exponentialRampToValueAtTime(2500, pd + 1.1);
                lp.frequency.exponentialRampToValueAtTime(800, pd + 2.3);
                env(og, pd, .35, i > 3 ? .026 : .044, 2.3);
                o.connect(lp);
                lp.connect(og);
                og.connect(out);
                const sd = ctx.createGain();
                sd.gain.value = .5;
                og.connect(sd);
                sd.connect(dly);
                o.start(pd);
                o.stop(pd + 2.5);
              });
              nz(t + 1.62, .32, 500, 6500, .8, .06, 'highpass');
              // 4. Mellowick signature: six notes at 120bpm, bell-doubled, no drum kit.
              const ch = t + 1.9;
              nz(ch, .6, 6000, 2200, .4, .1, 'highpass');
              hit(ch, 160, 48, .22, .19);
              const mel = [[0, 659.25, .2], [.22, 783.99, .2], [.44, 1046.5, .4], [.9, 1174.66, .2], [1.12, 1318.51, .2], [1.35, 1567.98, .8]];
              seq(ch, mel, 'square', .075, .55);
              mel.forEach(n => {
                tn(ch + n[0], n[1] / 2, n[2] * 1.1, 'triangle', .036, 0);
                tn(ch + n[0], n[1] * 2, n[2] * 1.6, 'sine', .018, .85);
              });
              [[0, [261.63, 329.63, 392], .85], [.9, [293.66, 369.99, 440], .45], [1.35, [261.63, 392, 523.25], 1.1]]
                .forEach(([at, chord, dur]) => chord.forEach(f => tn(ch + at, f, dur, 'triangle', .026, .3)));
              const bass = [[0, 130.81, .8], [.9, 146.83, .4], [1.35, 130.81, 1.1]];
              seq(ch, bass, 'triangle', .085, 0);
              bass.forEach(n => tn(ch + n[0], n[1] / 2, n[2], 'sine', .05, 0));
              hit(ch + 1.35, 170, 50, .3, .23);
              [3135.96, 2637, 2093, 2637].forEach((f, i) => tn(ch + 1.4 + i * .11, f, .12, 'sine', .016, .85));
              return true;
            } catch (_) {
              return false;
            }
          },
          stopSting() {
            if (stingBus && ctx) {
              try { stingBus.gain.setTargetAtTime(0, ctx.currentTime, .08); } catch (_) { /* optional */ }
            }
          },
          suspend() { if (ctx && ctx.state === 'running') ctx.suspend(); },
          unlock() { if (!mutedAll) ensure(); },
          get unlocked() { return !!ctx && ctx.state === 'running'; }
        };
      })();

      function musicState() {
        if (mode === 'menu' || mode === 'settings' || mode === 'exit') return menuClock > 4.6 ? 'menu' : 'off';
        if (mode === 'paused' || mode === 'slot') return 'paused';
        if (mode !== 'playing') return 'off';
        if (!game.floor) return 'calm';
        const p = game.player;
        return game.enemies.some(e => e.alive && e.room === game.floor.active && Math.abs(e.x - p.x) < 320) ? 'combat' : 'calm';
      }
