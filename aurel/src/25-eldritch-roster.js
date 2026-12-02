      // ---------- Build 51 ELDRITCH ROSTER: one invading presence, fifteen manifestations.
      // The ship has been colonized by THE CHOIR BELOW. Bone-white chitin over void-black gaps, wet
      // translucent flesh, eyes where mouths should be, lures that burn wrong. Every mob keeps its
      // Build 50 hitbox, HP, tier, spawn pool and attacker cap; only the look, moveset, VFX and voice
      // are replaced. ?mobs=classic keeps the Build 50 baseline reachable until it is retired.
      const MOBS_CLASSIC = urlParams.get('mobs') === 'classic';
      const PACE_MUL = clamp(Number(urlParams.get('pace')) || 1, .25, 3);
      const BULLET_CAP = clamp(Math.round(Number(urlParams.get('bullets')) || 240), 40, 600);
      // Shared materials. Every body reads from these so the family stays cohesive across decks.
      const ELD_MAT = {
        void: '#05030a', void2: '#0c0716',
        bone: ['#f4ecd8', '#d4c8a8', '#a2957a', '#655b46'],
        flesh: ['#8a5468', '#66394e', '#43263a', '#251222'],
        metal: ['#9fb2c4', '#6d8197', '#3d4f64', '#1d2a3c'],
        membrane: ['#c9a6e8', '#9a72c4', '#6a4692', '#3a2458']
      };
      // Per-species identity: name, title, glow (light / bullets), ichor (hit / death fluid),
      // body tones [dark, mid, light, hi], eye colour, and a parametric voice.
      const ELD = {
        robot:          { name: 'RIVET MK.I',       glow: '#ff6a4d', ichor: '#ffb0a0', body: ['#141c28', '#2e3c4e', '#5a6e82', '#8fa4b8'], eye: '#ff3b44', voice: { f: 240, type: 'square', form: 1600, wet: .12 } },
        enforcer:       { name: 'PISTON MK.II',     glow: '#ff5a3c', ichor: '#ffab98', body: ['#101822', '#283648', '#50647a', '#8298ac'], eye: '#ff3b44', voice: { f: 190, type: 'sawtooth', form: 1300, wet: .12 } },
        slime:          { name: 'GRAVE MILK',       glow: '#c27bff', ichor: '#a86aff', body: ['#2a1245', '#4a2078', '#6e36a8', '#9a5ed0'], eye: '#e8d4ff', voice: { f: 140, type: 'sine', form: 520, wet: .8 } },
        sentry:         { name: 'OCULUS MK.I',      glow: '#7ff0e0', ichor: '#bfe9ff', body: ['#101820', '#263442', '#4a5e70', '#7a92a8'], eye: '#ff3b44', voice: { f: 340, type: 'triangle', form: 2000, wet: .15 } },
        sentry2:        { name: 'VECTOR MK.II',     glow: '#8ad8ff', ichor: '#c8e8ff', body: ['#0e1620', '#223040', '#425668', '#7088a0'], eye: '#ff3b44', voice: { f: 380, type: 'sawtooth', form: 2400, wet: .15 } },
        sentry3:        { name: 'PRISM MK.III',     glow: '#ffc25b', ichor: '#ffd98a', body: ['#141a24', '#2c3a4a', '#54687c', '#88a0b4'], eye: '#ff3b44', voice: { f: 300, type: 'square', form: 1800, wet: .12 } },
        sentry4:        { name: 'HALO MK.IV',       glow: '#ffd98a', ichor: '#ffe8b8', body: ['#161e2a', '#303e50', '#5c7084', '#92a8bc'], eye: '#ff3b44', voice: { f: 420, type: 'sawtooth', form: 2800, wet: .12 } },
        sentryBoss:     { name: 'PANOPTICON MK.V',  glow: '#7ff0e0', ichor: '#bfe9ff', body: ['#101820', '#263442', '#4a5e70', '#7a92a8'], eye: '#ff3b44', title: 'EVERY ANGLE IS WATCHED.', voice: { f: 200, type: 'square', form: 1400, wet: .1 } },
        ceiling:        { name: 'CHOIR OF ONE',     glow: '#d68ad6', ichor: '#e9b6e9', body: ['#2a1424', '#5a2e50', '#a86a9a', '#e0a6d0'], eye: '#ffe0f4', voice: { f: 180, type: 'sine', form: 900, wet: .7 } },
        // Build 61 HOLLOW CHOIR: infected chassis reuse the STEEL LEGION bodies but the hull tones are
        // oxidized green-black, lamps/thrusters remap to a sickly glow (see corruptLamps), eyes burn red,
        // and the voice drops into a wet, detuned register. Amalgam is a bespoke fused model.
        husk:           { name: 'HOLLOW RIVET',     glow: '#9dff5a', ichor: '#b8ff7a', body: ['#101810', '#243020', '#42523a', '#6a7c58'], eye: '#ff3b44', voice: { f: 150, type: 'square', form: 700, wet: .5 } },
        infected:       { name: 'HUSK CANTOR',      glow: '#9dff5a', ichor: '#b8ff7a', body: ['#0e160e', '#202c1e', '#3c4c36', '#627454'], eye: '#ff3b44', voice: { f: 110, type: 'square', form: 620, wet: .6 } },
        ossuary:        { name: 'OSSUARY BULWARK',  glow: '#7dff8a', ichor: '#a0ff9a', body: ['#0c140c', '#1c281a', '#364632', '#5c6e50'], eye: '#ff3b44', voice: { f: 90, type: 'sawtooth', form: 500, wet: .55 } },
        pyre:           { name: 'PYRE REGENT',      glow: '#5affb0', ichor: '#8affc0', body: ['#0a120a', '#182416', '#30402c', '#56684c'], eye: '#ff3b44', voice: { f: 130, type: 'sawtooth', form: 800, wet: .5 } },
        dirge:          { name: 'DIRGE OCULUS',     glow: '#9dff5a', ichor: '#b8ff7a', body: ['#101812', '#243024', '#42523e', '#6a7c5c'], eye: '#ff3b44', voice: { f: 320, type: 'triangle', form: 1500, wet: .45 } },
        infectedSentry: { name: 'SUTURE SERAPH',    glow: '#9dff5a', ichor: '#b8ff7a', body: ['#0e1610', '#202c20', '#3c4c38', '#627456'], eye: '#ff3b44', voice: { f: 400, type: 'sawtooth', form: 2600, wet: .4 } },
        threnody:       { name: 'THRENODY PRISM',   glow: '#7dff8a', ichor: '#a0ff9a', body: ['#0c140e', '#1c281c', '#364634', '#5c6e52'], eye: '#ff3b44', voice: { f: 280, type: 'square', form: 1300, wet: .45 } },
        requiem:        { name: 'REQUIEM HALO',     glow: '#5affb0', ichor: '#8affc0', body: ['#0a120c', '#182418', '#30402e', '#56684e'], eye: '#ff3b44', voice: { f: 360, type: 'sawtooth', form: 2000, wet: .45 } },
        vigil:          { name: 'VIGIL PANOPTICON', glow: '#3affc8', ichor: '#6affd8', body: ['#08100a', '#142014', '#2a3a28', '#4e6048'], eye: '#ff3b44', voice: { f: 200, type: 'square', form: 1100, wet: .5 } },
        bigslime:       { name: 'BROOD CHANCEL',    glow: '#c27bff', ichor: '#a86aff', body: ['#1e0c38', '#3a1860', '#582a8c', '#7e42b4'], eye: '#e8d4ff', voice: { f: 80, type: 'sine', form: 300, wet: .9 } },
        warden:         { name: 'BULWARK MK.III',   glow: '#ff7a4d', ichor: '#ffc0a8', body: ['#161e2a', '#323e50', '#5e7080', '#94a8b8'], eye: '#ff3b44', voice: { f: 120, type: 'square', form: 900, wet: .1 } },
        hunter:         { name: 'FEVER APOSTLE',    glow: '#b06aff', ichor: '#a86aff', body: ['#241040', '#421c6e', '#62309c', '#8a4ec0'], eye: '#e0ccff', voice: { f: 500, type: 'sawtooth', form: 3000, wet: .35 } },
        wardenPrime:    { name: 'REGENT MK.IV',     glow: '#ff8a3c', ichor: '#ffc890', body: ['#1a2230', '#3a4658', '#6a7c8c', '#a0b2c0'], eye: '#ff3b44', voice: { f: 150, type: 'sawtooth', form: 1100, wet: .1 } },
        alphaHunter:    { name: 'SPINE THRONE',     glow: '#b87aff', ichor: '#9a5aff', body: ['#180830', '#301256', '#4c2280', '#6e36a8'], eye: '#dcc8ff', voice: { f: 260, type: 'square', form: 2000, wet: .4 } },
        foreman:        { name: 'MARSHAL MK.V',     glow: '#ff5a2c', ichor: '#ffb080', body: ['#1a2230', '#3a4658', '#6a7c8c', '#a0b2c0'], eye: '#ff3b44', title: 'THE LEGION KNOWS YOUR NAME.', voice: { f: 70, type: 'sawtooth', form: 500, wet: .1 } },
        tarmother:      { name: 'MOTHER BELOW',     glow: '#c27bff', ichor: '#a86aff', body: ['#120626', '#260e48', '#421c70', '#62309c'], eye: '#e8d4ff', title: 'SHE WAS HERE BEFORE THE SHIP.', voice: { f: 60, type: 'sine', form: 250, wet: .9 } },
        amalgam:        { name: 'THE CHIASM',       glow: '#3affc8', ichor: '#6affd8', body: ['#081008', '#142012', '#2a3a26', '#4e6046'], eye: '#ff3b44', title: 'THE AXES DO NOT AGREE.', voice: { f: 70, type: 'square', form: 900, wet: .6 } },
        nullCantor:     { name: 'THE UNCHOIR*',     glow: '#c4a0ff', ichor: '#e8e0ff', body: ['#160e22', '#2e1e44', '#6a5a92', '#c4b2e8'], eye: '#f4f0ff', title: 'PROVISIONAL TEST PATTERN.', voice: { f: 200, type: 'sine', form: 1000, wet: .6 } }
      };
      // Build 50 display data, restored verbatim when ?mobs=classic so the baseline reads exactly as before.
      const ELD_LEGACY = {
        robot: ['RIVET HOUND', '#7ff0e0'], enforcer: ['RIVET MK.II', '#7ff0e0'], slime: ['MORROW SLUG', '#a86aff'], sentry: ['KESTREL EYE', '#7ff0e0'],
        sentry2: ['KESTREL MK.II', '#7ff0e0'], sentry3: ['KESTREL MK.III', '#7ff0e0'], sentry4: ['KESTREL MK.IV', '#7ff0e0'], sentryBoss: ['PANOPTICON*', '#7ff0e0', 'EVERY ANGLE IS WATCHED.'],
        ceiling: ['CHOIR DRIP', '#b698de'], infected: ['GRIEF HUSK', '#b698de'], infectedSentry: ['SUTURE KITE', '#b698de'],
        husk: ['HOLLOW RIVET', '#9dff5a'], ossuary: ['OSSUARY BULWARK', '#7dff8a'], pyre: ['PYRE REGENT', '#5affb0'],
        dirge: ['DIRGE OCULUS', '#9dff5a'], threnody: ['THRENODY PRISM', '#7dff8a'], requiem: ['REQUIEM HALO', '#5affb0'], vigil: ['VIGIL PANOPTICON', '#3affc8'],
        bigslime: ['BROODWELL', '#c27bff'], warden: ['LOCKJAW BULWARK', '#f4b66f'], hunter: ['FEVER POUNCER', '#ff8ad6'],
        wardenPrime: ['CINDER REGENT', '#ffc25b'], alphaHunter: ['SPINE SOVEREIGN', '#ff8ad6'],
        foreman: ['SPINDLE MARSHAL', '#ffb45a', 'THE LANCE KNOWS YOUR NAME.'],
        tarmother: ['MOTHER OF SILT', '#c27bff', 'EVERY SHADOW IS HERS.'],
        amalgam: ['CHIASM ENGINE', '#7ff0e0', 'THE AXES DO NOT AGREE.'],
        nullCantor: ['NULL CANTOR*', '#c4a0ff', 'PROVISIONAL TEST PATTERN.']
      };
      for (const [key, sp] of Object.entries(SPECIES)) {
        if (MOBS_CLASSIC) {
          const [name, glow, title] = ELD_LEGACY[key];
          sp.name = name; sp.glow = glow; if (title) sp.title = title;
        } else if (key === 'ceiling') {
          // Build 53: CHOIR OF ONE is removed from the eldritch roster. The goo family (T2–T4) takes
          // the ceiling niche. The key stays in SPECIES only so ?mobs=classic keeps its ceiling slime.
          sp.retired = true;
        } else {
          const d = ELD[key];
          sp.name = d.name; sp.glow = d.glow; sp.eld = key;
          if (d.title) sp.title = d.title;
        }
      }
      // The namespace the integration points call. Methods are attached in 65 (logic) and 85 (render).
      const ELDRITCH = {
        SFX_KEYS: ['eldAggro', 'eldWindup', 'eldShard', 'eldOrb', 'eldBell', 'eldRain', 'eldWave',
          'eldMineTick', 'eldMinePop', 'eldDeath', 'eldDeathBig', 'eldBossFall', 'eldWhisper', 'mechThrust',
          'infSpore', 'infWail']
      };
      const eldOf = e => ELD[e.species] || ELD.robot;
      // Soft cap: patterns ask before spawning so a busy room never melts the frame rate.
      function eldRoom() { let n = 0; for (const b of game.bullets) if (b.kind === 'enemy') n++; return n < BULLET_CAP; }
