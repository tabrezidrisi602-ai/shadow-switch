document.addEventListener('DOMContentLoaded', function () {
  'use strict';

  // =========================================================================
  // 1. WEBVIEW-SAFE HELPERS & STORAGE
  // =========================================================================
  function roundRectPath(targetCtx, x, y, w, h, r) {
    var radius = Math.max(0, Math.min(r, Math.abs(w) * 0.5, Math.abs(h) * 0.5));
    targetCtx.beginPath();
    targetCtx.moveTo(x + radius, y);
    targetCtx.arcTo(x + w, y, x + w, y + h, radius);
    targetCtx.arcTo(x + w, y + h, x, y + h, radius);
    targetCtx.arcTo(x, y + h, x, y, radius);
    targetCtx.arcTo(x, y, x + w, y, radius);
    targetCtx.closePath();
  }

  var STORAGE_KEY = 'shadow_switch_save_v1';
  var memoryFallback = {};

  function loadState() {
    var defaults = {
      bestDistance: 0,
      totalCoins: 150,
      runnerName: 'RUNNER',
      muted: false,
      unlockedHeroes: ['runner'],
      equippedHero: 'runner',
      unlockedOutfits: ['basic'],
      equippedOutfit: 'basic',
      lastFreeSpinDay: ''
    };
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return defaults;
      var uHeroes = Array.isArray(parsed.unlockedHeroes) && parsed.unlockedHeroes.length ? parsed.unlockedHeroes : ['runner'];
      if (uHeroes.indexOf('runner') === -1) uHeroes.unshift('runner');
      var uOutfits = Array.isArray(parsed.unlockedOutfits) && parsed.unlockedOutfits.length ? parsed.unlockedOutfits : ['basic'];
      if (uOutfits.indexOf('basic') === -1) uOutfits.unshift('basic');
      return {
        bestDistance: typeof parsed.bestDistance === 'number' ? parsed.bestDistance : 0,
        totalCoins: typeof parsed.totalCoins === 'number' ? parsed.totalCoins : 150,
        runnerName: typeof parsed.runnerName === 'string' && parsed.runnerName.trim() ? parsed.runnerName.trim().slice(0, 12).toUpperCase() : 'RUNNER',
        muted: Boolean(parsed.muted),
        unlockedHeroes: uHeroes,
        equippedHero: typeof parsed.equippedHero === 'string' ? parsed.equippedHero : 'runner',
        unlockedOutfits: uOutfits,
        equippedOutfit: typeof parsed.equippedOutfit === 'string' ? parsed.equippedOutfit : 'basic',
        lastFreeSpinDay: typeof parsed.lastFreeSpinDay === 'string' ? parsed.lastFreeSpinDay : ''
      };
    } catch (err) {
      return Object.assign({}, defaults, memoryFallback);
    }
  }

  var saveData = loadState();
  if (saveData.equippedHero === 'aero') saveData.equippedHero = 'runner';
  if (saveData.equippedOutfit === 'neon_pulse') saveData.equippedOutfit = 'basic';

  function persistState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(saveData));
    } catch (err) {
      memoryFallback = Object.assign({}, saveData);
    }
  }

  function getTodayKey() {
    var now = new Date();
    return now.getFullYear() + '-' + (now.getMonth() + 1) + '-' + now.getDate();
  }

  // =========================================================================
  // 2. DATA CATALOGS: 15 HEROES, 10 OUTFITS, 10 LOCATIONS, 4 TIME PHASES
  // =========================================================================
  var HEROES = [
    { id: 'runner', name: 'RUNNER', cost: 0, accent: 'NONE', face: 'DEFAULT' },
    { id: 'visor', name: 'VISOR', cost: 100, accent: 'VISOR', face: 'COOL' },
    { id: 'crest', name: 'CREST', cost: 160, accent: 'CREST', face: 'FIERCE' },
    { id: 'bunny', name: 'PULSE EARS', cost: 220, accent: 'EARS', face: 'HAPPY' },
    { id: 'halo', name: 'HALO', cost: 280, accent: 'HALO', face: 'WINK' },
    { id: 'crown', name: 'CROWN', cost: 350, accent: 'CROWN', face: 'SMILE' },
    { id: 'horn', name: 'STRIKER', cost: 420, accent: 'HORN', face: 'FIERCE' },
    { id: 'antenna', name: 'BEACON', cost: 500, accent: 'ANTENNA', face: 'SURPRISED' },
    { id: 'wing', name: 'AETHER', cost: 580, accent: 'WING', face: 'HAPPY' },
    { id: 'comet', name: 'COMET', cost: 660, accent: 'COMET', face: 'STAR' },
    { id: 'prism', name: 'PRISM', cost: 750, accent: 'PRISM', face: 'COOL' },
    { id: 'nova', name: 'NOVA', cost: 850, accent: 'NOVA', face: 'WINK' },
    { id: 'zenith', name: 'ZENITH', cost: 960, accent: 'ZENITH', face: 'FIERCE' },
    { id: 'solaris', name: 'SOLARIS', cost: 1100, accent: 'SOLARIS', face: 'STAR' },
    { id: 'omega', name: 'OMEGA', cost: 1300, accent: 'OMEGA', face: 'SMILE' }
  ];

  var OUTFITS = [
    { id: 'basic', name: 'BASIC', cost: 0, style: 'NONE' },
    { id: 'scarf_wind', name: 'FLOW SCARF', cost: 120, style: 'SCARF' },
    { id: 'star_trail', name: 'TRACK SUIT', cost: 200, style: 'SUIT' },
    { id: 'dual_ring', name: 'ORBIT RING', cost: 280, style: 'RING' },
    { id: 'twin_ribbon', name: 'TWIN RIBBON', cost: 360, style: 'RIBBON' },
    { id: 'prism_core', name: 'CYBER VEST', cost: 450, style: 'VEST' },
    { id: 'cyber_cape', name: 'LIGHT CAPE', cost: 550, style: 'CAPE' },
    { id: 'aurora_wave', name: 'AERO BELT', cost: 660, style: 'BELT' },
    { id: 'solar_flare', name: 'SOLAR ARMOR', cost: 780, style: 'ARMOR' },
    { id: 'celestial', name: 'CELESTIAL', cost: 950, style: 'CELESTIAL' }
  ];

  var LOCATIONS = [
    { id: 'DESERT', name: 'DESERT DUNES' },
    { id: 'CITY', name: 'METRO CITY' },
    { id: 'VILLAGE', name: 'PEACEFUL VILLAGE' },
    { id: 'MOUNTAIN', name: 'MOUNTAIN RIDGE' },
    { id: 'BRIDGE', name: 'MEGA BRIDGE' },
    { id: 'TRAIN', name: 'EXPRESS TRAIN' },
    { id: 'PORT', name: 'HARBOR PORT' },
    { id: 'TEMPLE', name: 'ANCIENT TEMPLE' },
    { id: 'GLACIER', name: 'SNOW GLACIER' },
    { id: 'FOREST', name: 'FOREST CANYON' }
  ];

  var TIME_PHASES = [
    {
      id: 'DAWN',
      name: 'MORNING DAWN',
      topSkyA: [12, 26, 52],
      topSkyB: [28, 52, 86],
      botSkyA: [64, 24, 46],
      botSkyB: [34, 14, 28],
      orbColor: '#fde047',
      orbAlpha: 0.35,
      starAlpha: 0.15
    },
    {
      id: 'DAY',
      name: 'BRIGHT DAY',
      topSkyA: [14, 44, 78],
      topSkyB: [28, 72, 114],
      botSkyA: [78, 28, 52],
      botSkyB: [44, 16, 32],
      orbColor: '#fef08a',
      orbAlpha: 0.45,
      starAlpha: 0.0
    },
    {
      id: 'EVENING',
      name: 'GOLDEN EVENING',
      topSkyA: [22, 24, 56],
      topSkyB: [56, 34, 68],
      botSkyA: [74, 26, 40],
      botSkyB: [38, 14, 26],
      orbColor: '#fb923c',
      orbAlpha: 0.42,
      starAlpha: 0.3
    },
    {
      id: 'NIGHT',
      name: 'STARRY NIGHT',
      topSkyA: [6, 12, 26],
      topSkyB: [13, 24, 48],
      botSkyA: [36, 11, 24],
      botSkyB: [18, 7, 16],
      orbColor: '#e0f2fe',
      orbAlpha: 0.32,
      starAlpha: 0.85
    }
  ];

  var OBSTACLE_SHAPES = ['PILLAR', 'SPIKE', 'CUBE', 'LASER', 'STEP'];
  var TRAVERSAL_TYPES = ['ROPE', 'BIKE', 'JET', 'BOAT', 'CLIMB'];
  var PICKUP_TYPES = ['SHIELD', 'MAGNET', 'DOUBLE_COIN', 'HEART'];

  // =========================================================================
  // 3. DOM REFERENCES & INLINE SVG ICON TEMPLATES
  // =========================================================================
  var canvas = document.getElementById('gameCanvas');
  var ctx = canvas.getContext('2d');

  var loaderScreen = document.getElementById('loaderScreen');
  var loaderBarFill = document.getElementById('loaderBarFill');
  var loaderPercent = document.getElementById('loaderPercent');

  var startOverlay = document.getElementById('startOverlay');
  var btnMuteStart = document.getElementById('btnMuteStart');
  var statBestDist = document.getElementById('statBestDist');
  var statTotalCoins = document.getElementById('statTotalCoins');
  var statUnlockedCount = document.getElementById('statUnlockedCount');
  var runnerNameInput = document.getElementById('runnerNameInput');
  var btnPlay = document.getElementById('btnPlay');
  var btnWardrobe = document.getElementById('btnWardrobe');
  var btnSpin = document.getElementById('btnSpin');
  var spinReadyDot = document.getElementById('spinReadyDot');

  var hudLayer = document.getElementById('hudLayer');
  var hudHearts = document.getElementById('hudHearts');
  var hudDist = document.getElementById('hudDist');
  var hudScore = document.getElementById('hudScore');
  var hudCoins = document.getElementById('hudCoins');
  var activePowerupPill = document.getElementById('activePowerupPill');
  var powerupPillIcon = document.getElementById('powerupPillIcon');
  var powerupPillText = document.getElementById('powerupPillText');
  var btnMuteHud = document.getElementById('btnMuteHud');
  var btnPause = document.getElementById('btnPause');
  var btnTouchDown = document.getElementById('btnTouchDown');
  var btnTouchUp = document.getElementById('btnTouchUp');

  var pauseModal = document.getElementById('pauseModal');
  var pauseRunnerTag = document.getElementById('pauseRunnerTag');
  var btnResume = document.getElementById('btnResume');
  var btnPauseRestart = document.getElementById('btnPauseRestart');
  var btnPauseHome = document.getElementById('btnPauseHome');

  var countdownOverlay = document.getElementById('countdownOverlay');
  var countdownText = document.getElementById('countdownText');

  var gameOverModal = document.getElementById('gameOverModal');
  var gameOverBestBanner = document.getElementById('gameOverBestBanner');
  var overDist = document.getElementById('overDist');
  var overScore = document.getElementById('overScore');
  var overCoins = document.getElementById('overCoins');
  var btnPlayAgain = document.getElementById('btnPlayAgain');
  var btnOverHome = document.getElementById('btnOverHome');

  var wardrobeModal = document.getElementById('wardrobeModal');
  var wardrobeCoins = document.getElementById('wardrobeCoins');
  var btnCloseWardrobe = document.getElementById('btnCloseWardrobe');
  var previewCanvas = document.getElementById('previewCanvas');
  var previewCtx = previewCanvas.getContext('2d');
  var tabHeroes = document.getElementById('tabHeroes');
  var tabOutfits = document.getElementById('tabOutfits');
  var wardrobeGrid = document.getElementById('wardrobeGrid');

  var spinModal = document.getElementById('spinModal');
  var spinSubtitle = document.getElementById('spinSubtitle');
  var btnCloseSpin = document.getElementById('btnCloseSpin');
  var spinWheelCanvas = document.getElementById('spinWheelCanvas');
  var spinWheelCtx = spinWheelCanvas.getContext('2d');
  var spinRewardBanner = document.getElementById('spinRewardBanner');
  var btnSpinAction = document.getElementById('btnSpinAction');
  var btnSpinLabel = document.getElementById('btnSpinLabel');

  var SVG_SOUND_ON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
  var SVG_SOUND_OFF = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fb7185" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';
  var SVG_HEART_ACTIVE = '<svg width="16" height="16" viewBox="0 0 24 24" fill="#fb7185" stroke="#fb7185" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';
  var SVG_HEART_LOST = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(148,163,184,0.45)" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';

  var SVG_SHIELD_SM = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="2.4"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>';
  var SVG_MAGNET_SM = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#f472b6" stroke-width="2.4"><path d="M6 15v-4a6 6 0 1 1 12 0v4"/><path d="M6 15h3v4H6zM15 15h3v4h-3z"/></svg>';
  var SVG_COIN2X_SM = '<svg width="13" height="13" viewBox="0 0 24 24" fill="#fbbf24"><circle cx="12" cy="12" r="9"/></svg>';

  // =========================================================================
  // 4. WEB AUDIO API SYNTHESIZER (~112 BPM SOOTHING RUNNING AMBIENT MUSIC)
  // =========================================================================
  var audioCtx = null;
  var bgmGainNode = null;
  var bgmFilterNode = null;
  var bgmInterval = null;
  var bgmStep = 0;

  // Am7 -> Fmaj7 -> Cmaj7 -> G6 chord progression (Hz)
  var BGM_CHORDS = [
    [220.00, 261.63, 329.63, 392.00], // Am7
    [174.61, 220.00, 261.63, 329.63], // Fmaj7
    [261.63, 329.63, 392.00, 493.88], // Cmaj7
    [196.00, 246.94, 293.66, 329.63]  // G6
  ];
  var BGM_BASS = [110.00, 87.31, 130.81, 98.00];
  var BGM_ARP = [
    [440.00, 523.25, 659.25, 523.25, 783.99, 659.25, 523.25, 440.00],
    [349.23, 440.00, 523.25, 440.00, 659.25, 523.25, 440.00, 349.23],
    [523.25, 659.25, 783.99, 659.25, 987.77, 783.99, 659.25, 523.25],
    [392.00, 493.88, 587.33, 493.88, 659.25, 587.33, 493.88, 392.00]
  ];

  function updateBgmGainLevel() {
    if (!audioCtx || !bgmGainNode) return;
    try {
      var targetGain = saveData.muted ? 0.0001 : (gameState === 'PLAYING' ? 0.14 : 0.035);
      bgmGainNode.gain.setTargetAtTime(targetGain, audioCtx.currentTime, 0.08);
    } catch (err) {
      // Ignore gain ramp issues in restricted WebViews
    }
  }

  function ensureAudio() {
    try {
      if (!audioCtx) {
        var Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) {
          audioCtx = new Ctx();
          bgmFilterNode = audioCtx.createBiquadFilter();
          bgmFilterNode.type = 'lowpass';
          bgmFilterNode.frequency.setValueAtTime(1350, audioCtx.currentTime);
          bgmFilterNode.Q.setValueAtTime(0.8, audioCtx.currentTime);

          bgmGainNode = audioCtx.createGain();
          bgmGainNode.gain.setValueAtTime(saveData.muted ? 0.0001 : 0.035, audioCtx.currentTime);

          bgmFilterNode.connect(bgmGainNode);
          bgmGainNode.connect(audioCtx.destination);
        }
      }
      if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume();
      }
      updateBgmGainLevel();
      startBgm();
      return audioCtx;
    } catch (err) {
      return null;
    }
  }

  function playAmbientVoice(freq, duration, waveType, peakGain, destNode) {
    if (saveData.muted || !audioCtx || !destNode) return;
    try {
      var t0 = audioCtx.currentTime;
      var osc = audioCtx.createOscillator();
      var vGain = audioCtx.createGain();
      osc.type = waveType || 'sine';
      osc.frequency.setValueAtTime(freq, t0);

      vGain.gain.setValueAtTime(0.0001, t0);
      vGain.gain.linearRampToValueAtTime(peakGain, t0 + 0.04);
      vGain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

      osc.connect(vGain);
      vGain.connect(destNode);
      osc.start(t0);
      osc.stop(t0 + duration + 0.03);
    } catch (err) {
      // Safe fallback
    }
  }

  function startBgm() {
    if (bgmInterval) return;
    // ~112 BPM eighth-note step (~268 ms per step, 8 steps per bar)
    bgmInterval = setInterval(function () {
      if (saveData.muted || !audioCtx || audioCtx.state !== 'running' || !bgmFilterNode) return;
      updateBgmGainLevel();

      var barIdx = Math.floor(bgmStep / 8) % BGM_CHORDS.length;
      var stepInBar = bgmStep % 8;

      // Warm low-pass filtered sine chord pad at the start of each bar
      if (stepInBar === 0) {
        var chord = BGM_CHORDS[barIdx];
        for (var c = 0; c < chord.length; c++) {
          playAmbientVoice(chord[c], 2.05, 'sine', 0.16, bgmFilterNode);
        }
      }

      // Soft running bass pulse on beats 0, 2, 4, 6
      if (stepInBar % 2 === 0) {
        playAmbientVoice(BGM_BASS[barIdx], 0.42, 'sine', 0.24, bgmFilterNode);
      }

      // Gentle triangle/sine melodic arpeggio
      var arpFreq = BGM_ARP[barIdx][stepInBar];
      var arpType = (stepInBar % 2 === 0) ? 'triangle' : 'sine';
      playAmbientVoice(arpFreq, 0.34, arpType, 0.14, bgmFilterNode);

      bgmStep++;
    }, 268);
  }

  function playTone(freqStart, freqEnd, duration, type, gainVal, delaySec) {
    if (saveData.muted) return;
    var ac = ensureAudio();
    if (!ac) return;
    try {
      var t0 = ac.currentTime + (delaySec || 0);
      var osc = ac.createOscillator();
      var gain = ac.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freqStart, t0);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);
      }
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(gainVal || 0.12, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(t0);
      osc.stop(t0 + duration + 0.02);
    } catch (err) {
      // Ignore audio context errors
    }
  }

  function playSfx(kind) {
    if (saveData.muted) return;
    if (kind === 'FLIP_UP') {
      playTone(320, 680, 0.14, 'triangle', 0.12, 0);
    } else if (kind === 'FLIP_DOWN') {
      playTone(540, 240, 0.14, 'triangle', 0.12, 0);
    } else if (kind === 'COIN') {
      playTone(880, 1320, 0.11, 'sine', 0.11, 0);
      playTone(1320, 1760, 0.12, 'sine', 0.08, 0.045);
    } else if (kind === 'HIT') {
      playTone(190, 55, 0.28, 'sawtooth', 0.16, 0);
    } else if (kind === 'PICKUP') {
      playTone(520, 780, 0.12, 'sine', 0.12, 0);
      playTone(780, 1040, 0.16, 'triangle', 0.11, 0.07);
    } else if (kind === 'PORTAL') {
      playTone(280, 840, 0.34, 'sine', 0.13, 0);
      playTone(420, 1120, 0.34, 'triangle', 0.09, 0.06);
    } else if (kind === 'SPIN_TICK') {
      playTone(620, 420, 0.04, 'triangle', 0.08, 0);
    } else if (kind === 'SPIN_WIN') {
      playTone(523.25, 659.25, 0.14, 'triangle', 0.13, 0);
      playTone(659.25, 783.99, 0.14, 'triangle', 0.13, 0.11);
      playTone(783.99, 1046.5, 0.28, 'sine', 0.15, 0.22);
    }
  }

  // =========================================================================
  // 5. CANVAS & VIEWPORT MANAGEMENT (CAPPED DPR 1.5x, ZERO-SIZE GUARDED)
  // =========================================================================
  var viewW = Math.max(320, window.innerWidth || 800);
  var viewH = Math.max(480, window.innerHeight || 600);
  var horizonY = viewH * 0.52;

  function resizeCanvas() {
    viewW = Math.max(320, window.innerWidth || 800);
    viewH = Math.max(480, window.innerHeight || 600);
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.max(1, Math.floor(viewW * dpr));
    canvas.height = Math.max(1, Math.floor(viewH * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    horizonY = viewH * 0.52;
  }

  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  // =========================================================================
  // 6. GAMEPLAY STATE & ENTITY POOLS
  // =========================================================================
  var gameState = 'LOADER'; // LOADER | START | PLAYING | PAUSED | COUNTDOWN | GAMEOVER
  var prevHudSig = '';

  var runner = {
    x: 92,
    side: 1, // 1 = Top (Cyan), -1 = Bottom (Crimson)
    targetSide: 1,
    flipT: 0, // 0 = Top, 1 = Bottom
    flipDuration: 0.15,
    stridePhase: 0,
    blinkTimer: 2.2,
    isBlinking: false,
    craft: 'NONE', // NONE | ROPE | BIKE | JET | BOAT | CLIMB
    craftTimer: 0
  };

  var hearts = 3;
  var distanceM = 0;
  var scorePts = 0;
  var runCoins = 0;
  var baseSpeed = 270;
  var currentSpeed = 270;

  var activePowerup = null;
  var nextPickupAtDist = 700;
  var nextTraversalAtDist = 520;
  var nextPortalAtDist = 800;

  var currentLocationIdx = 0;
  var prevLocationIdx = 0;
  var currentTimeIdx = 0;
  var prevTimeIdx = 0;
  var envBlend = 1;

  var obstacles = [];
  var coins = [];
  var pickups = [];
  var traversalGates = [];
  var portals = [];
  var particles = [];
  var stars = [];
  var bgStructures = [];

  var obstacleTimer = 0;
  var coinWaveTimer = 0;
  var worldScrollX = 0;
  var demoTime = 0;

  for (var sIdx = 0; sIdx < 42; sIdx++) {
    stars.push({
      rx: Math.random(),
      ry: Math.random() * 0.85,
      r: 0.9 + Math.random() * 1.4,
      phase: Math.random() * Math.PI * 2
    });
  }

  function rebuildBgStructures() {
    bgStructures = [];
    var cursor = 0;
    for (var i = 0; i < 16; i++) {
      var w = 55 + Math.random() * 65;
      var h = 48 + Math.random() * 95;
      bgStructures.push({
        x: cursor,
        w: w,
        h: h,
        variant: i % 4
      });
      cursor += w + 18 + Math.random() * 34;
    }
  }
  rebuildBgStructures();

  function pickRandomIndexExcluding(length, excludeIdx) {
    if (length <= 1) return 0;
    var next = Math.floor(Math.random() * length);
    if (next === excludeIdx) {
      next = (excludeIdx + 1 + Math.floor(Math.random() * (length - 1))) % length;
    }
    return next;
  }

  function resetRunState() {
    runner.x = Math.min(110, Math.max(68, viewW * 0.16));
    runner.side = 1;
    runner.targetSide = 1;
    runner.flipT = 0;
    runner.stridePhase = 0;
    runner.blinkTimer = 2.0;
    runner.isBlinking = false;
    runner.craft = 'NONE';
    runner.craftTimer = 0;

    hearts = 3;
    distanceM = 0;
    scorePts = 0;
    runCoins = 0;
    baseSpeed = 270;
    currentSpeed = 270;
    activePowerup = null;

    nextPickupAtDist = 650 + Math.random() * 300;
    nextTraversalAtDist = 520 + Math.random() * 180;
    nextPortalAtDist = 800;

    currentLocationIdx = pickRandomIndexExcluding(LOCATIONS.length, currentLocationIdx);
    prevLocationIdx = currentLocationIdx;
    currentTimeIdx = pickRandomIndexExcluding(TIME_PHASES.length, currentTimeIdx);
    prevTimeIdx = currentTimeIdx;
    envBlend = 1;

    obstacles = [];
    coins = [];
    pickups = [];
    traversalGates = [];
    portals = [];
    particles = [];

    obstacleTimer = 1.1;
    coinWaveTimer = 0.65;
    worldScrollX = 0;
    prevHudSig = '';
    syncGameplayHud(true);
  }

  // =========================================================================
  // 7. WORLD FLIP CONTROLS (BOTTOM ARROWS, KEYBOARD, TAP & SWIPE)
  // =========================================================================
  function setRunnerWorld(desiredSide) {
    if (gameState !== 'PLAYING') return;
    if (runner.targetSide === desiredSide) return;
    runner.targetSide = desiredSide;
    playSfx(desiredSide === 1 ? 'FLIP_UP' : 'FLIP_DOWN');
    spawnBurst(runner.x + 12, horizonY + (desiredSide === 1 ? -14 : 14), desiredSide === 1 ? '#38bdf8' : '#fb7185', 7);
  }

  function toggleRunnerWorld() {
    if (gameState !== 'PLAYING') return;
    setRunnerWorld(runner.targetSide === 1 ? -1 : 1);
  }

  function bindPress(el, handler) {
    if (!el) return;
    el.addEventListener('touchstart', function (e) {
      e.preventDefault();
      e.stopPropagation();
      ensureAudio();
      handler();
    }, { passive: false });

    el.addEventListener('mousedown', function (e) {
      e.preventDefault();
      e.stopPropagation();
      ensureAudio();
      handler();
    });
  }

  bindPress(btnTouchDown, function () {
    setRunnerWorld(-1);
  });

  bindPress(btnTouchUp, function () {
    setRunnerWorld(1);
  });

  var touchStartY = null;
  var touchMoved = false;

  canvas.addEventListener('touchstart', function (e) {
    if (gameState !== 'PLAYING') return;
    ensureAudio();
    if (e.touches && e.touches.length > 0) {
      touchStartY = e.touches[0].clientY;
      touchMoved = false;
    }
  }, { passive: true });

  canvas.addEventListener('touchmove', function (e) {
    if (gameState !== 'PLAYING' || touchStartY === null) return;
    if (e.touches && e.touches.length > 0) {
      var dy = e.touches[0].clientY - touchStartY;
      if (Math.abs(dy) > 22) {
        touchMoved = true;
        setRunnerWorld(dy < 0 ? 1 : -1);
        touchStartY = e.touches[0].clientY;
      }
    }
  }, { passive: true });

  canvas.addEventListener('touchend', function () {
    if (gameState === 'PLAYING' && touchStartY !== null && !touchMoved) {
      toggleRunnerWorld();
    }
    touchStartY = null;
    touchMoved = false;
  }, { passive: true });

  canvas.addEventListener('mousedown', function (e) {
    if (gameState !== 'PLAYING') return;
    if (e.button === 0) {
      ensureAudio();
      toggleRunnerWorld();
    }
  });

  window.addEventListener('keydown', function (e) {
    if (document.activeElement === runnerNameInput) return;
    ensureAudio();

    if (e.code === 'Space') {
      if (gameState === 'PLAYING') {
        e.preventDefault();
        toggleRunnerWorld();
      }
    } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
      if (gameState === 'PLAYING') {
        e.preventDefault();
        setRunnerWorld(1);
      }
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      if (gameState === 'PLAYING') {
        e.preventDefault();
        setRunnerWorld(-1);
      }
    } else if (e.code === 'Escape' || e.code === 'KeyP') {
      if (gameState === 'PLAYING') {
        openPauseModal();
      } else if (gameState === 'PAUSED') {
        resumeWithCountdown();
      }
    }
  });

  // =========================================================================
  // 8. PARTICLE EFFECTS & SPAWNERS
  // =========================================================================
  function spawnBurst(x, y, color, count) {
    for (var i = 0; i < count; i++) {
      if (particles.length >= 45) particles.shift();
      var angle = (Math.PI * 2 * i) / Math.max(1, count) + (Math.random() - 0.5) * 0.4;
      var speed = 70 + Math.random() * 145;
      var life = 0.28 + Math.random() * 0.22;
      particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 2.2 + Math.random() * 2.4,
        color: color,
        life: life,
        maxLife: life
      });
    }
  }

  function spawnFootstepSpark(x, y, color) {
    if (particles.length >= 45) particles.shift();
    var life = 0.18 + Math.random() * 0.1;
    particles.push({
      x: x,
      y: y,
      vx: -40 - Math.random() * 55,
      vy: (Math.random() - 0.5) * 36,
      r: 1.8 + Math.random() * 1.4,
      color: color,
      life: life,
      maxLife: life
    });
  }

  function hasCoinNearRange(checkSide, xStart, xEnd, pad) {
    for (var c = 0; c < coins.length; c++) {
      var cn = coins[c];
      if (cn.side === checkSide) {
        if (xEnd + pad >= cn.x - cn.r && xStart - pad <= cn.x + cn.r) {
          return true;
        }
      }
    }
    return false;
  }

  function hasObstacleNearRange(checkSide, xStart, xEnd, pad) {
    for (var j = 0; j < obstacles.length; j++) {
      var ob = obstacles[j];
      if (ob.side === checkSide) {
        if (xEnd + pad >= ob.x && xStart - pad <= ob.x + ob.w) {
          return true;
        }
      }
    }
    return false;
  }

  function spawnObstaclePattern() {
    var side = Math.random() < 0.5 ? 1 : -1;
    var shape = OBSTACLE_SHAPES[Math.floor(Math.random() * OBSTACLE_SHAPES.length)];
    var w = 36;
    var h = 50;

    if (shape === 'PILLAR') {
      w = 34;
      h = 56;
    } else if (shape === 'SPIKE') {
      w = 38;
      h = 48;
    } else if (shape === 'CUBE') {
      w = 46;
      h = 46;
    } else if (shape === 'LASER') {
      w = 34;
      h = 66;
    } else if (shape === 'STEP') {
      w = 52;
      h = 52;
    }

    var spawnX = viewW + 60;
    if (hasCoinNearRange(side, spawnX, spawnX + w, 115)) {
      if (!hasCoinNearRange(-side, spawnX, spawnX + w, 115)) {
        side = -side;
      } else {
        var maxCoinX = spawnX;
        for (var c = 0; c < coins.length; c++) {
          if (coins[c].side === side && coins[c].x + coins[c].r > maxCoinX) {
            maxCoinX = coins[c].x + coins[c].r;
          }
        }
        spawnX = maxCoinX + 125;
      }
    }

    obstacles.push({
      x: spawnX,
      side: side,
      shape: shape,
      w: w,
      h: h,
      hit: false
    });

    if (distanceM > 500 && Math.random() < 0.32) {
      var secondShape = OBSTACLE_SHAPES[Math.floor(Math.random() * OBSTACLE_SHAPES.length)];
      var secondX = spawnX + 195;
      if (!hasCoinNearRange(-side, secondX, secondX + 38, 115)) {
        obstacles.push({
          x: secondX,
          side: -side,
          shape: secondShape,
          w: 38,
          h: 50,
          hit: false
        });
      }
    }
  }

  function spawnCoinArc() {
    var side = Math.random() < 0.5 ? 1 : -1;
    var count = 4 + Math.floor(Math.random() * 3);
    var startX = viewW + 50;
    var isArc = Math.random() < 0.5;
    var spanW = (count - 1) * 34;

    if (hasObstacleNearRange(side, startX, startX + spanW, 115)) {
      if (!hasObstacleNearRange(-side, startX, startX + spanW, 115)) {
        side = -side;
      } else {
        var maxObEnd = startX;
        for (var k = 0; k < obstacles.length; k++) {
          if (obstacles[k].side === side && obstacles[k].x + obstacles[k].w > maxObEnd) {
            maxObEnd = obstacles[k].x + obstacles[k].w;
          }
        }
        startX = maxObEnd + 125;
      }
    }

    for (var i = 0; i < count; i++) {
      var arcOffset = isArc ? Math.sin((i / (count - 1)) * Math.PI) * 20 : 0;
      coins.push({
        x: startX + i * 34,
        side: side,
        offsetFromHorizon: 24 + arcOffset,
        r: 10
      });
    }
  }

  function spawnPickupOrb() {
    var side = Math.random() < 0.5 ? 1 : -1;
    var type = PICKUP_TYPES[Math.floor(Math.random() * PICKUP_TYPES.length)];
    pickups.push({
      x: viewW + 60,
      side: side,
      type: type,
      bobPhase: 0
    });
  }

  function spawnTraversalGate() {
    var type = TRAVERSAL_TYPES[Math.floor(Math.random() * TRAVERSAL_TYPES.length)];
    traversalGates.push({
      x: viewW + 70,
      type: type,
      triggered: false
    });
  }

  function spawnDimensionalPortal() {
    portals.push({
      x: viewW + 90,
      triggered: false,
      spin: 0
    });
  }

  // =========================================================================
  // 9. SIMULATION UPDATE (60 FPS, CLAMPED dt <= 0.033)
  // =========================================================================
  function updateSimulation(dt) {
    runner.blinkTimer -= dt;
    if (runner.blinkTimer <= 0) {
      if (runner.isBlinking) {
        runner.isBlinking = false;
        runner.blinkTimer = 2.1 + Math.random() * 2.2;
      } else {
        runner.isBlinking = true;
        runner.blinkTimer = 0.13;
      }
    }

    if (gameState !== 'PLAYING') {
      demoTime += dt;
      runner.stridePhase += dt * 11;
      if (gameState === 'START') {
        if (obstacles.length > 0) obstacles = [];
        if (coins.length > 0) coins = [];
        var attractCrafts = ['NONE', 'BIKE', 'JET', 'BOAT', 'ROPE'];
        runner.craft = attractCrafts[Math.floor(demoTime / 3.2) % attractCrafts.length];

        worldScrollX += 95 * dt;
        for (var sb = 0; sb < bgStructures.length; sb++) {
          bgStructures[sb].x -= 28 * dt;
        }
        var maxDemoRight = 0;
        for (var sb2 = 0; sb2 < bgStructures.length; sb2++) {
          if (bgStructures[sb2].x + bgStructures[sb2].w > maxDemoRight) {
            maxDemoRight = bgStructures[sb2].x + bgStructures[sb2].w;
          }
        }
        for (var sb3 = 0; sb3 < bgStructures.length; sb3++) {
          if (bgStructures[sb3].x + bgStructures[sb3].w < -40) {
            bgStructures[sb3].x = maxDemoRight + 24;
            maxDemoRight = bgStructures[sb3].x + bgStructures[sb3].w;
          }
        }

        var cycle = Math.floor(demoTime / 2.2) % 2;
        runner.targetSide = cycle === 0 ? 1 : -1;
        var targetT = runner.targetSide === 1 ? 0 : 1;
        if (runner.flipT < targetT) {
          runner.flipT = Math.min(targetT, runner.flipT + dt / runner.flipDuration);
        } else if (runner.flipT > targetT) {
          runner.flipT = Math.max(targetT, runner.flipT - dt / runner.flipDuration);
        }
        runner.side = runner.flipT < 0.5 ? 1 : -1;
      }
      return;
    }

    // Gradual speed progression: 270 px/s -> 600 px/s
    baseSpeed = Math.min(600, 270 + distanceM * 0.11);
    currentSpeed = baseSpeed;

    var dx = currentSpeed * dt;
    worldScrollX += dx;
    distanceM += dx / 22;
    scorePts = Math.floor(distanceM * 10 + runCoins * 25);

    if (envBlend < 1) {
      envBlend = Math.min(1, envBlend + dt * 0.9);
    }

    if (activePowerup) {
      activePowerup.remaining -= dt;
      if (activePowerup.remaining <= 0) {
        activePowerup = null;
      }
    }

    if (runner.craft !== 'NONE') {
      runner.craftTimer -= dt;
      if (runner.craftTimer <= 0) {
        runner.craft = 'NONE';
        runner.craftTimer = 0;
      }
    }

    var desiredT = runner.targetSide === 1 ? 0 : 1;
    if (runner.flipT < desiredT) {
      runner.flipT = Math.min(desiredT, runner.flipT + dt / runner.flipDuration);
    } else if (runner.flipT > desiredT) {
      runner.flipT = Math.max(desiredT, runner.flipT - dt / runner.flipDuration);
    }
    runner.side = runner.flipT < 0.5 ? 1 : -1;

    var prevStride = runner.stridePhase;
    runner.stridePhase += dt * (11.5 + (currentSpeed - 270) * 0.015);
    if (runner.craft === 'NONE' && (runner.flipT === 0 || runner.flipT === 1)) {
      if (Math.floor(prevStride / Math.PI) !== Math.floor(runner.stridePhase / Math.PI)) {
        var sparkCol = runner.side === 1 ? '#38bdf8' : '#fb7185';
        spawnFootstepSpark(runner.x + 6, horizonY + (runner.side === 1 ? -2 : 2), sparkCol);
      }
    }

    var maxRight = 0;
    for (var b = 0; b < bgStructures.length; b++) {
      bgStructures[b].x -= dx * 0.28;
      if (bgStructures[b].x + bgStructures[b].w > maxRight) {
        maxRight = bgStructures[b].x + bgStructures[b].w;
      }
    }
    for (var b2 = 0; b2 < bgStructures.length; b2++) {
      if (bgStructures[b2].x + bgStructures[b2].w < -40) {
        bgStructures[b2].x = maxRight + 24 + Math.random() * 32;
        maxRight = bgStructures[b2].x + bgStructures[b2].w;
      }
    }

    obstacleTimer -= dt;
    if (obstacleTimer <= 0) {
      spawnObstaclePattern();
      var minInterval = Math.max(0.76, 1.38 - (distanceM / 4500));
      obstacleTimer = minInterval + Math.random() * 0.42;
    }

    coinWaveTimer -= dt;
    if (coinWaveTimer <= 0) {
      spawnCoinArc();
      coinWaveTimer = 1.65 + Math.random() * 0.85;
    }

    if (distanceM >= nextPickupAtDist) {
      spawnPickupOrb();
      nextPickupAtDist = distanceM + 650 + Math.random() * 300;
    }

    if (distanceM >= nextTraversalAtDist) {
      spawnTraversalGate();
      nextTraversalAtDist = distanceM + 520 + Math.random() * 180;
    }

    if (distanceM >= nextPortalAtDist) {
      spawnDimensionalPortal();
      nextPortalAtDist += 800;
    }

    var easedFlip = runner.flipT * runner.flipT * (3 - 2 * runner.flipT);
    var runnerCenterX = runner.x + 14;
    var runnerCenterY = horizonY + (easedFlip * 2 - 1) * 19;

    // Obstacles collision (Immediate 1-Heart loss per unique obstacle hit)
    for (var i = obstacles.length - 1; i >= 0; i--) {
      var ob = obstacles[i];
      ob.x -= dx;
      if (ob.x + ob.w < -40) {
        obstacles.splice(i, 1);
        continue;
      }

      if (ob.hit) continue;

      var obTop = ob.side === 1 ? horizonY - ob.h : horizonY;
      var obBottom = ob.side === 1 ? horizonY : horizonY + ob.h;
      var rLeft = runnerCenterX - 9;
      var rRight = runnerCenterX + 9;
      var rTop = runnerCenterY - 17;
      var rBottom = runnerCenterY + 17;

      if (rRight > ob.x + 4 && rLeft < ob.x + ob.w - 4 && rBottom > obTop + 4 && rTop < obBottom - 4) {
        ob.hit = true;
        if (activePowerup && activePowerup.type === 'SHIELD') {
          activePowerup = null;
          playSfx('PICKUP');
          spawnBurst(runnerCenterX, runnerCenterY, '#38bdf8', 16);
          obstacles.splice(i, 1);
        } else {
          hearts--;
          playSfx('HIT');
          spawnBurst(runnerCenterX, runnerCenterY, '#fb7185', 18);
          obstacles.splice(i, 1);
          if (hearts <= 0) {
            hearts = 0;
            syncGameplayHud(true);
            triggerGameOver();
            return;
          }
        }
      }
    }

    // Strict Same-Side & Horizon-Half Coin Collection unless MAGNET is active
    var hasMagnet = Boolean(activePowerup && activePowerup.type === 'MAGNET');
    var coinGain = (activePowerup && activePowerup.type === 'DOUBLE_COIN') ? 2 : 1;
    var runnerIsTop = runner.side === 1 && runner.flipT < 0.5;
    var runnerIsBottom = runner.side === -1 && runner.flipT >= 0.5;

    for (var c = coins.length - 1; c >= 0; c--) {
      var coin = coins[c];
      coin.x -= dx;
      if (coin.x < -30) {
        coins.splice(c, 1);
        continue;
      }

      var coinY = horizonY - coin.side * coin.offsetFromHorizon;
      var coinInTopWorld = coin.side === 1 && coinY < horizonY;
      var coinInBottomWorld = coin.side === -1 && coinY > horizonY;
      var sameWorld = (runnerIsTop && coinInTopWorld) || (runnerIsBottom && coinInBottomWorld);

      if (hasMagnet) {
        var mdx = runnerCenterX - coin.x;
        var mdy = runnerCenterY - coinY;
        var mDist = Math.hypot(mdx, mdy);
        if (mDist < 220 && mDist > 1) {
          coin.x += (mdx / mDist) * 440 * dt;
          coin.offsetFromHorizon += ((horizonY - runnerCenterY) * coin.side - coin.offsetFromHorizon) * Math.min(1, dt * 8);
          coinY = horizonY - coin.side * coin.offsetFromHorizon;
        }
        if (Math.hypot(runnerCenterX - coin.x, runnerCenterY - coinY) < 30) {
          runCoins += coinGain;
          playSfx('COIN');
          spawnBurst(coin.x, coinY, '#fbbf24', 6);
          coins.splice(c, 1);
        }
      } else if (sameWorld) {
        var horizontalGap = Math.abs(runnerCenterX - coin.x);
        var verticalGap = Math.abs(runnerCenterY - coinY);
        if (horizontalGap < 22 && verticalGap < 26) {
          runCoins += coinGain;
          playSfx('COIN');
          spawnBurst(coin.x, coinY, '#fbbf24', 6);
          coins.splice(c, 1);
        }
      }
    }

    // Rare Pickups (Magnet, Shield, 2X Coins, Heart)
    for (var p = pickups.length - 1; p >= 0; p--) {
      var pk = pickups[p];
      pk.x -= dx;
      pk.bobPhase += dt * 4.5;
      if (pk.x < -40) {
        pickups.splice(p, 1);
        continue;
      }
      var pkY = horizonY - pk.side * (28 + Math.sin(pk.bobPhase) * 5);
      if (pk.side === runner.side && Math.hypot(runnerCenterX - pk.x, runnerCenterY - pkY) < 34) {
        if (pk.type === 'HEART') {
          if (hearts < 3) {
            hearts++;
          } else {
            runCoins += 25;
          }
        } else {
          activePowerup = {
            type: pk.type,
            remaining: 8.5
          };
        }
        playSfx('PICKUP');
        spawnBurst(pk.x, pkY, '#38bdf8', 14);
        pickups.splice(p, 1);
      }
    }

    // Traversal Craft Gates
    for (var tg = traversalGates.length - 1; tg >= 0; tg--) {
      var gate = traversalGates[tg];
      gate.x -= dx;
      if (!gate.triggered && gate.x <= runnerCenterX) {
        gate.triggered = true;
        runner.craft = gate.type;
        runner.craftTimer = 9.0;
        playSfx('PICKUP');
        spawnBurst(runnerCenterX, horizonY, '#a855f7', 12);
      }
      if (gate.x < -60) {
        traversalGates.splice(tg, 1);
      }
    }

    // 800m Dimensional Portals
    for (var pt = portals.length - 1; pt >= 0; pt--) {
      var portal = portals[pt];
      portal.x -= dx;
      portal.spin += dt * 4.2;
      if (!portal.triggered && portal.x <= runnerCenterX) {
        portal.triggered = true;
        prevLocationIdx = currentLocationIdx;
        currentLocationIdx = pickRandomIndexExcluding(LOCATIONS.length, currentLocationIdx);
        prevTimeIdx = currentTimeIdx;
        currentTimeIdx = pickRandomIndexExcluding(TIME_PHASES.length, currentTimeIdx);
        envBlend = 0;
        rebuildBgStructures();
        playSfx('PORTAL');
        spawnBurst(runnerCenterX, horizonY, '#38bdf8', 14);
        spawnBurst(runnerCenterX, horizonY, '#fb7185', 14);
      }
      if (portal.x < -80) {
        portals.splice(pt, 1);
      }
    }

    // Particles update
    for (var pr = particles.length - 1; pr >= 0; pr--) {
      var part = particles[pr];
      part.x += part.vx * dt;
      part.y += part.vy * dt;
      part.life -= dt;
      if (part.life <= 0) {
        particles.splice(pr, 1);
      }
    }

    syncGameplayHud(false);
  }

  // =========================================================================
  // 10. SIGNATURE-CACHED HUD UPDATE
  // =========================================================================
  function syncGameplayHud(force) {
    var distInt = Math.floor(distanceM);
    var pType = activePowerup ? activePowerup.type : 'NONE';
    var pSec = activePowerup ? activePowerup.remaining.toFixed(1) : '0';
    var sig = hearts + '|' + distInt + '|' + scorePts + '|' + runCoins + '|' + pType + '|' + pSec;

    if (!force && sig === prevHudSig) return;
    prevHudSig = sig;

    var heartsHtml = '';
    for (var h = 0; h < 3; h++) {
      heartsHtml += h < hearts ? SVG_HEART_ACTIVE : SVG_HEART_LOST;
    }
    hudHearts.innerHTML = heartsHtml;
    hudDist.textContent = distInt + 'm';
    hudScore.textContent = String(scorePts);
    hudCoins.textContent = String(runCoins);

    if (activePowerup) {
      activePowerupPill.classList.remove('hidden');
      if (activePowerup.type === 'SHIELD') {
        powerupPillIcon.innerHTML = SVG_SHIELD_SM;
        powerupPillText.textContent = 'SHIELD ' + pSec + 's';
      } else if (activePowerup.type === 'MAGNET') {
        powerupPillIcon.innerHTML = SVG_MAGNET_SM;
        powerupPillText.textContent = 'MAGNET ' + pSec + 's';
      } else {
        powerupPillIcon.innerHTML = SVG_COIN2X_SM;
        powerupPillText.textContent = '2X COINS ' + pSec + 's';
      }
    } else {
      activePowerupPill.classList.add('hidden');
    }
  }

  // =========================================================================
  // 11. CANVAS RENDERERS (10 LOCATIONS, DAY/NIGHT SHIFTS, RUNNER & VEHICLES)
  // =========================================================================
  function lerpRgb(rgbA, rgbB, t) {
    var r = Math.round(rgbA[0] + (rgbB[0] - rgbA[0]) * t);
    var g = Math.round(rgbA[1] + (rgbB[1] - rgbA[1]) * t);
    var b = Math.round(rgbA[2] + (rgbB[2] - rgbA[2]) * t);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function renderEnvironment(targetCtx, w, h, hY) {
    var prevPhase = TIME_PHASES[prevTimeIdx];
    var currPhase = TIME_PHASES[currentTimeIdx];

    var topColA = lerpRgb(prevPhase.topSkyA, currPhase.topSkyA, envBlend);
    var topColB = lerpRgb(prevPhase.topSkyB, currPhase.topSkyB, envBlend);
    var botColA = lerpRgb(prevPhase.botSkyA, currPhase.botSkyA, envBlend);
    var botColB = lerpRgb(prevPhase.botSkyB, currPhase.botSkyB, envBlend);

    // Top Sky Gradient
    var topGrad = targetCtx.createLinearGradient(0, 0, 0, hY);
    topGrad.addColorStop(0, topColA);
    topGrad.addColorStop(1, topColB);
    targetCtx.fillStyle = topGrad;
    targetCtx.fillRect(0, 0, w, hY);

    // Bottom Mirrored Sky Gradient
    var botGrad = targetCtx.createLinearGradient(0, hY, 0, h);
    botGrad.addColorStop(0, botColA);
    botGrad.addColorStop(1, botColB);
    targetCtx.fillStyle = botGrad;
    targetCtx.fillRect(0, hY, w, h - hY);

    // Celestial Stars & Sun/Moon Orb
    var starAlpha = prevPhase.starAlpha + (currPhase.starAlpha - prevPhase.starAlpha) * envBlend;
    if (starAlpha > 0.02) {
      targetCtx.fillStyle = 'rgba(248, 250, 252, ' + starAlpha.toFixed(2) + ')';
      for (var s = 0; s < stars.length; s++) {
        var st = stars[s];
        var sx = (st.rx * w - worldScrollX * 0.03) % w;
        if (sx < 0) sx += w;
        var syTop = st.ry * (hY - 24) + 12;
        targetCtx.beginPath();
        targetCtx.arc(sx, syTop, st.r, 0, Math.PI * 2);
        targetCtx.fill();
      }
    }

    // Celestial Sun / Moon Orb
    var orbX = w * 0.78;
    var orbY = hY * 0.34;
    targetCtx.save();
    targetCtx.globalAlpha = currPhase.orbAlpha;
    targetCtx.fillStyle = currPhase.orbColor;
    targetCtx.beginPath();
    targetCtx.arc(orbX, orbY, 24, 0, Math.PI * 2);
    targetCtx.fill();
    targetCtx.restore();

    // Subtle Cyber Grid Lines
    targetCtx.strokeStyle = 'rgba(56, 189, 248, 0.06)';
    targetCtx.lineWidth = 1;
    var gridStep = 56;
    var offsetGrid = worldScrollX % gridStep;
    for (var gx = -offsetGrid; gx < w; gx += gridStep) {
      targetCtx.beginPath();
      targetCtx.moveTo(gx, 0);
      targetCtx.lineTo(gx, h);
      targetCtx.stroke();
    }

    // Location Silhouettes (10 Unique Environments)
    renderLocationSilhouettes(targetCtx, LOCATIONS[currentLocationIdx].id, hY);

    // Luminous Dual-World Horizon Beam
    targetCtx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    targetCtx.fillRect(0, hY - 7, w, 7);
    targetCtx.fillStyle = 'rgba(251, 113, 133, 0.14)';
    targetCtx.fillRect(0, hY, w, 7);

    var lineGrad = targetCtx.createLinearGradient(0, hY, w, hY);
    lineGrad.addColorStop(0, '#38bdf8');
    lineGrad.addColorStop(0.5, '#f8fafc');
    lineGrad.addColorStop(1, '#fb7185');
    targetCtx.strokeStyle = lineGrad;
    targetCtx.lineWidth = 3;
    targetCtx.beginPath();
    targetCtx.moveTo(0, hY);
    targetCtx.lineTo(w, hY);
    targetCtx.stroke();
  }

  function renderLocationSilhouettes(targetCtx, locId, hY) {
    targetCtx.save();
    for (var i = 0; i < bgStructures.length; i++) {
      var b = bgStructures[i];
      var x = b.x;
      var w = b.w;
      var h = b.h;

      targetCtx.fillStyle = 'rgba(56, 189, 248, 0.11)';
      targetCtx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
      targetCtx.lineWidth = 1.4;
      drawSingleLocationShape(targetCtx, locId, x, hY, w, h, 1, b.variant);

      targetCtx.fillStyle = 'rgba(251, 113, 133, 0.11)';
      targetCtx.strokeStyle = 'rgba(251, 113, 133, 0.24)';
      drawSingleLocationShape(targetCtx, locId, x, hY, w, h, -1, b.variant);
    }
    targetCtx.restore();
  }

  function drawSingleLocationShape(targetCtx, locId, x, hY, w, h, dir, variant) {
    targetCtx.beginPath();
    if (locId === 'DESERT' || locId === 'MOUNTAIN' || locId === 'GLACIER') {
      targetCtx.moveTo(x, hY);
      targetCtx.lineTo(x + w * 0.5, hY - dir * h);
      targetCtx.lineTo(x + w, hY);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.stroke();
    } else if (locId === 'VILLAGE' || locId === 'TEMPLE') {
      var wallH = h * 0.62;
      var yWall = dir === 1 ? hY - wallH : hY;
      targetCtx.rect(x + 6, yWall, w - 12, wallH);
      targetCtx.fill();
      targetCtx.stroke();
      targetCtx.beginPath();
      targetCtx.moveTo(x, hY - dir * wallH);
      targetCtx.lineTo(x + w * 0.5, hY - dir * h);
      targetCtx.lineTo(x + w, hY - dir * wallH);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.stroke();
    } else if (locId === 'BRIDGE') {
      var towerH = h * 1.1;
      var yTower = dir === 1 ? hY - towerH : hY;
      targetCtx.rect(x + w * 0.4, yTower, w * 0.2, towerH);
      targetCtx.fill();
      targetCtx.stroke();
      targetCtx.beginPath();
      targetCtx.moveTo(x - 16, hY - dir * (towerH * 0.35));
      targetCtx.quadraticCurveTo(x + w * 0.5, hY - dir * (towerH * 0.9), x + w + 16, hY - dir * (towerH * 0.35));
      targetCtx.stroke();
    } else if (locId === 'TRAIN') {
      var carH = Math.min(44, h * 0.55);
      var yCar = dir === 1 ? hY - carH - 4 : hY + 4;
      roundRectPath(targetCtx, x, yCar, w, carH, 6);
      targetCtx.fill();
      targetCtx.stroke();
    } else if (locId === 'PORT') {
      var hullH = Math.min(36, h * 0.48);
      targetCtx.moveTo(x + 6, hY);
      targetCtx.lineTo(x + w - 6, hY);
      targetCtx.lineTo(x + w, hY - dir * hullH);
      targetCtx.lineTo(x, hY - dir * hullH);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.stroke();
    } else if (locId === 'FOREST') {
      var treeH = h * 0.88;
      targetCtx.moveTo(x + w * 0.5, hY - dir * treeH);
      targetCtx.lineTo(x + w * 0.15, hY - dir * (treeH * 0.35));
      targetCtx.lineTo(x + w * 0.85, hY - dir * (treeH * 0.35));
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.stroke();
      var trunkY = dir === 1 ? hY - treeH * 0.35 : hY;
      targetCtx.fillRect(x + w * 0.44, trunkY, w * 0.12, treeH * 0.35);
    } else {
      // CITY skyscrapers
      var yCity = dir === 1 ? hY - h : hY;
      targetCtx.rect(x, yCity, w, h);
      targetCtx.fill();
      targetCtx.stroke();
      if (variant % 2 === 0) {
        targetCtx.beginPath();
        targetCtx.moveTo(x + w * 0.5, hY - dir * h);
        targetCtx.lineTo(x + w * 0.5, hY - dir * (h + 16));
        targetCtx.stroke();
      }
    }
  }

  // Draw Single Cute Upright Grounded Luminous Runner (Zero round shadow, seated vehicle postures, buyable outfits & faces)
  function drawLuminousRunner(targetCtx, x, hY, flipT, stridePhase, isBlinking, heroId, outfitId, craft) {
    var eased = flipT * flipT * (3 - 2 * flipT);
    var scaleY = 1 - eased * 2;
    var isTop = eased < 0.5;

    var primary = isTop ? '#38bdf8' : '#fb7185';
    var highlight = isTop ? '#e0f2fe' : '#ffe4e6';
    var softGlow = isTop ? 'rgba(56, 189, 248, 0.25)' : 'rgba(251, 113, 133, 0.25)';
    var cheekColor = isTop ? 'rgba(251, 113, 133, 0.72)' : 'rgba(253, 224, 71, 0.72)';

    var heroObj = null;
    for (var hIdx = 0; hIdx < HEROES.length; hIdx++) {
      if (HEROES[hIdx].id === heroId) {
        heroObj = HEROES[hIdx];
        break;
      }
    }
    var faceType = heroObj ? heroObj.face : 'DEFAULT';

    targetCtx.save();
    targetCtx.translate(x + 14, hY);
    targetCtx.scale(1, scaleY);

    // Traversal craft visuals
    if (craft === 'BIKE') {
      targetCtx.strokeStyle = highlight;
      targetCtx.lineWidth = 2.4;
      targetCtx.beginPath();
      targetCtx.arc(-11, -7, 6.5, 0, Math.PI * 2);
      targetCtx.stroke();
      targetCtx.beginPath();
      targetCtx.arc(15, -7, 6.5, 0, Math.PI * 2);
      targetCtx.stroke();

      targetCtx.strokeStyle = primary;
      targetCtx.lineWidth = 2.6;
      targetCtx.beginPath();
      targetCtx.moveTo(-11, -7);
      targetCtx.lineTo(-2, -15);
      targetCtx.lineTo(10, -15);
      targetCtx.lineTo(15, -7);
      targetCtx.moveTo(10, -15);
      targetCtx.lineTo(8, -22);
      targetCtx.stroke();
    } else if (craft === 'BOAT') {
      targetCtx.fillStyle = softGlow;
      targetCtx.strokeStyle = highlight;
      targetCtx.lineWidth = 2.3;
      targetCtx.beginPath();
      targetCtx.moveTo(-19, -10);
      targetCtx.lineTo(22, -10);
      targetCtx.lineTo(15, -1.5);
      targetCtx.lineTo(-14, -1.5);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.stroke();
    } else if (craft === 'JET') {
      targetCtx.fillStyle = softGlow;
      targetCtx.strokeStyle = highlight;
      targetCtx.lineWidth = 2.2;
      targetCtx.beginPath();
      targetCtx.moveTo(-18, -14);
      targetCtx.lineTo(20, -14);
      targetCtx.lineTo(12, -7);
      targetCtx.lineTo(-14, -7);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.stroke();

      targetCtx.fillStyle = '#fde047';
      targetCtx.beginPath();
      targetCtx.arc(-21, -11, 3.8 + Math.sin(stridePhase * 2) * 1.2, 0, Math.PI * 2);
      targetCtx.fill();
    } else if (craft === 'ROPE') {
      targetCtx.strokeStyle = 'rgba(224, 242, 254, 0.65)';
      targetCtx.lineWidth = 2;
      targetCtx.beginPath();
      targetCtx.moveTo(4, -39);
      targetCtx.lineTo(18, -74);
      targetCtx.stroke();
    } else if (craft === 'CLIMB') {
      targetCtx.strokeStyle = softGlow;
      targetCtx.lineWidth = 2.2;
      targetCtx.beginPath();
      targetCtx.moveTo(13, -2);
      targetCtx.lineTo(13, -48);
      targetCtx.stroke();
    }

    // Unlockable Outfit Flow Accessories (none on default 'basic' outfit)
    if (outfitId === 'scarf_wind' || outfitId === 'twin_ribbon' || outfitId === 'cyber_cape') {
      var wave = Math.sin(stridePhase * 1.3) * 4;
      targetCtx.strokeStyle = highlight;
      targetCtx.lineWidth = outfitId === 'cyber_cape' ? 4.2 : 2.6;
      targetCtx.lineCap = 'round';
      targetCtx.beginPath();
      targetCtx.moveTo(-2, -26);
      targetCtx.quadraticCurveTo(-12, -28 + wave, -21, -23 - wave);
      targetCtx.stroke();
      if (outfitId === 'twin_ribbon') {
        targetCtx.beginPath();
        targetCtx.moveTo(-2, -24);
        targetCtx.quadraticCurveTo(-10, -22 - wave, -19, -18 + wave);
        targetCtx.stroke();
      }
    } else if (outfitId === 'dual_ring' || outfitId === 'celestial') {
      targetCtx.strokeStyle = softGlow;
      targetCtx.lineWidth = 2;
      targetCtx.beginPath();
      targetCtx.ellipse(0, -22, 18, 6, -0.2, 0, Math.PI * 2);
      targetCtx.stroke();
    }

    // Exact 0.13 rad (~7.5 deg) upright forward sprint lean (subtle 0.05 rad when seated in vehicles)
    var isSeatedVehicle = (craft === 'BIKE' || craft === 'BOAT' || craft === 'JET');
    targetCtx.rotate(isSeatedVehicle ? 0.05 : 0.13);

    var liftOffset = 0;
    if (craft === 'JET') liftOffset = -10;
    else if (craft === 'ROPE') liftOffset = -10;
    else if (craft === 'BOAT') liftOffset = -3;
    else if (craft === 'BIKE') liftOffset = -4;
    targetCtx.translate(0, liftOffset);

    // Legs: Seated riding posture on BOAT/BIKE/JET, climbing motion on CLIMB, swinging on ROPE, running otherwise
    var swingA = Math.sin(stridePhase) * 7.5;
    var swingB = Math.sin(stridePhase + Math.PI) * 7.5;

    targetCtx.strokeStyle = primary;
    targetCtx.lineWidth = 4.2;
    targetCtx.lineCap = 'round';
    targetCtx.lineJoin = 'round';

    if (isSeatedVehicle) {
      targetCtx.beginPath();
      targetCtx.moveTo(0, -13);
      targetCtx.lineTo(7, -11);
      targetCtx.lineTo(8, -4);
      targetCtx.stroke();
    } else if (craft === 'CLIMB') {
      var climbLeg = Math.sin(stridePhase * 1.15) * 4.5;
      targetCtx.beginPath();
      targetCtx.moveTo(-1, -13);
      targetCtx.lineTo(4, -8 + climbLeg);
      targetCtx.lineTo(6, -3 + climbLeg);
      targetCtx.moveTo(1, -13);
      targetCtx.lineTo(5, -8 - climbLeg);
      targetCtx.lineTo(7, -3 - climbLeg);
      targetCtx.stroke();
    } else if (craft === 'ROPE') {
      var ropeSway = Math.sin(stridePhase * 0.6) * 2.5;
      targetCtx.beginPath();
      targetCtx.moveTo(-1, -13);
      targetCtx.lineTo(-3 + ropeSway, -4);
      targetCtx.moveTo(1, -13);
      targetCtx.lineTo(2 + ropeSway, -4);
      targetCtx.stroke();
    } else {
      targetCtx.beginPath();
      targetCtx.moveTo(-1, -13);
      targetCtx.lineTo(-1 + swingB * 0.6, -6);
      targetCtx.lineTo(-2 + swingB, -1.5);
      targetCtx.stroke();

      targetCtx.beginPath();
      targetCtx.moveTo(1, -13);
      targetCtx.lineTo(1 + swingA * 0.6, -6);
      targetCtx.lineTo(2 + swingA, -1.5);
      targetCtx.stroke();
    }

    // Back arm (Clean solid luminous color without white sleeve/cloth stripe)
    targetCtx.strokeStyle = primary;
    targetCtx.lineWidth = 3.4;
    targetCtx.beginPath();
    if (isSeatedVehicle) {
      targetCtx.moveTo(1, -24);
      targetCtx.lineTo(9, -19);
    } else if (craft === 'ROPE') {
      targetCtx.moveTo(0, -25);
      targetCtx.lineTo(3, -38);
    } else if (craft === 'CLIMB') {
      var climbArm = Math.sin(stridePhase * 1.15) * 5;
      targetCtx.moveTo(0, -25);
      targetCtx.lineTo(8, -28 - climbArm);
    } else {
      targetCtx.moveTo(0, -25);
      targetCtx.lineTo(swingA * 0.65, -18);
    }
    targetCtx.stroke();

    // Tapered capsule torso
    targetCtx.fillStyle = primary;
    roundRectPath(targetCtx, -5.5, -28, 11, 16, 5.5);
    targetCtx.fill();

    // Unlockable Outfit Torso Clothing
    if (outfitId === 'star_trail') {
      targetCtx.strokeStyle = highlight;
      targetCtx.lineWidth = 1.6;
      targetCtx.beginPath();
      targetCtx.moveTo(-3.5, -26);
      targetCtx.lineTo(-3.5, -14);
      targetCtx.moveTo(3.5, -26);
      targetCtx.lineTo(3.5, -14);
      targetCtx.stroke();
    } else if (outfitId === 'prism_core' || outfitId === 'solar_flare') {
      targetCtx.fillStyle = highlight;
      roundRectPath(targetCtx, -4.5, -26.5, 9, 8.5, 3);
      targetCtx.fill();
    } else if (outfitId === 'aurora_wave' || outfitId === 'celestial') {
      targetCtx.fillStyle = highlight;
      roundRectPath(targetCtx, -5.5, -18, 11, 2.8, 1.4);
      targetCtx.fill();
      roundRectPath(targetCtx, -4.5, -27.5, 9, 2.4, 1.2);
      targetCtx.fill();
    }

    // Front arm (Clean solid luminous color without white sleeve/cloth stripe)
    targetCtx.strokeStyle = primary;
    targetCtx.lineWidth = 3.6;
    targetCtx.beginPath();
    if (isSeatedVehicle) {
      targetCtx.moveTo(2, -24);
      targetCtx.lineTo(10, -18);
    } else if (craft === 'ROPE') {
      targetCtx.moveTo(2, -25);
      targetCtx.lineTo(5, -39);
    } else if (craft === 'CLIMB') {
      var climbArmF = Math.sin(stridePhase * 1.15) * 5;
      targetCtx.moveTo(1, -25);
      targetCtx.lineTo(9, -28 + climbArmF);
    } else {
      targetCtx.moveTo(1, -25);
      targetCtx.lineTo(swingB * 0.75, -18);
    }
    targetCtx.stroke();

    // Cute rounded head
    var headX = 1.2;
    var headY = -37.5;
    targetCtx.fillStyle = primary;
    targetCtx.beginPath();
    targetCtx.arc(headX, headY, 9.5, 0, Math.PI * 2);
    targetCtx.fill();

    // Hero Head Accents (Completely plain when heroId === 'runner')
    targetCtx.fillStyle = highlight;
    targetCtx.strokeStyle = highlight;
    targetCtx.lineWidth = 2;
    if (heroId === 'visor') {
      roundRectPath(targetCtx, headX - 1, headY - 3, 9.5, 4.5, 2.2);
      targetCtx.fill();
    } else if (heroId === 'crest' || heroId === 'horn') {
      targetCtx.beginPath();
      targetCtx.moveTo(headX - 3, headY - 8.5);
      targetCtx.lineTo(headX + 2, headY - 15.5);
      targetCtx.lineTo(headX + 5, headY - 8);
      targetCtx.closePath();
      targetCtx.fill();
    } else if (heroId === 'bunny') {
      roundRectPath(targetCtx, headX - 3.5, headY - 17, 3, 9, 1.5);
      targetCtx.fill();
      roundRectPath(targetCtx, headX + 1.5, headY - 16, 3, 8, 1.5);
      targetCtx.fill();
    } else if (heroId === 'halo' || heroId === 'solaris') {
      targetCtx.beginPath();
      targetCtx.ellipse(headX, headY - 13, 7.5, 2.2, 0, 0, Math.PI * 2);
      targetCtx.stroke();
    } else if (heroId === 'crown' || heroId === 'omega') {
      targetCtx.beginPath();
      targetCtx.moveTo(headX - 5, headY - 8.5);
      targetCtx.lineTo(headX - 4, headY - 14);
      targetCtx.lineTo(headX, headY - 11);
      targetCtx.lineTo(headX + 4, headY - 14);
      targetCtx.lineTo(headX + 5, headY - 8.5);
      targetCtx.closePath();
      targetCtx.fill();
    } else if (heroId === 'antenna') {
      targetCtx.beginPath();
      targetCtx.moveTo(headX, headY - 9);
      targetCtx.lineTo(headX - 2, headY - 16);
      targetCtx.stroke();
      targetCtx.beginPath();
      targetCtx.arc(headX - 2, headY - 17, 2.2, 0, Math.PI * 2);
      targetCtx.fill();
    } else if (heroId !== 'runner') {
      targetCtx.beginPath();
      targetCtx.moveTo(headX, headY - 15);
      targetCtx.lineTo(headX + 3.5, headY - 11);
      targetCtx.lineTo(headX, headY - 7.5);
      targetCtx.lineTo(headX - 3.5, headY - 11);
      targetCtx.closePath();
      targetCtx.fill();
    }

    // Facial Eyes & Expressions
    if (heroId !== 'visor') {
      targetCtx.fillStyle = '#ffffff';
      targetCtx.strokeStyle = '#ffffff';
      targetCtx.lineWidth = 1.6;
      targetCtx.lineCap = 'round';

      if (isBlinking) {
        targetCtx.fillRect(headX + 1.2, headY - 1.2, 3.2, 1.3);
        targetCtx.fillRect(headX + 5.4, headY - 1.2, 2.8, 1.3);
      } else if (faceType === 'HAPPY') {
        targetCtx.beginPath();
        targetCtx.arc(headX + 2.6, headY - 0.8, 1.7, Math.PI, 0);
        targetCtx.stroke();
        targetCtx.beginPath();
        targetCtx.arc(headX + 6.4, headY - 0.8, 1.6, Math.PI, 0);
        targetCtx.stroke();
        targetCtx.beginPath();
        targetCtx.arc(headX + 4.4, headY + 2.2, 1.8, 0.1 * Math.PI, 0.9 * Math.PI);
        targetCtx.stroke();
      } else if (faceType === 'WINK') {
        roundRectPath(targetCtx, headX + 1.5, headY - 3.2, 2.4, 4.2, 1.2);
        targetCtx.fill();
        targetCtx.fillRect(headX + 5.3, headY - 1.2, 2.8, 1.4);
        targetCtx.beginPath();
        targetCtx.arc(headX + 4.5, headY + 2.3, 1.6, 0.1 * Math.PI, 0.9 * Math.PI);
        targetCtx.stroke();
      } else if (faceType === 'FIERCE') {
        roundRectPath(targetCtx, headX + 1.5, headY - 2.6, 2.4, 3.6, 1.1);
        targetCtx.fill();
        roundRectPath(targetCtx, headX + 5.5, headY - 2.6, 2.2, 3.6, 1.1);
        targetCtx.fill();
        targetCtx.beginPath();
        targetCtx.moveTo(headX + 1.0, headY - 4.2);
        targetCtx.lineTo(headX + 4.0, headY - 3.0);
        targetCtx.moveTo(headX + 8.2, headY - 4.2);
        targetCtx.lineTo(headX + 5.2, headY - 3.0);
        targetCtx.stroke();
      } else if (faceType === 'STAR') {
        targetCtx.beginPath();
        targetCtx.arc(headX + 2.6, headY - 1.2, 1.9, 0, Math.PI * 2);
        targetCtx.arc(headX + 6.5, headY - 1.2, 1.8, 0, Math.PI * 2);
        targetCtx.fill();
        targetCtx.beginPath();
        targetCtx.arc(headX + 4.5, headY + 2.2, 1.7, 0.1 * Math.PI, 0.9 * Math.PI);
        targetCtx.stroke();
      } else if (faceType === 'SURPRISED') {
        roundRectPath(targetCtx, headX + 1.5, headY - 3.4, 2.4, 4.4, 1.2);
        targetCtx.fill();
        roundRectPath(targetCtx, headX + 5.5, headY - 3.4, 2.2, 4.4, 1.2);
        targetCtx.fill();
        targetCtx.beginPath();
        targetCtx.arc(headX + 4.5, headY + 2.8, 1.2, 0, Math.PI * 2);
        targetCtx.stroke();
      } else if (faceType === 'SMILE' || faceType === 'COOL') {
        roundRectPath(targetCtx, headX + 1.5, headY - 3.2, 2.4, 4.2, 1.2);
        targetCtx.fill();
        roundRectPath(targetCtx, headX + 5.5, headY - 3.2, 2.2, 4.2, 1.2);
        targetCtx.fill();
        targetCtx.beginPath();
        targetCtx.arc(headX + 4.5, headY + 2.2, 1.7, 0.1 * Math.PI, 0.9 * Math.PI);
        targetCtx.stroke();
      } else {
        roundRectPath(targetCtx, headX + 1.5, headY - 3.2, 2.4, 4.2, 1.2);
        targetCtx.fill();
        roundRectPath(targetCtx, headX + 5.5, headY - 3.2, 2.2, 4.2, 1.2);
        targetCtx.fill();
      }
    }

    // Soft rosy cheek dot
    targetCtx.fillStyle = cheekColor;
    targetCtx.beginPath();
    targetCtx.arc(headX + 4.4, headY + 2.6, 1.6, 0, Math.PI * 2);
    targetCtx.fill();

    // Active Shield bubble
    if (activePowerup && activePowerup.type === 'SHIELD') {
      targetCtx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
      targetCtx.fillStyle = 'rgba(56, 189, 248, 0.12)';
      targetCtx.lineWidth = 2;
      targetCtx.beginPath();
      targetCtx.arc(0, -22, 26, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.stroke();
    }

    targetCtx.restore();
  }

  function renderObstacles() {
    for (var i = 0; i < obstacles.length; i++) {
      var ob = obstacles[i];
      var isTop = ob.side === 1;
      var mainCol = isTop ? '#38bdf8' : '#fb7185';
      var innerCol = isTop ? '#e0f2fe' : '#ffe4e6';
      var fillCol = isTop ? 'rgba(14, 116, 144, 0.85)' : 'rgba(159, 18, 57, 0.85)';
      var y0 = isTop ? horizonY - ob.h : horizonY;

      ctx.save();
      ctx.fillStyle = fillCol;
      ctx.strokeStyle = mainCol;
      ctx.lineWidth = 2.4;

      if (ob.shape === 'SPIKE') {
        ctx.beginPath();
        if (isTop) {
          ctx.moveTo(ob.x, horizonY);
          ctx.lineTo(ob.x + ob.w * 0.5, horizonY - ob.h);
          ctx.lineTo(ob.x + ob.w, horizonY);
        } else {
          ctx.moveTo(ob.x, horizonY);
          ctx.lineTo(ob.x + ob.w * 0.5, horizonY + ob.h);
          ctx.lineTo(ob.x + ob.w, horizonY);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (ob.shape === 'CUBE') {
        var cut = 8;
        ctx.beginPath();
        ctx.moveTo(ob.x + cut, y0);
        ctx.lineTo(ob.x + ob.w - cut, y0);
        ctx.lineTo(ob.x + ob.w, y0 + cut);
        ctx.lineTo(ob.x + ob.w, y0 + ob.h - cut);
        ctx.lineTo(ob.x + ob.w - cut, y0 + ob.h);
        ctx.lineTo(ob.x + cut, y0 + ob.h);
        ctx.lineTo(ob.x, y0 + ob.h - cut);
        ctx.lineTo(ob.x, y0 + cut);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (ob.shape === 'LASER') {
        roundRectPath(ctx, ob.x + 8, y0, ob.w - 16, ob.h, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = innerCol;
        roundRectPath(ctx, ob.x + 13, y0 + 6, ob.w - 26, ob.h - 12, 3);
        ctx.fill();
      } else if (ob.shape === 'STEP') {
        var halfW = ob.w * 0.5;
        var lowH = ob.h * 0.58;
        var lowY = isTop ? horizonY - lowH : horizonY;
        roundRectPath(ctx, ob.x, lowY, halfW + 2, lowH, 6);
        ctx.fill();
        ctx.stroke();
        roundRectPath(ctx, ob.x + halfW, y0, halfW, ob.h, 6);
        ctx.fill();
        ctx.stroke();
      } else {
        roundRectPath(ctx, ob.x, y0, ob.w, ob.h, 8);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = innerCol;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(ob.x + ob.w * 0.5, y0 + 8);
        ctx.lineTo(ob.x + ob.w * 0.5, y0 + ob.h - 8);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawCoins() {
    for (var i = 0; i < coins.length; i++) {
      var c = coins[i];
      var cy = horizonY - c.side * c.offsetFromHorizon;

      ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
      ctx.beginPath();
      ctx.arc(c.x, cy, c.r + 3.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(c.x, cy, c.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(254, 240, 138, 0.75)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(c.x, cy, c.r * 0.55, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (var p = 0; p < pickups.length; p++) {
      var pk = pickups[p];
      var pkY = horizonY - pk.side * (28 + Math.sin(pk.bobPhase) * 5);
      var col = pk.type === 'SHIELD' ? '#38bdf8' : (pk.type === 'MAGNET' ? '#f472b6' : (pk.type === 'HEART' ? '#fb7185' : '#fbbf24'));

      ctx.save();
      ctx.translate(pk.x, pkY);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.fillStyle = '#ffffff';
      ctx.lineWidth = 2;
      if (pk.type === 'SHIELD') {
        ctx.beginPath();
        ctx.moveTo(0, -7);
        ctx.lineTo(6, -3);
        ctx.lineTo(6, 2);
        ctx.quadraticCurveTo(6, 6, 0, 8);
        ctx.quadraticCurveTo(-6, 6, -6, 2);
        ctx.lineTo(-6, -3);
        ctx.closePath();
        ctx.stroke();
      } else if (pk.type === 'MAGNET') {
        ctx.beginPath();
        ctx.arc(0, -1, 5.5, Math.PI, 0, false);
        ctx.lineTo(5.5, 6);
        ctx.moveTo(-5.5, -1);
        ctx.lineTo(-5.5, 6);
        ctx.stroke();
      } else if (pk.type === 'HEART') {
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.arc(-2.6, -2, 3.2, 0, Math.PI * 2);
        ctx.arc(2.6, -2, 3.2, 0, Math.PI * 2);
        ctx.moveTo(-5.6, -1);
        ctx.lineTo(0, 6);
        ctx.lineTo(5.6, -1);
        ctx.fill();
      } else {
        // 2X Coins Star
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function renderPortalsAndGates() {
    for (var g = 0; g < traversalGates.length; g++) {
      var gate = traversalGates[g];
      ctx.save();
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(gate.x, horizonY - 68);
      ctx.lineTo(gate.x, horizonY + 68);
      ctx.stroke();
      ctx.restore();
    }

    for (var p = 0; p < portals.length; p++) {
      var pt = portals[p];
      ctx.save();
      ctx.translate(pt.x, horizonY);

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 76, 0, pt.spin, pt.spin + Math.PI * 1.45);
      ctx.stroke();

      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 56, 0, -pt.spin * 1.3, -pt.spin * 1.3 + Math.PI * 1.45);
      ctx.stroke();

      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 6, 36, 0, pt.spin * 1.7, pt.spin * 1.7 + Math.PI * 1.5);
      ctx.stroke();

      ctx.restore();
    }
  }

  function renderParticles() {
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function renderMainCanvas() {
    renderEnvironment(ctx, viewW, viewH, horizonY);
    if (gameState !== 'START') {
      renderPortalsAndGates();
      renderObstacles();
      drawCoins();
    }
    drawLuminousRunner(
      ctx,
      runner.x,
      horizonY,
      runner.flipT,
      runner.stridePhase,
      runner.isBlinking,
      saveData.equippedHero,
      saveData.equippedOutfit,
      runner.craft
    );
    renderParticles();
  }

  function renderWardrobePreview() {
    if (wardrobeModal.classList.contains('hidden')) return;
    var rect = previewCanvas.getBoundingClientRect();
    var pw = Math.max(200, Math.floor(rect.width || 440));
    var ph = Math.max(100, Math.floor(rect.height || 118));
    if (previewCanvas.width !== pw || previewCanvas.height !== ph) {
      previewCanvas.width = pw;
      previewCanvas.height = ph;
    }
    var pHy = ph * 0.5;

    previewCtx.fillStyle = '#091428';
    previewCtx.fillRect(0, 0, pw, pHy);
    previewCtx.fillStyle = '#230b1c';
    previewCtx.fillRect(0, pHy, pw, ph - pHy);

    previewCtx.strokeStyle = '#38bdf8';
    previewCtx.lineWidth = 2.4;
    previewCtx.beginPath();
    previewCtx.moveTo(0, pHy);
    previewCtx.lineTo(pw, pHy);
    previewCtx.stroke();

    var cycleT = (Math.sin(demoTime * 1.8) + 1) * 0.5;
    var smoothFlip = cycleT > 0.72 ? Math.min(1, (cycleT - 0.72) / 0.14) : 0;
    if (cycleT >= 0.28 && cycleT <= 0.72) smoothFlip = 1;

    drawLuminousRunner(
      previewCtx,
      pw * 0.5 - 14,
      pHy,
      smoothFlip,
      runner.stridePhase,
      runner.isBlinking,
      saveData.equippedHero,
      saveData.equippedOutfit,
      'NONE'
    );
  }

  // =========================================================================
  // 12. UI SYNC: START SCREEN, WARDROBE (15+10), & TEXT-FREE DAILY SPIN WHEEL
  // =========================================================================
  function syncSoundIcons() {
    var icon = saveData.muted ? SVG_SOUND_OFF : SVG_SOUND_ON;
    btnMuteStart.innerHTML = icon;
    btnMuteHud.innerHTML = icon;
  }

  function syncStartScreen() {
    statBestDist.textContent = saveData.bestDistance + 'm';
    statTotalCoins.textContent = String(saveData.totalCoins);
    var unlockedTotal = saveData.unlockedHeroes.length + saveData.unlockedOutfits.length;
    statUnlockedCount.textContent = unlockedTotal + '/25';
    runnerNameInput.value = saveData.runnerName;

    if (saveData.lastFreeSpinDay !== getTodayKey()) {
      spinReadyDot.classList.remove('hidden');
    } else {
      spinReadyDot.classList.add('hidden');
    }
    syncSoundIcons();
  }

  runnerNameInput.addEventListener('input', function () {
    var cleaned = runnerNameInput.value.replace(/[^a-zA-Z0-9 _-]/g, '').toUpperCase().slice(0, 12);
    saveData.runnerName = cleaned || 'RUNNER';
    persistState();
  });

  function handleToggleMute() {
    saveData.muted = !saveData.muted;
    persistState();
    syncSoundIcons();
    if (!saveData.muted) {
      ensureAudio();
      playSfx('COIN');
    } else {
      updateBgmGainLevel();
    }
  }

  btnMuteStart.addEventListener('click', handleToggleMute);
  btnMuteHud.addEventListener('click', handleToggleMute);

  var activeWardrobeTab = 'HEROES';

  function renderWardrobeGrid() {
    wardrobeCoins.textContent = String(saveData.totalCoins);
    wardrobeGrid.innerHTML = '';

    var list = activeWardrobeTab === 'HEROES' ? HEROES : OUTFITS;
    for (var i = 0; i < list.length; i++) {
      (function (item) {
        var isHero = activeWardrobeTab === 'HEROES';
        var unlocked = isHero
          ? saveData.unlockedHeroes.indexOf(item.id) !== -1
          : saveData.unlockedOutfits.indexOf(item.id) !== -1;
        var equipped = isHero
          ? saveData.equippedHero === item.id
          : saveData.equippedOutfit === item.id;

        var tile = document.createElement('div');
        tile.className = 'item-tile' + (equipped ? ' equipped' : '');

        var iconSvg = isHero
          ? '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="' + (equipped ? '#38bdf8' : '#94a3b8') + '" stroke-width="2.2"><circle cx="12" cy="10" r="5"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>'
          : '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="' + (equipped ? '#fb7185' : '#94a3b8') + '" stroke-width="2.2"><path d="M12 3l8 5v11H4V8l8-5z"/></svg>';

        var badgeHtml = '';
        if (equipped) {
          badgeHtml = '<span class="item-badge owned">EQUIPPED</span>';
        } else if (unlocked) {
          badgeHtml = '<span class="item-badge owned">SELECT</span>';
        } else {
          badgeHtml = '<span class="item-badge"><svg width="10" height="10" viewBox="0 0 24 24" fill="#fbbf24"><circle cx="12" cy="12" r="9"/></svg>' + item.cost + '</span>';
        }

        tile.innerHTML = iconSvg + '<div class="item-name">' + item.name + '</div>' + badgeHtml;

        tile.addEventListener('click', function () {
          ensureAudio();
          if (unlocked) {
            if (isHero) saveData.equippedHero = item.id;
            else saveData.equippedOutfit = item.id;
            playSfx('FLIP_UP');
            persistState();
            renderWardrobeGrid();
            syncStartScreen();
          } else if (saveData.totalCoins >= item.cost) {
            saveData.totalCoins -= item.cost;
            if (isHero) {
              saveData.unlockedHeroes.push(item.id);
              saveData.equippedHero = item.id;
            } else {
              saveData.unlockedOutfits.push(item.id);
              saveData.equippedOutfit = item.id;
            }
            playSfx('SPIN_WIN');
            persistState();
            renderWardrobeGrid();
            syncStartScreen();
          } else {
            playSfx('HIT');
          }
        });

        wardrobeGrid.appendChild(tile);
      })(list[i]);
    }
  }

  tabHeroes.addEventListener('click', function () {
    activeWardrobeTab = 'HEROES';
    tabHeroes.classList.add('active');
    tabOutfits.classList.remove('active');
    renderWardrobeGrid();
  });

  tabOutfits.addEventListener('click', function () {
    activeWardrobeTab = 'OUTFITS';
    tabOutfits.classList.add('active');
    tabHeroes.classList.remove('active');
    renderWardrobeGrid();
  });

  btnWardrobe.addEventListener('click', function () {
    ensureAudio();
    wardrobeModal.classList.remove('hidden');
    renderWardrobeGrid();
  });

  btnCloseWardrobe.addEventListener('click', function () {
    wardrobeModal.classList.add('hidden');
  });

  // Daily Spin Wheel (8 Slices with Crisp Text-Free Vector Icons)
  var WHEEL_SLICES = [
    { type: 'COINS', amount: 100, color: '#0284c7', icon: 'COIN' },
    { type: 'HERO', amount: 1, color: '#e11d48', icon: 'HERO' },
    { type: 'COINS', amount: 250, color: '#7c3aed', icon: 'COIN_STACK' },
    { type: 'OUTFIT', amount: 1, color: '#0d9488', icon: 'OUTFIT' },
    { type: 'COINS', amount: 150, color: '#2563eb', icon: 'COIN' },
    { type: 'COINS', amount: 500, color: '#db2777', icon: 'GEM' },
    { type: 'COINS', amount: 200, color: '#4f46e5', icon: 'COIN_STACK' },
    { type: 'COINS', amount: 350, color: '#059669', icon: 'STAR' }
  ];

  var wheelRotation = 0;
  var isSpinning = false;

  function drawSpinWheel() {
    var cx = 120;
    var cy = 120;
    var r = 112;
    var sliceAngle = (Math.PI * 2) / WHEEL_SLICES.length;

    spinWheelCtx.clearRect(0, 0, 240, 240);
    spinWheelCtx.save();
    spinWheelCtx.translate(cx, cy);
    spinWheelCtx.rotate(wheelRotation);

    for (var i = 0; i < WHEEL_SLICES.length; i++) {
      var startA = i * sliceAngle - Math.PI * 0.5;
      var endA = startA + sliceAngle;
      var sl = WHEEL_SLICES[i];

      spinWheelCtx.fillStyle = sl.color;
      spinWheelCtx.beginPath();
      spinWheelCtx.moveTo(0, 0);
      spinWheelCtx.arc(0, 0, r, startA, endA);
      spinWheelCtx.closePath();
      spinWheelCtx.fill();

      spinWheelCtx.strokeStyle = 'rgba(248, 250, 252, 0.25)';
      spinWheelCtx.lineWidth = 2;
      spinWheelCtx.stroke();

      var midA = startA + sliceAngle * 0.5;
      var ix = Math.cos(midA) * (r * 0.64);
      var iy = Math.sin(midA) * (r * 0.64);

      spinWheelCtx.save();
      spinWheelCtx.translate(ix, iy);
      spinWheelCtx.rotate(midA + Math.PI * 0.5);
      spinWheelCtx.fillStyle = '#ffffff';
      spinWheelCtx.strokeStyle = '#ffffff';
      spinWheelCtx.lineWidth = 2.2;

      if (sl.icon === 'COIN' || sl.icon === 'COIN_STACK') {
        spinWheelCtx.fillStyle = '#fde047';
        spinWheelCtx.beginPath();
        spinWheelCtx.arc(0, 0, 10, 0, Math.PI * 2);
        spinWheelCtx.fill();
        spinWheelCtx.stroke();
      } else if (sl.icon === 'GEM') {
        spinWheelCtx.fillStyle = '#bae6fd';
        spinWheelCtx.beginPath();
        spinWheelCtx.moveTo(0, -11);
        spinWheelCtx.lineTo(10, -2);
        spinWheelCtx.lineTo(0, 11);
        spinWheelCtx.lineTo(-10, -2);
        spinWheelCtx.closePath();
        spinWheelCtx.fill();
      } else if (sl.icon === 'HERO') {
        spinWheelCtx.beginPath();
        spinWheelCtx.arc(0, -4, 5, 0, Math.PI * 2);
        spinWheelCtx.moveTo(-8, 10);
        spinWheelCtx.arc(0, 10, 8, Math.PI, 0);
        spinWheelCtx.stroke();
      } else if (sl.icon === 'OUTFIT') {
        spinWheelCtx.beginPath();
        spinWheelCtx.moveTo(0, -10);
        spinWheelCtx.lineTo(10, -3);
        spinWheelCtx.lineTo(7, 9);
        spinWheelCtx.lineTo(-7, 9);
        spinWheelCtx.lineTo(-10, -3);
        spinWheelCtx.closePath();
        spinWheelCtx.stroke();
      } else {
        spinWheelCtx.fillStyle = '#fde047';
        spinWheelCtx.beginPath();
        for (var st = 0; st < 5; st++) {
          var aOut = (st * Math.PI * 2) / 5 - Math.PI * 0.5;
          var aIn = aOut + Math.PI / 5;
          var px = Math.cos(aOut) * 11;
          var py = Math.sin(aOut) * 11;
          if (st === 0) spinWheelCtx.moveTo(px, py);
          else spinWheelCtx.lineTo(px, py);
          spinWheelCtx.lineTo(Math.cos(aIn) * 5, Math.sin(aIn) * 5);
        }
        spinWheelCtx.closePath();
        spinWheelCtx.fill();
      }
      spinWheelCtx.restore();
    }

    spinWheelCtx.fillStyle = '#0b1222';
    spinWheelCtx.strokeStyle = '#38bdf8';
    spinWheelCtx.lineWidth = 3;
    spinWheelCtx.beginPath();
    spinWheelCtx.arc(0, 0, 20, 0, Math.PI * 2);
    spinWheelCtx.fill();
    spinWheelCtx.stroke();

    spinWheelCtx.restore();
  }

  function syncSpinModal() {
    var isFree = saveData.lastFreeSpinDay !== getTodayKey();
    if (isFree) {
      spinSubtitle.textContent = '1 FREE SPIN AVAILABLE TODAY';
      btnSpinLabel.textContent = 'FREE SPIN';
    } else {
      spinSubtitle.textContent = 'EXTRA SPIN: 150 COINS';
      btnSpinLabel.textContent = 'SPIN (150 COINS)';
    }
    drawSpinWheel();
  }

  btnSpin.addEventListener('click', function () {
    ensureAudio();
    spinRewardBanner.textContent = '';
    spinModal.classList.remove('hidden');
    syncSpinModal();
  });

  btnCloseSpin.addEventListener('click', function () {
    if (isSpinning) return;
    spinModal.classList.add('hidden');
  });

  btnSpinAction.addEventListener('click', function () {
    if (isSpinning) return;
    ensureAudio();
    var isFree = saveData.lastFreeSpinDay !== getTodayKey();
    if (!isFree) {
      if (saveData.totalCoins < 150) {
        spinRewardBanner.textContent = 'NOT ENOUGH COINS';
        playSfx('HIT');
        return;
      }
      saveData.totalCoins -= 150;
    } else {
      saveData.lastFreeSpinDay = getTodayKey();
    }
    persistState();
    syncStartScreen();

    isSpinning = true;
    spinRewardBanner.textContent = '';

    var targetSlice = Math.floor(Math.random() * WHEEL_SLICES.length);
    var sliceAngle = (Math.PI * 2) / WHEEL_SLICES.length;
    var targetAngle = (Math.PI * 2) - (targetSlice * sliceAngle + sliceAngle * 0.5);
    var totalSpin = Math.PI * 10 + ((targetAngle - (wheelRotation % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2));

    var startRot = wheelRotation;
    var elapsed = 0;
    var duration = 2.6;
    var lastTickSlice = -1;

    function animateWheel(now) {
      if (!animateWheel.prev) animateWheel.prev = now;
      var dt = Math.min(0.05, (now - animateWheel.prev) / 1000);
      animateWheel.prev = now;
      elapsed += dt;

      var t = Math.min(1, elapsed / duration);
      var easeOut = 1 - Math.pow(1 - t, 3);
      wheelRotation = startRot + totalSpin * easeOut;
      drawSpinWheel();

      var currentSlice = Math.floor(((wheelRotation % (Math.PI * 2)) + Math.PI * 2) / sliceAngle);
      if (currentSlice !== lastTickSlice) {
        lastTickSlice = currentSlice;
        playSfx('SPIN_TICK');
      }

      if (t < 1) {
        requestAnimationFrame(animateWheel);
      } else {
        isSpinning = false;
        var won = WHEEL_SLICES[targetSlice];
        playSfx('SPIN_WIN');

        if (won.type === 'HERO') {
          var lockedHeroes = HEROES.filter(function (h) {
            return saveData.unlockedHeroes.indexOf(h.id) === -1;
          });
          if (lockedHeroes.length > 0) {
            var pickedHero = lockedHeroes[Math.floor(Math.random() * lockedHeroes.length)];
            saveData.unlockedHeroes.push(pickedHero.id);
            saveData.equippedHero = pickedHero.id;
            spinRewardBanner.textContent = 'UNLOCKED HERO: ' + pickedHero.name;
          } else {
            saveData.totalCoins += 300;
            spinRewardBanner.textContent = '+300 COINS';
          }
        } else if (won.type === 'OUTFIT') {
          var lockedOutfits = OUTFITS.filter(function (o) {
            return saveData.unlockedOutfits.indexOf(o.id) === -1;
          });
          if (lockedOutfits.length > 0) {
            var pickedOutfit = lockedOutfits[Math.floor(Math.random() * lockedOutfits.length)];
            saveData.unlockedOutfits.push(pickedOutfit.id);
            saveData.equippedOutfit = pickedOutfit.id;
            spinRewardBanner.textContent = 'UNLOCKED OUTFIT: ' + pickedOutfit.name;
          } else {
            saveData.totalCoins += 250;
            spinRewardBanner.textContent = '+250 COINS';
          }
        } else {
          saveData.totalCoins += won.amount;
          spinRewardBanner.textContent = '+' + won.amount + ' COINS';
        }

        persistState();
        syncStartScreen();
        syncSpinModal();
      }
    }
    requestAnimationFrame(animateWheel);
  });

  // =========================================================================
  // 13. GAME FLOW TRANSITIONS (PLAY, PAUSE, 3-2-1 COUNTDOWN, GAME OVER)
  // =========================================================================
  function startGame() {
    ensureAudio();
    resetRunState();
    startOverlay.classList.add('hidden');
    btnMuteStart.classList.add('hidden');
    pauseModal.classList.add('hidden');
    gameOverModal.classList.add('hidden');
    countdownOverlay.classList.add('hidden');
    hudLayer.classList.remove('hidden');
    gameState = 'PLAYING';
    updateBgmGainLevel();
  }

  function openPauseModal() {
    if (gameState !== 'PLAYING') return;
    gameState = 'PAUSED';
    updateBgmGainLevel();
    pauseRunnerTag.textContent = saveData.runnerName;
    pauseModal.classList.remove('hidden');
  }

  var countdownTimerId = null;
  function resumeWithCountdown() {
    if (gameState !== 'PAUSED') return;
    pauseModal.classList.add('hidden');
    gameState = 'COUNTDOWN';
    updateBgmGainLevel();
    var count = 3;
    countdownText.textContent = String(count);
    countdownOverlay.classList.remove('hidden');
    playSfx('SPIN_TICK');

    if (countdownTimerId) clearInterval(countdownTimerId);
    countdownTimerId = setInterval(function () {
      count--;
      if (count > 0) {
        countdownText.textContent = String(count);
        playSfx('SPIN_TICK');
      } else {
        clearInterval(countdownTimerId);
        countdownTimerId = null;
        countdownOverlay.classList.add('hidden');
        gameState = 'PLAYING';
        updateBgmGainLevel();
      }
    }, 620);
  }

  function triggerGameOver() {
    gameState = 'GAMEOVER';
    updateBgmGainLevel();
    hudLayer.classList.add('hidden');

    var finalDist = Math.floor(distanceM);
    var isNewBest = finalDist > saveData.bestDistance;
    if (isNewBest) {
      saveData.bestDistance = finalDist;
    }
    saveData.totalCoins += runCoins;
    persistState();
    syncStartScreen();

    gameOverBestBanner.textContent = isNewBest ? 'NEW PERSONAL RECORD!' : 'BEST: ' + saveData.bestDistance + 'm';
    overDist.textContent = finalDist + 'm';
    overScore.textContent = String(scorePts);
    overCoins.textContent = '+' + runCoins;
    gameOverModal.classList.remove('hidden');
  }

  function goHome() {
    if (countdownTimerId) {
      clearInterval(countdownTimerId);
      countdownTimerId = null;
    }
    obstacles = [];
    coins = [];
    pickups = [];
    traversalGates = [];
    portals = [];
    particles = [];
    pauseModal.classList.add('hidden');
    gameOverModal.classList.add('hidden');
    countdownOverlay.classList.add('hidden');
    hudLayer.classList.add('hidden');

    syncStartScreen();
    startOverlay.classList.remove('hidden');
    btnMuteStart.classList.remove('hidden');
    gameState = 'START';
    updateBgmGainLevel();
  }

  btnPlay.addEventListener('click', startGame);
  btnPause.addEventListener('click', openPauseModal);
  btnResume.addEventListener('click', resumeWithCountdown);
  btnPauseRestart.addEventListener('click', startGame);
  btnPauseHome.addEventListener('click', goHome);
  btnPlayAgain.addEventListener('click', startGame);
  btnOverHome.addEventListener('click', goHome);

  // =========================================================================
  // 14. 0.85s 1-PAGE STARTUP LOADER & MAIN 60 FPS RAF LOOP
  // =========================================================================
  syncStartScreen();

  var loaderStart = performance.now();
  var loaderDuration = 850;

  function stepLoader(now) {
    var elapsed = now - loaderStart;
    var pct = Math.min(100, Math.round((elapsed / loaderDuration) * 100));
    loaderBarFill.style.width = pct + '%';
    loaderPercent.textContent = pct + '%';

    if (elapsed < loaderDuration) {
      requestAnimationFrame(stepLoader);
    } else {
      loaderScreen.style.opacity = '0';
      setTimeout(function () {
        loaderScreen.classList.add('hidden');
        startOverlay.classList.remove('hidden');
        btnMuteStart.classList.remove('hidden');
        gameState = 'START';
      }, 220);
    }
  }
  requestAnimationFrame(stepLoader);

  var lastFrameTime = performance.now();
  function mainLoop(now) {
    var dt = Math.min(0.033, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;

    updateSimulation(dt);
    renderMainCanvas();
    renderWardrobePreview();

    requestAnimationFrame(mainLoop);
  }
  requestAnimationFrame(mainLoop);
});
