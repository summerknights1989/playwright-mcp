      // ---------- Build 50 clean-sheet roster: new silhouettes and animation systems, stable slots.
      // Legacy keys below remain only as compact behavior handles; every visible creature is newly drawn.
      // Dimensions, HP, spawn pools, tier bands, attacker caps, and per-hit costs stay at their Build 49 values.
      const TIER2_HP = 180;
      const TIER3_HP = 240;
      const TIER4_WARDEN_HP = 360;
      const TIER4_HUNTER_HP = 300;
      const CEIL_Y = 37;
      const SPECIES = {
        robot: { kind: 'walker', tier: 1, hp: TIER1_HP, w: 20, h: 26, name: 'RIVET HOUND', design: 'rivet', glow: '#7ff0e0', scale: 1, family: 'robot', mech: true },
        enforcer: { kind: 'walker', tier: 2, hp: TIER2_HP, w: 26, h: 32, name: 'PISTON MK.II', design: 'rivet', glow: '#7ff0e0', scale: 1, family: 'robot', mech: true },
        slime: { kind: 'slime', tier: 1, hp: TIER1_HP, w: 26, h: 18, name: 'MORROW SLUG', design: 'morrow', glow: '#a86aff', organic: true },
        sentry: { kind: 'sentry', tier: 1, hp: TIER1_HP, w: 30, h: 26, name: 'KESTREL EYE', design: 'kestrel', glow: '#7ff0e0', air: true, scale: 1, family: 'sentry', mech: true },
        sentry2: { kind: 'sentry', tier: 2, hp: TIER2_HP, w: 34, h: 30, name: 'VECTOR MK.II', design: 'kestrel', glow: '#7ff0e0', air: true, scale: 1, family: 'sentry', mech: true },
        sentry3: { kind: 'sentry', tier: 3, hp: TIER3_HP, w: 38, h: 34, name: 'PRISM MK.III', design: 'kestrel', glow: '#7ff0e0', air: true, scale: 1, family: 'sentry', mech: true },
        sentry4: { kind: 'sentry', tier: 4, hp: TIER4_HUNTER_HP, w: 42, h: 38, name: 'HALO MK.IV', design: 'kestrel', glow: '#7ff0e0', air: true, scale: 1, family: 'sentry', mech: true },
        ceiling: { kind: 'ceiling', tier: 2, hp: TIER2_HP, w: 24, h: 16, name: 'CHOIR DRIP', design: 'choir', glow: '#b698de', organic: true, ceiling: true },
        // Build 61 THE HOLLOW CHOIR: infected robot + sentry ladders (T1–T5). They reuse the STEEL
        // LEGION chassis but the corruption remaps every lamp/thruster to a sickly palette, wraps the
        // hull in goo growths, and swaps the moveset/voice. Amalgam (T5) is a brand-new fused model.
        husk: { kind: 'walker', tier: 1, hp: TIER1_HP, w: 20, h: 26, name: 'HOLLOW RIVET', design: 'rivet', glow: '#9dff5a', infected: true, scale: 1, family: 'robot', mech: true },
        infected: { kind: 'walker', tier: 2, hp: TIER2_HP, w: 26, h: 32, name: 'GRIEF HUSK', design: 'grief', glow: '#9dff5a', infected: true, scale: 1, family: 'robot', mech: true },
        ossuary: { kind: 'walker', tier: 3, hp: TIER3_HP, w: 32, h: 40, name: 'OSSUARY BULWARK', design: 'lockjaw', glow: '#7dff8a', infected: true, scale: 1, family: 'robot', mech: true, armored: true },
        pyre: { kind: 'walker', tier: 4, hp: TIER4_WARDEN_HP, w: 36, h: 46, name: 'PYRE REGENT', design: 'regent', glow: '#5affb0', infected: true, scale: 1, family: 'robot', mech: true, armored: true, hover: true },
        dirge: { kind: 'sentry', tier: 1, hp: TIER1_HP, w: 30, h: 26, name: 'DIRGE OCULUS', design: 'kestrel', glow: '#9dff5a', air: true, infected: true, scale: 1, family: 'sentry', mech: true },
        infectedSentry: { kind: 'sentry', tier: 2, hp: TIER2_HP, w: 34, h: 30, name: 'SUTURE KITE', design: 'suture', glow: '#9dff5a', air: true, infected: true, scale: 1, family: 'sentry', mech: true },
        threnody: { kind: 'sentry', tier: 3, hp: TIER3_HP, w: 38, h: 34, name: 'THRENODY PRISM', design: 'kestrel', glow: '#7dff8a', air: true, infected: true, scale: 1, family: 'sentry', mech: true },
        requiem: { kind: 'sentry', tier: 4, hp: TIER4_HUNTER_HP, w: 42, h: 38, name: 'REQUIEM HALO', design: 'kestrel', glow: '#5affb0', air: true, infected: true, scale: 1, family: 'sentry', mech: true },
        vigil: { kind: 'sentry', tier: 5, hp: 420, w: 58, h: 52, name: 'VIGIL PANOPTICON', design: 'kestrel', glow: '#3affc8', air: true, infected: true, scale: 1, family: 'sentry', mech: true },
        bigslime: { kind: 'slime', tier: 3, hp: TIER3_HP, w: 40, h: 30, name: 'BROODWELL', design: 'brood', glow: '#c27bff', organic: true, big: true, ceilDrop: true },
        warden: { kind: 'walker', tier: 3, hp: TIER3_HP, w: 32, h: 40, name: 'LOCKJAW BULWARK', design: 'lockjaw', glow: '#f4b66f', armored: true, scale: 1, family: 'robot', mech: true },
        hunter: { kind: 'slime', tier: 2, hp: TIER2_HP, w: 32, h: 24, name: 'FEVER POUNCER', design: 'fever', glow: '#b06aff', organic: true, hunter: true, ceilDrop: true },
        wardenPrime: { kind: 'walker', tier: 4, hp: TIER4_WARDEN_HP, w: 36, h: 46, name: 'CINDER REGENT', design: 'regent', glow: '#ffc25b', armored: true, scale: 1, family: 'robot', mech: true, hover: true },
        alphaHunter: { kind: 'slime', tier: 4, hp: TIER4_HUNTER_HP, w: 50, h: 36, name: 'SPINE SOVEREIGN', design: 'sovereign', glow: '#b87aff', organic: true, hunter: true, doubleLeap: true, ceilDrop: true },
        foreman: { kind: 'boss', tier: 5, hp: 900, w: 56, h: 64, name: 'SPINDLE MARSHAL', design: 'marshal', glow: '#ffb45a', boss: 'foreman', scale: 1, family: 'robot', mech: true, hover: true, title: 'THE LANCE KNOWS YOUR NAME.' },
        tarmother: { kind: 'boss', tier: 5, hp: 1000, w: 144, h: 92, name: 'MOTHER OF SILT', design: 'mother', glow: '#c27bff', organic: true, boss: 'tarmother', big: true, title: 'EVERY SHADOW IS HERS.' },
        amalgam: { kind: 'boss', tier: 5, hp: 1200, w: 60, h: 62, name: 'CHIASM ENGINE', design: 'chiasm', glow: '#3affc8', boss: 'amalgam', scale: 2, infected: true, family: 'robot', mech: true, title: 'THE AXES DO NOT AGREE.' },
        nullCantor: { kind: 'boss', tier: 5, hp: 780, w: 48, h: 58, name: 'NULL CANTOR*', design: 'cantor', glow: '#c4a0ff', boss: 'nullCantor', testOnly: true, provisional: true, title: 'PROVISIONAL TEST PATTERN.' },
        sentryBoss: { kind: 'boss', tier: 5, hp: 820, w: 62, h: 56, name: 'PANOPTICON MK.V', design: 'kestrel', glow: '#7ff0e0', boss: 'sentryBoss', scale: 1, family: 'sentry', mech: true, testOnly: true, provisional: true, title: 'EVERY ANGLE IS WATCHED.' }
      };
      const BOSS_BY_DECK = ['foreman', 'tarmother', 'amalgam'];
      const SPECIES_KEYS = Object.keys(SPECIES);
      // The room's 20-100% maps linearly into its difficulty class. Basics and Moderates cap at two
      // simultaneous attackers; Hard, Specials, and Bosses may field three.
      const TIER_CLASS = { robot: 0, enforcer: 1, slime: 0, sentry: 0, sentry2: 1, sentry3: 2, sentry4: 3, sentryBoss: 4,
        ceiling: 1, infected: 1, infectedSentry: 1, hunter: 1,
        husk: 0, ossuary: 2, pyre: 3, dirge: 0, threnody: 2, requiem: 3, vigil: 3,
        bigslime: 2, warden: 2, wardenPrime: 3, alphaHunter: 3, foreman: 4, tarmother: 4, amalgam: 4 };
      const TIER_BANDS = [[.2, .45], [.4, .65], [.6, .8], [.85, 1]];
      const BOSS_LEVEL = { foreman: .85, tarmother: .95, amalgam: 1 };
      function bandedDifficulty(species, roomDiff) {
        const cls = TIER_CLASS[species] ?? 0;
        if (cls === 4) return BOSS_LEVEL[species] || 1;
        const [lo, hi] = TIER_BANDS[cls];
        return lo + (hi - lo) * clamp((roomDiff - .2) / .8, 0, 1);
      }
      const attackerCap = e => (TIER_CLASS[e.species] ?? 0) <= 1 ? 2 : 3;
      // Build 55 goo temperament (eldritch only): per-tier attack interval [min,max] seconds, standoff
      // distance kept from the player, hop-pace multiplier, max chase range, and post-attack retreat.
      // T1 is basic — long interval, keeps its distance, rarely presses; T4 stays aggressive. The boss
      // (tarmother) keeps its own pattern timer and is untouched. Classic slimes ignore this table.
      const GOO_TEMPER = {
        slime:       { interval: [3.4, 4.8], standoff: 80, hop: 1.6,  chase: 150, retreat: .9, pause: .5 },
        hunter:      { interval: [2.6, 3.6], standoff: 58, hop: 1.25, chase: 230, retreat: .6, pause: .4 },
        bigslime:    { interval: [2.2, 3.2], standoff: 66, hop: 1.3,  chase: 210, retreat: .6, pause: .45 },
        alphaHunter: { interval: [1.3, 2.0], standoff: 26, hop: 1.0,  chase: 999, retreat: 0,  pause: .2 }
      };
      const actorH = e => e.species ? SPECIES[e.species].h : e.tier === 1 ? 30 : 16;
      // Blue introduces Basics, then Ceiling Slimes. Orange adds the Moderate and Hard roster; Purple
      // leans on the tougher classes and upgrades one enemy to a Tier 4 Special on each floor.
      function speciesPool(deck, floor) {
        let pool;
        if (deck === 0) pool = floor === 0 ? ['robot', 'robot', 'slime', 'slime', 'sentry'] : ['robot', 'slime', 'slime', 'sentry', 'ceiling'];
        else if (deck === 1) pool = ['robot', 'enforcer', 'slime', 'sentry', 'sentry2', 'ceiling', 'infected', 'infectedSentry', 'husk', 'dirge', 'hunter', 'bigslime'].concat(floor >= 1 ? ['warden', 'sentry3', 'ossuary', 'threnody'] : []);
        else pool = ['robot', 'enforcer', 'slime', 'sentry', 'sentry2', 'sentry3', 'ceiling', 'infected', 'infected', 'infectedSentry', 'infectedSentry', 'husk', 'dirge', 'ossuary', 'threnody', 'pyre', 'requiem', 'bigslime', 'bigslime', 'warden', 'hunter'].concat(floor >= 1 ? ['vigil'] : []);
        // Build 53: CHOIR OF ONE is retired from the eldritch roster — the goo family takes the ceiling
        // niche (T2–T4 slimes hang and drop). Classic keeps the original ceiling slime.
        if (!MOBS_CLASSIC) pool = pool.map(k => k === 'ceiling' ? (deck === 2 ? 'bigslime' : 'hunter') : k);
        return pool;
      }
      function enemyDef(species, x, sy, room, diff, roomStart, gateX) {
        const sp = SPECIES[species];
        return { kind: sp.kind, species, tier: sp.tier, x, sy, room, speed: 18 + Math.floor(sy % 7), hp: sp.hp, maxHp: sp.hp, min: x - 45, max: x + 45,
          lo: roomStart + 30, hi: gateX - 34, diff };
      }
      function placeEnemies(rand, list, room, diff, boss, roomStart, gateX, deck = 0, floor = 0) {
        const between = (a, b) => Math.floor(a + rand() * (b - a + 1));
        const norm = Math.max(0, Math.min(1, (diff - .2) / .8));
        const count = Math.max(5, Math.min(8, Math.round(4.6 + norm * 2.6 + (rand() - .5) * .6))) + (boss ? 1 : 0);
        const safe = room === 0 ? 660 : roomStart + 300;
        const span = gateX - 34 - 20 - safe;
        // The very first room of a run is robots only: a gentle start before the slimes and sentries.
        const pool = deck === 0 && floor === 0 && room === 0 ? ['robot'] : speciesPool(deck, floor);
        const out = [];
        let ceilings = 0, hangs = 0;
        for (let k = 0; k < count; k++) {
          const segA = safe + span * k / count;
          const segB = safe + span * (k + 1) / count;
          let species = pool[between(0, pool.length - 1)];
          if (species === 'ceiling' && ceilings >= 1) species = 'slime';
          if (species === 'ceiling') ceilings++;
          const sp = SPECIES[species];
          let ex = Math.round(segA + (segB - segA) * (.25 + rand() * .5));
          let sy = FLOOR, hang = false;
          if (sp.air) sy = between(60, 130);
          else if (sp.ceiling) sy = CEIL_Y;
          else if (!MOBS_CLASSIC && sp.ceilDrop && hangs < 2 && rand() < .35) { hang = true; hangs++; sy = CEIL_Y; }
          else {
            const ledges = list.filter(s => s.w >= 90 && s.x + s.w / 2 >= segA && s.x + s.w / 2 <= segB);
            if (ledges.length && rand() < .6) {
              const ledge = ledges[between(0, ledges.length - 1)];
              ex = Math.round(ledge.x + ledge.w / 2);
              sy = ledge.y;
            }
          }
          const def = enemyDef(species, ex, sy, room, diff, roomStart, gateX);
          if (hang) def.hang = true;
          out.push(def);
        }
        return out;
      }
      // Purple: about one special per floor, never in the floor's first room.
      function addSpecial(rand, enemies) {
        const ground = enemies.filter(e => e.room > 0 && (e.kind === 'walker' || e.kind === 'slime'));
        const candidates = ground.length ? ground : enemies.filter(e => e.room > 0);
        if (!candidates.length) return;
        const pick = candidates[Math.floor(rand() * candidates.length)];
        const species = pick.kind === 'sentry' ? 'sentry4' : pick.kind === 'slime' || (pick.kind !== 'walker' && rand() < .5) ? 'alphaHunter' : 'wardenPrime';
        const sp = SPECIES[species];
        Object.assign(pick, { species, kind: sp.kind, tier: sp.tier, hp: sp.hp, maxHp: sp.hp, sy: sp.air ? pick.sy : (pick.kind === 'walker' || pick.kind === 'slime' ? pick.sy : FLOOR) });
      }
      function generateFloor(seed, deck = 0, floor = 0) {
        const layoutRand = seededRandom(hashSeed(seed, deck, floor, 'layout'));
        const spawnRand = seededRandom(hashSeed(seed, deck, floor, 'spawns'));
        const decorRand = seededRandom(hashSeed(seed, deck, floor, 'decor'));
        const bossFloor = floor === FLOORS_PER_DECK - 1;
        // Shuffle bag: five different room types per floor. The deck's final room is the arena
        // (the boss itself arrives in a later stage).
        const bag = ROOM_TYPE_KEYS.slice();
        for (let i = bag.length - 1; i > 0; i--) {
          const j = Math.floor(layoutRand() * (i + 1));
          [bag[i], bag[j]] = [bag[j], bag[i]];
        }
        const platforms = [];
        const enemies = [];
        const rooms = [];
        for (let room = 0; room < FLOOR_ROOMS; room++) {
          const boss = bossFloor && room === FLOOR_ROOMS - 1;
          const typeKey = boss ? 'reactor' : bag[room % bag.length];
          const type = ROOM_TYPES[typeKey];
          const roomStart = room * ROOM_W;
          const gateX = GATE_XS[room];
          const end = gateX - 70;
          const startX = roomStart + (room === 0 ? 230 : 90);
          const list = type.island ? buildIsland(layoutRand, startX, end) : buildChain(layoutRand, type, startX, end);
          platforms.push(...list);
          const diff = roomDifficulty(deck, floor, room);
          rooms.push({ type: typeKey, name: boss ? 'ARENA' : type.name, diff, boss });
          if (boss) {
            // The arena: two escorts and the deck's boss on the far floor.
            enemies.push(...placeEnemies(spawnRand, list, room, diff, false, roomStart, gateX, deck, floor).slice(0, 2));
            enemies.push(enemyDef(BOSS_BY_DECK[deck] || 'foreman', gateX - 260, FLOOR, room, diff, roomStart, gateX));
          } else enemies.push(...placeEnemies(spawnRand, list, room, diff, boss, roomStart, gateX, deck, floor));
        }
        if (deck === 2) addSpecial(spawnRand, enemies);
        return { seed, deck, floor, platforms, enemies, rooms, layout: buildDecorLayout(decorRand) };
      }
      function generateLevel(seed) {
        return generateFloor(seed, 0, 0);
      }
      const seedParam = urlParams.get('seed');
      // Airlocks sit in from the world edges so the D-pad (left) and FIRE/DASH (right) never cover them.
      const SPAWN_X = 150;
      const EXIT_X = WORLD_W - 130;
      // The last gate keeps its original spot (the vestibule pushes only the exit rightward), so the exit
      // door now stands ~220px clear of the last large door instead of ~70px.
      const GATE_XS = Array.from({ length: FLOOR_ROOMS }, (_, r) => (r < FLOOR_ROOMS - 1 ? (r + 1) * ROOM_W - 20 : EXIT_X - 72 - EXIT_VESTIBULE));

      const ui = {
        overlay: document.getElementById('overlay'),
        menu: document.getElementById('menuPanel'),
        pause: document.getElementById('pausePanel'),
        end: document.getElementById('endPanel'),
        hud: document.getElementById('hud'),
        health: document.getElementById('health'),
        hpValue: document.getElementById('hpValue'),
        objective: document.getElementById('objective'),
        side: document.querySelector('.hud-side'),
        credits: document.getElementById('credits'),
        weaponLabel: document.getElementById('weaponLabel'),
        weapon: document.getElementById('weaponName'),
        powerMeter: document.getElementById('powerMeter'),
        heatMeter: document.getElementById('heatMeter'),
        heatHead: document.querySelector('.hud-heat-head'),
        heatText: document.getElementById('heatText'),
        fireStick: document.querySelector('.fire-stick'),
        dpad: document.querySelector('.dpad-cross'),
        swap: document.getElementById('weaponButton'),
        snapGraphic: document.getElementById('snapGraphic'),
        swapNumber: document.getElementById('swapNumber'),
        swapCaption: document.getElementById('swapCaption'),
        pauseSkillLabel: document.getElementById('pauseSkillLabel'),
        pauseSnapGuide: document.getElementById('pauseSnapGuide'),
        fullscreen: document.getElementById('fullscreenButton'),
        pauseFullscreenNotice: document.getElementById('pauseFullscreenNotice'),
        bootLayer: document.getElementById('bootLayer'),
        bootPanel: document.getElementById('bootPanel'),
        bootSteps: document.getElementById('bootSteps'),
        bootTitle: document.getElementById('bootTitle'),
        bootStatus: document.getElementById('bootStatus'),
        bootActions: document.getElementById('bootActions'),
        bootGo: document.getElementById('bootGo'),
        bootGoLabel: document.getElementById('bootGoLabel'),
        bootAlt: document.getElementById('bootAlt'),
        bootFallback: document.getElementById('bootFallback'),
        bootCompact: document.getElementById('bootCompact'),
        touch: document.getElementById('touchControls'),
        toast: document.getElementById('toast'),
        toastTitle: document.getElementById('toastTitle'),
        toastSub: document.getElementById('toastSub'),
        roomTag: document.getElementById('roomTag'),
        endTitle: document.getElementById('endTitle'),
        endText: document.getElementById('endText'),
        endCode: document.getElementById('endCode'),
        endStats: document.getElementById('endStats'),
        mute: document.getElementById('muteButton'),
        music: document.getElementById('musicButton'),
        titleMenu: document.getElementById('titleMenu'),
        titleStart: document.getElementById('titleStart'),
        titleSettings: document.getElementById('titleSettings'),
        titleExit: document.getElementById('titleExit'),
        settings: document.getElementById('settingsPanel'),
        setSound: document.getElementById('setSound'),
        setMusic: document.getElementById('setMusic'),
        setFullscreen: document.getElementById('setFullscreen'),
        exitPanel: document.getElementById('exitPanel'),
        musicSlider: document.getElementById('musicSlider'),
        sfxSlider: document.getElementById('sfxSlider'),
        musicValue: document.getElementById('musicValue'),
        sfxValue: document.getElementById('sfxValue'),
        fullscreenToggle: document.getElementById('fullscreenToggle'),
        settingsDone: document.getElementById('settingsDone'),
        tapStart: document.getElementById('tapStart'),
        tapStartLabel: document.getElementById('tapStartLabel'),
        hpCanvas: document.getElementById('hpCanvas'),
        slotPanel: document.getElementById('slotPanel'),
        slotTitle: document.getElementById('slotTitle'),
        slotSub: document.getElementById('slotSub'),
        slotCards: document.getElementById('slotCards'),
        slotDiscard: document.getElementById('slotDiscard'),
        slotRoll: document.getElementById('slotRoll'),
        spinPrompt: document.getElementById('spinPrompt'),
        slotCoins: document.getElementById('slotCoins'),
        slotReels: document.getElementById('slotReels'),
        powerValue: document.getElementById('powerValue'),
        pauseButton: document.getElementById('pauseButton'),
        indexPanel: document.getElementById('indexPanel'),
        indexList: document.getElementById('indexList'),
        indexBack: document.getElementById('indexBack'),
        indexTabEnemies: document.getElementById('indexTabEnemies'),
        indexTabWeapons: document.getElementById('indexTabWeapons'),
        indexDetail: document.querySelector('#indexPanel .index-detail'),
        indexDetailCanvas: document.getElementById('indexDetailCanvas'),
        indexDetailIcon: document.getElementById('indexDetailIcon'),
        indexDetailLocked: document.getElementById('indexDetailLocked'),
        indexDetailName: document.getElementById('indexDetailName'),
        indexDetailSub: document.getElementById('indexDetailSub'),
        indexDetailStats: document.getElementById('indexDetailStats'),
        titleIndex: document.getElementById('titleIndex'),
        pauseIndexButton: document.getElementById('pauseIndexButton')
      };

      const keys = new Set();
      const touchPointers = new Map();
      let dpadPointer = null;
      const dpadHeld = { left: false, right: false, jump: false, down: false };
      const touchAim = { pointer: null, x: 0, y: 0, rx: 0, ry: 0, ox: 0, oy: 0, radius: 60 };
      const AIM_DEADZONE = .22;
      let mouseAim = null;
      let padAim = null;
      let snapSweep = 0;
      let heatKick = 0;
      let snapGesture = null;
      let mouseFire = false;
      let previousJump = false;
      let padPrevious = { jump: false, lb: false, rb: false, pause: false };
      let game;
      // The run: seed, deck (0 blue, 1 orange, 2 purple), floor within the deck, totals across floors.
      let run = { seed: 0, deck: 0, floor: 0, kills: 0, time: 0 };
      let lift = null;
      let mode = 'menu';
      let camera = 0;
      let visualTime = 0;
      let cssW = 0;
      let cssH = 0;
      let dpr = 1;
      let lastFrame = 0;
      let accumulator = 0;
      let toastTimeout;
      let roomTimeout;
      let audio;
      let muted = false;
      let compactAllowed = false;
      // Boot: 'gate' (rotate/fullscreen prompts) -> 'studio' (Mellowick splash) -> 'done' (AUREL title).
      // ?boot=0 skips straight to the title for testing.
      const boot = { phase: urlParams.get('boot') === '0' || catalogMode ? 'done' : 'gate', stage: undefined, t: 0, studioT: 0, pending: false, sting: false };
      const bootBlocking = () => !!boot.stage;

      document.body.classList.toggle('touch-device', navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches);
      const portraitMedia = matchMedia('(orientation: portrait)');

      const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
      const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
      const touchPortrait = () => document.body.classList.contains('touch-device') && portraitMedia.matches;
      const standaloneMode = () => matchMedia('(display-mode: standalone)').matches ||
        matchMedia('(display-mode: fullscreen)').matches || !!navigator.standalone;
      const needsFullscreenGate = () => document.body.classList.contains('touch-device') && !standaloneMode();
      const fullscreenSupported = () => !!document.documentElement.requestFullscreen && document.fullscreenEnabled !== false;

      function deckLabel(deck, floor, room) {
        return `${DECKS[deck].name} DECK ${String(floor * FLOOR_ROOMS + room + 1).padStart(2, '0')}`;
      }

      function initEnemy(e, i = 0) {
        const A = aggression(e.species ? bandedDifficulty(e.species, e.diff ?? .45) : (e.diff ?? .45));
        const sp = e.species ? SPECIES[e.species] : null;
        const gooHang = !MOBS_CLASSIC && !!e.hang && !!sp?.ceilDrop;
        const y = !sp ? (e.tier === 1 ? (e.sy ?? FLOOR) - 30 : e.kind === 'drone' ? 169 : FLOOR - 16)
          : sp.air ? e.sy : (sp.ceiling || gooHang) ? CEIL_Y : (e.sy ?? FLOOR) - sp.h;
        return { ...e, A, y, baseY: y, hanging: !!sp?.ceiling || gooHang,
          artSeed: (Math.random() * 4096) | 0,
          dir: i % 2 ? 1 : -1, alive: true, intent: null, lastIntent: null, streak: 0,
          windup: 0, windupMax: 1, chargeTime: 0, chargeDir: 1, attackTimer: A.interval * (.5 + Math.random() * .4),
          vy: 0, grounded: !sp?.air && !sp?.ceiling && !gooHang, surface: null, dropTime: 0, jumpCd: .8 + Math.random() * 1.2, jumpVx: 0, seekX: null, flingTime: 0,
          squash: 0, recover: 0, volley: 0, volleyT: 0, floorT: 0, stun: 0, reclimbCd: 5 + Math.random() * 4 };
      }
      // A slime that bursts out of something mid-fight joins the room awake.
      function spawnSpecies(species, x, feetY, room, diff, extra = {}) {
        const def = enemyDef(species, x, feetY, room, diff, room * ROOM_W, GATE_XS[room]);
        const e = { ...initEnemy(def, game.enemies.length), awareness: 2, calmT: 2, ...extra };
        if (extra.hp !== undefined && extra.maxHp === undefined) e.maxHp = extra.hp;
        game.enemies.push(e);
        return e;
      }
      function makeGame(variant = 'floor', carry = null) {
        const floor = variant === 'floor';
        const stitch = variant === 'stitch';
        const spawnX = stitch ? 170 : floor ? SPAWN_X - 8 : 1092;
        const level = floor ? generateFloor(run.seed, run.deck, run.floor) : null;
        const made = {
          variant, worldWidth: stitch ? LAB_W : WORLD_W, seed: level ? level.seed : 0, layout: level ? level.layout : SHIP_LAYOUT,
          lootRand: level ? seededRandom(hashSeed(run.seed, run.deck, run.floor, 'loot')) : Math.random,
          ground: stitch ? stitchGround : ground,
          platforms: level ? level.platforms : stitch ? [stitchPlatform] : platforms,
          surfaces: level ? ground.concat(level.platforms) : stitch ? stitchGround.concat(stitchPlatform) : surfaces,
          player: {
            x: spawnX, y: FLOOR - 26, w: 16, h: 26, vx: 0, vy: 0,
            face: 1, grounded: true, coyote: .1, jumpBuffer: 0,
            fireCd: 0, muzzle: 0, invuln: 0, launchTime: 0, hp: 10, maxHp: 10,
            animPhase: 0, animMove: 0, landing: 0, turn: 0, aim: 0, recoil: 0, aimX: 1, aimY: 0, dropTime: 0,
            weapon: floor ? 'red' : stitch ? 'pulse' : 'blaster', power: 1, skillCd: 0, dash: null, downHeld: false,
            heat: 0, overheatTime: 0, overheated: false, charge: 0, heatAim: null, arcOn: false, arc: null, stun: 0,
            hairX: 0, hairY: 0, hairVX: 0, hairVY: 0, capeX: 0, capeY: 0, capeVX: 0, capeVY: 0, motionFace: 1,
            safeX: spawnX, safeY: FLOOR - 26
          },
          gate: { x: 1614, w: 20, hp: 3, open: stitch || floor, seen: false, hintCd: 0 },
          floor: floor ? {
            rooms: GATE_XS.map((x, i) => ({ ...level.rooms[i], gate: { x, w: 20, open: false }, cleared: false, lit: i === 0 ? 1 : 0, litT: i === 0 ? 1 : -1 })),
            active: 0, drops: [], skillFx: null, usedSkill: false, hintCd: 0, attackCooldown: 0,
            intro: { t: 0, closed: false }, outro: null, exitOpen: 0
          } : null,
          circuit: stitch ? {
            nodes: [{ x: 268, y: 181, charged: false }, { x: 493, y: 181, charged: false }],
            rail: { x: 268, y: 181, w: 225 }, timer: 0,
            door: { x: 640, w: 22, open: false },
            exitGate: { x: 760, w: 18, open: false },
            beacon: { x: 610, y: 99, taken: false }, snaps: 0, hintCd: 0
          } : null,
          upgrade: { x: 265, y: 131, taken: stitch || floor },
          heals: stitch || floor ? [] : [{ x: 794, y: 139, taken: false }, { x: 1900, y: 178, taken: false }],
          enemies: (floor ? level.enemies : stitch ? [{ kind: 'walker', x: 565, min: 475, max: 610, speed: 16, hp: 4, shot: 2.5 }] : enemyDefs)
            .map(initEnemy),
          bullets: [], particles: [], defeated: 0, elapsed: 0, shake: 0,
          lastRoom: -1
        };
        // A new floor keeps the run's HP, power, and gun.
        if (carry) Object.assign(made.player, { hp: carry.hp, maxHp: carry.maxHp, power: carry.power, weapon: carry.weapon });
        if (floor) made.floor.slot = null;
        if (floor) made.floor.orbs = [];
        if (floor) made.floor.drones = [];
        if (floor) made.floor.cases = [];
        if (floor) made.floor.puddles = [];
        if (floor) made.floor.corpses = [];
        if (floor) made.floor.beams = [];
        return made;
      }
      // Build 62: when the screen height changes mid-run (mobile URL bar / rotation), the floor moves; shift
      // the active game's geometry by the same delta so platforms, entities, and pickups stay aligned. The
      // surface list is rebuilt (not shifted twice) since it shares the ground/platform objects.
      function shiftGameY(dy) {
        if (!dy || !game) return;
        const shift = o => { if (o && typeof o.y === 'number') o.y += dy; };
        (game.ground || []).forEach(shift);
        (game.platforms || []).forEach(shift);
        game.surfaces = (game.ground || []).concat(game.platforms || []);
        const p = game.player; if (p) { p.y += dy; p.safeY += dy; }
        // Build 71: hanging slimes are pinned to the ceiling (CEIL_Y), which never moves when the field
        // expands downward. Shifting them with the floor detached them mid-wall on stretched strands
        // (user report). Leave ceiling-hangers anchored; everything else drops with the floor.
        (game.enemies || []).forEach(e => { if (e.hanging) return; if (typeof e.y === 'number') e.y += dy; if (typeof e.sy === 'number') e.sy += dy; });
        (game.bullets || []).forEach(shift);
        (game.particles || []).forEach(shift);
        const f = game.floor;
        if (f) {
          (f.drops || []).forEach(shift); (f.puddles || []).forEach(shift);
          (f.corpses || []).forEach(shift); (f.beams || []).forEach(shift);
          (f.orbs || []).forEach(shift); shift(f.slot);
        }
        const c = game.circuit;
        if (c) { (c.nodes || []).forEach(shift); shift(c.rail); shift(c.beacon); }
        shift(game.upgrade);
        (game.heals || []).forEach(shift);
      }
