      function beep(freq, duration, type = 'square', volume = .03, endFreq = freq) {
        if (muted || mode === 'menu') return;
        Sound.blip(freq, duration, type, volume, endFreq);
      }

      function showToast(title, detail = '', tone = 'info') {
        ui.toastTitle.textContent = title;
        ui.toastSub.textContent = detail;
        ui.toast.dataset.tone = tone;
        ui.toast.classList.add('visible');
        clearTimeout(toastTimeout);
        toastTimeout = setTimeout(() => ui.toast.classList.remove('visible'), 3100);
      }

      function showFullscreenHint() {
        if (boot.stage === 'fullscreen') {
          ui.bootStatus.textContent = 'Fullscreen is blocked in this view. Open the game in its own tab, or play here.';
          ui.bootFallback.hidden = false;
        } else if (mode === 'paused') ui.pauseFullscreenNotice.hidden = false;
        else showToast('FULLSCREEN BLOCKED', 'Open in a browser tab or try Home Screen mode.');
      }

      function enterFullscreen(silent = false) {
        if (document.fullscreenElement) return Promise.resolve(true);
        if (!document.documentElement.requestFullscreen || document.fullscreenEnabled === false) {
          if (!silent) showFullscreenHint();
          return Promise.resolve(false);
        }
        try {
          return document.documentElement.requestFullscreen().then(() => {
            const orientation = window.screen?.orientation;
            if (document.body.classList.contains('touch-device') && orientation?.lock)
              orientation.lock('landscape').catch(() => {});
            return true;
          }).catch(() => { if (!silent) showFullscreenHint(); return false; });
        } catch (_) {
          if (!silent) showFullscreenHint();
          return Promise.resolve(false);
        }
      }

      function toggleFullscreen() {
        // Leaving fullscreen on purpose (settings, pause) must not bring back the RETURN TO FULLSCREEN prompt.
        if (document.fullscreenElement) {
          compactAllowed = true;
          document.exitFullscreen().catch(showFullscreenHint);
        } else enterFullscreen();
      }

      function syncFullscreenUI() {
        const active = !!document.fullscreenElement;
        ui.fullscreen.textContent = active ? 'EXIT FULLSCREEN' : 'ENTER FULLSCREEN';
        ui.fullscreen.setAttribute('aria-pressed', String(active));
        ui.fullscreen.setAttribute('aria-label', active ? 'Exit fullscreen' : 'Enter fullscreen');
        if (active) {
          compactAllowed = false;
          ui.pauseFullscreenNotice.hidden = true;
          ui.bootFallback.hidden = true;
        }
        syncBoot();
        resize();
      }

      function clearControls() {
        keys.clear();
        touchPointers.clear();
        dpadPointer = null;
        dpadHeld.left = dpadHeld.right = dpadHeld.jump = dpadHeld.down = false;
        ui.dpad.classList.remove('held');
        touchAim.pointer = null;
        touchAim.x = touchAim.y = 0;
        mouseAim = null;
        snapGesture = null;
        document.querySelectorAll('.dpad-arrow.active').forEach(arrow => arrow.classList.remove('active'));
        ui.fireStick.classList.remove('active', 'aiming');
        ui.fireStick.querySelector('.fire-knob').style.transform = '';
        ui.snapGraphic.style.transform = '';
        mouseFire = false;
        previousJump = false;
        document.querySelectorAll('.control.active').forEach(button => button.classList.remove('active'));
      }

      function setMode(next) {
        const previous = mode;
        mode = next;
        ui.overlay.hidden = !['paused', 'won', 'dead', 'settings', 'exit'].includes(next);
        ui.menu.hidden = true;
        ui.pause.hidden = next !== 'paused';
        document.body.classList.toggle('pause-v2', next === 'paused' && urlParams.get('ui') !== 'classic');
        if (next === 'paused' && previous !== 'paused') {
          showPauseTab('menu');
          applyPlates();
          const st = document.getElementById('pauseStatus');
          if (st && game?.floor) st.innerHTML = `<span>${DECKS[run.deck].name} DECK <b>F${run.floor + 1} R${game.floor.active + 1}</b></span><span>POWER <b>${game.player.power}</b></span><span>HP <b>${game.player.hp}/${game.player.maxHp}</b></span><span class="coins">COINS <b>${run.credits}</b></span><span>${WEAPONS[game.player.weapon]?.name || ''}</span>`;
        }
        ui.end.hidden = next !== 'won' && next !== 'dead';
        ui.settings.hidden = next !== 'settings';
        ui.exitPanel.hidden = next !== 'exit';
        ui.titleMenu.hidden = next !== 'menu' && next !== 'launch';
        ui.hud.hidden = next === 'catalog' || TITLE_MODES.has(next) || next === 'lift' || (next === 'paused' && urlParams.get('ui') !== 'classic');
        ui.pauseButton.hidden = ui.hud.hidden || next !== 'playing';
        ui.touch.hidden = next !== 'playing';
        if (next === 'playing') {
          layoutHud();
          if (previous !== 'paused') applyPlates();
          if (previous !== 'paused') {
            ui.hud.classList.remove('enter');
            void ui.hud.offsetWidth;
            ui.hud.classList.add('enter');
          }
        }
        ui.tapStart.hidden = next !== 'splash';
        ui.slotPanel.hidden = next !== 'slot';
        if (next !== 'playing') ui.spinPrompt.hidden = true;
        syncDevHud();
        if (next !== 'splash') ui.tapStart.classList.remove('show');
        if (next !== 'playing') clearControls();
      }

      // Heat is now a canvas meter (drawHeatConduit); this just decays the per-shot recoil kick
      // that the renderer reads for its flash/shimmer. The fill itself tweens in drawHudMeters.
      function updateHeatMeter(dt) {
        heatKick = Math.max(0, heatKick - dt * 6);
      }

      // Objective caption: one writer for every state, so the HUD can size long captions (two lines)
      // differently from short ones (Build 81).
      function setObjective(text) {
        ui.objective.textContent = text;
        ui.objective.classList.toggle('long', text.length > 10);
      }

      function syncHud() {
        const p = game.player;
        ui.hud.classList.toggle('legacy', !game.floor);
        ui.health.setAttribute('aria-label', `${p.hp} of ${p.maxHp} HP`);
        ui.hud.classList.toggle('low-hp', p.hp <= 2);
        // Build 75: numeric HP readout; the heart flips red with a pulse GFX at exactly 1 HP.
        if (ui.hpValue) ui.hpValue.textContent = String(Math.max(0, p.hp));
        ui.hud.classList.toggle('hp-critical', p.hp === 1);
        ui.hud.dataset.weapon = p.weapon;
        if (ui.fireStick && WEAPONS[p.weapon]) {
          ui.fireStick.style.setProperty('--fire', WEAPONS[p.weapon].color);
          ui.fireStick.style.setProperty('--fire-light', WEAPONS[p.weapon].light);
          ui.fireStick.style.setProperty('--fire-dark', WEAPONS[p.weapon].dark);
        }
        if (game.floor) {
          const room = game.floor.rooms[game.floor.active];
          const remaining = game.enemies.filter(e => e.room === game.floor.active && e.alive).length;
          ui.powerMeter.hidden = false;
          ui.heatMeter.hidden = false;
          ui.weapon.hidden = true;
          ui.powerMeter.setAttribute('aria-valuenow', String(p.power));
          ui.powerMeter.setAttribute('aria-valuetext', `${WEAPONS[p.weapon]?.name || 'Gun'} power ${p.power} of ${POWER_MAX}`);
          ui.powerValue.hidden = false;
          ui.powerValue.textContent = String(p.power).padStart(2, '0');
          ui.heatHead.hidden = false;
          ui.heatMeter.setAttribute('aria-valuenow', String(Math.round(p.heat)));
          ui.heatMeter.classList.toggle('overheated', p.overheated);
          ui.heatMeter.classList.toggle('warn', !p.overheated && p.heat >= HEAT_WARN);
          ui.heatText.textContent = p.overheated ? 'OVERHEAT' : 'HEAT';
          ui.hud.dataset.overheat = p.overheated ? '1' : '0';
          ui.fireStick.classList.toggle('overheated', p.overheated);
          ui.weaponLabel.textContent = p.overheated ? 'COOL' : 'PWR';
          ui.snapGraphic.hidden = p.skillCd > 0;
          ui.swapNumber.hidden = p.skillCd === 0;
          ui.swapNumber.textContent = p.skillCd > 0 ? String(Math.ceil(p.skillCd)) : '';
          ui.swapCaption.textContent = 'DASH';
          ui.pauseSkillLabel.textContent = 'DASH';
          ui.pauseSnapGuide.textContent = 'Tap DASH to dash ahead, drag to aim, 1.3s recharge; K, Shift, 3, LB or RB';
          ui.swap.classList.toggle('ready', p.skillCd === 0);
          ui.swap.setAttribute('aria-label', p.skillCd > 0 ? `Dash ready in ${Math.ceil(p.skillCd)} seconds` : 'Tap to dash ahead, drag to aim the dash');
          ui.credits.hidden = false;
          ui.credits.textContent = String(run.credits);
          setObjective(room.cleared ? (game.floor.active === FLOOR_ROOMS - 1 ? 'EXIT >>' : room.gate.open ? 'GO >>' : 'NEXT ROOM >>') : `THREATS ${remaining}`);
          ui.objective.classList.toggle('go', room.cleared);
          return;
        }
        ui.powerMeter.hidden = true;
        ui.powerValue.hidden = true;
        ui.heatMeter.hidden = true;
        ui.heatHead.hidden = true;
        ui.credits.hidden = true;
        ui.fireStick.classList.remove('overheated');
        ui.weapon.hidden = false;
        ui.weaponLabel.textContent = 'EQUIPPED';
        ui.weapon.textContent = p.weapon === 'pulse' ? 'PULSE 02' : 'BLASTER 01';
        ui.weapon.style.color = lookColor(p.weapon === 'pulse' ? PAL.pulse : PAL.warm);
        ui.snapGraphic.hidden = true;
        ui.swapNumber.hidden = false;
        ui.swapNumber.textContent = p.weapon === 'pulse' ? '01' : '02';
        ui.swapCaption.textContent = 'SWAP';
        ui.pauseSkillLabel.textContent = 'SWAP';
        ui.pauseSnapGuide.textContent = '1, 2, 3, LB, RB, or touch';
        ui.swap.classList.toggle('ready', game.upgrade.taken);
        ui.swap.setAttribute('aria-label', game.upgrade.taken
          ? `Switch to ${p.weapon === 'pulse' ? 'blaster' : 'pulse'} weapon`
          : 'Pulse module offline; find it in the west hangar to switch weapons');
        if (game.circuit) {
          setObjective(game.circuit.exitGate.open ? 'REACH TEST EXIT  >'
            : game.circuit.timer > 0 ? 'BLASTER 1: SNAP CABLE  >'
              : game.circuit.door.open ? 'SNAP TO UPPER BEACON  >' : 'PULSE BOTH SOCKETS  >');
          return;
        }
        if (game.gate.open) setObjective('REACH THE SHUTTLE  >');
        else if (game.upgrade.taken) setObjective('BREAK THE RELAY SEAL  >');
        else if (game.gate.seen) setObjective('<  FIND PULSE MODULE');
        else setObjective('INSPECT SEALED RELAY  >');
        const room = clamp(Math.floor((p.x + p.w / 2) / ROOM_W), 0, 2);
      }

      // Floor saves: the run is written at every floor start and cleared on death or completion.
      // START resumes it; NEW RUN wipes it.
      const SAVE_KEY = 'aurel.run';
      function saveRun() {
        if (!game?.floor || game.testRoom) return;
        try {
          const p = game.player;
          localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, seed: run.seed, deck: run.deck, floor: run.floor, kills: run.kills, credits: run.credits, time: run.time,
            hp: p.hp, maxHp: p.maxHp, power: p.power, weapon: p.weapon }));
        } catch (_) { /* optional */ }
      }
      function loadRun() {
        try {
          const data = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
          return data && data.v === 1 ? data : null;
        } catch (_) { return null; }
      }
      function clearRun() {
        try { localStorage.removeItem(SAVE_KEY); } catch (_) { /* optional */ }
      }
      let resumeData = null;
      function newRun() {
        if (resumeData) {
          run = { seed: resumeData.seed, deck: resumeData.deck, floor: resumeData.floor, kills: resumeData.kills, credits: resumeData.credits, time: resumeData.time };
          return;
        }
        const deckParam = (urlParams.get('deck') || '').toLowerCase();
        const deckIndex = DECKS.findIndex((d, i) => d.key === deckParam || String(i + 1) === deckParam);
        const floorParam = Number(urlParams.get('floor'));
        run = {
          seed: seedParam !== null && Number.isFinite(Number(seedParam)) ? Number(seedParam) : Math.floor(Math.random() * 1e9),
          deck: Math.max(0, deckIndex),
          floor: Number.isFinite(floorParam) && floorParam >= 1 ? Math.min(FLOORS_PER_DECK, Math.floor(floorParam)) - 1 : 0,
          kills: 0,
          credits: 0,
          time: 0
        };
        applyDeckTheme();
      }
      function applyDeckTheme() {
        if (!THEME_NAMES.includes(requestedTheme)) deckTheme = DECKS[run.deck].key;
        // The interface takes the deck's palette: rim gradient, accent and glass tint via CSS variables.
        document.body.dataset.deck = deckTheme;
      }
      const isFinalFloor = () => run.deck === DECKS.length - 1 && run.floor === FLOORS_PER_DECK - 1;
      // ?room=N (dev): start a floor at room N with the earlier rooms already cleared and lit.
      function jumpToRoom(index) {
        const f = game.floor;
        index = clamp(index, 0, FLOOR_ROOMS - 1);
        if (!f || index === 0) return;
        f.intro = null;
        f.rooms.forEach((room, i) => {
          if (i >= index) return;
          Object.assign(room, { cleared: true, lit: 1, litT: 1 });
          room.gate.open = true;
          room.gate.openT = 1;
        });
        Object.assign(f.rooms[index], { lit: 1, litT: 1 });
        game.enemies.forEach(e => { if (e.room < index) e.alive = false; });
        game.player.x = index * ROOM_W + 60;
        f.active = index;
      }

      function startGame(variant = 'floor') {
        if (bootBlocking()) return;
        if (variant === 'floor') newRun();
        if (variant === 'floor') applyDeckTheme();
        // Build 64: HP rescaled to a 10-cell bar (damage/heals doubled). Migrate pre-64 saves proportionally.
        if (resumeData && resumeData.maxHp !== 10) {
          resumeData.hp = Math.round((resumeData.hp / (resumeData.maxHp || 5)) * 10);
          resumeData.maxHp = 10;
        }
        game = makeGame(variant, resumeData ? { hp: resumeData.hp, maxHp: resumeData.maxHp, power: resumeData.power, weapon: resumeData.weapon } : null);
        resumeData = null;
        if (variant === 'floor') saveRun();
        if (game.floor && Number(urlParams.get('room')) > 1) jumpToRoom(Number(urlParams.get('room')) - 1);
        if (game.floor && Number.isFinite(devPower)) game.player.power = clamp(Math.round(devPower), 1, POWER_MAX);
        camera = clamp(game.player.x - scene.width * (game.circuit ? .2 : .4), 0, Math.max(0, game.worldWidth - scene.width));
        accumulator = 0;
        syncHud();
        setMode('playing');
        clearTimeout(roomTimeout);
        ui.roomTag.classList.remove('visible');
        if (!game.floor) showToast(game.circuit ? 'SNAP LAUNCH TEST' : 'SIGNAL RESTORED',
          game.floor ? '' :
            game.circuit ? 'Pulse both sockets, then fire the blaster near the live cable.' : 'Investigate the sealed relay to the east.');
        Sound.sfx('start');
        if (game.floor) Sound.sfx('airlock', 1);
      }

      function togglePause() {
        if (mode === 'playing') {
          setMode('paused');
          ui.toast.classList.remove('visible');
        } else if (mode === 'paused') {
          if (bootBlocking()) return;
          accumulator = 0;
          setMode('playing');
        }
      }

      function endGame(won) {
        if (game.floor) clearRun();
        setMode(won ? 'won' : 'dead');
        ui.toast.classList.remove('visible');
        if (game.floor) {
          const deck = DECKS[run.deck];
          const room = game.floor.active;
          ui.endTitle.textContent = won ? 'RUN COMPLETE' : 'RUN ENDED';
          ui.endTitle.className = won ? 'win' : 'dead';
          ui.endCode.textContent = won ? 'ALL DECKS CLEARED' : deckLabel(run.deck, run.floor, room);
          ui.endText.textContent = won
            ? 'Blue, Orange, and Purple decks are clear. Aurel walks out alive.'
            : `Reached ${deck.name.toLowerCase()} deck, floor ${run.floor + 1}, room ${room + 1} at ${Math.round(game.floor.rooms[room].diff * 100)}% difficulty. A new run starts at Blue Floor 1.`;
          ui.endStats.textContent = `POWER ${game.player.power}  -  HOSTILES ${run.kills + game.defeated}  -  TIME ${Math.floor(run.time + game.elapsed)}s  -  SEED ${run.seed}`;
          Sound.sfx(won ? 'win' : 'lose');
          return;
        }
        ui.endTitle.textContent = game.circuit ? (won ? 'STITCH COMPLETE' : 'TEST INTERRUPTED') : (won ? 'SIGNAL CLEAR' : 'SIGNAL LOST');
        ui.endTitle.className = won ? 'win' : 'dead';
        ui.endCode.textContent = game.circuit ? 'R&D FIELD TEST' : won ? 'MISSION COMPLETE' : 'MISSION FAILED';
        ui.endText.textContent = game.circuit
          ? won ? 'One cable, two uses: a bridge and a launch. Does Snap Launch feel like Aurel\'s signature move?'
            : 'Pulse both sockets, then fire the blaster near the live cable. The launch carries you toward the upper beacon.'
          : won ? 'The relay is down. The shuttle is yours. For now, the station is quiet again.'
            : 'The station got the better of you. The pulse module is still out there. Take another run.';
        ui.endStats.textContent = `${game.circuit ? `SNAPS ${game.circuit.snaps}  -  ` : ''}BOTS DISABLED ${game.defeated} OF ${game.enemies.length}  -  TIME ${Math.floor(game.elapsed)}s`;
        Sound.sfx(won ? 'win' : 'lose');
      }

      function selectWeapon(weapon) {
        if (mode !== 'playing') return;
        if (game.floor) return;
        if (weapon === 'pulse' && !game.upgrade.taken) {
          showToast('PULSE MODULE OFFLINE', 'Search the west hangar to unlock this weapon.');
          return;
        }
        if (game.player.weapon === weapon) return;
        game.player.weapon = weapon;
        syncHud();
        beep(weapon === 'pulse' ? 630 : 330, .08, 'triangle', .025);
      }

      function swapWeapon() {
        if (game.floor) {
          useStitch(padAim ? padAim.x * 60 : 0, padAim ? padAim.y * 60 : 0);
          return;
        }
        selectWeapon(game.player.weapon === 'pulse' ? 'blaster' : 'pulse');
      }

      document.getElementById('stitchButton').addEventListener('click', () => startGame('stitch'));
      document.getElementById('startButton').addEventListener('click', () => startGame('floor'));
      document.getElementById('resumeButton').addEventListener('click', togglePause);
      const pauseTabs = { menu: document.getElementById('pauseTabMenu'), help: document.getElementById('pauseTabHelp') };
      const pauseViews = { menu: document.getElementById('pauseViewMenu'), help: document.getElementById('pauseViewHelp'), settings: document.getElementById('pauseViewSettings') };
      function showPauseTab(which) {
        for (const key of ['menu', 'help', 'settings']) pauseViews[key].hidden = key !== which;
        pauseTabs.menu.setAttribute('aria-selected', String(which === 'menu'));
        pauseTabs.help.setAttribute('aria-selected', String(which === 'help'));
      }
      document.getElementById('pauseSettingsButton').addEventListener('click', () => { showPauseTab('settings'); Sound.sfx('uiSelect'); });
      document.getElementById('pauseHelpButton').addEventListener('click', () => { showPauseTab('help'); Sound.sfx('uiSelect'); });
      document.querySelectorAll('#pausePanel [data-back]').forEach(b => b.addEventListener('click', () => { showPauseTab('menu'); Sound.sfx('uiBack'); }));
      pauseTabs.menu.addEventListener('click', () => { showPauseTab('menu'); Sound.sfx('uiSelect'); });
      pauseTabs.help.addEventListener('click', () => { showPauseTab('help'); Sound.sfx('uiSelect'); });
      document.getElementById('pauseRestartButton').addEventListener('click', () => startGame(game.variant));
      document.getElementById('pauseMenuButton').addEventListener('click', toMainMenu);
      document.getElementById('endMenuButton').addEventListener('click', toMainMenu);
      ui.titleStart.addEventListener('click', () => { resumeData = loadRun(); startLaunch(); });
      document.getElementById('titleNewRun').addEventListener('click', () => { clearRun(); resumeData = null; startLaunch(); });
      function syncResumeButton() {
        const data = loadRun();
        const label = document.getElementById('titleStartLabel');
        const fresh = document.getElementById('titleNewRun');
        if (!label || !fresh) return;
        label.textContent = data ? 'RESUME' : 'START';
        fresh.hidden = !data;
        document.getElementById('titleSettings')?.style.setProperty('--i', data ? '2' : '1');
        document.getElementById('titleIndex')?.style.setProperty('--i', data ? '3' : '2');
        document.getElementById('titleExit')?.style.setProperty('--i', data ? '4' : '3');
      }
      ui.titleSettings.addEventListener('click', openSettings);
      ui.titleExit.addEventListener('click', exitGame);
      ui.settingsDone.addEventListener('click', closeSettings);
      let previewAt = 0;
      for (const [slider, out, set] of [[ui.musicSlider, ui.musicValue, v => Sound.setMusicVolume(v)], [ui.sfxSlider, ui.sfxValue, v => Sound.setSfxVolume(v)]]) {
        slider.addEventListener('input', () => {
          const v = Number(slider.value);
          set(v / 100);
          slider.style.setProperty('--fill', `${v}%`);
          out.textContent = String(v);
          if (slider === ui.sfxSlider && performance.now() - previewAt > 110) {
            previewAt = performance.now();
            Sound.sfx('uiHover');
          }
        });
      }
      ui.fullscreenToggle.addEventListener('click', () => {
        Sound.sfx('uiSelect');
        toggleFullscreen();
        setTimeout(syncSliders, 300);
      });
      for (const el of [ui.musicSlider, ui.sfxSlider, ui.fullscreenToggle, ui.settingsDone]) {
        el.addEventListener('pointerenter', () => { if (settingsOpen) Sound.sfx('uiHover'); });
      }
      for (const button of [ui.titleStart, ui.titleSettings, ui.titleIndex, ui.titleExit]) {
        button.addEventListener('pointerenter', () => { if (mode === 'menu') Sound.sfx('uiHover'); });
      }
      ui.setSound.addEventListener('click', () => { ui.mute.click(); syncSettings(); });
      ui.setMusic.addEventListener('click', () => { ui.music.click(); syncSettings(); Sound.sfx('uiSelect'); });
      ui.setFullscreen.addEventListener('click', () => { toggleFullscreen(); setTimeout(syncSettings, 250); });
      document.getElementById('settingsBack').addEventListener('click', () => { Sound.sfx('uiBack'); setMode('menu'); });
      document.getElementById('exitBack').addEventListener('click', () => { Sound.sfx('uiBack'); setMode('menu'); });
      document.addEventListener('pointerdown', () => { Sound.unlock(); document.body.classList.remove('kbd'); }, true);
      document.addEventListener('keydown', e => { if (e.code === 'Tab') document.body.classList.add('kbd'); }, true);
      ui.titleMenu.addEventListener('pointerup', () => {
        if (!document.body.classList.contains('kbd')) setTimeout(() => { if (ui.titleMenu.contains(document.activeElement)) document.activeElement.blur(); }, 0);
      });
      document.addEventListener('keydown', () => Sound.unlock(), true);
      canvas.addEventListener('pointerdown', () => {
        if (mode === 'splash') beginTitleIntro();
        else if (mode === 'menu') skipTitleIntro();
      });
      document.getElementById('endRestartButton').addEventListener('click', () => startGame(game.variant));
      document.getElementById('pauseButton').addEventListener('click', togglePause);
      ui.swap.addEventListener('pointerdown', e => {
        if (mode !== 'playing' || e.button !== 0 || snapGesture) return;
        e.preventDefault();
        ui.swap.setPointerCapture(e.pointerId);
        snapGesture = { id: e.pointerId, x: e.clientX, y: e.clientY };
        ui.swap.classList.add('active');
      });
      ui.swap.addEventListener('pointermove', e => {
        if (snapGesture?.id !== e.pointerId || !game.floor) return;
        const dx = e.clientX - snapGesture.x;
        const dy = e.clientY - snapGesture.y;
        snapGesture.dx = dx;
        snapGesture.dy = dy;
        if (Math.hypot(dx, dy) > 12)
          ui.snapGraphic.style.transform = `rotate(${Math.atan2(dy, dx) * 180 / Math.PI}deg)`;
      });
      const releaseSnap = e => {
        if (snapGesture?.id !== e.pointerId) return;
        if (e.type === 'pointerup' && mode === 'playing') {
          if (game.floor) useStitch(e.clientX - snapGesture.x, e.clientY - snapGesture.y);
          else swapWeapon();
        }
        snapGesture = null;
        ui.swap.classList.remove('active');
        ui.snapGraphic.style.transform = '';
      };
      for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
        ui.swap.addEventListener(event, releaseSnap);
      ui.swap.addEventListener('click', e => { if (e.detail === 0) swapWeapon(); });
      ui.fullscreen.addEventListener('click', toggleFullscreen);
      ui.bootGo.addEventListener('click', bootGo);
      ui.slotDiscard.addEventListener('click', discardSlot);
      ui.slotRoll.addEventListener('click', rerollSlot);
      ui.spinPrompt.addEventListener('click', () => trySpin());
      ui.bootAlt.addEventListener('click', () => {
        Sound.unlock();
        Sound.sfx('uiSelect');
        compactAllowed = true;
        bootAdvance();
      });
      ui.bootCompact.addEventListener('click', () => {
        Sound.unlock();
        compactAllowed = true;
        clearControls();
        bootAdvance();
      });
      ui.bootLayer.addEventListener('pointerdown', () => { if (boot.stage === 'studio') skipStudio(); });
      document.addEventListener('fullscreenchange', syncFullscreenUI);
      ui.music.addEventListener('click', () => {
        Sound.setMusic(!Sound.musicOn);
        ui.music.textContent = Sound.musicOn ? 'MUSIC ON' : 'MUSIC OFF';
        ui.music.setAttribute('aria-label', Sound.musicOn ? 'Mute music' : 'Play music');
        ui.music.setAttribute('aria-pressed', String(!Sound.musicOn));
      });
      ui.mute.addEventListener('click', () => {
        muted = !muted;
        Sound.setMuted(muted);
        ui.mute.textContent = muted ? 'SOUND OFF' : 'SOUND ON';
        ui.mute.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
        ui.mute.setAttribute('aria-pressed', String(muted));
        if (!muted) beep(500, .07, 'triangle', .025);
      });

      // ---------- Build 67: Index (enemies + weapons with stats), reachable from main + pause ----------
      // Build 69: Index is a master/detail browser — bookmark rail (enemies/weapons), a scrollable name list,
      // and an animated detail stage (enemy sprite drawn live each frame; weapon icon floats). indexOpen drives
      // the main-menu backdrop; indexTab/indexSel are read by renderIndexDetail() in the render layer.
      let indexTab = 'enemies', indexSel = null, indexReturn = 'title', indexOpen = false;
      const indexKeys = () => indexTab === 'enemies' ? indexEnemyKeys() : indexWeaponKeys();
      const pips = (n, max = 5) => { let s = '<span class="index-pips">'; for (let i = 0; i < max; i++) s += `<i class="${i < n ? 'on' : ''}"></i>`; return s + '</span>'; };
      const indexLocked = key => { const st = indexTab === 'enemies' ? enemyStats(key) : weaponStats(key); return st.secret && !dev.on; };
      function updateDetail() {
        const key = indexSel; if (!key) return;
        const d = ui.indexDetail, locked = indexLocked(key);
        ui.indexDetailCanvas.hidden = !(indexTab === 'enemies' && !locked);
        ui.indexDetailIcon.hidden = !(indexTab === 'weapons' && !locked);
        ui.indexDetailLocked.hidden = !locked;
        if (locked) {
          d.style.setProperty('--gun', '#52617d'); d.style.setProperty('--gun-light', '#8a99bd');
          ui.indexDetailName.textContent = '???';
          ui.indexDetailSub.textContent = 'UNDISCOVERED';
          ui.indexDetailStats.innerHTML = '<span class="ds">Reveal in Dev Mode</span>';
          return;
        }
        if (indexTab === 'enemies') {
          const st = enemyStats(key);
          d.style.setProperty('--gun', st.glow); d.style.setProperty('--gun-light', st.glow);
          ui.indexDetailName.textContent = st.name;
          ui.indexDetailSub.textContent = `T${st.tier} · ${st.type}${st.infected ? ' · INFECTED' : ''}`;
          // Only THREAT + HP — no dimensions (user). THREAT is the within-tier danger rating.
          ui.indexDetailStats.innerHTML = `<span class="ds">THREAT ${pips(st.threat)}</span><span class="ds">HP <b>${st.hp}</b></span>`;
        } else {
          const st = weaponStats(key);
          d.style.setProperty('--gun', st.color); d.style.setProperty('--gun-light', st.light);
          ui.indexDetailIcon.src = weaponIcon(key);
          ui.indexDetailName.textContent = st.name;
          ui.indexDetailSub.innerHTML = `<span class="index-tag">${st.type}</span>`;
          const rate = st.beam ? '<b>BEAM</b>' : pips(st.rate);
          const heat = st.beam ? '<b>FLOW</b>' : pips(Math.max(1, Math.round(st.heat)));
          ui.indexDetailStats.innerHTML = `<span class="ds">DMG <b>×${st.dmg.toFixed(2)}</b></span><span class="ds">RNG ${pips(Math.round(st.range * 5))}</span><span class="ds">RATE ${rate}</span><span class="ds">HEAT ${heat}</span>`;
        }
      }
      function selectIndex(key, focus) {
        indexSel = key;
        [...ui.indexList.children].forEach(b => b.setAttribute('aria-selected', String(b.dataset.key === key)));
        updateDetail();
        if (focus) { const el = ui.indexList.querySelector(`[data-key="${key}"]`); el?.focus(); el?.scrollIntoView({ block: 'nearest' }); }
      }
      function buildIndex() {
        let keys = indexKeys(); const reveal = dev.on;
        // Enemies: arrange by tier, then by threat level within each tier (ascending).
        if (indexTab === 'enemies') keys = keys.slice().sort((a, b) => { const A = enemyStats(a), B = enemyStats(b); return A.tier - B.tier || A.threatScore - B.threatScore; });
        ui.indexTabEnemies.setAttribute('aria-selected', String(indexTab === 'enemies'));
        ui.indexTabWeapons.setAttribute('aria-selected', String(indexTab === 'weapons'));
        ui.indexList.innerHTML = '';
        let lastTier = null;
        keys.forEach(key => {
          const st = indexTab === 'enemies' ? enemyStats(key) : weaponStats(key);
          const locked = st.secret && !reveal;
          if (indexTab === 'enemies' && st.tier !== lastTier) {
            lastTier = st.tier;
            const head = document.createElement('div');
            head.className = 'index-tier-head';
            head.innerHTML = `<span>TIER ${st.tier}</span>`;
            ui.indexList.appendChild(head);
          }
          const btn = document.createElement('button');
          btn.type = 'button'; btn.className = 'index-name-btn' + (locked ? ' locked' : ''); btn.dataset.key = key;
          btn.setAttribute('role', 'option');
          btn.style.setProperty('--gun', indexTab === 'enemies' ? st.glow : st.color);
          btn.style.setProperty('--gun-light', indexTab === 'enemies' ? st.glow : st.light);
          const right = indexTab === 'enemies' && !locked ? `<span class="nb-threat">${pips(st.threat)}</span>` : '';
          btn.innerHTML = `<span class="nb-name">${locked ? '???' : st.name}</span>${right}`;
          btn.addEventListener('click', () => { selectIndex(key); Sound.sfx('uiSelect'); });
          ui.indexList.appendChild(btn);
        });
        selectIndex(keys.includes(indexSel) ? indexSel : keys[0]);
      }
      function openIndex(from) {
        indexReturn = from; indexOpen = true; indexSel = null;
        buildIndex();
        ui.titleMenu.hidden = true; ui.pause.hidden = true;
        ui.indexPanel.hidden = false;
        Sound.sfx('uiSelect');
        if (document.body.classList.contains('kbd')) setTimeout(() => ui.indexList.firstElementChild?.focus(), 60);
      }
      function closeIndex() {
        indexOpen = false;
        ui.indexPanel.hidden = true;
        if (indexReturn === 'pause') ui.pause.hidden = false; else ui.titleMenu.hidden = false;
        Sound.sfx('uiBack');
      }
      function indexKey(e) {
        const code = e.code, btns = [...ui.indexList.children], at = btns.findIndex(b => b.dataset.key === indexSel);
        if (code === 'Escape' || code === 'Backspace') { e.preventDefault(); if (!e.repeat) closeIndex(); return; }
        if (code === 'Tab' || code === 'ArrowLeft' || code === 'ArrowRight') { e.preventDefault(); indexTab = indexTab === 'enemies' ? 'weapons' : 'enemies'; indexSel = null; buildIndex(); ui.indexList.firstElementChild?.focus(); return; }
        if (code === 'ArrowUp' || code === 'ArrowDown') { e.preventDefault(); document.body.classList.add('kbd'); const next = at < 0 ? 0 : (at + (code === 'ArrowDown' ? 1 : -1) + btns.length) % btns.length; const key = btns[next]?.dataset.key; if (key) selectIndex(key, true); }
      }
      ui.titleIndex.addEventListener('click', () => openIndex('title'));
      ui.pauseIndexButton.addEventListener('click', () => openIndex('pause'));
      ui.indexBack.addEventListener('click', closeIndex);
      ui.indexTabEnemies.addEventListener('click', () => { indexTab = 'enemies'; indexSel = null; buildIndex(); Sound.sfx('uiSelect'); });
      ui.indexTabWeapons.addEventListener('click', () => { indexTab = 'weapons'; indexSel = null; buildIndex(); Sound.sfx('uiSelect'); });
      document.querySelectorAll('.bm-ico').forEach(img => { const n = img.dataset.bm; if (n) img.src = guideIcon(n); });
      document.querySelectorAll('.guide-ico').forEach(img => { const n = img.dataset.guide; if (n) img.src = guideIcon(n); });

      window.addEventListener('keydown', e => {
        if (bootBlocking()) {
          if (!e.repeat) bootKey(e);
          return;
        }
        if (!ui.indexPanel.hidden) { indexKey(e); return; }
        if (mode === 'slot') {
          if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowDown'].includes(e.code)) e.preventDefault();
          if (!e.repeat && !((e.code === 'Enter' || e.code === 'Space') && ui.slotPanel.contains(document.activeElement))) slotKey(e.code);
          return;
        }
        if (mode !== 'playing' && (e.code === 'Enter' || e.code === 'Space') &&
            document.activeElement?.tagName === 'BUTTON' && document.activeElement.getClientRects().length) return;
        if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
        if (TITLE_MODES.has(mode) && settingsOpen && e.repeat && ['ArrowLeft', 'ArrowRight'].includes(e.code)) { titleKey(e.code); return; }
        if (!e.repeat) {
          if (devKeypadKey(e.code)) return;
          if (mode === 'playing' && (e.code === 'ArrowDown' || e.code === 'KeyS') && !ui.spinPrompt.hidden) { trySpin(); return; }
          if (mode === 'playing' && (e.code === 'Enter' || e.code === 'KeyE') && !ui.spinPrompt.hidden) { trySpin(); return; }
          if (TITLE_MODES.has(mode)) {
            titleKey(e.code);
            return;
          }
          if ((e.code === 'Enter' || e.code === 'Space') && (mode === 'won' || mode === 'dead')) {
            startGame(game.variant);
            return;
          }
          if (e.code === 'KeyP' || e.code === 'Escape') { togglePause(); return; }
          if (e.code === 'KeyM') { ui.mute.click(); return; }
          if (e.code === 'KeyN') { ui.music.click(); return; }
          if (e.code === 'Digit1') selectWeapon('blaster');
          if (e.code === 'Digit2') selectWeapon('pulse');
          if (e.code === 'Digit3') swapWeapon();
          if ((e.code === 'KeyK' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') && game.floor) {
            useStitch();
            return;
          }
          if (['KeyJ', 'KeyX', 'KeyZ'].includes(e.code) && mode === 'playing' && game.player.fireCd <= 0) shoot();
        }
        keys.add(e.code);
      });
      window.addEventListener('keyup', e => keys.delete(e.code));
      window.addEventListener('blur', () => { if (mode === 'playing') togglePause(); clearControls(); });
      document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'playing') togglePause(); });
      window.addEventListener('resize', resize);
      window.visualViewport?.addEventListener('resize', resize);
      portraitMedia.addEventListener('change', () => syncFullscreenUI());

      // Build 62: map pointer through the same integer-zoom blit as presentFrame (device px → game px),
      // so mouse aim lands exactly on the pixel under the cursor despite the bottom letterbox strip.
      const mouseScene = e => {
        const z = Math.max(1, Math.floor(canvas.height / BASE_H));
        const ox = Math.round((canvas.width - scene.width * z) / 2);
        return { x: (e.clientX * dpr - ox) / z + camera, y: (e.clientY * dpr) / z };
      };
      canvas.addEventListener('pointerdown', e => {
        if (mode !== 'playing' || e.pointerType === 'touch' || e.button !== 0) return;
        mouseFire = true;
        canvas.setPointerCapture(e.pointerId);
        mouseAim = mouseScene(e);
        game.player.face = mouseAim.x >= game.player.x + game.player.w / 2 ? 1 : -1;
        if (game.player.fireCd <= 0) shoot();
      });
      canvas.addEventListener('pointermove', e => {
        if (mode !== 'playing' || e.pointerType === 'touch') return;
        mouseAim = mouseScene(e);
        if (Math.abs(mouseAim.x - (game.player.x + game.player.w / 2)) > 9)
          game.player.face = mouseAim.x > game.player.x + game.player.w / 2 ? 1 : -1;
      });
      window.addEventListener('pointerup', () => { mouseFire = false; });
      window.addEventListener('pointercancel', () => { mouseFire = false; });

      const dpad = ui.dpad;
      const dpadArrows = {
        left: dpad.querySelector('.dpad-arrow.left'),
        right: dpad.querySelector('.dpad-arrow.right'),
        jump: dpad.querySelector('.dpad-arrow.up'),
        down: dpad.querySelector('.dpad-arrow.down')
      };
      const syncDpad = () => {
        for (const key in dpadArrows) dpadArrows[key].classList.toggle('active', dpadHeld[key]);
      };
      const setDpad = e => {
        const r = dpad.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        const wasDown = dpadHeld.down;
        const horizontal = Math.abs(dx) > r.width * .11 && Math.abs(dx) > Math.abs(dy) * .4;
        const vertical = Math.abs(dy) > r.height * .17 && Math.abs(dy) > Math.abs(dx) * .5;
        dpadHeld.left = horizontal && dx < 0;
        dpadHeld.right = horizontal && dx > 0;
        dpadHeld.jump = vertical && dy < 0;
        dpadHeld.down = vertical && dy > 0;
        syncDpad();
        if (dpadHeld.down && !wasDown && !ui.spinPrompt.hidden) trySpin();
      };
      dpad.addEventListener('pointerdown', e => {
        if (dpadPointer !== null || mode !== 'playing') return;
        e.preventDefault();
        dpadPointer = e.pointerId;
        dpad.setPointerCapture(e.pointerId);
        dpad.classList.add('held');
        setDpad(e);
      });
      dpad.addEventListener('pointermove', e => { if (e.pointerId === dpadPointer) setDpad(e); });
      const releaseDpad = e => {
        if (e.pointerId !== dpadPointer) return;
        dpadPointer = null;
        dpadHeld.left = dpadHeld.right = dpadHeld.jump = dpadHeld.down = false;
        dpad.classList.remove('held');
        syncDpad();
      };
      for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
        dpad.addEventListener(event, releaseDpad);

      const rightControls = document.querySelector('.right-controls');
      const fireStick = ui.fireStick;
      const fireKnob = fireStick.querySelector('.fire-knob');
      const fireAimMark = fireStick.querySelector('.fire-aim');
      const setStickAim = e => {
        const r = fireStick.getBoundingClientRect();
        const radius = Math.max(1, r.width / 2);
        const x = e.clientX - touchAim.ox;
        const y = e.clientY - touchAim.oy;
        const distance = Math.hypot(x, y);
        const limit = radius * .46;
        const scale = distance > limit ? limit / distance : 1;
        touchAim.rx = x;
        touchAim.ry = y;
        touchAim.radius = radius;
        fireKnob.style.transform = 'translate(' + (x * scale).toFixed(1) + 'px, ' + (y * scale).toFixed(1) + 'px)';
        const aiming = distance > radius * AIM_DEADZONE;
        fireStick.classList.toggle('aiming', aiming);
        if (aiming) fireAimMark.style.transform = 'rotate(' + Math.atan2(y, x).toFixed(3) + 'rad)';
      };
      const resetStick = () => {
        touchAim.pointer = null;
        touchAim.x = touchAim.y = touchAim.rx = touchAim.ry = 0;
        fireKnob.style.transform = '';
        fireStick.classList.remove('active', 'aiming');
      };
      rightControls.addEventListener('pointerdown', e => {
        if (mode !== 'playing' || touchAim.pointer !== null) return;
        e.preventDefault();
        rightControls.setPointerCapture(e.pointerId);
        touchAim.pointer = e.pointerId;
        touchAim.ox = e.clientX;
        touchAim.oy = e.clientY;
        touchAim.x = touchAim.y = 0;
        touchPointers.set(e.pointerId, 'fire');
        fireStick.classList.add('active');
        setStickAim(e);
        if (game.player.fireCd <= 0) shoot();
      });
      rightControls.addEventListener('pointermove', e => { if (e.pointerId === touchAim.pointer) setStickAim(e); });
      const releaseRight = e => {
        if (e.pointerId !== touchAim.pointer) return;
        resetStick();
        touchPointers.delete(e.pointerId);
      };
      for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
        rightControls.addEventListener(event, releaseRight);

      function pollGamepad() {
        const pads = navigator.getGamepads ? navigator.getGamepads() : [];
        const pad = Array.from(pads).find(Boolean);
        const input = { left: false, right: false, jump: false, down: false, fire: false, lb: false, rb: false, pause: false };
        padAim = null;
        if (pad) {
          input.left = pad.axes[0] < -.3 || !!pad.buttons[14]?.pressed;
          input.right = pad.axes[0] > .3 || !!pad.buttons[15]?.pressed;
          input.jump = !!pad.buttons[0]?.pressed;
          input.down = pad.axes[1] > .55 || !!pad.buttons[13]?.pressed;
          input.fire = !!pad.buttons[2]?.pressed || (pad.buttons[7]?.value || 0) > .35;
          input.lb = !!pad.buttons[4]?.pressed;
          input.rb = !!pad.buttons[5]?.pressed;
          const stickX = pad.axes[2] || 0;
          const stickY = pad.axes[3] || 0;
          if (Math.hypot(stickX, stickY) > .45) padAim = { x: stickX, y: stickY };
          input.pause = !!pad.buttons[9]?.pressed;
          if (bootBlocking() || mode === 'slot') {
            if (mode === 'slot') {
              if (input.jump && !padPrevious.jump) (ui.slotPanel.contains(document.activeElement) ? document.activeElement : ui.slotCards.firstElementChild)?.click();
              if (pad.buttons[1]?.pressed && !padPrevious.back) discardSlot();
              if (input.down && !padPrevious.down) rerollSlot();
              if (input.left && !padPrevious.left) slotKey('ArrowLeft');
              if (input.right && !padPrevious.right) slotKey('ArrowRight');
            }
            padPrevious = { jump: input.jump, lb: input.lb, rb: input.rb, pause: input.pause, up: false, down: input.down, back: !!pad.buttons[1]?.pressed, left: input.left, right: input.right };
            return { left: false, right: false, jump: false, down: false, fire: false, lb: false, rb: false, pause: false };
          }
          if (input.pause && !padPrevious.pause) togglePause();
          input.up = pad.axes[1] < -.55 || !!pad.buttons[12]?.pressed;
          if (mode === 'playing' && input.down && !padPrevious.down && !ui.spinPrompt.hidden) trySpin();
          if (TITLE_MODES.has(mode)) {
            if (input.jump && !padPrevious.jump) titleKey('Enter');
            if (input.up && !padPrevious.up) titleKey('ArrowUp');
            if (input.down && !padPrevious.down) titleKey('ArrowDown');
            if (!!pad.buttons[1]?.pressed && !padPrevious.back) titleKey('Escape');
            if (input.left && !padPrevious.left) titleKey('ArrowLeft');
            if (input.right && !padPrevious.right) titleKey('ArrowRight');
          } else if (input.jump && !padPrevious.jump && (mode === 'won' || mode === 'dead')) startGame(game.variant);
          if ((input.lb && !padPrevious.lb) || (input.rb && !padPrevious.rb)) swapWeapon();
        }
        padPrevious = { jump: input.jump, lb: input.lb, rb: input.rb, pause: input.pause, up: !!input.up, down: input.down, back: !!pad?.buttons[1]?.pressed, left: input.left, right: input.right };
        return input;
      }

      function emitSmoke(x, y, scale = 1) {
        if (game.particles.length > 560) return;
        const life = .45 + Math.random() * .35;
        game.particles.push({ type: 'smoke', x: x + (Math.random() - .5) * 3, y: y + (Math.random() - .5) * 3,
          vx: (Math.random() - .5) * 14, vy: -6 - Math.random() * 10, life, maxLife: life,
          color: Math.random() > .5 ? '#5d5459' : '#4a4350', size: 2 * scale, grow: (4 + Math.random() * 3) * scale });
      }

      function impactFx(x, y, color, scale = 1) {
        game.particles.push({ type: 'flash', x, y, vx: 0, vy: 0, life: .16, maxLife: .16, color, size: 7 * scale });
        burst(x, y, color, Math.max(3, Math.round(7 * scale)), 70 * scale);
      }

      function emitBulletTrail(b, dt) {
        if (game.particles.length > 560) return;
        if (b.kind === 'enemy' && b.eld && !MOBS_CLASSIC && ELDRITCH.trail) { ELDRITCH.trail(b, dt); return; }
        if (b.kind === 'red') {
          const ux = b.dirX ?? Math.sign(b.vx);
          const uy = b.dirY ?? 0;
          const tail = Math.min(b.trail || 12, Math.hypot(b.x - b.startX, b.y - b.startY));
          const tx = b.x + b.w / 2 - ux * tail;
          const ty = b.y + b.h / 2 - uy * tail;
          game.particles.push({ type: 'streak', x: tx, y: ty, ux, uy, len: 6 + (b.visualTier || 0) * 2, vx: 0, vy: 0,
            life: .14, maxLife: .14, color: PAL.danger, size: Math.max(1, b.w - 3) });
          b.sparkT = (b.sparkT || 0) - dt;
          if (b.sparkT <= 0) {
            b.sparkT = .05 - (b.visualTier || 0) * .009;
            const life = .16 + Math.random() * .12;
            game.particles.push({ x: tx, y: ty, vx: -ux * 34 + (Math.random() - .5) * 56, vy: -uy * 34 + (Math.random() - .5) * 56,
              life, maxLife: life, color: Math.random() > .5 ? PAL.warm : '#ffd9c7', size: 1 });
          }
        } else if (b.kind === 'heat') {
          b.emberT = (b.emberT || 0) - dt;
          if (b.emberT > 0) return;
          b.emberT = b.pierce ? .02 : .04;
          const life = .2 + Math.random() * .2;
          game.particles.push({ x: b.x + b.w / 2 - (b.dirX || 0) * 3, y: b.y + b.h / 2 - (b.dirY || 0) * 3, vx: -(b.dirX || 0) * 30 + (Math.random() - .5) * 40,
            vy: -(b.dirY || 0) * 30 + (Math.random() - .5) * 40 - 10, life, maxLife: life, color: Math.random() > .4 ? '#ffb23c' : '#ffe08a', size: b.pierce ? 2 : 1 });
          if (b.pierce && Math.random() < .5) emitSmoke(b.x + b.w / 2, b.y + b.h / 2, .7);
        } else if (b.kind === 'acid' || (b.kind === 'enemy' && b.tar)) {
          b.dripT = (b.dripT || 0) - dt;
          if (b.dripT > 0) return;
          b.dripT = b.kind === 'acid' ? .04 : .05;
          if (b.kind === 'acid') {
            const ux = b.dirX ?? (Math.sign(b.vx) || 1);
            const uy = b.dirY ?? 0;
            game.particles.push({ type: 'smoke', x: b.x + b.w / 2 - ux * 3, y: b.y + b.h / 2 - uy * 3,
              vx: -ux * 10 + (Math.random() - .5) * 12, vy: 8 + Math.random() * 14, life: .32, maxLife: .32,
              color: '#174c24', inner: '#5fe36b', size: 1.5, grow: 2.5 });
            if (Math.random() < .55) game.particles.push({ type: 'drip', x: b.x + b.w / 2, y: b.y + b.h / 2,
              vx: -ux * 8 + (Math.random() - .5) * 18, vy: 12 + Math.random() * 20, life: .3, maxLife: .3,
              color: Math.random() > .5 ? '#9cff8a' : '#2a8a3a', size: 2 });
          }
          const life = .25 + Math.random() * .15;
          game.particles.push({ x: b.x + b.w / 2, y: b.y + b.h / 2, vx: (Math.random() - .5) * 20, vy: 10 + Math.random() * 20, life, maxLife: life,
            color: b.tar ? (Math.random() > .5 ? '#1d1830' : PAL.alien) : (Math.random() > .5 ? '#5fe36b' : '#2a8a3a'), size: 1 });
        } else if (b.kind === 'spark') {
          const ux = b.dirX ?? (Math.sign(b.vx) || 1);
          const uy = b.dirY ?? 0;
          game.particles.push({ type: 'streak', x: b.x + b.w / 2 - ux * 2, y: b.y + b.h / 2 - uy * 2,
            ux, uy, len: 4, vx: 0, vy: 0, life: .11, maxLife: .11, color: '#ffe95a', size: 1, plain: true });
          if (Math.random() < .35) game.particles.push({ x: b.x + 1, y: b.y + 1, vx: -ux * 16 + (Math.random() - .5) * 24, vy: -uy * 16 + (Math.random() - .5) * 24 + 6,
            life: .14, maxLife: .14, color: Math.random() > .5 ? '#ffe95a' : '#fff7b0', size: 1 });
        } else if (b.kind === 'plasma') {
          b.wispT = (b.wispT || 0) - dt;
          if (b.wispT > 0) return;
          b.wispT = .03;
          const life = .3 + Math.random() * .2;
          game.particles.push({ x: b.x + b.w / 2 + (Math.random() - .5) * 4, y: b.y + b.h / 2 + (Math.random() - .5) * 4, vx: -b.vx * .15 + (Math.random() - .5) * 20,
            vy: -b.vy * .15 + (Math.random() - .5) * 20, life, maxLife: life, color: Math.random() > .5 ? '#b07cff' : '#5a3aa8', size: Math.random() > .6 ? 2 : 1, type: 'mote' });
        } else if (b.kind === 'star') {
          // Keep hue cycling; the bullet renderer draws a short curved stream from recent positions.
          b.hue = ((b.hue || 0) + 1) % 6;
          if (Math.random() < .42) game.particles.push({ type: 'twinkle', x: b.x + b.w / 2 + (Math.random() - .5) * 10, y: b.y + b.h / 2 + (Math.random() - .5) * 10, vx: (Math.random() - .5) * 30, vy: -10 + (Math.random() - .5) * 30, life: .3, maxLife: .3, color: RAINBOW[Math.floor(Math.random() * 6)], size: 1 });
        } else if (b.kind === 'void') {
          b.moteT = (b.moteT || 0) - dt;
          if (b.moteT > 0 || b.phase !== 'fly') return;
          b.moteT = .05;
          const a = Math.random() * Math.PI * 2;
          const life = .18;
          game.particles.push({ x: b.x + 4 + Math.cos(a) * 12, y: b.y + 4 + Math.sin(a) * 12, vx: -Math.cos(a) * 60 + b.vx, vy: -Math.sin(a) * 60 + b.vy, life, maxLife: life, color: '#8a8ab0', size: 1 });
        } else if (b.kind === 'enemy') {
          b.smoke = (b.smoke || 0) - dt;
          if (b.smoke > 0) return;
          if (b.small) {
            b.smoke = .05;
            const life = .12;
            game.particles.push({ x: b.x + b.w / 2, y: b.y + b.h / 2, vx: 0, vy: 0, life, maxLife: life, color: '#ffd27a', size: 1 });
            return;
          }
          b.smoke = .032;
          const ux = b.dirX ?? (Math.sign(b.vx) || 1);
          const uy = b.dirY ?? 0;
          const tx = b.x + b.w / 2 - ux * 9;
          const ty = b.y + b.h / 2 - uy * 9;
          emitSmoke(tx, ty, .8);
          if (Math.random() < .6) {
            const life = .2 + Math.random() * .14;
            game.particles.push({ x: tx, y: ty, vx: -ux * 28 + (Math.random() - .5) * 30, vy: -uy * 28 - Math.random() * 22,
              life, maxLife: life, color: Math.random() > .4 ? '#ffb45a' : '#ff6a3d', size: Math.random() > .7 ? 2 : 1 });
          }
        }
      }

      function burst(x, y, color, count = 8, speed = 75) {
        for (let i = 0; i < count; i++) {
          const a = Math.PI * 2 * i / count + Math.random() * .45;
          const v = speed * (.35 + Math.random() * .8);
          const life = .23 + Math.random() * .32;
          game.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, maxLife: life, color, size: Math.random() > .75 ? 2 : 1 });
        }
      }

      function snapCircuit() {
        const circuit = game.circuit;
        const p = game.player;
        const center = p.x + p.w / 2;
        const direction = Math.sign(circuit.beacon.x - center) || 1;
        circuit.timer = 0;
        circuit.nodes.forEach(node => { node.charged = false; });
        circuit.snaps++;
        p.grounded = false;
        p.coyote = 0;
        p.jumpBuffer = 0;
        p.face = direction;
        p.vx = direction * 320;
        p.vy = -345;
        p.launchTime = .72;
        p.fireCd = .4;
        p.muzzle = .12;
        game.shake = 4;
        burst(center, circuit.rail.y, PAL.pulse, 28, 120);
        for (const e of game.enemies) {
          if (!e.alive || Math.abs(e.x - center) > 115 || Math.abs(e.y - p.y) > 52) continue;
          e.flingTime = .75;
          e.flingVx = direction * 170;
          e.flingVy = -230;
          burst(e.x, e.y + 7, PAL.warm, 10, 70);
        }
        showToast('SNAP LAUNCH!', 'Land on the upper walkway and reach its beacon.');
        syncHud();
        Sound.sfx('snap');
      }

      function snapVector(p, dx = 0, dy = 0) {
        const distance = Math.hypot(dx, dy);
        if (distance <= 18) return { x: p.face * 350, y: p.grounded ? 0 : -40 };
        const x = dx / distance * 350;
        const y = dy / distance * 350;
        // From the ground a downward aim becomes a flat dash along the floor.
        if (p.grounded && y > 0) return { x: Math.sign(x || p.face) * 350, y: 0 };
        return { x, y };
      }
      // Where the dash ends: DASH_REACH along the aim from just ahead of Aurel, stopped by the floor, the
      // ceiling, closed doors and the world edges. The guide's reticle and the dash itself share this.
      function dashTarget(p, dx = 0, dy = 0) {
        const v = snapVector(p, dx, dy);
        const length = Math.hypot(v.x, v.y) || 1;
        const ux = v.x / length;
        const uy = v.y / length;
        const x0 = p.x + p.w / 2 + ux * 9;
        const y0 = p.y + 13 + uy * 9;
        let reach = DASH_REACH;
        if (uy > .01) reach = Math.min(reach, (FLOOR - 13 - y0) / uy);
        if (uy < -.01) reach = Math.min(reach, (SHOT_TOP + 14 - y0) / uy);
        if (game.floor && Math.abs(ux) > .01) {
          for (const room of game.floor.rooms) {
            const gt = room.gate;
            if (gt.open) continue;
            // Build 74: a CLOSED door always clamps the dash — no sealed-door exception. Dashing into or
            // through a closed door (even while hugging it) is blocked; the B71 walk-through failsafe still
            // applies to walking only (see the barrier loop's !p.dash guard).
            const edge = ux > 0 ? gt.x - p.w / 2 - 1 : gt.x + gt.w + p.w / 2 + 1;
            if ((ux > 0 && edge >= x0 - 1 && edge < x0 + ux * reach) || (ux < 0 && edge <= x0 + 1 && edge > x0 + ux * reach)) reach = Math.min(reach, (edge - x0) / ux);
          }
          const limit = ux > 0 ? game.worldWidth - p.w / 2 - 1 : p.w / 2 + 1;
          if ((ux > 0 && x0 + ux * reach > limit) || (ux < 0 && x0 + ux * reach < limit)) reach = (limit - x0) / ux;
        }
        // Build 74: no 14px minimum — a door closer than the old floor must stop the dash flush, not bulldoze
        // through it. The barrier loop is the hard stop; this just keeps the dash target from aiming past it.
        reach = Math.max(0, reach);
        let ex = x0 + ux * reach;
        if (game.floor && Math.abs(ux) > .01) {
          const center = p.x + p.w / 2;
          for (const room of game.floor.rooms) {
            const gt = room.gate;
            if (gt.open) continue;
            if (ux > 0 && gt.x >= center) ex = Math.min(ex, gt.x - p.w / 2 - 1);
            else if (ux < 0 && gt.x + gt.w <= center) ex = Math.max(ex, gt.x + gt.w + p.w / 2 + 1);
          }
        }
        return { ux, uy, x0, y0, reach, ex, ey: y0 + uy * reach };
      }

      function scripted() {
        const f = game.floor;
        return !!f && ((f.intro && !f.intro.closed) || !!f.outro);
      }
      function scriptedInput(p) {
        const f = game.floor;
        if (!f) return null;
        if (f.intro && !f.intro.closed) return { left: false, right: f.intro.t > .3 };
        if (f.outro) {
          const dx = EXIT_X - 8 - p.x;
          return { left: dx < -2, right: dx > 2 };
        }
        return null;
      }
      function updateDoors(dt) {
        const f = game.floor;
        const p = game.player;
        if (game.testRoom) return false;
        if (f.intro) {
          f.intro.t += dt;
          // The entry door seals once Aurel has walked 10% of the room width past it; the room's
          // encounter only begins at that moment (enemy AI is gated on intro.closed elsewhere).
          const sealX = SPAWN_X + ROOM_W * .10;
          if (!f.intro.closed && ((p.x + p.w / 2) >= sealX || f.intro.t > 2.6)) {
            f.intro.closed = true;
            f.intro.closeT = f.intro.t;
            Sound.sfx('airlock', .6);
          }
          if (f.intro.closed && f.intro.t > (f.intro.closeT || 0) + .5) f.intro = null;
        }
        for (const room of f.rooms) room.gate.openT = clamp((room.gate.openT || 0) + (room.gate.open ? 1 : -1) * dt * 1.6, 0, 1);
        const powered = f.rooms[FLOOR_ROOMS - 1].cleared;
        const near = powered && Math.abs(p.x + p.w / 2 - EXIT_X) < 70;
        const target = f.outro ? (f.outro.t < .85 ? 1 : 0) : near ? 1 : 0;
        const before = f.exitOpen;
        f.exitOpen = clamp(f.exitOpen + Math.sign(target - f.exitOpen) * dt * 3, 0, 1);
        if (before === 0 && f.exitOpen > 0) Sound.sfx('airlock', .8);
        if (!f.outro && powered && p.grounded && p.x + p.w > EXIT_X - 6) {
          f.outro = { t: 0 };
          clearControls();
        }
        if (f.outro) {
          f.outro.t += dt;
          if (f.outro.t > 1.3) {
            if (isFinalFloor()) endGame(true);
            else startLift();
            return true;
          }
        }
        return false;
      }
      function airlockOpen(kind) {
        const f = game.floor;
        if (kind === 'exit') return f.exitOpen;
        if (!f.intro) return 0;
        const open = clamp(f.intro.t / .4, 0, 1);
        const close = f.intro.closed ? clamp((f.intro.t - (f.intro.closeT || 0)) / .4, 0, 1) : 0;
        return open * (1 - close);
      }

      function useStitch(dx = 0, dy = 0) {
        if (mode !== 'playing' || !game.floor || game.player.skillCd > 0 || scripted()) return;
        const p = game.player;
        const center = p.x + p.w / 2;
        const d = dashTarget(p, dx, dy);
        const launchX = d.ux * 350;
        const launchY = d.uy * 350;
        if (Math.abs(launchX) > 30) p.face = Math.sign(launchX);
        p.skillCd = SNAP_CD;
        p.grounded = false;
        p.coyote = 0;
        p.jumpBuffer = 0;
        p.vx = launchX;
        p.vy = 0;
        // Build 62 DASH overhaul: a snappier 0.2s slide that records an afterimage trail. i-frames cover the
        // whole dash plus a brief recovery, so it reads as a crisp, committed burst rather than a long float.
        p.dash = { x0: p.x, y0: p.y, tx: d.ex - p.w / 2, ty: d.ey - 13, t: 0, dur: .2, ux: d.ux, uy: d.uy, trail: [] };
        p.launchTime = .34;
        p.invuln = Math.max(p.invuln, .34);
        p.capeVX -= 120;
        p.capeVY -= 50;
        p.hairVX -= 80;
        game.shake = 3;
        game.floor.skillFx = { x: center, y: p.y + 14, targetX: d.ex, targetY: d.ey, ux: d.ux, uy: d.uy, reach: d.reach, life: .26, max: .26 };
        game.floor.dashPop = null;
        for (const e of game.enemies) {
          if (!e.alive || e.room !== game.floor.active || e.kind === 'boss') continue;
          // Everything near the dash path gets flung along it.
          const along = (e.x - center) * d.ux + (e.y + 10 - (p.y + 13)) * d.uy;
          const side = Math.abs((e.x - center) * -d.uy + (e.y + 10 - (p.y + 13)) * d.ux);
          if (along < -30 || along > d.reach + 30 || side > 44) continue;
          e.flingTime = .55;
          e.flingVx = launchX / 350 * 150;
          e.flingVy = Math.min(-110, launchY / 350 * 150);
        }
        // Startup: a tight directional spark burst plus a bright coil kicked back along the launch vector.
        burst(center, p.y + 15, PAL.pulse, 18, 120);
        burst(center - d.ux * 7, p.y + 15 - d.uy * 7, '#b6ffe2', 9, 160);
        syncHud();
        Sound.sfx('dashStart');
        Sound.sfx('dash');
      }

      // ---------- Slot machine: beams in after every cleared room, spins three reels of guns that stop one
      // by one, then offers the guns shown (or DISCARD). Three matching reels = JACKPOT (that gun +2 power).
      // Arena rooms get the golden machine, with better secret odds once secret guns exist.
      const SLOT_STOPS = [1.35, 1.8, 2.25];
      function rollReels(golden) {
        const p = game.player;
        const roll = game.lootRand || Math.random;
        const pool = Object.keys(WEAPONS).filter(key => WEAPONS[key].ready).map(key => {
          const gun = WEAPONS[key];
          return { key, w: gun.secret ? (gun.secretW || .01) * (golden ? 4 : 1) : key === p.weapon ? .35 : 1 };
        });
        // Secrets keep a fixed chance per reel; regular guns share the rest by weight.
        const secretShare = pool.filter(o => WEAPONS[o.key]?.secret).reduce((sum, o) => sum + o.w, 0);
        const regular = pool.filter(o => !WEAPONS[o.key]?.secret).reduce((sum, o) => sum + o.w, 0);
        const odds = pool.map(o => ({ key: o.key, p: WEAPONS[o.key]?.secret ? o.w : (1 - secretShare) * o.w / regular }));
        const pick = () => {
          let x = roll();
          for (const o of odds) {
            x -= o.p;
            if (x <= 0) return o.key;
          }
          return odds[odds.length - 1].key;
        };
        const reels = [pick(), pick(), pick()];
        // Hold the jackpot near 3.5% whatever the pool size: re-roll the third reel on surplus natural
        // triples, or promote a non-triple to one when natural triples are too rare.
        const natural = odds.reduce((sum, o) => sum + o.p ** 3, 0);
        const triple = reels[0] === reels[1] && reels[1] === reels[2];
        if (triple && natural > .035) {
          if (roll() > .035 / natural) {
            let alt = pick();
            for (let k = 0; k < 12 && alt === reels[0]; k++) alt = pick();
            reels[2] = alt;
          }
        } else if (!triple && natural < .035 && roll() < (.035 - natural) / (1 - natural)) {
          const key = WEAPONS[reels[0]]?.secret ? reels[1] : reels[0];
          reels[0] = reels[1] = reels[2] = key;
        }
        return reels;
      }
      // tier: 'gold' (room 5: re-spins for coins, the only one with jackpots), 'silver' (room 3: one spin,
      // one gun, sometimes two), 'bronze' (a rare drop: one spin of +2 HP, +1 PWR and one gun).
      function tierReels(tier, golden) {
        if (tier === 'gold') return rollReels(golden);
        const p = game.player;
        const guns = Object.keys(WEAPONS).filter(k => WEAPONS[k].ready && !WEAPONS[k].secret && k !== p.weapon);
        const roll = game.lootRand || Math.random;
        const pick = exclude => { const pool = guns.filter(k => k !== exclude); return pool[Math.floor(roll() * pool.length)]; };
        const a = pick(null);
        if (tier === 'bronze') return ['hp', 'pwr', a];
        // Silver: always three cards, one of three patterns.
        const r = roll();
        return r < 1 / 3 ? ['hp', 'pwr', a] : r < 2 / 3 ? ['hp', a, pick(a)] : ['pwr', a, pick(a)];
      }
      function spawnSlot(tier = 'gold', atX = null) {
        const mini = tier === 'bronze';
        const f = game.floor;
        const p = game.player;
        const roomStart = f.active * ROOM_W;
        const gateX = f.rooms[f.active].gate.x;
        const clear = cx => !game.platforms.some(s => s.y > 118 && s.x < cx + 28 && s.x + s.w > cx - 28);
        const from = atX ?? p.x;
        let x = null;
        for (let cx = Math.max(roomStart + 120, from + (mini ? 20 : 90)); cx < gateX - 70 && x === null; cx += 16) if (clear(cx)) x = cx;
        for (let cx = Math.min(gateX - 70, from - 70); cx > roomStart + 100 && x === null; cx -= 16) if (clear(cx)) x = cx;
        if (x === null) x = clamp(from + 90, roomStart + 120, gateX - 70);
        const golden = tier === 'gold';
        // A one-spin machine arriving while the gold one idles elsewhere parks it until this one leaves.
        if (tier !== 'gold' && f.slot && f.slot.state === 'idle') f.parkedSlot = f.slot;
        f.slot = { x: Math.round(x), t: 0, state: 'beam', tier, golden, mini, reels: tierReels(tier, golden), stopped: 0, tickT: 0, room: f.active, spins: 0, hintCd: 0 };
        Sound.sfx('slotBeam');
      }
      // Standing at an idle machine and pressing DOWN buys another spin.
      function trySpin() {
        const s = game.floor?.slot;
        const p = game.player;
        if (!s || s.state !== 'idle' || s.tier !== 'gold' || mode !== 'playing') return false;
        if (run.credits < SPIN_COST) {
          if (s.hintCd <= 0) {
            popHead(`NEED ${SPIN_COST} COINS`, '#ffd36c');
            s.hintCd = 1.2;
            Sound.sfx('uiBack');
          }
          return false;
        }
        run.credits -= SPIN_COST;
        s.spins++;
        s.state = 'spin';
        s.t = 0;
        s.stopped = 0;
        s.jackpot = false;
        s.reels = rollReels(true);
        s.lever = .55;
        popHead(`-${SPIN_COST} COINS`, '#ffd36c');
        burst(s.x, FLOOR - 40, '#ffd36c', 10, 50);
        syncHud();
        Sound.sfx('slotLever');
        return true;
      }
      function updateSlot(dt) {
        const f = game.floor;
        const s = f.slot;
        if (s) {
          s.t += dt;
          if (s.state === 'beam' && s.t >= .7) {
            s.state = 'spin';
            s.t = 0;
            s.lever = .55;
            Sound.sfx('slotLever');
          } else if (s.state === 'spin') {
            while (s.stopped < 3 && s.t >= SLOT_STOPS[s.stopped]) {
              s.stopped++;
              burst(s.x - 20 + s.stopped * 10, FLOOR - 35, s.golden ? PAL.warm : '#7ff0e0', 5, 30);
              Sound.sfx('reelStop', s.stopped);
            }
            if (s.stopped < 3) {
              s.tickT -= dt;
              if (s.tickT <= 0) {
                s.tickT = .08;
                Sound.sfx('reelTick');
              }
            } else if (s.t >= SLOT_STOPS[2] + .35) {
              s.jackpot = s.tier === 'gold' && s.reels[0] === s.reels[1] && s.reels[1] === s.reels[2];
              if (s.jackpot) s.bonus = ['hp', 'pwr', 'both'][Math.floor((game.lootRand || Math.random)() * 3)];
              if (s.jackpot) {
                popHead('JACKPOT', '#ffd36c');
                burst(s.x, FLOOR - 40, PAL.warm, 24, 90);
                Sound.sfx('jackpot');
              }
              s.state = 'offer';
              openSlotPanel(s);
            }
          } else if (s.state === 'leave' && s.t >= .6) {
            f.slot = f.parkedSlot || null;
            f.parkedSlot = null;
          } else if (s.state === 'idle') s.hintCd = Math.max(0, s.hintCd - dt);
        }
        updateRewardOrbs(dt);
      }
      // Weapon orbs fly from the reward (machine or case) to Aurel on a short arc, then apply.
      function updateRewardOrbs(dt) {
        const f = game.floor;
        const p = game.player;
        for (let i = f.orbs.length - 1; i >= 0; i--) {
          const o = f.orbs[i];
          o.t += dt;
          const k = Math.min(1, o.t / .55);
          const tx = p.x + p.w / 2;
          const ty = p.y + 12;
          o.x = o.sx + (tx - o.sx) * k;
          o.y = o.sy + (ty - o.sy) * k - Math.sin(k * Math.PI) * 26;
          if (k >= 1) {
            f.orbs.splice(i, 1);
            equipWeapon(o.gun, o.jackpot);
            if (o.jackpot && o.bonus) {
              if (o.bonus !== 'pwr') p.hp = Math.min(p.maxHp, p.hp + 2);
              if (o.bonus !== 'hp') p.power = Math.min(POWER_MAX, p.power + 1);
              popHead(o.bonus === 'both' ? '+2 HP  +1 PWR' : o.bonus === 'hp' ? '+2 HP' : '+1 PWR', '#ffd36c');
              syncHud();
            }
          }
        }
      }
      function equipWeapon(key, jackpot) {
        const p = game.player;
        const item = slotItem(key);
        if (key === 'hp') {
          const n = jackpot ? 6 : 2;
          p.hp = Math.min(p.maxHp, p.hp + n);
          popHead(`+${n} HP`, '#7dff9a');
          Sound.sfx('heal');
        } else if (key === 'both') {
          // Gold-case FIELD KIT: the PWR+HP combo choice.
          p.hp = Math.min(p.maxHp, p.hp + 2);
          p.power = Math.min(POWER_MAX, p.power + 1);
          popHead('+2 HP  +1 PWR', '#ffd36c');
          Sound.sfx('heal');
        } else if (key === 'pwr' || key === p.weapon) {
          // +PWR card, or the gun already in hand: power instead of a duplicate.
          const n = key === 'pwr' ? 1 : jackpot ? 2 : 1;
          p.power = Math.min(POWER_MAX, p.power + n);
          popHead(`+${n} POWER`, '#ff9a7a');
        } else {
          p.weapon = key;
          p.charge = 0;
          p.arcOn = false;
          p.arc = null;
          if (jackpot) p.power = Math.min(POWER_MAX, p.power + 2);
          popHead(jackpot ? `${item.short} +2` : item.short, item.light);
        }
        burst(p.x + p.w / 2, p.y + 12, item.color, 16, 70);
        syncHud();
        Sound.sfx('pickGun');
      }
      function openSlotPanel(s) {
        const p = game.player;
        const guns = s.jackpot ? [s.reels[0]] : [...new Set(s.reels)].filter(k => k !== 'none');
        ui.slotPanel.classList.toggle('golden', s.golden);
        ui.slotPanel.classList.toggle('bronze', s.tier === 'bronze');
        const isCase = !!s.case;
        ui.slotPanel.classList.toggle('case', isCase);
        ui.slotPanel.classList.toggle('silver', s.tier === 'silver');
        ui.slotTitle.textContent = isCase ? `${s.tier.toUpperCase()} CASE` : s.jackpot ? 'JACKPOT' : '';
        ui.slotTitle.hidden = !(isCase || s.jackpot);
        const bonusText = s.bonus === 'both' ? '+2 HP and +1 PWR' : s.bonus === 'hp' ? '+2 HP' : '+1 PWR';
        const jackpotText = key => key === p.weapon ? `${WEAPONS[key].name} held: +2 PWR, ${bonusText}` : `${WEAPONS[key].name} with ${bonusText}`;
        ui.slotSub.textContent = isCase ? 'Take one.' : s.jackpot ? jackpotText(guns[0]) : s.tier !== 'gold' ? 'One spin. Take one, or discard.' : 'Take one or discard. Press DOWN to roll again.';
        ui.slotCards.style.setProperty('--n', String(guns.length));
        ui.slotCards.innerHTML = '';
        ui.slotPanel.classList.toggle('jackpot', !!s.jackpot);
        ui.slotCoins.textContent = String(run.credits);
        ui.slotReels.hidden = isCase;
        ui.slotReels.innerHTML = isCase ? '' : s.reels.map(key => `<i style="background-image:url(${weaponIcon(key)})"></i>`).join('');
        ui.slotCoins.hidden = isCase || s.tier !== 'gold';
        ui.slotDiscard.innerHTML = isCase ? 'SKIP' : 'DISCARD <small>keep current gun</small>';
        ui.slotRoll.hidden = isCase || s.tier !== 'gold';
        ui.slotRoll.disabled = run.credits < SPIN_COST;
        const shortOnCoins = run.credits < SPIN_COST;
        ui.slotRoll.innerHTML = `ROLL AGAIN <small>${SPIN_COST} COINS · DOWN${shortOnCoins ? ' · SHORT' : ''}</small>`;
        ui.slotRoll.setAttribute('aria-label', `Roll again for ${SPIN_COST} coins${shortOnCoins ? ', not enough coins' : ', press Down'}`);
        guns.forEach((gun, i) => {
          const w = slotItem(gun);
          const card = document.createElement('button');
          card.type = 'button';
          card.className = 'slot-card';
          card.dataset.gun = gun;
          card.style.setProperty('--i', String(i));
          card.style.setProperty('--gun', w.color);
          card.style.setProperty('--gun-light', w.light);
          card.style.setProperty('--gun-dark', w.dark);
          const held = gun === p.weapon;
          const statLine = gun === 'hp' ? '+2 HP' : gun === 'pwr' ? '+1 PWR' : gun === 'both' ? '+2 HP · +1 PWR' : null;
          const line = isCase ? (held ? '+1 PWR (held)' : statLine || w.line) : held ? 'Already in hand: take +1 power instead.' : w.line;
          const tag = s.jackpot ? `<em class="slot-tag jackpot">JACKPOT ${bonusText}</em>` : held ? '<em class="slot-tag">HELD: +1 PWR</em>' : '';
          card.innerHTML = `<i class="slot-icon" style="background-image:url(${weaponIcon(gun)})"></i><b class="slot-name">${w.name}</b><span class="slot-line">${line}</span>${tag}`;
          card.setAttribute('aria-label', `${i + 1}: ${w.name}. ${line}`);
          card.addEventListener('click', () => pickSlot(gun));
          ui.slotCards.appendChild(card);
        });
        clearControls();
        setMode('slot');
        applyPlates();
        if (document.body.classList.contains('kbd')) setTimeout(() => ui.slotCards.firstElementChild?.focus(), 60);
      }
      function closeSlot(state) {
        const s = game.floor.slot;
        if (s) {
          // Cases always depart; only the gold machine can return to an idle parked state.
          s.state = s.case || s.tier !== 'gold' ? 'leave' : state;
          s.t = 0;
        }
        setMode('playing');
      }
      function pickSlot(gun) {
        if (mode !== 'slot') return;
        const s = game.floor.slot;
        const sy = s && s.case ? s.y : FLOOR - 40;
        game.floor.orbs.push({ gun, jackpot: !!s?.jackpot, bonus: s?.bonus, t: 0, sx: s ? s.x : game.player.x, sy, x: s ? s.x : game.player.x, y: sy });
        closeSlot('idle');
        Sound.sfx(s && s.case ? 'pickGun' : 'uiSelect');
      }
      function discardSlot() {
        if (mode !== 'slot') return;
        closeSlot('idle');
        Sound.sfx('discard');
      }
      // ROLL AGAIN from the vault: drop this offer and spin straight away (gold machine only, 5 coins).
      function rerollSlot() {
        if (mode !== 'slot') return;
        const s = game.floor.slot;
        if (!s || s.case || s.tier !== 'gold' || run.credits < SPIN_COST) return;
        closeSlot('idle');
        trySpin();
      }
      // ---------- Build 65: flyby drone + reward cases (default; ?reward=slot keeps the machine) ----------
      // A reward is delivered by Aurel's personal drone: it flies in from a screen edge, locks above her
      // current x, releases a tier case onto the floor, and exits. The case auto-opens into the shared
      // take-one choice panel. Contents: bronze 1-3 options, silver 2-3, gold = FIELD KIT + 2 weapons.
      function spawnReward(tier, atX = null) {
        if (REWARD_MODE === 'slot') spawnSlot(tier, atX);
        else spawnCase(tier);
      }
      function updateReward(dt) {
        if (REWARD_MODE === 'slot') updateSlot(dt);
        else updateCase(dt);
      }
      function caseContents(tier) {
        const p = game.player;
        const roll = game.lootRand || Math.random;
        const guns = Object.keys(WEAPONS).filter(k => WEAPONS[k].ready && !WEAPONS[k].secret && k !== p.weapon);
        const pick = ex => { const pool = guns.filter(k => k !== ex); return pool[Math.floor(roll() * pool.length)]; };
        const wA = pick(null), wB = pick(wA);
        if (tier === 'gold') return ['both', wA, wB];
        const pool = ['hp', 'pwr', wA, wB];
        for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(roll() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
        const n = tier === 'silver' ? 2 + Math.floor(roll() * 2) : 1 + Math.floor(roll() * 3);
        return pool.slice(0, n);
      }
      function spawnCase(tier = 'bronze') {
        const f = game.floor, p = game.player;
        const roomStart = f.active * ROOM_W, gateX = f.rooms[f.active].gate.x;
        const targetX = clamp(p.x + p.w / 2, roomStart + 50, gateX - 50);
        const roll = game.lootRand || Math.random;
        const side = roll() < .5 ? -1 : 1;
        const startX = side < 0 ? camera - 50 : camera + scene.width + 50;
        const hoverY = FLOOR - 80;
        f.drones.push({ x: startX, y: hoverY, hoverY, targetX, tier, contents: caseContents(tier), state: 'enter', t: 0, side, bob: roll() * 6, exitDir: side });
        Sound.sfx('droneIn');
      }
      function updateCase(dt) {
        const f = game.floor;
        for (let i = f.drones.length - 1; i >= 0; i--) {
          const d = f.drones[i];
          d.t += dt;
          if (d.state === 'enter') {
            const dir = Math.sign(d.targetX - d.x);
            d.x += dir * 340 * dt;
            d.y = d.hoverY + Math.sin(visualTime * 6 + d.bob) * 2;
            if (Math.abs(d.x - d.targetX) < 6) { d.x = d.targetX; d.state = 'lock'; d.t = 0; Sound.sfx('droneLock'); }
          } else if (d.state === 'lock') {
            d.y = d.hoverY + Math.sin(visualTime * 8 + d.bob) * 1.5;
            if (d.t >= .28) {
              f.cases.push({ x: d.targetX, y: d.y + 10, vy: 30, tier: d.tier, golden: d.tier === 'gold', reels: d.contents, state: 'fall', t: 0, jackpot: false, case: true, room: f.active });
              Sound.sfx('caseRelease');
              d.state = 'exit'; d.t = 0;
            }
          } else {
            d.x += d.exitDir * 440 * dt; d.y -= 130 * dt;
            if (d.x < camera - 70 || d.x > camera + scene.width + 70 || d.y < -50) f.drones.splice(i, 1);
          }
        }
        for (let i = f.cases.length - 1; i >= 0; i--) {
          const c = f.cases[i];
          c.t += dt;
          if (c.state === 'fall') {
            c.vy += 640 * dt; c.y += c.vy * dt;
            if (c.y >= FLOOR - 12) {
              c.y = FLOOR - 12; c.state = 'landed'; c.t = 0;
              game.particles.push({ type: 'ring', x: c.x, y: FLOOR, vx: 0, vy: 0, life: .22, maxLife: .22, color: '#9fb2c8', size: 12 });
              burst(c.x, FLOOR, '#8293a1', 5, 26);
              Sound.sfx('caseLand');
            }
          } else if (c.state === 'landed') {
            if (c.t >= .5 && mode === 'playing') { f.slot = c; c.state = 'offer'; openSlotPanel(c); }
          } else if (c.state === 'leave') {
            if (c.t >= .45) { if (f.slot === c) f.slot = null; f.cases.splice(i, 1); }
          }
        }
        updateRewardOrbs(dt);
      }
      // The SPIN button appears near an idle gold machine; tap it or press Down / Enter / E.
      function syncSpinPrompt() {
        if (REWARD_MODE !== 'slot') { ui.spinPrompt.hidden = true; return; }
        const s = game?.floor?.slot;
        const p = game?.player;
        const near = !!s && s.state === 'idle' && s.tier === 'gold' && mode === 'playing' && Math.abs(p.x + p.w / 2 - s.x) < 70;
        ui.spinPrompt.hidden = !near;
        if (near) {
          ui.spinPrompt.disabled = run.credits < SPIN_COST;
          ui.spinPrompt.innerHTML = run.credits >= SPIN_COST ? `SPIN <small>${SPIN_COST} COINS · DOWN</small>` : `SPIN <small>NEED ${SPIN_COST} COINS</small>`;
        }
      }
      function slotKey(code) {
        const cards = [...ui.slotCards.children];
        const at = cards.indexOf(document.activeElement);
        if (/^Digit[1-3]$/.test(code) && cards[Number(code.slice(5)) - 1]) cards[Number(code.slice(5)) - 1].click();
        else if (code === 'Escape' || code === 'Backspace' || code === 'KeyD') discardSlot();
        else if (code === 'ArrowDown' || code === 'KeyS') rerollSlot();
        else if (code === 'ArrowLeft' || code === 'ArrowRight' || code === 'KeyA') {
          document.body.classList.add('kbd');
          const next = at < 0 ? 0 : (at + (code === 'ArrowRight' ? 1 : -1) + cards.length) % cards.length;
          cards[next]?.focus();
        } else if ((code === 'Enter' || code === 'Space') && at < 0) cards[0]?.click();
      }
      // ---------- Build 65 art: reward cases + the flyby drone ----------
      // Tier materials read by look, not label: warm bronze, cool steel silver, radiant gold.
      function casePalette(tier) {
        return tier === 'gold' ? { base: '#c9962a', light: '#ffd36c', dark: '#6b4a10', edge: '#fff1b8', glow: '#ffd36c' }
          : tier === 'silver' ? { base: '#8a9db1', light: '#dfe9f2', dark: '#3d4f64', edge: '#ffffff', glow: '#cfe8f2' }
          : { base: '#8a5a2b', light: '#d9a066', dark: '#4a2f14', edge: '#ffd9a0', glow: '#d9a066' };
      }
      // A 22x12 crate: dark outline, tier body, lighter lid band, recessed emblem panel, lit corners and latches.
      function drawCaseBody(x, y, tier, open) {
        const m = casePalette(tier);
        rect(x - 11, y, 22, 12, '#081120');
        rect(x - 10, y + 1, 20, 10, m.base);
        rect(x - 10, y + 4, 20, 1, m.dark);
        rect(x - 7, y + 6, 14, 4, m.dark);
        rect(x - 2, y + 7, 4, 2, m.edge);
        rect(x - 1, y + 6, 2, 1, m.edge);
        rect(x - 9, y + 3, 2, 3, m.edge);
        rect(x + 7, y + 3, 2, 3, m.edge);
        if (open) {
          // Lid lifted with a soft tier glow spilling out of the seam.
          rect(x - 10, y - 4, 20, 3, m.light);
          rect(x - 10, y - 4, 20, 1, m.edge);
          rect(x - 10, y - 1, 20, 1, m.dark);
          g.save();
          g.globalCompositeOperation = 'lighter';
          g.globalAlpha = .45 + .15 * Math.sin(visualTime * 5);
          g.drawImage(lightSprite(m.glow), x - 15, y - 18, 30, 26);
          g.restore();
        } else {
          rect(x - 10, y + 1, 20, 3, m.light);
          rect(x - 10, y + 1, 1, 1, '#ffffff');
          rect(x + 9, y + 1, 1, 1, '#ffffff');
        }
      }
      function drawCases(cam) {
        for (const c of game.floor?.cases || []) {
          const x = Math.round(c.x - cam);
          if (x < -30 || x > scene.width + 30) continue;
          const y = Math.round(c.y);
          const m = casePalette(c.tier);
          rect(x - 10, FLOOR + 1, 20, 2, '#081120');
          g.save();
          if (c.state === 'leave') g.globalAlpha = 1 - clamp(c.t / .45, 0, 1);
          if (c.state !== 'fall') {
            g.save();
            g.globalCompositeOperation = 'lighter';
            g.globalAlpha = .16 + .08 * Math.sin(visualTime * 4 + c.x);
            g.drawImage(lightSprite(m.glow), x - 17, y - 11, 34, 30);
            g.restore();
          }
          drawCaseBody(x, y, c.tier, c.state === 'offer');
          g.restore();
        }
      }
      // Aurel's courier: a teal-and-gold hull with twin rotor pods and a blinking belly beacon — never the
      // enemy red. It banks toward its travel direction, trails engine light, and carries the case in a claw.
      function drawDrones(cam) {
        for (const d of game.floor?.drones || []) {
          const x = Math.round(d.x - cam);
          if (x < -50 || x > scene.width + 50) continue;
          const y = Math.round(d.y);
          const dir = d.state === 'exit' ? d.exitDir : Math.sign(d.targetX - d.x) || d.side;
          g.save();
          g.globalCompositeOperation = 'lighter';
          g.globalAlpha = .3;
          g.drawImage(lightSprite('#7ff0e0'), x - 18, y - 13, 36, 26);
          g.restore();
          if (d.state !== 'lock') {
            g.save();
            g.globalAlpha = .35;
            for (let i = 0; i < 3; i++) rect(x - dir * (15 + i * 6), y - 1 + i, 4, 1, '#7ff0e0');
            g.restore();
          }
          const bank = d.state === 'lock' ? 0 : dir;
          rect(x - 15, y - 3, 30, 2, '#0e2233');
          for (const s of [-1, 1]) {
            const px = x + s * 13;
            const py = y - 6 + (s === bank ? 1 : 0);
            rect(px - 3, py, 6, 4, '#16324a');
            rect(px - 2, py + 1, 4, 2, '#2a5a74');
            const spin = Math.floor(visualTime * 30 + s) % 2;
            rect(px - (spin ? 6 : 4), py - 1, spin ? 12 : 8, 1, '#9fd8e8');
          }
          rect(x - 9, y - 4, 18, 8, '#0b1d30');
          rect(x - 8, y - 3, 16, 6, '#16324a');
          rect(x - 8, y - 3, 16, 1, '#2a5a74');
          rect(x - 6, y - 1, 12, 2, '#7ff0e0');
          rect(x - 6, y - 1, 12, 1, '#c8fff4');
          rect(x - 2, y + 4, 4, 2, Math.floor(visualTime * 4) % 2 ? '#ffd36c' : '#b5832e');
          if (d.state === 'enter' || d.state === 'lock') {
            rect(x - 1, y + 6, 2, 3, '#8a9db1');
            drawCaseBody(x, y + 9, d.tier, false);
          }
        }
      }
      // Pixel cabinet: plinth with hazard stripes, steel body, glass reel window with a gold payline,
      // stop LEDs, chasing marquee lights, a lever, and a holo dome. Golden cabinets swap steel trim for gold.
      function drawSlotMachine(cam) {
        if (REWARD_MODE !== 'slot') return;
        const s = game.floor?.slot;
        if (!s) return;
        const x = Math.round(s.x - cam);
        if (x < -70 || x > scene.width + 70) return;
        const machineScale = s.tier === 'bronze' ? .72 : s.tier === 'silver' ? .86 : 1;
        if (machineScale !== 1) {
          g.save();
          g.translate(x, FLOOR);
          g.scale(machineScale, machineScale);
          g.translate(-x, -FLOOR);
        }
        const shown = s.state === 'beam' ? clamp(s.t / .7, 0, 1) : s.state === 'leave' ? 1 - clamp(s.t / .6, 0, 1) : 1;
        let machinePrompt = null;
        const bronze = s.tier === 'bronze';
        const trim = s.golden ? '#f4c24f' : bronze ? '#b5703a' : T('#b8c6d2');
        const trimLight = s.golden ? '#fff1b8' : bronze ? '#e0a070' : '#ffffff';
        const body = s.golden ? '#3a2e46' : bronze ? '#3a2a22' : T('#2c3e55');
        s.lever = Math.max(0, (s.lever || 0) - 1 / 60);
        const t = visualTime;
        // Teleport column while it materialises or leaves.
        if (shown < 1) {
          g.save();
          g.globalCompositeOperation = 'lighter';
          g.globalAlpha = .35 * Math.sin(shown * Math.PI) + .1;
          rect(x - 14, 35, 28, FLOOR - 35, s.golden ? '#ffd36c' : '#7ff0e0');
          g.globalAlpha = .55 * Math.sin(shown * Math.PI);
          rect(x - 4, 35, 8, FLOOR - 35, '#ffffff');
          g.restore();
        }
        const top = FLOOR - 62;
        const cut = FLOOR - Math.round(62 * shown);
        g.save();
        g.beginPath();
        g.rect(x - 32, cut, 64, FLOOR - cut + 2);
        g.clip();
        rect(x - 24, FLOOR - 7, 48, 7, '#0b0814');
        rect(x - 23, FLOOR - 6, 46, 5, T('#33465d'));
        for (let i = 0; i < 46; i += 6) rect(x - 23 + i, FLOOR - 5, 3, 3, s.golden ? '#f4c24f' : PAL.warm);
        rect(x - 23, FLOOR - 6, 46, 1, trimLight);
        rect(x - 20, top + 8, 40, FLOOR - 7 - top - 8, '#0b0814');
        rect(x - 19, top + 9, 38, FLOOR - 9 - top - 8, body);
        rect(x - 19, top + 9, 2, FLOOR - 9 - top - 8, trim);
        rect(x + 17, top + 9, 2, FLOOR - 9 - top - 8, T('#16222f'));
        rect(x - 22, top + 2, 44, 8, '#0b0814');
        rect(x - 21, top + 3, 42, 6, s.golden ? '#b5832e' : T('#3d4f64'));
        rect(x - 21, top + 3, 42, 1, trimLight);
        for (let i = 0; i < 6; i++) {
          const on = (Math.floor(t * 8) + i) % 3 === 0;
          rect(x - 18 + i * 7, top + 5, 3, 2, on ? (s.golden ? '#fff1b8' : '#7ff0e0') : (s.golden ? '#7a5a2a' : T('#1d3a46')));
        }
        rect(x - 3, top - 2, 6, 4, '#0b0814');
        rect(x - 2, top - 1, 4, 3, s.golden ? '#ffd36c' : '#7ff0e0');
        // Reel window and the three reels.
        const wy = top + 16;
        rect(x - 16, wy - 2, 32, 18, '#0b0814');
        rect(x - 15, wy - 1, 30, 16, trim);
        const pool = Object.keys(WEAPONS).filter(key => WEAPONS[key].ready).concat(['hp', 'pwr']);
        for (let i = 0; i < 3 && cut <= wy; i++) {
          const rx = x - 14 + i * 10;
          rect(rx, wy, 9, 14, '#e8ecf4');
          rect(rx, wy, 9, 2, '#a9b4c8');
          rect(rx, wy + 12, 9, 2, '#a9b4c8');
          g.save();
          g.beginPath();
          g.rect(rx, wy, 9, 14);
          g.clip();
          if (s.state === 'beam' || (s.state === 'spin' && i >= s.stopped)) {
            const roll = s.state === 'beam' ? 0 : s.t * 18 + i * 1.7;
            const idx = Math.floor(roll);
            const off = Math.round((roll - idx) * 11);
            drawWeaponSymbol(g, pool[idx % pool.length], rx, wy + 2 + off - 11);
            drawWeaponSymbol(g, pool[(idx + 1) % pool.length], rx, wy + 2 + off);
          } else {
            const since = s.state === 'spin' ? s.t - SLOT_STOPS[i] : 1;
            const bounce = since < .15 ? Math.round(Math.sin(since / .15 * Math.PI) * 2) : 0;
            drawWeaponSymbol(g, s.reels[i], rx, wy + 2 - bounce);
          }
          g.restore();
        }
        rect(x - 15, wy + 6, 30, 1, s.golden ? '#fff1b8' : '#f4c24f');
        // Stop LEDs, coin slot, and the lever (pulled down while the reels start).
        for (let i = 0; i < 3; i++) {
          const lit = s.state !== 'beam' && (s.state !== 'spin' || i < s.stopped);
          rect(x - 12 + i * 10, wy + 19, 4, 2, lit ? (s.golden ? '#ffd36c' : '#7ff0e0') : T('#1a283a'));
        }
        rect(x - 4, wy + 25, 8, 2, '#0b0814');
        // Lever: swings down over the first part of the pull and eases back up; the knob leads.
        const lk = s.lever > .3 ? (.55 - s.lever) / .25 : s.lever > 0 ? s.lever / .3 : 0;
        const lever = Math.round(lk * 22);
        rect(x + 19, top + 16, 4, 4, '#0b0814');
        rect(x + 20, top + 18, 2, Math.max(4, 12 + lever * .45), T('#8fa4b8'));
        rect(x + 19, top + 14 + lever, 4, 4, '#0b0814');
        rect(x + 19, top + 13 + lever, 4, 4, s.golden ? '#ffd36c' : bronze ? '#e0a070' : '#ef5b6b');
        rect(x + 20, top + 14 + lever, 1, 1, '#ffffff');
        if (s.golden) {
          // Gold: a crown marquee with chasing lights and a gem.
          for (let i = 0; i < 5; i++) rect(x - 13 + i * 6, top - 4, 3, 3, Math.floor(t * 8) % 5 === i ? '#ffffff' : '#ffd36c');
          fillPoly([[x - 16, top - 1], [x - 10, top - 9], [x - 5, top - 3], [x, top - 11], [x + 5, top - 3], [x + 10, top - 9], [x + 16, top - 1]], '#f4c24f');
          rect(x - 1, top - 8, 3, 3, '#7ff0e0');
        } else if (bronze) {
          // Bronze: dents, rust streaks and one tired bulb.
          rect(x - 14, top + 30, 5, 1, '#6a3a1e');
          rect(x + 8, top + 22, 1, 7, '#6a3a1e');
          rect(x - 6, top + 44, 9, 1, '#6a3a1e');
          rect(x - 1, top - 3, 3, 3, Math.sin(t * 7) > .7 ? '#ffd36c' : '#7a5210');
        } else {
          // Silver: a chrome shine sweeping the face.
          const sweep = (t * 24) % 60 - 10;
          g.save();
          g.globalAlpha = .35;
          rect(x - 20 + sweep, top + 4, 2, 50, '#ffffff');
          g.restore();
        }
        g.restore();
        if (shown < 1 && shown > 0) rect(x - 22, cut, 44, 1, s.golden ? '#fff1b8' : '#bffff4');
        if (s.jackpot && s.state === 'offer') {
          g.save();
          g.globalCompositeOperation = 'lighter';
          g.globalAlpha = .5 + .3 * Math.sin(t * 10);
          rect(x - 16, wy - 2, 32, 18, '#ffd36c');
          g.restore();
        }
        if (s.state === 'idle') {
          const near = Math.abs(game.player.x + game.player.w / 2 - s.x) < 70;
          const gold = s.golden ? '#ffd36c' : '#7ff0e0';
          if (near) machinePrompt = run.credits >= SPIN_COST
            ? { text: 'PRESS DOWN TO SPIN', color: '#fff1b8', edge: gold }
            : { text: `NEED ${SPIN_COST} COINS`, color: '#e1e8ff', edge: '#7584c0' };
          g.save();
          g.globalAlpha = .5 + .3 * Math.sin(t * 4);
          rect(x - 2, top - 7, 4, 2, gold);
          rect(x - 1, top - 5, 2, 2, gold);
          g.restore();
        }
        if (s.state === 'offer') {
          // The results float above the cabinet as a flickering hologram.
          g.save();
          g.globalCompositeOperation = 'lighter';
          g.globalAlpha = .18;
          fillPoly([[x - 3, top - 2], [x + 3, top - 2], [x + 22, top - 22], [x - 22, top - 22]], s.golden ? '#ffd36c' : '#7ff0e0');
          g.restore();
          g.save();
          g.globalAlpha = Math.sin(t * 31) > -.7 ? .9 : .5;
          const bob = Math.round(Math.sin(t * 2.4) * 1.5);
          (s.jackpot ? [s.reels[0]] : s.reels).forEach((gun, i, list) => drawWeaponSymbol(g, gun, x - list.length * 5.5 + i * 11 + 1, top - 33 + bob));
          g.restore();
        }
        if (machineScale !== 1) g.restore();
        if (machinePrompt) {
          const promptY = FLOOR - Math.round(62 * machineScale) - 14;
          g.save();
          g.globalAlpha = .96;
          rect(x - 58, promptY - 11, 116, 14, '#080c19');
          rect(x - 57, promptY - 10, 114, 1, machinePrompt.edge);
          rect(x - 57, promptY + 2, 114, 1, '#33465d');
          g.restore();
          label(machinePrompt.text, x, promptY, machinePrompt.color, 7, 'center');
        }
      }
      // Weapon orbs: hexagonal crystals in the gun's colour with its symbol inside, unlike the PWR/HP cells.
      function drawWeaponOrbs(cam) {
        for (const o of game.floor?.orbs || []) {
          const w = slotItem(o.gun);
          const x = Math.round(o.x - cam);
          const y = Math.round(o.y);
          g.save();
          g.globalCompositeOperation = 'lighter';
          g.imageSmoothingEnabled = true;
          g.globalAlpha = .5;
          g.drawImage(lightSprite(w.color), x - 16, y - 16, 32, 32);
          g.restore();
          g.imageSmoothingEnabled = false;
          fillPoly([[x, y - 10], [x + 9, y - 5], [x + 9, y + 5], [x, y + 10], [x - 9, y + 5], [x - 9, y - 5]], '#0b0814');
          fillPoly([[x, y - 9], [x + 8, y - 4], [x + 8, y + 4], [x, y + 9], [x - 8, y + 4], [x - 8, y - 4]], w.dark);
          fillPoly([[x, y - 9], [x + 8, y - 4], [x, y], [x - 8, y - 4]], w.light);
          fillPoly([[x - 8, y - 4], [x, y], [x, y + 9], [x - 8, y + 4]], w.color);
          drawWeaponSymbol(g, o.gun, x - 4.5, y - 4.5);
        }
      }
      // Electric Arc beam: a restless blue-white filament with lopsided forks and contact sparks.
      function drawArc(cam) {
        const p = game.player;
        if (!p.arcOn || !p.arc) return;
        const { ox, oy, dir, chain } = p.arc;
        const pts = [[ox, oy]];
        if (chain.length) chain.forEach(e => pts.push(enemyCenter(e)));
        else {
          let reach = gunRange(p.power) * (WEAPONS.arc.rangeMul || 1);
          if (dir.y > .01) reach = Math.min(reach, (FLOOR - oy) / dir.y);
          if (dir.y < -.01) reach = Math.min(reach, (SHOT_TOP - oy) / dir.y);
          pts.push([ox + dir.x * reach, oy + dir.y * reach]);
        }
        const seed = Math.floor(visualTime * 18);
        const jit = (a, b) => {
          const h = Math.sin(seed * 12.9898 + a * 78.233 + b * 37.719) * 43758.5453;
          return h - Math.floor(h) - .5;
        };
        // Tier 1: thicker core. Tier 2: a second strand winding the other way. Tier 3: three strands
        // and a white halo at the source.
        const tier = powerTier(p.power);
        const strands = tier >= 3 ? 3 : tier >= 2 ? 2 : 1;
        g.save();
        if (tier >= 3) {
          g.globalCompositeOperation = 'lighter';
          g.imageSmoothingEnabled = true;
          g.globalAlpha = .5;
          g.drawImage(lightSprite('#ffffff'), ox - cam - 12, oy - 12, 24, 24);
          g.imageSmoothingEnabled = false;
          g.globalCompositeOperation = 'source-over';
        }
        for (let strand = 0; strand < strands; strand++)
        for (let i = 0; i < pts.length - 1; i++) {
          const [ax, ay] = pts[i];
          const [bx, by] = pts[i + 1];
          const len = Math.max(1, Math.hypot(bx - ax, by - ay));
          const nx = -(by - ay) / len;
          const ny = (bx - ax) / len;
          const n = Math.max(4, Math.round(len / 6));
          const zig = [[ax, ay]];
          const flip = strand === 1 ? -1 : 1;
          // Displacement tapers to nothing at both ends and blends two frequencies, so the bolt reads
          // as one living filament instead of a saw.
          for (let k = 1; k <= n; k++) {
            const u = k / n;
            const taper = Math.sin(u * Math.PI);
            const j = k === n ? 0 : (jit(i + strand * 7, k) * 7 + jit(i + strand * 7, k + 50) * 3 * Math.sin(u * 9 + visualTime * 12)) * taper * flip + (strand === 2 ? Math.sin(u * 8 + visualTime * 20) * 4 * taper : 0);
            zig.push([ax + (bx - ax) * u + nx * j, ay + (by - ay) * u + ny * j]);
          }
          g.globalCompositeOperation = 'lighter';
          g.imageSmoothingEnabled = true;
          g.globalAlpha = .16;
          for (let k = 0; k < zig.length; k += 2) g.drawImage(lightSprite('#4aa8ff'), zig[k][0] - cam - 12, zig[k][1] - 12, 24, 24);
          g.imageSmoothingEnabled = false;
          g.globalCompositeOperation = 'source-over';
          g.globalAlpha = i ? .8 : 1;
          for (let k = 1; k < zig.length; k++) pixelLine(Math.round(zig[k - 1][0] - cam), Math.round(zig[k - 1][1]), Math.round(zig[k][0] - cam), Math.round(zig[k][1]), strand ? '#8cc8ff' : '#4aa8ff', tier >= 1 && !strand ? 3 : 2);
          for (let k = 1; k < zig.length; k++) pixelLine(Math.round(zig[k - 1][0] - cam), Math.round(zig[k - 1][1]), Math.round(zig[k][0] - cam), Math.round(zig[k][1]), '#ffffff', 1);
          // Forks are hash-jittered independently: uneven spacing, mixed reach, and occasional split tips.
          if (strand === 0) for (let k = 2; k < zig.length - 1; k++) {
            const roll = jit(i * 17 + 29, k * 13 + strand * 7);
            if (roll < .12) continue;
            const side = jit(i * 23 + 41, k * 19 + 5) > 0 ? 1 : -1;
            const sx = zig[k][0];
            const sy = zig[k][1];
            const dx = (bx - ax) / len;
            const dy = (by - ay) / len;
            const reach = 4 + (jit(i * 31 + 7, k * 11 + 3) + .5) * 12;
            const along = jit(i * 37 + 13, k * 7 + 9) * 10;
            const bend = jit(i * 43 + 3, k * 17 + 1) * reach * .34;
            const mx = sx + dx * along * .45 + nx * side * reach * .56 + nx * bend;
            const my = sy + dy * along * .45 + ny * side * reach * .56 + ny * bend;
            const ex = sx + dx * along + nx * side * reach;
            const ey = sy + dy * along + ny * side * reach;
            g.globalAlpha = .22 + (roll + .5) * .48;
            pixelLine(Math.round(sx - cam), Math.round(sy), Math.round(mx - cam), Math.round(my), '#4aa8ff', 1);
            pixelLine(Math.round(mx - cam), Math.round(my), Math.round(ex - cam), Math.round(ey), '#8cc8ff', 1);
            if (roll > .32) {
              const twigSide = jit(i * 47 + 5, k * 23 + 3) > 0 ? 1 : -1;
              const twig = 3 + (jit(i * 53 + 11, k * 5 + 7) + .5) * 7;
              const tx = ex + nx * twigSide * twig + dx * jit(k * 11, i * 17) * 2;
              const ty = ey + ny * twigSide * twig + dy * jit(k * 19, i * 7) * 2;
              pixelLine(Math.round(ex - cam), Math.round(ey), Math.round(tx - cam), Math.round(ty), '#d9efff', 1);
              rect(tx - cam, ty, 1, 1, '#ffffff');
            }
          }
          g.globalAlpha = .5;
          if (chain.length) for (let k = 0; k < 3; k++) rect(bx - cam + jit(k, 9) * 10, by + jit(k, 7) * 10, 1, 1, '#bfe6ff');
        }
        g.restore();
      }
      // Crosshair: while aiming or firing, a soft ring in the gun's colour sits at the end of the range
      // circle (or on the floor, ceiling or door that cuts it short), with a faint dotted line to it.
      function drawCrosshair(cam) {
        const p = game.player;
        if (mode !== 'playing' || scripted()) return;
        const aim = explicitAim();
        if (!aim && !p.fireHeld) return;
        const dir = aim || p.heatAim || { x: p.face, y: 0 };
        const ox = p.x + p.w / 2 + p.face * 4 + dir.x * 14;
        const oy = p.y + 8 + dir.y * 13;
        let range = Math.min(laserRange(ox, oy, dir, p.power).range, gunRange(p.power) * (WEAPONS[p.weapon]?.rangeMul || 1));
        if (Math.abs(dir.x) > .01) for (const room of game.floor.rooms) {
          const gt = room.gate;
          if (gt.open) continue;
          const edge = dir.x > 0 ? gt.x : gt.x + gt.w;
          const d = (edge - ox) / dir.x;
          if (d > 0 && d < range) range = d;
        }
        const tx = Math.round(ox + dir.x * range - cam);
        const ty = Math.round(oy + dir.y * range);
        const color = WEAPONS[p.weapon]?.color || PAL.danger;
        const pulse = .5 + .5 * Math.sin(visualTime * 9);
        g.save();
        g.globalAlpha = .14;
        for (let d = 14; d < range - 6; d += 10) rect(ox + dir.x * d - cam, oy + dir.y * d, 1, 1, color);
        g.globalCompositeOperation = 'lighter';
        g.imageSmoothingEnabled = true;
        g.globalAlpha = .22 + pulse * .1;
        g.drawImage(lightSprite(color), tx - 10, ty - 10, 20, 20);
        g.imageSmoothingEnabled = false;
        g.globalCompositeOperation = 'source-over';
        g.globalAlpha = .62 + pulse * .2;
        for (let a = 0; a < 8; a++) rect(tx + Math.round(Math.cos(a * Math.PI / 4) * 4), ty + Math.round(Math.sin(a * Math.PI / 4) * 4), 1, 1, color);
        const gap = 6 + Math.round(pulse);
        rect(tx - gap - 2, ty, 3, 1, color);
        rect(tx + gap, ty, 3, 1, color);
        rect(tx, ty - gap - 2, 1, 3, color);
        rect(tx, ty + gap, 1, 3, color);
        g.globalAlpha = .9;
        rect(tx, ty, 1, 1, '#ffffff');
        g.restore();
      }
      // Heat Gun charge: a growing ember at the muzzle, white-hot and pulsing when the charge is full.
      function drawHeatCharge(cam) {
        const p = game.player;
        if (p.weapon !== 'heat' || p.charge <= 0 || !game.floor) return;
        const dir = p.heatAim || { x: p.face, y: 0 };
        const cx = p.x + p.w / 2 + p.face * 4 + dir.x * 16 - cam;
        const cy = p.y + 8 + dir.y * 14;
        const full = p.charge >= .85;
        const r = 1 + p.charge * 4 + (full ? Math.sin(visualTime * 30) * .8 : 0);
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.imageSmoothingEnabled = true;
        g.globalAlpha = .3 + p.charge * .4;
        g.drawImage(lightSprite('#ff9a3c'), cx - r * 4, cy - r * 4, r * 8, r * 8);
        g.restore();
        g.imageSmoothingEnabled = false;
        sunRows(cx, cy, r, '#ff7a28');
        sunRows(cx, cy, Math.max(.8, r - 1.5), full ? '#ffffff' : '#ffe08a');
        for (let i = 0; i < 3; i++) {
          const a = visualTime * 9 + i * 2.1;
          const d = (1 - (visualTime * 2 + i * .33) % 1) * 9 + r;
          rect(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1, 1, '#ffe08a');
        }
      }

      // Shared heat: every gun adds heat; at the cap the gun locks until it cools (same rule for all).
      function addHeat(amount, quiet = false) {
        const p = game.player;
        if (dev.noHeat) { p.heat = 0; return; }
        const before = p.heat;
        p.heat = Math.min(HEAT_MAX, p.heat + amount);
        if (!quiet) heatKick = 1;
        if (before < HEAT_WARN && p.heat >= HEAT_WARN && p.heat < HEAT_MAX) beep(820, .05, 'square', .012, 620);
        if (p.heat >= HEAT_MAX && !p.overheated) {
          p.overheated = true;
          p.overheatTime = OVERHEAT_TIME;
          p.charge = 0;
          p.arcOn = false;
          Sound.sfx('overheat');
          syncHud();
          return;
        }
        if (!quiet || Math.ceil(p.heat) !== Math.ceil(before)) syncHud();
      }
      const laserDamage = power => Math.round(9 + Math.min(POWER_LIVE, power) * .7);
      function updateWeapon(dt, fire) {
        const p = game.player;
        if (!game.floor) {
          if (fire && p.fireCd <= 0 && mode === 'playing') shoot();
          return;
        }
        const locked = p.overheated || scripted() || mode !== 'playing';
        if (p.weapon === 'heat') {
          // Hold to charge (1s to full), release to fire. A tap fires a quick ember.
          if (fire && !locked && (p.charge > 0 || p.fireCd <= 0)) {
            const before = p.charge;
            p.charge = Math.min(1, p.charge + dt);
            p.heatAim = explicitAim() || p.heatAim;
            if (before < .2 && p.charge >= .2) Sound.sfx('heatCharge');
            if (before < 1 && p.charge >= 1) Sound.sfx('heatReady');
          } else if (p.charge > 0) {
            if (!locked) fireHeat(p.charge);
            p.charge = 0;
            p.heatAim = null;
          }
          return;
        }
        if (p.weapon === 'arc') {
          p.arcOn = fire && !locked;
          if (p.arcOn) updateArc(dt);
          else p.arc = null;
          return;
        }
        if (fire && p.fireCd <= 0 && mode === 'playing') shoot();
      }
      // Heat Gun: the charge is released as an instant beam the length of the range circle. It hits
      // everything on the line (a tap is thin and quick; a full charge is thick, knocks back and stuns).
      function segmentHitsBox(x0, y0, x1, y1, b, pad = 0) {
        const len = Math.hypot(x1 - x0, y1 - y0);
        const steps = Math.max(1, Math.ceil(len / 3));
        for (let i = 0; i <= steps; i++) {
          const x = x0 + (x1 - x0) * i / steps;
          const y = y0 + (y1 - y0) * i / steps;
          if (x >= b.x - pad && x <= b.x + b.w + pad && y >= b.y - pad && y <= b.y + b.h + pad) return [clamp(x, b.x, b.x + b.w), clamp(y, b.y, b.y + b.h)];
        }
        return null;
      }
      function beamEnd(ox, oy, dir, range) {
        if (Math.abs(dir.x) > .01) for (const room of game.floor.rooms) {
          const gt = room.gate;
          if (gt.open) continue;
          const edge = dir.x > 0 ? gt.x : gt.x + gt.w;
          const d = (edge - ox) / dir.x;
          if (d > 0 && d < range) range = d;
        }
        return { range, x: ox + dir.x * range, y: oy + dir.y * range };
      }
      function fireHeat(charge) {
        const p = game.player;
        const dir = p.heatAim || explicitAim() || { x: p.face, y: 0 };
        trackAim(p, dir);
        const tap = charge < .2;
        const k = tap ? 0 : (charge - .2) / .8;
        const full = charge >= .85;
        const ox = p.x + p.w / 2 + p.face * 4 + dir.x * 14;
        const oy = p.y + 8 + dir.y * 13;
        const end = beamEnd(ox, oy, dir, laserRange(ox, oy, dir, p.power).range);
        const dmg = laserDamage(p.power) * (1.2 + 3.8 * k);
        let hits = 0;
        // Nearest first; the beam loses 30% per body it passes through (100 / 70 / 50%).
        const inLine = awakeEnemies().map(e => ({ e, at: segmentHitsBox(ox, oy, end.x, end.y, enemyBox(e), 4 + k * 4) })).filter(h => h.at)
          .sort((a, b) => Math.hypot(a.at[0] - ox, a.at[1] - oy) - Math.hypot(b.at[0] - ox, b.at[1] - oy));
        for (const { e, at } of inLine) {
          const falloff = [1, .7, .5][Math.min(2, hits)];
          hits++;
          damageEnemy(e, dmg * falloff, at[0], at[1], { color: '#ff8a2a', flash: '#ffd08a', size: full ? 1.2 : .7, gun: 'heat' });
          if (full && e.alive) knockBack(e, Math.sign(dir.x) || p.face);
        }
        game.floor.beams.push({ x0: ox, y0: oy, x1: end.x, y1: end.y, t: 0, dur: tap ? .14 : .22 + k * .14, w: tap ? 2 : 3 + Math.round(k * 4), full });
        impactFx(end.x, clamp(end.y, SHOT_TOP + 2, FLOOR - 1), '#ff8a2a', tap ? .5 : .8 + k * .6);
        for (let i = 0; i < (tap ? 1 : 2 + Math.round(k * 3)); i++) emitSmoke(end.x - dir.x * 4, clamp(end.y, SHOT_TOP + 2, FLOOR - 2), 1);
        p.fireCd = tap ? .3 : .12;
        p.muzzle = .12;
        p.aim = 1;
        p.recoil = full ? 2 : 1;
        addHeat(1.4 + 3.6 * k);
        burst(ox, oy, '#ff8a2a', tap ? 3 : 6 + Math.round(k * 8), tap ? 30 : 60);
        if (full) game.shake = Math.max(game.shake, 2 + hits * .5);
        Sound.sfx('heatFire', k);
      }
      function updateBeams(dt) {
        const list = game.floor.beams;
        for (let i = list.length - 1; i >= 0; i--) {
          list[i].t += dt;
          if (list[i].t >= list[i].dur) list.splice(i, 1);
        }
      }
      function drawBeams(cam) {
        for (const b of game.floor.beams) {
          const k = 1 - b.t / b.dur;
          const x0 = b.x0 - cam;
          const x1 = b.x1 - cam;
          const len = Math.hypot(x1 - x0, b.y1 - b.y0) || 1;
          const ux = (x1 - x0) / len;
          const uy = (b.y1 - b.y0) / len;
          const nx = -uy;
          const ny = ux;
          g.save();
          g.globalCompositeOperation = 'lighter';
          g.imageSmoothingEnabled = true;
          g.globalAlpha = .2 * k;
          for (let d = 0; d <= len; d += 10) g.drawImage(lightSprite('#ff6a1a'), x0 + ux * d - 14, b.y0 + uy * d - 14, 28, 28);
          g.globalAlpha = .4 * k;
          g.drawImage(lightSprite('#ffd08a'), x1 - 22, b.y1 - 22, 44, 44);
          g.restore();
          g.imageSmoothingEnabled = false;
          g.save();
          g.globalAlpha = Math.min(1, k * 1.5);
          const w = Math.max(1, Math.round(b.w * (.55 + k * .45)));
          // PixelLine stamps squares from their upper-left; compensate each width to share one centerline.
          const stroke = (ax, ay, bx, by, color, width, ox = 0, oy = 0) => {
            const pad = (w - width) / 2;
            pixelLine(ax + pad + ox, ay + pad + oy, bx + pad + ox, by + pad + oy, color, width);
          };
          // Cross-section reads hot on both sides and dark through its heart, even at tap width.
          const beamAlpha = Math.min(1, k * 1.5);
          g.globalAlpha = beamAlpha * .55;
          stroke(x0, b.y0, x1, b.y1, '#281126', w + 4);
          g.globalAlpha = beamAlpha;
          stroke(x0, b.y0, x1, b.y1, '#fff0c4', w + 2);
          stroke(x0, b.y0, x1, b.y1, '#ffb23c', w);
          if (w >= 3) stroke(x0, b.y0, x1, b.y1, '#ed6030', w - 1);
          if (w >= 5) stroke(x0, b.y0, x1, b.y1, '#7a1f22', w - 3);
          stroke(x0, b.y0, x1, b.y1, '#24101f', Math.max(1, Math.round(w * .34)));
          if (w >= 6) stroke(x0, b.y0, x1, b.y1, '#160c1c', 1);
          // Fine pale rails sit on the two lit edges, not over the dark core.
          g.globalAlpha = beamAlpha * .72;
          const edge = w / 2 + 1;
          for (const side of [-1, 1]) stroke(x0, b.y0, x1, b.y1, '#fff7dc', 1, nx * edge * side, ny * edge * side);
          // The last fifth flares wider, and heat ripples drift along both edges.
          const fx = x1 - ux * len * .2;
          const fy = b.y1 - uy * len * .2;
          g.globalAlpha = beamAlpha * .8;
          stroke(fx, fy, x1, b.y1, '#fff0c4', w + 2);
          stroke(fx, fy, x1, b.y1, '#ffb23c', w);
          stroke(fx, fy, x1, b.y1, '#24101f', Math.max(1, Math.round(w * .34)));
          for (let d = ((visualTime * 200) % 12); d < len; d += 12) {
            const side = Math.floor(d / 12) % 2 ? 1 : -1;
            rect(x0 + ux * d + nx * side * (w + 2), b.y0 + uy * d + ny * side * (w + 2), 2, 1, '#ffd08a');
          }
          // Start flare and end bloom: molten disc, white heart, six rays and a thin ring.
          sunRows(x0, b.y0, w + 1, '#ffd08a');
          sunRows(x0, b.y0, Math.max(1, w - 1), '#ffffff');
          const er = w + 3 + Math.round((1 - k) * 3);
          sunRows(x1, b.y1, er, '#ff6a1a');
          sunRows(x1, b.y1, Math.max(1, er - 2), '#ffb23c');
          sunRows(x1, b.y1, Math.max(1, er - 4), '#ffffff');
          for (let i = 0; i < 6; i++) {
            const a = i * Math.PI / 3 + visualTime * 4 + (b.full ? 0 : .5);
            const rl = er + 3 + Math.round((1 - k) * 6);
            pixelLine(x1 + Math.cos(a) * er, b.y1 + Math.sin(a) * er, x1 + Math.cos(a) * rl, b.y1 + Math.sin(a) * rl, '#ffd08a', 1);
          }
          g.globalAlpha = k * .6;
          const ring = er + 4 + Math.round((1 - k) * 10);
          for (let a = 0; a < 20; a++) rect(x1 + Math.cos(a * Math.PI / 10) * ring, b.y1 + Math.sin(a * Math.PI / 10) * ring, 1, 1, '#ffd08a');
          if (b.full) {
            g.globalAlpha = .2 * k;
            for (const side of [-1, 1]) stroke(x0, b.y0, x1, b.y1, '#ffffff', 1, nx * edge * side, ny * edge * side);
          }
          g.restore();
        }
      }
      // Electric Arc: locks in a 40-degree cone at 80% range, then chains to two targets within 76px.
      // The primary keeps Red-equivalent tick damage; chain hits are 45% / 25% to price in coverage.
      const ARC_CHAIN_DAMAGE = [1, .45, .25];