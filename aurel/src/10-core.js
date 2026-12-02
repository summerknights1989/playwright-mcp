    (() => {
      'use strict';

      const canvas = document.getElementById('game');
      const screen = canvas.getContext('2d', { alpha: false });
      const textCanvas = document.getElementById('worldText');
      const textContext = textCanvas.getContext('2d');
      const scene = document.createElement('canvas');
      let g = scene.getContext('2d', { alpha: false });
      // Build 67: temporarily redirect the shared draw helpers (rect/fillPoly/pixelCircle all read `g`)
      // to an offscreen context so the Index can bake real sprite thumbnails without touching the scene.
      function withContext(ctx, fn) { const prev = g; g = ctx; try { fn(); } finally { g = prev; } }
      const fontFamily = getComputedStyle(document.documentElement).fontFamily;
      const worldLabels = [];
      const BASE_H = 240;
      let FLOOR = 194;
      const ROOM_W = 1280;
      const FLOOR_ROOMS = 5;
      // Build 62: a clear airlock vestibule after the last room so the exit door sits well to the right
      // of the last room-separating gate instead of crowding it. Ground spans WORLD_W, so it extends too.
      const EXIT_VESTIBULE = 150;
      const WORLD_W = ROOM_W * FLOOR_ROOMS + EXIT_VESTIBULE;
      const LAB_W = 840;
      let L1 = 154;
      let L2 = 114;
      const FLOOR_NUMBER = 1;
      const BUILD = 75;
      const POWER_MAX = 20; // 15 live levels + 5 stored; damage, range and looks cap at 15
      const POWER_LIVE = 15;
      const powerTier = power => Math.min(POWER_LIVE, power) >= 15 ? 3 : power >= 10 ? 2 : power >= 5 ? 1 : 0;
      const SNAP_CD = 1.3;
      const PLAYER_SPEED = 168;
      const DASH_REACH = 92;
      const SPIN_COST = 5;
      const WALL_MODULE = 160;
      const WALL_BAY = 320;
      const ENV_LIGHT = '#9cc3dd';
      const STEP = 1 / 60;
      const LOOK_OVERRIDES = {
        foundry: {
          '#0b1020': '#160f1b', '#172138': '#2c202c', '#26334c': '#493642',
          '#52617d': '#887070', '#10182c': '#241523', '#0b1630': '#23172a',
          '#1c3446': '#473038', '#242b47': '#51343d', '#2b3149': '#573643',
          '#182238': '#30222e', '#111a2e': '#241825',
          '#f4e8c7': '#ffe9cc', '#b9b8b4': '#cdb5a7', '#706b83': '#756070',
          '#80dec6': '#b8f0c2', '#81e3dc': '#9ce9d5', '#f4b66f': '#ffc471',
          '#ef746f': '#ff725c', '#8889b5': '#ad777e',
          '#a6a7a4': '#d7bbaa', '#a8aaac': '#c9a99b'
        },
        prism: {
          '#0b1020': '#10101f', '#172138': '#282443', '#26334c': '#3d335d',
          '#52617d': '#796a9d', '#10182c': '#1c1937', '#0b1630': '#171735',
          '#1c3446': '#33274b', '#242b47': '#39284f', '#2b3149': '#402b55',
          '#182238': '#26213d', '#111a2e': '#1c1a37',
          '#f4e8c7': '#f4eefc', '#b9b8b4': '#b4a8ca', '#706b83': '#64547f',
          '#80dec6': '#d6f76f', '#81e3dc': '#8ae9ef', '#f4b66f': '#f8a3d2',
          '#ef746f': '#fc6378', '#8889b5': '#bda4f6',
          '#a6a7a4': '#b1acd3', '#a8aaac': '#aaa7cf'
        }
      };
      const urlParams = new URLSearchParams(location.search);
      document.body.classList.toggle('ui-v44', urlParams.get('ui') !== 'classic');
      const requestedLook = urlParams.get('look');
      const devPower = urlParams.get('dev') === '1' ? Number(urlParams.get('power')) : NaN;
      const look = requestedLook === 'foundry' || requestedLook === 'prism' ? requestedLook : 'midnight';
      const catalogMode = urlParams.get('dev') === 'assets' || urlParams.get('dev') === 'ui' || urlParams.get('dev') === 'hero' || urlParams.get('dev') === 'mobs';
      const uiCatalog = urlParams.get('dev') === 'ui';
      const heroCatalog = urlParams.get('dev') === 'hero';
      const mobCatalog = urlParams.get('dev') === 'mobs';
      // Deck themes: environment colors are authored once in blue and mapped per act; warnings stay amber/red.
      const THEME_SHIFT = {
        blue: null,
        purple: { hue: 52, sat: 1.05, light: 1, fixed: { '#80dec6': '#d6b4ff', '#7fe0d0': '#d8a8ff', '#2f6f74': '#5a3f86' } },
        orange: { hue: 178, sat: 1.12, light: 1.04, fixed: { '#80dec6': '#ffcf86', '#7fe0d0': '#ffcf7a', '#2f6f74': '#7a5530' } }
      };
      const THEME_NAMES = Object.keys(THEME_SHIFT);
      const themeCache = new Map();
      const requestedTheme = urlParams.get('theme');
      let deckTheme = THEME_NAMES.includes(requestedTheme) ? requestedTheme : 'blue';
      function T(color) {
        const shift = THEME_SHIFT[deckTheme];
        if (!shift || typeof color !== 'string' || color.length !== 7 || color[0] !== '#') return color;
        const key = deckTheme + color;
        let out = themeCache.get(key);
        if (out) return out;
        out = shift.fixed[color];
        if (!out) {
          const r = parseInt(color.slice(1, 3), 16) / 255;
          const gr = parseInt(color.slice(3, 5), 16) / 255;
          const b = parseInt(color.slice(5, 7), 16) / 255;
          const max = Math.max(r, gr, b);
          const min = Math.min(r, gr, b);
          const l = (max + min) / 2;
          let h = 0;
          let s = 0;
          if (max !== min) {
            const d = max - min;
            s = l > .5 ? d / (2 - max - min) : d / (max + min);
            h = 60 * (max === r ? (gr - b) / d + (gr < b ? 6 : 0) : max === gr ? (b - r) / d + 2 : (r - gr) / d + 4);
          }
          const nh = ((h + shift.hue) % 360 + 360) % 360;
          const ns = Math.min(1, s * shift.sat);
          const nl = Math.min(1, l * shift.light);
          const c = (1 - Math.abs(2 * nl - 1)) * ns;
          const x = c * (1 - Math.abs((nh / 60) % 2 - 1));
          const m = nl - c / 2;
          const rgb = nh < 60 ? [c, x, 0] : nh < 120 ? [x, c, 0] : nh < 180 ? [0, c, x] : nh < 240 ? [0, x, c] : nh < 300 ? [x, 0, c] : [c, 0, x];
          out = '#' + rgb.map(v => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('');
        }
        themeCache.set(key, out);
        return out;
      }
      const lookColors = LOOK_OVERRIDES[look];
      const colorCache = new Map();
      document.documentElement.dataset.look = look;

      // Hit tint: while set, every palette colour drawn is mixed toward the tint, so a flash follows the
      // sprite's own shape instead of a box over it.
      let tintColor = null;
      let tintK = 0;
      const tintCache = new Map();
      // Build 61 CORRUPTION: while an infected chassis is drawn, this map remaps the STEEL LEGION's
      // lamp / thruster hexes to the species' sickly palette. Scoped on/off around each infected body
      // so the uninfected family and the rest of the scene are untouched.
      let corruptMap = null;
      function tintMix(color, tint, k) {
        const key = color + tint + k;
        let out = tintCache.get(key);
        if (out) return out;
        const c = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
        const t = [1, 3, 5].map(i => parseInt(tint.slice(i, i + 2), 16));
        out = '#' + c.map((v, i) => Math.round(v + (t[i] - v) * k).toString(16).padStart(2, '0')).join('');
        tintCache.set(key, out);
        return out;
      }
      function lookColor(color) {
        if (corruptMap && typeof color === 'string' && color[0] === '#' && color.length === 7) {
          const swap = corruptMap[color];
          if (swap) color = swap;
        }
        if (tintK > 0 && typeof color === 'string' && color[0] === '#' && color.length === 7) color = tintMix(color, tintColor, Math.round(tintK * 8) / 8);
        if (!lookColors || color[0] !== '#' || color.length !== 7) return color;
        if (colorCache.has(color)) return colorCache.get(color);
        let result = lookColors[color];
        if (!result) {
          const r = parseInt(color.slice(1, 3), 16);
          const g = parseInt(color.slice(3, 5), 16);
          const b = parseInt(color.slice(5, 7), 16);
          let channels;
          if (Math.max(r, g, b) - Math.min(r, g, b) < 18 && Math.max(r, g, b) > 70) {
            channels = look === 'foundry'
              ? [r * 1.06 + 5, g * .91 + 4, b * .84 + 4]
              : [r * .89 + 4, g * .91 + 4, b * 1.07 + 4];
          } else {
            channels = look === 'foundry'
              ? [r * .74 + g * .25 + b * .4 + 6, r * .22 + g * .6 + b * .08 + 1, r * .22 + g * .22 + b * .38]
              : [r * .65 + g * .02 + b * .48, r * .05 + g * .55 + b * .13, r * .2 + g * .18 + b * .9 + 6];
          }
          result = `#${channels.map(value => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0')).join('')}`;
        }
        colorCache.set(color, result);
        return result;
      }

      const PAL = {
        void: '#0b1020', wall: '#172138', wallLight: '#26334c', line: '#52617d',
        cream: '#f4e8c7', suitShade: '#b9b8b4', suitDark: '#706b83',
        pulse: '#80dec6', visor: '#81e3dc', warm: '#f4b66f', danger: '#ef746f', life: '#5fe38a',
        purple: '#8889b5', alien: '#b698de', deep: '#10182c'
      };
      // Royal Cobalt ranger: white/gold/blond carry contrast on every deck; cobalt stays an accent.
      // Hero palettes. 'classic' is the approved Royal Cobalt baseline; 'ice' is design C (Ice Scout) from
      // aesthetics/aurel-designs.png: pale cool skin with a rosy cheek, teal-white plates over navy panels,
      // silver trim, a long navy coat, violet gem, the same yellow-blond hair. ?hero=ice previews it.
      const HERO_PALETTES = {
        classic: {
          outline: '#0b0814', hair: '#f6d35c', hairShade: '#c9952c', hairLight: '#fff4b8',
          skin: '#f2c8a2', skinShade: '#d09a72', eye: '#1d2a5c', cheek: null,
          armor: '#f5f6fc', armorShade: '#c3c9de', suit: '#3563e6', suitShade: '#2443a8',
          gold: '#f4c24f', goldShade: '#b5832e', glow: '#7ff0e0', boot: '#eef0f8', bootShade: '#a3aac2',
          cape: '#2d55d0', capeLight: '#4a78f0', capeShade: '#1b3088', lining: '#f0c35a', gun: '#4a5570', capeLen: 14
        },
        ice: {
          outline: '#0b0814', hair: '#f6d35c', hairShade: '#c9952c', hairLight: '#fff4b8',
          skin: '#f3e4de', skinShade: '#d4b3b3', eye: '#243a6a', cheek: '#f0a8b0',
          armor: '#e6f6f4', armorShade: '#b3d1d0', suit: '#1e2f66', suitShade: '#13204a',
          gold: '#cfd8e3', goldShade: '#8a98ab', glow: '#b698de', boot: '#e6f6f4', bootShade: '#9fb6b8',
          cape: '#1b2a5a', capeLight: '#2c4284', capeShade: '#10193a', lining: '#cfd8e3', gun: '#4a5570', capeLen: 18
        },
        // Build 64 AUREL: the sharpened default. Same blonde + royal-cobalt cape identity as classic,
        // but with extra highlight tiers (suitLight/goldLight/gunLight), a brighter teal tech-glow and a
        // subtler cheek so the sculpted pauldrons, visor sensor and chest core read at integer zoom.
        aurel: {
          outline: '#0a0712', hair: '#ffd95e', hairShade: '#c78f28', hairLight: '#fff7c8',
          skin: '#f4cba4', skinShade: '#cf9668', eye: '#16224e', cheek: '#e8a07e',
          armor: '#fbfcff', armorShade: '#b9c2dc', suit: '#3a6cf0', suitShade: '#213f9e', suitLight: '#6f97ff',
          gold: '#ffcf5e', goldShade: '#b07d24', goldLight: '#fff0b0', glow: '#86ffe8', boot: '#f2f4fc', bootShade: '#9aa3c0',
          cape: '#2f59dc', capeLight: '#5a86ff', capeShade: '#182c7e', lining: '#ffcf5e', gun: '#525f7e', gunLight: '#7c8aa8', capeLen: 15
        }
      };
      // Build 64: the sharpened Aurel is the default hero. ?hero=classic keeps the original Royal Cobalt
      // baseline reachable (mirrors ?mobs=classic); ?hero=ice / ?hero=d keep the earlier explorations.
      const heroParam = new URLSearchParams(location.search).get('hero');
      const HERO_MODEL = heroParam === 'classic' ? 'classic' : heroParam === 'ice' ? 'ice' : heroParam === 'd' ? 'd' : 'aurel';
      const RANGER = HERO_PALETTES[HERO_MODEL === 'ice' || HERO_MODEL === 'd' ? 'ice' : 'classic'];
      const AUREL = HERO_PALETTES.aurel;
      // Build 65: Aurel's flyby drone + reward cases replace the slot machine by default.
      // ?reward=slot keeps the original machine reachable as the rollback baseline.
      const REWARD_MODE = new URLSearchParams(location.search).get('reward') === 'slot' ? 'slot' : 'case';
      // Enemy case-drop balance: a mini token rolls bronze (common) or silver (rarer). Room 3 still
      // guarantees silver; Room 5 guarantees gold. ?silverchance=X overrides the silver share.
      const CASE_SILVER_CHANCE = Math.max(0, Math.min(1, parseFloat(new URLSearchParams(location.search).get('silverchance')) || .3));
      const ROOMS = ['WEST HANGAR', 'SERVICE CONCOURSE', 'REACTOR WING'];
      let ground = [{ x: 0, w: WORLD_W, y: FLOOR }];
      let stitchGround = [{ x: 0, w: 300, y: FLOOR }, { x: 460, w: 380, y: FLOOR }];
      let stitchPlatform = { x: 420, w: 420, y: 119 };
      let platforms = [
        { x: 210, w: 150, y: L1 }, { x: 330, w: 110, y: L2 }, { x: 540, w: 120, y: L1 },
        { x: 770, w: 170, y: L1 }, { x: 880, w: 140, y: L2 }, { x: 1080, w: 120, y: L1 },
        { x: 1370, w: 130, y: L1 }, { x: 1570, w: 160, y: L1 }, { x: 1670, w: 150, y: L2 },
        { x: 1890, w: 120, y: L1 }, { x: 2050, w: 120, y: L2 }, { x: 2170, w: 150, y: L1 },
        { x: 2390, w: 110, y: L1 },
        { x: 2660, w: 140, y: L1 }, { x: 2760, w: 130, y: L2 }, { x: 2970, w: 170, y: L1 },
        { x: 3220, w: 130, y: L1 }, { x: 3320, w: 160, y: L2 }, { x: 3530, w: 120, y: L1 }
      ];
      let surfaces = ground.concat(platforms);
      const enemyDefs = [
        { kind: 'walker', x: 451, min: 393, max: 505, speed: 17, hp: 2, shot: 1.4 },
        { kind: 'walker', x: 700, min: 655, max: 745, speed: 20, hp: 2, shot: 2.1 },
        { kind: 'walker', x: 978, min: 918, max: 1036, speed: 20, hp: 2, shot: 2.0 },
        { kind: 'drone', x: 1154, min: 1112, max: 1210, speed: 19, hp: 2, shot: 2.8 },
        { kind: 'walker', x: 1430, min: 1335, max: 1530, speed: 18, hp: 2, shot: 1.6 },
        { kind: 'walker', x: 1825, min: 1740, max: 1925, speed: 20, hp: 2, shot: 2.1 },
        { kind: 'drone', x: 2135, min: 2090, max: 2185, speed: 19, hp: 2, shot: 2.5 },
        { kind: 'walker', x: 2260, min: 2197, max: 2310, speed: 19, hp: 2, shot: 1.7 }
      ];
      const TIER1_HP = 120;
      const HEAT_MAX = 30;
      const HEAT_WARN = HEAT_MAX * .75;
      const HEAT_DECAY = 10.125; // 1.5x the Build 13 rate: a full overheat clears in about 2.5s
      const OVERHEAT_TIME = HEAT_MAX / HEAT_DECAY;
      const SHOT_EDGE = 8;
      const SHOT_TOP = 30;
      let floorEnemyDefs = [
        [700, FLOOR, 0, 18], [855, L1, 0, 20], [1140, FLOOR, 0, 22],
        [1500, FLOOR, 1, 21], [1745, L2, 1, 22], [2245, L1, 1, 24],
        [3055, L1, 2, 21], [3400, L2, 2, 24], [3620, FLOOR, 2, 23]
      ].map(([x, sy, room, speed]) => ({ kind: 'walker', tier: 1, x, sy, room, speed, hp: TIER1_HP,
        min: x - 45, max: x + 45, lo: room * ROOM_W + 30, hi: room === 2 ? WORLD_W - 134 : (room + 1) * ROOM_W - 44 }));
      const floorRooms = ['DOCK ACCESS', 'POWER TRANSIT', 'RELAY APPROACH'];
      // Layout rules for generated platforms (per run; ?seed=N reproduces one).
      const HERO_HEIGHT = HERO_MODEL === 'd' ? 48 : 33; // platforms keep this much head room
      const CEILING_Y = 35;
      let PLATFORM_TOP_LIMIT = CEILING_Y + Math.ceil(BASE_H * .05) + HERO_HEIGHT;
      let PLATFORM_LOW = FLOOR - 44; // lowest ledge: one jump from the floor (independent of the sprite height)
      const MAX_RISE = 42;
      // Build 62: the playfield grows with the screen. The scene is taller than 240 on high-res displays;
      // instead of wasting that as ground, drop the floor (and the whole platform band, spawn heights, and
      // ground surfaces) by the extra rows so the playable column above the floor expands. At scene.height
      // === 240 the offset is 0 and every value is byte-identical to the original layout (baseline preserved).
      function relayoutVertical() {
        const dy = Math.max(0, scene.height - BASE_H);
        FLOOR = 194 + dy;
        L1 = 154 + dy; L2 = 114 + dy;
        PLATFORM_LOW = FLOOR - 44;
        PLATFORM_TOP_LIMIT = CEILING_Y + Math.ceil(BASE_H * .05) + HERO_HEIGHT + dy;
        ground = [{ x: 0, w: WORLD_W, y: FLOOR }];
        stitchGround = [{ x: 0, w: 300, y: FLOOR }, { x: 460, w: 380, y: FLOOR }];
        stitchPlatform = { x: 420, w: 420, y: 119 + dy };
        platforms = [
          { x: 210, w: 150, y: L1 }, { x: 330, w: 110, y: L2 }, { x: 540, w: 120, y: L1 },
          { x: 770, w: 170, y: L1 }, { x: 880, w: 140, y: L2 }, { x: 1080, w: 120, y: L1 },
          { x: 1370, w: 130, y: L1 }, { x: 1570, w: 160, y: L1 }, { x: 1670, w: 150, y: L2 },
          { x: 1890, w: 120, y: L1 }, { x: 2050, w: 120, y: L2 }, { x: 2170, w: 150, y: L1 },
          { x: 2390, w: 110, y: L1 },
          { x: 2660, w: 140, y: L1 }, { x: 2760, w: 130, y: L2 }, { x: 2970, w: 170, y: L1 },
          { x: 3220, w: 130, y: L1 }, { x: 3320, w: 160, y: L2 }, { x: 3530, w: 120, y: L1 }
        ];
        surfaces = ground.concat(platforms);
        floorEnemyDefs = [
          [700, FLOOR, 0, 18], [855, L1, 0, 20], [1140, FLOOR, 0, 22],
          [1500, FLOOR, 1, 21], [1745, L2, 1, 22], [2245, L1, 1, 24],
          [3055, L1, 2, 21], [3400, L2, 2, 24], [3620, FLOOR, 2, 23]
        ].map(([x, sy, room, speed]) => ({ kind: 'walker', tier: 1, x, sy, room, speed, hp: TIER1_HP,
          min: x - 45, max: x + 45, lo: room * ROOM_W + 30, hi: room === 2 ? WORLD_W - 134 : (room + 1) * ROOM_W - 44 }));
      }
      function seededRandom(seed) {
        let a = seed >>> 0;
        return () => {
          a = (a + 0x6D2B79F5) >>> 0;
          let t = Math.imul(a ^ (a >>> 15), 1 | a);
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
      }
      // ---------- Run structure: 3 decks x 3 floors x 5 rooms (room numbers 1-15 per deck). Difficulty is
      // enemy aggression only; HP and damage stay fixed by tier, and every hit still costs 1 HP.
      const DECKS = [{ key: 'blue', name: 'BLUE' }, { key: 'orange', name: 'ORANGE' }, { key: 'purple', name: 'PURPLE' }];
      const FLOORS_PER_DECK = 3;
      const floorDifficulty = (deck, floor) => Math.round((.2 + (deck * FLOORS_PER_DECK + floor) * .1) * 100) / 100;
      const roomDifficulty = (deck, floor, room) => floorDifficulty(deck, floor) + room * .01;
      // Difficulty 20%..100% -> behaviour (Build 18 table: the pace pass is folded in). The curve runs
      // from 6% to 86%, so a 20% room already plays warm and everything above 86% saturates. Species
      // classes remap room difficulty into their own bands below; telegraphs never drop below a fair floor.
      function aggression(a) {
        const n = Math.max(0, Math.min(1.25, (a - .06) / .8));
        const lerp = (x, y) => x + (y - x) * Math.min(1, n);
        return {
          difficulty: a,
          interval: lerp(4.0, 1.6) * (typeof PACE_MUL !== 'undefined' ? PACE_MUL : 1),
          windShot: Math.max(.45, lerp(.85, .5)),
          windCharge: Math.max(.5, lerp(1.0, .62)),
          shotSpeed: lerp(78, 122),
          move: lerp(1.04, 1.69),
          sight: lerp(200, 340),
          reach: lerp(160, 230),
          spacing: lerp(1.6, .55) * (typeof PACE_MUL !== 'undefined' ? PACE_MUL : 1),
          attackers: n < .25 ? 1 : n < .75 ? 2 : 3
        };
      }
      // ---------- Guns. Red is the neutral damage/range reference; every alternative is balanced by
      // its whole package (spread, chains, homing, bounce, and lingering damage), not its largest hit.
      // All share the same heat cap. Only `ready` guns roll on the slot machine.
      const WEAPONS = {
        red: { name: 'RED LASER', short: 'LASER', line: 'Fast precise bolts with long reach.', color: '#ef746f', light: '#ffb4a2', dark: '#9b2f45', ready: true },
        heat: { name: 'HEAT GUN', short: 'HEAT', line: 'Charge and release a long beam. Full charge pierces and knocks back.', color: '#ff8a2a', light: '#ffd08a', dark: '#a8461e', ready: true },
        spark: { name: 'SPARK SHOTGUN', short: 'SPARK', line: 'Six-pellet spread; up to four can hit one target. Short reach.', color: '#ffe95a', light: '#fff7b0', dark: '#b89a1a', ready: true, dmgMul: 1.05, rangeMul: .6 },
        arc: { name: 'ELECTRIC ARC', short: 'ARC', line: 'Locks on at medium reach and chains at reduced strength.', color: '#4aa8ff', light: '#bfe6ff', dark: '#1f4fa8', ready: true, rangeMul: .8 },
        acid: { name: 'ACID NAPALM', short: 'ACID', line: 'Three acid globs leave damaging puddles. Short reach.', color: '#5fe36b', light: '#c8ffc0', dark: '#2a8a3a', ready: true, dmgMul: .9, rangeMul: .65 },
        plasma: { name: 'HOMING PLASMA', short: 'PLASMA', line: 'A slow homing orb with reliable aim and lower damage per hit.', color: '#b07cff', light: '#e2ccff', dark: '#5a3aa8', ready: true, dmgMul: .8, rangeMul: .9 },
        rainbow: { name: 'RAINBOW STARS', short: 'STARS', line: 'Fast stars ricochet once or twice; lighter damage per hit.', color: '#ffffff', light: '#ffffff', dark: '#8a8aa8', secret: true, secretW: .008, ready: true, dmgMul: .8, interval: .18, projectileSpeed: 520 },
        void: { name: 'VOID GUN', short: 'VOID', line: 'A short-reach orb gathers enemies before an area collapse.', color: '#d8d8e0', light: '#ffffff', dark: '#18181f', secret: true, ready: true, rangeMul: .6 }
      };
      // Reel items that are not guns. The held gun pays out as +1 PWR too.
      const SLOT_ITEMS = {
        hp: { name: '+2 HP', short: '+2 HP', line: 'Repairs two health cells.', color: '#5fe38a', light: '#c8ffd8', dark: '#2f8a52', bonus: true },
        pwr: { name: '+1 PWR', short: '+1 PWR', line: 'One more power for any gun.', color: '#ef746f', light: '#ffd2bd', dark: '#9b2f45', bonus: true },
        both: { name: 'FIELD KIT', short: 'KIT', line: '+2 HP and +1 PWR.', color: '#ffd36c', light: '#fff1b8', dark: '#b5832e', bonus: true },
        none: { name: '', short: '', line: '', color: '#3d4f64', light: '#52617d', dark: '#1b2d43', blank: true }
      };
      const slotItem = key => WEAPONS[key] || SLOT_ITEMS[key];
      // 9x9 symbols for reels, choice cards, and weapon orbs: k outline, a gun colour, b light, c dark, w white.
      const WEAPON_SYMBOLS = {
        hp: ['...kkk...', '..kabak..', 'kkkabakkk', 'kabbwbbak', 'kabbwbbak', 'kkkabakkk', '..kabak..', '...kkk...', '.........'],
        none: ['.........', '.........', '.........', '..kkkkk..', '..kaaak..', '..kkkkk..', '.........', '.........', '.........'],
        pwr: ['....kkk..', '...kbak..', '..kbak...', '.kbbakkk.', 'kbbwwaak.', '.kkkaak..', '...kak...', '..kak....', '..kk.....'],
        both: ['kkkkkkkkk', 'kaaaaaaak', 'kaawwwaak', 'kaawbwaak', 'kwwbwbwwk', 'kaawbwaak', 'kaawwwaak', 'kaaaaaaak', 'kkkkkkkkk'],
        red: ['......kk.', '.....kwak', '....kwak.', '...kwak..', '..kwak...', '.kwak....', 'kwak.....', 'kaak.....', '.kk......'],
        heat: ['....k....', '...kak...', '...kbak..', '..kabak..', '.kabwbak.', '.kabwbak.', '.kcabbak.', '..kcaak..', '...kkk...'],
        spark: ['.......kk', '.....kkbk', '...kkbak.', 'kkkbaak..', 'kaaak....', 'kkkbaak..', '...kkbak.', '.....kkbk', '.......kk'],
        arc: ['.....kk..', '....kbk..', '...kak...', '..kabkk..', '.kawwak..', '..kkbak..', '...kak...', '..kbk....', '..kk.....'],
        acid: ['....k....', '...kak...', '...kak...', '..kabak..', '.kabwbak.', '.kaabbak.', '.kcaaaak.', '..kccak..', '...kkk...'],
        plasma: ['..kkkkk..', '.kbbbaak.', 'kbwbaaack', 'kbbaaaack', 'kaaaaaack', 'kaaaaacck', 'kcaaaccck', '.kccccck.', '..kkkkk..'],
        rainbow: ['....k....', '...kwk...', 'kkkkwkkkk', '.kwwwwwk.', '..kwwwk..', '.kwwkwwk.', '.kwk.kwk.', '.kk...kk.', '.........'],
        void: ['..kkkkk..', '.kwwwwwk.', 'kwkkkkkwk', 'kwkkkkkwk', 'kwkkwkkwk', 'kwkkkkkwk', 'kwkkkkkwk', '.kwwwwwk.', '..kkkkk..']
      };
      function drawWeaponSymbol(c, key, x, y, scale = 1) {
        const gun = slotItem(key);
        const pal = { k: '#0b0814', a: gun.color, b: gun.light, c: gun.dark, w: '#ffffff' };
        WEAPON_SYMBOLS[key].forEach((row, ry) => [...row].forEach((ch, rx) => {
          if (ch === '.') return;
          c.fillStyle = pal[ch];
          c.fillRect(Math.round(x + rx * scale), Math.round(y + ry * scale), scale, scale);
        }));
      }
      const weaponIconCache = new Map();
      function weaponIcon(key) {
        if (weaponIconCache.has(key)) return weaponIconCache.get(key);
        const cv = document.createElement('canvas');
        cv.width = 11;
        cv.height = 11;
        drawWeaponSymbol(cv.getContext('2d'), key, 1, 1);
        const url = typeof cv.toDataURL === 'function' ? cv.toDataURL('image/png') : '';
        weaponIconCache.set(key, url);
        return url;
      }
      // Build 67: pixel glyphs for the stylized How to Play cards (procedural, no PNG assets).
      const GUIDE_PAL = { k: '#0b0814', a: '#7ff0e0', b: '#c8fff4', w: '#ffffff', g: '#ffd36c', r: '#ef746f', c: '#4fbfb0' };
      const GUIDE_SYMBOLS = {
        move: ['...........', '...a...a...', '..aa...aa..', '.aaa...aaa.', 'aaaaaaaaaaa', '.aaa...aaa.', '..aa...aa..', '...a...a...', '...........', '...........', '...........'],
        jump: ['.....a.....', '....aaa....', '...aaaaa...', '..aaaaaaa..', '.....a.....', '.....a.....', '.....a.....', '.....a.....', '.....a.....', '...........', '...........'],
        movejump: ['.....a.....', '....aaa....', '...aa.aa...', '.....a.....', 'a....a....a', 'aa...a...aa', 'aaaaaaaaaaa', 'aa...a...aa', 'a....a....a', '.....a.....', '...........'],
        fire: ['....aaa....', '...a...a...', '..a.....a..', '.a...w...a.', '.a..www..a.', '.a...w...a.', '..a.....a..', '...a...a...', '....aaa....', '...........', '...........'],
        dash: ['...........', '..a...a....', '..aa..aa...', '..aaa.aaa..', '..aaa.aaa..', '..aa..aa...', '..a...a....', '...........', '...........', '...........', '...........'],
        heat: ['.....g.....', '....gg.....', '...ggg.....', '...gggg....', '..gggggg...', '..ggwggg...', '..gwwwgg...', '...gwwg....', '....gg.....', '...........', '...........'],
        guns: ['...........', '........a..', '.......aa..', '..aaaaaaaa.', '..aaaaaaaa.', '.......aa..', '........a..', '...........', '...........', '...........', '...........'],
        rewards: ['...........', '..ggggggg..', '..g.....g..', '..ggggggg..', '..g..w..g..', '..g..w..g..', '..g.....g..', '..ggggggg..', '...........', '...........', '...........'],
        coins: ['....ggg....', '...ggggg...', '..ggwwwgg..', '..ggw.wgg..', '..ggwwwgg..', '...ggggg...', '....ggg....', '...........', '...........', '...........', '...........'],
        objective: ['..aaaaaaa..', '..a.....a..', '..a.....a..', '..a.....a..', '..aaaaaaa..', '..a........', '..a........', '..a........', '..a........', '...........', '...........'],
        foe: ['...........', '..aaaaaaa..', '.aaaaaaaaa.', '.arr.a.rra.', '.arr.a.rra.', '.aaaaaaaaa.', '.aa.aaa.aa.', '.a.a.a.a.a.', '..aaaaaaa..', '...........', '...........']
      };
      const guideIconCache = new Map();
      function guideIcon(name) {
        if (guideIconCache.has(name)) return guideIconCache.get(name);
        const cv = document.createElement('canvas'); cv.width = 11; cv.height = 11;
        const c = cv.getContext('2d');
        (GUIDE_SYMBOLS[name] || []).forEach((row, ry) => [...row].forEach((ch, rx) => {
          if (ch === '.') return;
          c.fillStyle = GUIDE_PAL[ch] || '#7ff0e0';
          c.fillRect(rx, ry, 1, 1);
        }));
        const url = typeof cv.toDataURL === 'function' ? cv.toDataURL('image/png') : '';
        guideIconCache.set(name, url);
        return url;
      }
      // One run seed splits into independent streams per floor (layout, spawns, decor), so tuning one
      // never reshuffles the others. ?seed=N replays a run.
      function hashSeed(...parts) {
        let h = 2166136261 >>> 0;
        for (const part of parts) {
          const text = String(part);
          for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0;
          h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) >>> 0;
          h ^= h >>> 15;
        }
        return h >>> 0;
      }
      // Room types give the platform chain different rhythms; all keep the reachability rules
      // (rises of at most MAX_RISE over short gaps, resets to floor-reachable ledges).
      const ROOM_TYPES = {
        hangar: { name: 'HANGAR', w: [110, 170], rise: .3, reset: .4, gapUp: [22, 42], gapDown: [44, 80] },
        catwalks: { name: 'CATWALKS', w: [130, 190], rise: .52, reset: .12, gapUp: [18, 38], gapDown: [26, 52] },
        shafts: { name: 'SHAFTS', w: [84, 112], rise: .72, reset: .14, gapUp: [10, 28], gapDown: [20, 44] },
        hall: { name: 'SERVER HALL', w: [104, 128], rows: true, gapUp: [20, 38], gapDown: [26, 46] },
        reactor: { name: 'REACTOR', island: true },
        gauntlet: { name: 'GAUNTLET', w: [84, 150], rise: .58, reset: .2, gapUp: [16, 44], gapDown: [30, 86] }
      };
      const ROOM_TYPE_KEYS = Object.keys(ROOM_TYPES);
      function buildChain(rand, type, x0, end) {
        const between = (a, b) => Math.floor(a + rand() * (b - a + 1));
        const list = [];
        let x = x0 + between(0, 30);
        let y = PLATFORM_LOW - between(0, 2);
        let up = false;
        while (x < end - 90) {
          const w = between(type.w[0], type.w[1]);
          if (x + w > end) break;
          list.push({ x, w, y });
          let next;
          if (type.rows) next = up ? PLATFORM_LOW - between(0, 2) : PLATFORM_LOW - between(30, 38);
          else if (rand() < type.reset) next = PLATFORM_LOW - between(0, 2);
          else if (rand() < type.rise) next = y - between(18, MAX_RISE);
          else next = y + between(16, 46);
          next = Math.max(PLATFORM_TOP_LIMIT, Math.min(PLATFORM_LOW, next));
          if (next === y) next = Math.max(PLATFORM_TOP_LIMIT, Math.min(PLATFORM_LOW, y + (y < 120 ? 26 : -26)));
          x += w + (next < y ? between(type.gapUp[0], type.gapUp[1]) : between(type.gapDown[0], type.gapDown[1]));
          up = !up;
          y = next;
        }
        return list;
      }
      // Reactor: low ledge, step, a wide raised island in the middle, step, low ledge, then a short chain.
      function buildIsland(rand, x0, end) {
        const between = (a, b) => Math.floor(a + rand() * (b - a + 1));
        const low = () => PLATFORM_LOW - between(0, 2);
        const islandY = between(Math.max(PLATFORM_TOP_LIMIT, 86), Math.max(PLATFORM_TOP_LIMIT + 2, 92));
        const stepY = Math.round((PLATFORM_LOW + islandY) / 2);
        const list = [];
        let x = x0 + between(10, 40);
        const put = (w, y, gap) => {
          list.push({ x, w, y });
          x += w + gap;
        };
        put(between(110, 140), low(), between(20, 36));
        put(between(90, 110), stepY, between(18, 32));
        put(between(220, 280), islandY, between(24, 42));
        put(between(90, 110), stepY, between(30, 56));
        put(between(110, 140), low(), between(40, 70));
        if (x < end - 100) list.push(...buildChain(rand, ROOM_TYPES.gauntlet, x, end));
        return list.filter(s => s.x + s.w <= end);
      }