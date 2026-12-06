(() => {
  'use strict';

  const THEME_STORAGE_KEY = 'noise-watch-color-scheme';
  const BAR_COUNT = 32;

  const SOUND_META = {
    voice: {
      id: 'voice',
      name: 'Human Voice',
      tag: 'SPEECH',
      cursorHint: 'Voice modulation active',
      nodeId: 'node-voice',
      confId: 'conf-1',
    },
    keyboard: {
      id: 'keyboard',
      name: 'Keyboard',
      tag: 'TYPING',
      cursorHint: 'Transient impulse detected',
      nodeId: 'node-keyboard',
      confId: 'conf-2',
    },
    traffic: {
      id: 'traffic',
      name: 'Traffic',
      tag: 'RUMBLE',
      cursorHint: 'Low-frequency rumble active',
      nodeId: 'node-traffic',
      confId: 'conf-3',
    },
    ambient: {
      id: 'ambient',
      name: 'Ambient',
      tag: 'HVAC',
      cursorHint: 'Ambient room floor steady',
      nodeId: 'node-ambient',
      confId: 'conf-4',
    },
  };

  const SOUND_KEYS = ['voice', 'keyboard', 'traffic', 'ambient'];

  // DOM References
  const metaColorScheme = document.querySelector('meta[name="color-scheme"]');
  const canvasContainer = document.getElementById('canvas-container');
  const recIndicator = document.getElementById('recIndicator');
  const recStateTag = document.getElementById('recStateTag');
  const timerEl = document.getElementById('timer');
  const waveformEl = document.getElementById('waveform');
  const themeToggleBtn = document.getElementById('themeToggle');
  const statusTitleEl = document.getElementById('statusTitle');
  const statusInfoEl = document.getElementById('statusInfo');
  const btnMicSource = document.getElementById('btnMicSource');
  const micSourceLabel = document.getElementById('micSourceLabel');
  const btnRecord = document.getElementById('btnRecord');
  const btnLabel = document.getElementById('btnLabel');
  const clipControls = document.getElementById('clipControls');
  const btnPlayClip = document.getElementById('btnPlayClip');
  const playClipLabel = document.getElementById('playClipLabel');
  const playClipIcon = document.getElementById('playClipIcon');
  const btnDownloadClip = document.getElementById('btnDownloadClip');
  const metaFeedEl = document.getElementById('metaFeed');
  const cursorIndicator = document.getElementById('cursor-indicator');
  const liveAnnouncer = document.getElementById('liveAnnouncer');

  const nodeButtons = {};
  const confLabels = {};
  for (const key of SOUND_KEYS) {
    nodeButtons[key] = document.getElementById(SOUND_META[key].nodeId);
    confLabels[key] = document.getElementById(SOUND_META[key].confId);
  }

  // Build 32 Waveform Bars
  const waveBars = [];
  const barFrag = document.createDocumentFragment();
  for (let i = 0; i < BAR_COUNT; i++) {
    const bar = document.createElement('div');
    bar.className = 'wave-bar';
    barFrag.appendChild(bar);
    waveBars.push(bar);
  }
  waveformEl.appendChild(barFrag);

  // Media Queries & Preferences
  const darkMql = window.matchMedia('(prefers-color-scheme: dark)');
  const reducedMotionMql = window.matchMedia('(prefers-reduced-motion: reduce)');
  const coarsePointerMql = window.matchMedia('(pointer: coarse)');

  // Application State
  const state = {
    isRecording: true,
    micActive: false,
    micPending: false,
    micError: '',
    pinnedProfile: null,
    dominantKey: 'voice',
    elapsedSeconds: 0,
    lastTimerTick: performance.now(),
    dbValue: 43,
    smoothDb: 43,
    scores: {
      voice: 78,
      keyboard: 42,
      traffic: 25,
      ambient: 24,
    },
    targetScores: {
      voice: 78,
      keyboard: 42,
      traffic: 25,
      ambient: 24,
    },
    audioEnergy: 0.34,
    voiceEnergy: 0.45,
    bassEnergy: 0.22,
    transientEnergy: 0.16,
    spectrum: new Float32Array(BAR_COUNT),
    darkTarget: 0,
    darkCurrent: 0,
    reducedMotion: reducedMotionMql.matches,
    pointerX: 0,
    pointerY: 0,
    smoothPointerX: 0,
    smoothPointerY: 0,
    pointerInStage: false,
    cursorTargetX: 0,
    cursorTargetY: 0,
    cursorX: 0,
    cursorY: 0,
    cursorVisible: false,
    cursorInitialized: false,
    recordedUrl: null,
    recordedAudio: null,
    isPlayingClip: false,
  };

  // Screen-reader announcement helper
  let announceTimer = null;
  function announce(message) {
    if (!liveAnnouncer) return;
    clearTimeout(announceTimer);
    liveAnnouncer.textContent = '';
    announceTimer = setTimeout(() => {
      liveAnnouncer.textContent = message;
    }, 40);
  }

  // =========================================================================
  // Theme Management (modern-web-guidance: dark-mode-toggle)
  // =========================================================================
  function getStoredScheme() {
    try {
      const value = localStorage.getItem(THEME_STORAGE_KEY);
      return value === 'light' || value === 'dark' ? value : null;
    } catch (e) {
      return null;
    }
  }

  function getSystemScheme() {
    return darkMql.matches ? 'dark' : 'light';
  }

  function getRenderedScheme() {
    return getStoredScheme() || getSystemScheme();
  }

  function syncThemeFromMeta(immediate) {
    const scheme = getRenderedScheme();
    state.darkTarget = scheme === 'dark' ? 1.0 : 0.0;
    if (immediate) {
      state.darkCurrent = state.darkTarget;
    }
  }

  function applyStoredScheme(stored) {
    if (metaColorScheme) {
      metaColorScheme.content = stored ? stored : 'light dark';
    }
    syncThemeFromMeta(false);
  }

  function toggleTheme() {
    const current = getRenderedScheme();
    const target = current === 'dark' ? 'light' : 'dark';
    const system = getSystemScheme();

    if (target !== system) {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, target);
      } catch (e) {}
      applyStoredScheme(target);
    } else {
      try {
        localStorage.removeItem(THEME_STORAGE_KEY);
      } catch (e) {}
      applyStoredScheme(null);
    }

    announce(`Switched to ${target} theme.`);
  }

  syncThemeFromMeta(true);

  themeToggleBtn.addEventListener('click', toggleTheme);

  darkMql.addEventListener('change', () => {
    // Never remove an explicit stored override when OS changes to match it
    syncThemeFromMeta(false);
  });

  window.addEventListener('storage', (event) => {
    if (event.key === THEME_STORAGE_KEY) {
      applyStoredScheme(getStoredScheme());
    }
  });

  reducedMotionMql.addEventListener('change', (event) => {
    state.reducedMotion = event.matches;
  });

  // =========================================================================
  // Web Audio API Live Microphone + Real Recording Engine
  // =========================================================================
  let audioCtx = null;
  let micStream = null;
  let analyser = null;
  let freqData = null;
  let timeData = null;
  let prevHighFreq = null;
  let mediaRecorder = null;
  let recordedChunks = [];
  let speechEnvHistory = new Float32Array(28);
  let speechEnvIdx = 0;

  function pickRecorderMime() {
    if (typeof MediaRecorder === 'undefined') return '';
    const candidates = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/mp4',
      'audio/ogg;codecs=opus',
    ];
    for (const mime of candidates) {
      if (MediaRecorder.isTypeSupported(mime)) return mime;
    }
    return '';
  }

  function startMediaRecorder() {
    if (!micStream || typeof MediaRecorder === 'undefined') return;
    stopMediaRecorder(false);
    recordedChunks = [];

    try {
      const mimeType = pickRecorderMime();
      mediaRecorder = mimeType
        ? new MediaRecorder(micStream, { mimeType })
        : new MediaRecorder(micStream);

      mediaRecorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunks.push(ev.data);
        }
      };

      mediaRecorder.onstop = () => {
        if (recordedChunks.length === 0) return;
        const mime = mediaRecorder.mimeType || 'audio/webm';
        const ext = mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : 'webm';
        const blob = new Blob(recordedChunks, { type: mime });
        attachRecordedClip(blob, ext);
      };

      mediaRecorder.start(250);
    } catch (err) {
      mediaRecorder = null;
    }
  }

  function stopMediaRecorder(keepClip) {
    if (!mediaRecorder) return;
    const rec = mediaRecorder;
    mediaRecorder = null;
    if (!keepClip) {
      rec.onstop = null;
    }
    if (rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch (e) {}
    }
  }

  function attachRecordedClip(blob, ext) {
    if (state.recordedAudio) {
      state.recordedAudio.pause();
      state.recordedAudio = null;
      state.isPlayingClip = false;
    }
    if (state.recordedUrl) {
      URL.revokeObjectURL(state.recordedUrl);
    }

    const url = URL.createObjectURL(blob);
    state.recordedUrl = url;
    const audio = new Audio(url);
    audio.addEventListener('ended', () => {
      state.isPlayingClip = false;
      updateClipButtonUI();
    });
    state.recordedAudio = audio;

    const stamp = formatTimer(Math.floor(state.elapsedSeconds)).replace(/:/g, '-');
    btnDownloadClip.href = url;
    btnDownloadClip.download = `noise-watch-${stamp}.${ext}`;
    clipControls.hidden = false;
    updateClipButtonUI();
    announce('Audio recording ready for playback or download.');
  }

  function updateClipButtonUI() {
    if (state.isPlayingClip) {
      playClipLabel.textContent = 'Pause Clip';
      btnPlayClip.setAttribute('aria-label', 'Pause recorded audio clip');
      playClipIcon.innerHTML =
        '<rect x="3.5" y="2.8" width="3.2" height="10.4" rx="0.9"></rect><rect x="9.3" y="2.8" width="3.2" height="10.4" rx="0.9"></rect>';
    } else {
      playClipLabel.textContent = 'Play Clip';
      btnPlayClip.setAttribute('aria-label', 'Play recorded audio clip');
      playClipIcon.innerHTML =
        '<path d="M4.2 2.8a.6.6 0 0 1 .9-.52l8.1 4.7a.6.6 0 0 1 0 1.04l-8.1 4.7a.6.6 0 0 1-.9-.52V2.8z"></path>';
    }
  }

  async function enableLiveMicrophone() {
    if (state.micPending) return false;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      state.micError = 'Microphone API unavailable';
      updateSourceUI();
      announce('Microphone API unavailable. Continuing with simulated acoustic feed.');
      return false;
    }

    state.micPending = true;
    micSourceLabel.textContent = 'Connecting Mic...';

    try {
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
        });
      } catch (constraintErr) {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }

      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioContextCtor();
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }

      micStream = stream;
      const source = audioCtx.createMediaStreamSource(stream);
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 512; // Exactly 256 FFT frequency bins
      analyser.smoothingTimeConstant = 0.76;
      source.connect(analyser);

      freqData = new Uint8Array(analyser.frequencyBinCount);
      timeData = new Float32Array(analyser.fftSize);
      prevHighFreq = new Float32Array(analyser.frequencyBinCount);

      state.micActive = true;
      state.micError = '';
      state.pinnedProfile = null;
      syncPinnedCardClasses();

      if (state.isRecording) {
        startMediaRecorder();
      }

      updateSourceUI();
      announce('Live microphone feed enabled.');
      return true;
    } catch (err) {
      state.micActive = false;
      state.micError = 'Mic access denied';
      updateSourceUI();
      announce('Microphone permission unavailable. Using simulated acoustic feed.');
      return false;
    } finally {
      state.micPending = false;
      updateSourceUI();
    }
  }

  function disableLiveMicrophone() {
    stopMediaRecorder(false);
    if (micStream) {
      micStream.getTracks().forEach((t) => t.stop());
      micStream = null;
    }
    if (audioCtx) {
      audioCtx.close().catch(() => {});
      audioCtx = null;
    }
    analyser = null;
    freqData = null;
    timeData = null;
    state.micActive = false;
    state.micError = '';
    updateSourceUI();
    announce('Switched to simulated acoustic feed.');
  }

  function updateSourceUI() {
    if (state.micActive) {
      btnMicSource.classList.add('is-live-mic');
      micSourceLabel.textContent = 'Live Mic · Switch to Demo';
      metaFeedEl.textContent = 'MIC // LIVE FEED';
    } else {
      btnMicSource.classList.remove('is-live-mic');
      micSourceLabel.textContent = state.micError
        ? 'Retry Live Mic'
        : 'Enable Live Mic';
      metaFeedEl.textContent = 'SIM // LIVE FEED';
    }
  }

  btnMicSource.addEventListener('click', () => {
    if (state.micActive) {
      disableLiveMicrophone();
    } else {
      enableLiveMicrophone();
    }
  });

  btnPlayClip.addEventListener('click', () => {
    if (!state.recordedAudio) return;
    if (state.isPlayingClip) {
      state.recordedAudio.pause();
      state.isPlayingClip = false;
    } else {
      state.recordedAudio.currentTime = 0;
      state.recordedAudio.play().catch(() => {});
      state.isPlayingClip = true;
    }
    updateClipButtonUI();
  });

  // =========================================================================
  // Recording Toggle & Interactive Category Cards
  // =========================================================================
  function setRecordingState(recording) {
    state.isRecording = recording;
    state.lastTimerTick = performance.now();

    if (recording) {
      btnRecord.classList.remove('is-stopped');
      btnLabel.textContent = 'Stop Recording';
      recIndicator.classList.remove('is-paused');
      recStateTag.textContent = 'REC';
      if (state.micActive) {
        if (audioCtx && audioCtx.state === 'suspended') {
          audioCtx.resume().catch(() => {});
        }
        startMediaRecorder();
      }
      announce('Recording started.');
    } else {
      btnRecord.classList.add('is-stopped');
      btnLabel.textContent = 'Start Recording';
      recIndicator.classList.add('is-paused');
      recStateTag.textContent = 'PAUSED';
      if (state.micActive) {
        stopMediaRecorder(true);
      }
      announce('Recording stopped.');
    }
  }

  btnRecord.addEventListener('click', async () => {
    if (state.isRecording) {
      setRecordingState(false);
    } else {
      state.elapsedSeconds = 0;
      timerEl.textContent = '00:00:00';
      setRecordingState(true);
    }
  });

  function syncPinnedCardClasses() {
    for (const key of SOUND_KEYS) {
      const btn = nodeButtons[key];
      const isPinned = state.pinnedProfile === key;
      btn.classList.toggle('is-pinned', isPinned);
      btn.setAttribute('aria-pressed', String(isPinned));
    }
  }

  for (const key of SOUND_KEYS) {
    const btn = nodeButtons[key];
    btn.addEventListener('animationend', () => {
      btn.classList.remove('is-pin-pulse');
    });
    btn.addEventListener('click', () => {
      if (state.pinnedProfile === key) {
        state.pinnedProfile = null;
        announce('Returned to automatic sound classification.');
      } else {
        state.pinnedProfile = key;
        if (!state.isRecording) {
          setRecordingState(true);
        }
        if (!state.reducedMotion) {
          btn.classList.remove('is-pin-pulse');
          void btn.offsetWidth;
          btn.classList.add('is-pin-pulse');
        }
        announce(`Focused acoustic profile on ${SOUND_META[key].name}.`);
      }
      syncPinnedCardClasses();
    });
  }

  // =========================================================================
  // Real-Time Acoustic Feature Extraction (Live Mic + Procedural Simulator)
  // =========================================================================
  function analyzeLiveMicrophone(dt) {
    analyser.getByteFrequencyData(freqData);
    if (analyser.getFloatTimeDomainData) {
      analyser.getFloatTimeDomainData(timeData);
    }

    // RMS -> dB SPL estimate
    let sumSq = 0;
    let peak = 0;
    for (let i = 0; i < timeData.length; i++) {
      const s = timeData[i];
      sumSq += s * s;
      const a = Math.abs(s);
      if (a > peak) peak = a;
    }
    const rms = Math.sqrt(sumSq / timeData.length);
    const crest = rms > 0.0005 ? peak / rms : 1.0;
    const dbfs = 20 * Math.log10(Math.max(rms, 0.00018));
    const estDb = Math.max(28, Math.min(96, 102 + dbfs * 1.12));
    state.dbValue = estDb;

    const sampleRate = audioCtx ? audioCtx.sampleRate : 48000;
    const binHz = sampleRate / analyser.fftSize;
    const binCount = freqData.length;

    let lowSum = 0;
    let lowN = 0;
    let voiceSum = 0;
    let voiceN = 0;
    let highSum = 0;
    let highN = 0;
    let highFlux = 0;
    let totalSum = 0;
    let logSum = 0;

    for (let i = 1; i < binCount; i++) {
      const v = freqData[i] / 255;
      const hz = i * binHz;
      totalSum += v;
      logSum += Math.log(v + 0.004);

      if (hz >= 40 && hz <= 240) {
        lowSum += v;
        lowN++;
      }
      if (hz >= 280 && hz <= 2900) {
        voiceSum += v;
        voiceN++;
      }
      if (hz >= 2600 && hz <= 9500) {
        highSum += v;
        highN++;
        const diff = v - prevHighFreq[i];
        if (diff > 0) highFlux += diff;
      }
      prevHighFreq[i] = v;
    }

    const lowAvg = lowN ? lowSum / lowN : 0;
    const voiceAvg = voiceN ? voiceSum / voiceN : 0;
    const highAvg = highN ? highSum / highN : 0;
    const totalAvg = totalSum / (binCount - 1);

    // Speech syllabic modulation tracking
    speechEnvHistory[speechEnvIdx] = voiceAvg;
    speechEnvIdx = (speechEnvIdx + 1) % speechEnvHistory.length;
    let envMean = 0;
    for (let i = 0; i < speechEnvHistory.length; i++) envMean += speechEnvHistory[i];
    envMean /= speechEnvHistory.length;
    let envVar = 0;
    for (let i = 0; i < speechEnvHistory.length; i++) {
      const d = speechEnvHistory[i] - envMean;
      envVar += d * d;
    }
    const voiceMod = Math.sqrt(envVar / speechEnvHistory.length);

    // Spectral flatness (higher for steady broadband HVAC/ambient noise)
    const geoMean = Math.exp(logSum / (binCount - 1));
    const flatness = totalAvg > 0.005 ? Math.min(1, geoMean / (totalAvg + 0.005)) : 0.85;

    const quietness = Math.max(0, 1 - (estDb - 30) / 28);
    const fluxNorm = Math.min(1, (highFlux / Math.max(1, highN)) * 8.5);
    const crestBoost = Math.max(0, (crest - 3.0) * 0.25);

    const rawVoice = Math.min(98, Math.max(12, voiceAvg * 140 + voiceMod * 175 + (voiceAvg > lowAvg ? 14 : 0)));
    const rawKeyboard = Math.min(96, Math.max(10, fluxNorm * 72 + highAvg * 65 + crestBoost * 42));
    const rawTraffic = Math.min(96, Math.max(12, lowAvg * 145 + (lowAvg > voiceAvg * 1.08 ? 22 : 0)));
    const rawAmbient = Math.min(95, Math.max(14, flatness * 54 + quietness * 46 - voiceMod * 45));

    // Apply gentle band boost if user pinned an inspection card
    const boost = state.pinnedProfile;
    state.targetScores.voice = boost === 'voice' ? Math.min(98, rawVoice + 20) : rawVoice;
    state.targetScores.keyboard = boost === 'keyboard' ? Math.min(98, rawKeyboard + 20) : rawKeyboard;
    state.targetScores.traffic = boost === 'traffic' ? Math.min(98, rawTraffic + 20) : rawTraffic;
    state.targetScores.ambient = boost === 'ambient' ? Math.min(98, rawAmbient + 20) : rawAmbient;

    // Symmetrical 32-bar display mapped from FFT bins (log-ish spread, dt-normalized)
    const half = BAR_COUNT / 2;
    const specLerp = 1 - Math.exp(-44 * dt);
    for (let i = 0; i < half; i++) {
      const norm = i / (half - 1);
      const binIndex = Math.min(binCount - 1, Math.floor(2 + Math.pow(norm, 1.45) * 92));
      const val = freqData[binIndex] / 255;
      const rightIdx = half + i;
      const leftIdx = half - 1 - i;
      state.spectrum[rightIdx] += (val - state.spectrum[rightIdx]) * specLerp;
      state.spectrum[leftIdx] += (val - state.spectrum[leftIdx]) * specLerp;
    }

    const energy = Math.min(1, Math.max(0.06, totalAvg * 2.4 + rms * 2.2));
    const lerp = 1 - Math.exp(-8 * dt);
    const transLerp = 1 - Math.exp(-12 * dt);
    state.audioEnergy += (energy - state.audioEnergy) * lerp;
    state.voiceEnergy += (Math.min(1, voiceAvg * 2.3) - state.voiceEnergy) * lerp;
    state.bassEnergy += (Math.min(1, lowAvg * 2.2) - state.bassEnergy) * lerp;
    state.transientEnergy += (Math.min(1, fluxNorm + crestBoost * 0.5) - state.transientEnergy) * transLerp;
  }

  let simKeyBurst = 0;
  function analyzeSimulatedFeed(timeSec, dt) {
    // Organic syllabic human speech cadence
    const phraseGate = 0.5 + 0.5 * Math.sin(timeSec * 0.58 + Math.sin(timeSec * 0.21));
    const syllable = Math.pow(
      0.5 + 0.5 * Math.sin(timeSec * 4.9 + Math.sin(timeSec * 1.7) * 1.6),
      1.6
    );
    const speechWave = phraseGate * (0.35 + 0.65 * syllable);

    // Occasional keyboard transient clicks
    if (Math.random() < dt * (state.pinnedProfile === 'keyboard' ? 6.5 : 1.7)) {
      simKeyBurst = Math.min(1, simKeyBurst + 0.45 + Math.random() * 0.55);
    }
    simKeyBurst = Math.max(0, simKeyBurst - dt * 3.8);

    // Slow rolling traffic swell
    const trafficWave = 0.5 + 0.5 * Math.sin(timeSec * 0.34 - 1.1) * Math.cos(timeSec * 0.17);
    const ambientFloor = 0.26 + 0.05 * Math.sin(timeSec * 0.4);

    // Natural dominant profile (Human Voice leads by default like reference, or pinned card)
    const pin = state.pinnedProfile;
    let voicePct = 66 + speechWave * 28;
    let keyPct = 34 + simKeyBurst * 36 + Math.sin(timeSec * 1.2) * 5;
    let trafficPct = 22 + trafficWave * 28;
    let ambientPct = 22 + ambientFloor * 26;

    if (pin === 'voice') {
      voicePct = 82 + speechWave * 15;
      keyPct = 24 + simKeyBurst * 14;
      trafficPct = 18 + trafficWave * 12;
      ambientPct = 20 + ambientFloor * 10;
    } else if (pin === 'keyboard') {
      voicePct = 28 + speechWave * 16;
      keyPct = 76 + simKeyBurst * 20;
      trafficPct = 20 + trafficWave * 12;
      ambientPct = 24 + ambientFloor * 12;
    } else if (pin === 'traffic') {
      voicePct = 26 + speechWave * 15;
      keyPct = 20 + simKeyBurst * 12;
      trafficPct = 78 + trafficWave * 17;
      ambientPct = 30 + ambientFloor * 14;
    } else if (pin === 'ambient') {
      voicePct = 18 + speechWave * 10;
      keyPct = 16 + simKeyBurst * 8;
      trafficPct = 24 + trafficWave * 12;
      ambientPct = 82 + Math.sin(timeSec * 0.7) * 8;
    }

    state.targetScores.voice = Math.max(12, Math.min(98, voicePct));
    state.targetScores.keyboard = Math.max(12, Math.min(97, keyPct));
    state.targetScores.traffic = Math.max(12, Math.min(97, trafficPct));
    state.targetScores.ambient = Math.max(12, Math.min(96, ambientPct));

    // Decibels aligned with active profile
    let targetDb = 39 + speechWave * 13 + simKeyBurst * 5 + trafficWave * 4;
    if (pin === 'ambient') targetDb = 32 + Math.sin(timeSec * 0.5) * 2.2;
    if (pin === 'traffic') targetDb = 54 + trafficWave * 14;
    if (pin === 'keyboard') targetDb = 44 + simKeyBurst * 14;
    state.dbValue = targetDb;

    // Populate 32 waveform bars with realistic center-weighted speech spectrum (dt-normalized)
    const half = BAR_COUNT / 2;
    const specLerp = 1 - Math.exp(-36 * dt);
    for (let i = 0; i < BAR_COUNT; i++) {
      const distFromCenter = Math.abs(i - (half - 0.5)) / half;
      const bell = Math.exp(-distFromCenter * distFromCenter * 2.8);
      const formantWave =
        0.5 +
        0.5 * Math.sin(timeSec * 6.4 + i * 0.52 + Math.sin(timeSec * 1.9 + i * 0.25));
      const highShimmer =
        distFromCenter > 0.45
          ? simKeyBurst * (0.4 + 0.6 * Math.abs(Math.sin(timeSec * 17 + i * 1.7)))
          : 0;
      const bassSwell =
        distFromCenter < 0.35 ? trafficWave * (pin === 'traffic' ? 0.65 : 0.22) : 0;

      let amp = bell * (0.18 + speechWave * 0.72 * formantWave) + highShimmer * 0.6 + bassSwell;
      if (pin === 'ambient') {
        amp = bell * (0.14 + 0.1 * Math.sin(timeSec * 2.1 + i * 0.4));
      }
      amp = Math.max(0.06, Math.min(1, amp));
      state.spectrum[i] += (amp - state.spectrum[i]) * specLerp;
    }

    const lerp = 1 - Math.exp(-6 * dt);
    const transLerp = 1 - Math.exp(-10 * dt);
    const eVoice = pin === 'ambient' ? 0.18 : 0.24 + speechWave * 0.56;
    const eBass = pin === 'traffic' ? 0.55 + trafficWave * 0.4 : 0.18 + trafficWave * 0.28;
    const eTrans = pin === 'keyboard' ? 0.35 + simKeyBurst * 0.65 : simKeyBurst * 0.55;
    const eTotal = Math.min(1, (eVoice * 0.55 + eBass * 0.3 + eTrans * 0.35));

    state.audioEnergy += (eTotal - state.audioEnergy) * lerp;
    state.voiceEnergy += (eVoice - state.voiceEnergy) * lerp;
    state.bassEnergy += (eBass - state.bassEnergy) * lerp;
    state.transientEnergy += (eTrans - state.transientEnergy) * transLerp;
  }

  function updatePausedDecay(dt) {
    const decay = 1 - Math.exp(-4.5 * dt);
    state.audioEnergy += (0.08 - state.audioEnergy) * decay;
    state.voiceEnergy += (0.1 - state.voiceEnergy) * decay;
    state.bassEnergy += (0.08 - state.bassEnergy) * decay;
    state.transientEnergy += (0.0 - state.transientEnergy) * decay;
    for (let i = 0; i < BAR_COUNT; i++) {
      state.spectrum[i] += (0.08 - state.spectrum[i]) * decay;
    }
  }

  function formatTimer(totalSec) {
    const h = String(Math.floor(totalSec / 3600)).padStart(2, '0');
    const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
    const s = String(totalSec % 60).padStart(2, '0');
    return `${h}:${m}:${s}`;
  }

  let lastUiTextUpdate = 0;
  function updateHudDOM(nowMs, dt) {
    // Update live timer smoothly
    if (state.isRecording) {
      state.elapsedSeconds += (nowMs - state.lastTimerTick) / 1000;
    }
    state.lastTimerTick = nowMs;

    // Smooth dB & confidence values (dt-normalized)
    const scoreLerp = 1 - Math.exp(-3.8 * dt);
    const dbLerp = 1 - Math.exp(-5.0 * dt);
    state.smoothDb += (state.dbValue - state.smoothDb) * dbLerp;

    let bestKey = 'voice';
    let bestVal = -1;
    for (const key of SOUND_KEYS) {
      state.scores[key] += (state.targetScores[key] - state.scores[key]) * scoreLerp;
      if (state.scores[key] > bestVal) {
        bestVal = state.scores[key];
        bestKey = key;
      }
    }
    state.dominantKey = bestKey;

    // Update 32 waveform bars every frame via GPU-composited scaleY (zero layout reflow)
    const motionScale = state.reducedMotion ? 0.25 : 1.0;
    for (let i = 0; i < BAR_COUNT; i++) {
      const v = state.spectrum[i] * motionScale;
      const scaleY = (4 + v * 30) / 34;
      const opacity = state.isRecording ? 0.28 + Math.min(0.72, v * 0.88) : 0.22;
      waveBars[i].style.transform = `scaleY(${scaleY.toFixed(3)})`;
      waveBars[i].style.opacity = opacity.toFixed(2);
    }

    // Throttle numeric text readouts to ~6Hz for calm legibility
    if (nowMs - lastUiTextUpdate > 165) {
      lastUiTextUpdate = nowMs;
      timerEl.textContent = formatTimer(Math.floor(state.elapsedSeconds));

      for (const key of SOUND_KEYS) {
        const meta = SOUND_META[key];
        const pct = Math.round(state.scores[key]);
        confLabels[key].textContent = `${meta.tag} · ${pct}%`;
        const isDom = state.isRecording && key === state.dominantKey;
        nodeButtons[key].classList.toggle('is-dominant', isDom);
        if (isDom) {
          nodeButtons[key].setAttribute('aria-current', 'true');
        } else {
          nodeButtons[key].removeAttribute('aria-current');
        }
      }

      const domMeta = SOUND_META[state.dominantKey];
      const dbInt = Math.round(state.smoothDb);

      if (!state.isRecording) {
        statusTitleEl.textContent = 'Monitoring Paused';
        statusInfoEl.textContent = state.recordedUrl
          ? `Clip saved · Last level ${dbInt} dB`
          : `Ready to record · ${dbInt} dB floor`;
        cursorIndicator.textContent = 'Acoustic field paused';
      } else {
        statusTitleEl.textContent = `Detecting: ${domMeta.name}`;
        const feedPrefix = state.micActive
          ? 'Listening via microphone'
          : state.pinnedProfile
            ? `Previewing ${domMeta.name.toLowerCase()}`
            : 'Simulated acoustic feed';
        statusInfoEl.textContent = `${feedPrefix} · ${dbInt} dB`;
        cursorIndicator.textContent = domMeta.cursorHint;
      }
    }
  }

  // =========================================================================
  // Pointer Interaction & Smoothly Damped Floating Cursor Indicator
  // =========================================================================
  let viewportWidth = Math.max(1, window.innerWidth);
  let viewportHeight = Math.max(1, window.innerHeight);

  if (!coarsePointerMql.matches) {
    window.addEventListener('pointermove', (e) => {
      const nx = (e.clientX / viewportWidth) * 2 - 1;
      const ny = -(e.clientY / viewportHeight) * 2 + 1;
      state.pointerX = nx;
      state.pointerY = ny;

      const overInteractive = Boolean(e.target.closest('button, a, .status-badge, .recording-header'));
      const distFromCenter = Math.hypot(nx * 1.25, ny);
      const showHint = !overInteractive && distFromCenter < 0.72;

      state.pointerInStage = !overInteractive;
      state.cursorTargetX = e.clientX;
      state.cursorTargetY = e.clientY;

      // Snap immediately on first reveal so the pill never streaks across from an old edge
      if (!state.cursorInitialized || (!state.cursorVisible && showHint)) {
        state.cursorX = e.clientX;
        state.cursorY = e.clientY;
        state.cursorInitialized = true;
        cursorIndicator.style.transform = `translate3d(${state.cursorX.toFixed(1)}px, ${state.cursorY.toFixed(1)}px, 0) translate(-50%, -190%)`;
      }

      state.cursorVisible = showHint;
      cursorIndicator.style.opacity = showHint ? '1' : '0';
    });

    window.addEventListener('pointerleave', () => {
      state.pointerX = 0;
      state.pointerY = 0;
      state.cursorVisible = false;
      cursorIndicator.style.opacity = '0';
    });
  }

  // =========================================================================
  // Three.js Nested Translucent 3D Organic Aura Flower Shader
  // =========================================================================
  const VERTEX_SHADER = `
    precision highp float;

    uniform float uTime;
    uniform float uAudio;
    uniform float uVoice;
    uniform float uBass;
    uniform float uTransient;
    uniform float uBaseRadius;
    uniform float uDispAmp;
    uniform float uLobeFreq;
    uniform float uSeed;
    uniform float uMotionScale;

    varying float vDisp;
    varying float vRadialNorm;
    varying float vValley;
    varying vec3 vNormalView;
    varying vec3 vViewDir;

    vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
    vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
    vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
    vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

    float snoise(vec3 v) {
      const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
      const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);

      vec3 i  = floor(v + dot(v, C.yyy));
      vec3 x0 = v - i + dot(i, C.xxx);

      vec3 g = step(x0.yzx, x0.xyz);
      vec3 l = 1.0 - g;
      vec3 i1 = min(g.xyz, l.zxy);
      vec3 i2 = max(g.xyz, l.zxy);

      vec3 x1 = x0 - i1 + C.xxx;
      vec3 x2 = x0 - i2 + C.yyy;
      vec3 x3 = x0 - D.yyy;

      i = mod289(i);
      vec4 p = permute(permute(permute(
                i.z + vec4(0.0, i1.z, i2.z, 1.0))
              + i.y + vec4(0.0, i1.y, i2.y, 1.0))
              + i.x + vec4(0.0, i1.x, i2.x, 1.0));

      float n_ = 0.142857142857;
      vec3 ns = n_ * D.wyz - D.xzx;

      vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
      vec4 x_ = floor(j * ns.z);
      vec4 y_ = floor(j - 7.0 * x_);

      vec4 x = x_ * ns.x + ns.yyyy;
      vec4 y = y_ * ns.x + ns.yyyy;
      vec4 h = 1.0 - abs(x) - abs(y);

      vec4 b0 = vec4(x.xy, y.xy);
      vec4 b1 = vec4(x.zw, y.zw);

      vec4 s0 = floor(b0) * 2.0 + 1.0;
      vec4 s1 = floor(b1) * 2.0 + 1.0;
      vec4 sh = -step(h, vec4(0.0));

      vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
      vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;

      vec3 p0 = vec3(a0.xy, h.x);
      vec3 p1 = vec3(a0.zw, h.y);
      vec3 p2 = vec3(a1.xy, h.z);
      vec3 p3 = vec3(a1.zw, h.w);

      vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
      p0 *= norm.x;
      p1 *= norm.y;
      p2 *= norm.z;
      p3 *= norm.w;

      vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
      m = m * m;
      return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
    }

    vec3 evalBloomPoint(vec3 dir, out float dispOut, out float valleyOut) {
      float t = uTime * (0.24 + uAudio * 0.14) * uMotionScale;

      // Multi-octave 3D simplex noise on unit sphere -> smooth rounded organic lobes, zero center pinch
      float n1 = snoise(dir * uLobeFreq + vec3(uSeed, -uSeed * 0.65, t * 0.34));
      float n2 = snoise(dir * (uLobeFreq * 1.95) + vec3(-uSeed * 0.85, uSeed * 1.15, -t * 0.48));
      float n3 = snoise(dir * (uLobeFreq * 3.6) + vec3(uSeed * 1.5, t * 0.72, -uSeed * 0.4));

      // Rounded billowing petal profile (broad rounded lobes, soft inner concavities)
      float combined = n1 * 0.66 + n2 * 0.27 + n3 * (0.07 + uTransient * 0.09);
      float shaped = combined + 0.14 * sin(combined * 3.14159);

      float amp = uDispAmp * (0.94 + uAudio * 0.28 + uBass * 0.16);
      float r = max(0.32, uBaseRadius + shaped * amp);

      // Gentle Z flattening so overlapping sculptural petals open gracefully toward the viewer
      vec3 pos = dir * r;
      pos.z *= 0.66;

      // Subtle organic tangential curl for folded translucent petal rims
      float curl = n2 * 0.14 * smoothstep(0.25, 1.0, length(pos.xy) / (uBaseRadius + amp));
      float cs = cos(curl);
      float sn = sin(curl);
      pos.xy = vec2(pos.x * cs - pos.y * sn, pos.x * sn + pos.y * cs);

      dispOut = clamp(shaped * 0.55 + 0.5, 0.0, 1.0);
      valleyOut = clamp(0.54 - (n1 * 0.52 + n2 * 0.48), 0.0, 1.0);
      return pos;
    }

    void main() {
      vec3 dir = normalize(position);

      float disp, valley;
      vec3 pos = evalBloomPoint(dir, disp, valley);
      vDisp = disp;
      vValley = valley;
      vRadialNorm = clamp(length(pos.xy) / (uBaseRadius + uDispAmp * 1.12), 0.0, 1.0);

      // Smooth orthonormal tangent basis on unit sphere for seam-free shading normals
      vec3 up = abs(dir.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
      vec3 tangent = normalize(cross(up, dir));
      vec3 bitangent = normalize(cross(dir, tangent));

      float eps = 0.018;
      float dTmp, vTmp;
      vec3 posT = evalBloomPoint(normalize(dir + tangent * eps), dTmp, vTmp);
      vec3 posB = evalBloomPoint(normalize(dir + bitangent * eps), dTmp, vTmp);

      vec3 computedNormal = normalize(cross(posT - pos, posB - pos));
      if (dot(computedNormal, dir) < 0.0) computedNormal = -computedNormal;

      vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
      vNormalView = normalize(normalMatrix * computedNormal);
      vViewDir = normalize(-mvPosition.xyz);

      gl_Position = projectionMatrix * mvPosition;
    }
  `;

  const FRAGMENT_SHADER = `
    precision highp float;

    uniform float uTime;
    uniform float uDarkMode;
    uniform float uAudio;
    uniform float uVoice;
    uniform float uLayerOpacity;
    uniform float uHaloFactor;
    uniform float uPeachWeight;
    uniform float uGrainAnim;

    varying float vDisp;
    varying float vRadialNorm;
    varying float vValley;
    varying vec3 vNormalView;
    varying vec3 vViewDir;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec3 N = normalize(vNormalView);
      if (!gl_FrontFacing) N = -N;
      vec3 V = normalize(vViewDir);

      // Soft sculptural studio lighting across rounded petal folds
      vec3 keyLight = normalize(vec3(-0.28, 0.52, 0.85));
      vec3 fillLight = normalize(vec3(0.42, -0.35, 0.78));
      float diffKey = dot(N, keyLight) * 0.5 + 0.5;
      float diffFill = dot(N, fillLight) * 0.5 + 0.5;
      float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
      float fresnel = pow(1.0 - ndotv, 1.75);

      // ================================================================
      // Light Mode Palette (Faithful Noise Watch Sky Blue + Warm Peach)
      // ================================================================
      vec3 lightDeepBlue  = vec3(0.35, 0.61, 0.96); // #599CF5 saturated fold blue
      vec3 lightMidBlue   = vec3(0.47, 0.71, 0.98); // #78B5FA luminous sky blue
      vec3 lightMistBlue  = vec3(0.89, 0.94, 0.99); // #E3F0FD ghostly outer petal tip
      vec3 lightPeachCore = vec3(1.00, 0.77, 0.73); // #FFC4BA warm peach crevice
      vec3 lightPeachGlow = vec3(1.00, 0.87, 0.83); // #FFDDD4 inner velvet blush
      vec3 lightLavender  = vec3(0.76, 0.78, 0.97); // soft periwinkle transition

      // ================================================================
      // Dark Mode Palette (Obsidian Gallery Bioluminescent Sapphire/Coral)
      // ================================================================
      vec3 darkDeepBlue   = vec3(0.11, 0.25, 0.60); // #1C4099 deep cobalt fold
      vec3 darkMidBlue    = vec3(0.28, 0.58, 1.00); // #4794FF vibrant sky sapphire
      vec3 darkMistBlue   = vec3(0.45, 0.73, 1.00); // #73BAFF luminous ice rim
      vec3 darkPeachCore  = vec3(1.00, 0.57, 0.50); // #FF9180 glowing coral heart
      vec3 darkPeachGlow  = vec3(1.00, 0.78, 0.71); // #FFC7B5 warm rose-peach core
      vec3 darkLavender   = vec3(0.55, 0.52, 0.94); // twilight lavender bridge

      vec3 cDeep  = mix(lightDeepBlue,  darkDeepBlue,  uDarkMode);
      vec3 cMid   = mix(lightMidBlue,   darkMidBlue,   uDarkMode);
      vec3 cMist  = mix(lightMistBlue,  darkMistBlue,  uDarkMode);
      vec3 cPeach = mix(lightPeachCore, darkPeachCore, uDarkMode);
      vec3 cGlow  = mix(lightPeachGlow, darkPeachGlow, uDarkMode);
      vec3 cLav   = mix(lightLavender,  darkLavender,  uDarkMode);

      // Sculpted sky-blue tone across outer billowing lobes
      vec3 blueTone = mix(cDeep, cMid, clamp(diffKey * 0.78 + vDisp * 0.28, 0.0, 1.0));
      float tipMist = smoothstep(0.46, 0.98, vRadialNorm) * (0.28 + 0.68 * uHaloFactor);
      blueTone = mix(blueTone, cMist, clamp(tipMist, 0.0, 0.92));

      // Crisp folded petal contour shading (slightly deeper cobalt rim in light, icy rim glow in dark)
      vec3 lightRim = mix(blueTone, cDeep * 0.96, fresnel * (0.42 - 0.25 * uHaloFactor));
      vec3 darkRim  = mix(blueTone, cMist * 1.12, fresnel * 0.56);
      vec3 petalCol = mix(lightRim, darkRim, uDarkMode);

      // Organic scattered warm peach pockets inside central valleys & concavities
      float centerWeight = smoothstep(0.72, 0.14, vRadialNorm);
      float valleyPocket = smoothstep(0.26, 0.78, vValley);
      float peachAmount = centerWeight * (0.28 + 0.82 * valleyPocket) * uPeachWeight;
      peachAmount *= (0.86 + uVoice * 0.30);
      peachAmount = clamp(peachAmount, 0.0, 0.96);

      // Soft lavender-periwinkle blend halo where peach meets blue
      float bridgeBand = smoothstep(0.14, 0.48, peachAmount) * smoothstep(0.86, 0.42, peachAmount);
      petalCol = mix(petalCol, cLav, bridgeBand * 0.34);

      vec3 warmTone = mix(cPeach, cGlow, smoothstep(0.42, 0.9, peachAmount + diffFill * 0.22));
      petalCol = mix(petalCol, warmTone, peachAmount);

      // Fine risograph / velvety stipple grain texture across the aura surface
      float grain = hash12(gl_FragCoord.xy + fract(uTime * 0.07) * 29.0 * uGrainAnim) - 0.5;
      float grainStrength = mix(0.056, 0.044, uDarkMode);
      petalCol += grain * grainStrength;

      // Translucent overlapping alpha: crisp inner/mid petals, misty dissolving outer halo
      float edgeDensity = mix(0.68 + fresnel * 0.42, 0.74 - fresnel * 0.24, uHaloFactor);
      float haloFade = mix(1.0, smoothstep(1.02, 0.38, vRadialNorm), uHaloFactor);
      float alpha = uLayerOpacity * edgeDensity * haloFade;
      alpha *= mix(1.0, mix(0.96, 0.68, uHaloFactor), uDarkMode);

      if (alpha < 0.004) discard;
      gl_FragColor = vec4(clamp(petalCol, 0.0, 1.0), clamp(alpha, 0.0, 0.94));
    }
  `;

  let renderer = null;
  let scene = null;
  let camera = null;
  let flowerGroup = null;
  const layerMaterials = [];
  const layerMeshes = [];

  function initWebGL() {
    if (typeof THREE === 'undefined') {
      canvasContainer.classList.add('is-fallback');
      return false;
    }

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch (e) {
      canvasContainer.classList.add('is-fallback');
      return false;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0x000000, 0);
    canvasContainer.appendChild(renderer.domElement);

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 40);
    camera.position.set(0, 0, 6.85);

    flowerGroup = new THREE.Group();
    scene.add(flowerGroup);

    // 4 nested organic translucent Icosahedron shells (back-to-front)
    // Zero polar pinch, rounded sculptural lobes, generous gallery whitespace
    const LAYER_SPECS = [
      {
        baseRadius: 1.56,
        dispAmp: 0.84,
        lobeFreq: 1.46,
        seed: 1.4,
        opacity: 0.36,
        haloFactor: 1.0,
        peachWeight: 0.18,
        rotSpeedY: 0.04,
        rotSpeedZ: 0.024,
        initRot: [0.3, 0.5, 0.2],
      },
      {
        baseRadius: 1.38,
        dispAmp: 0.74,
        lobeFreq: 1.72,
        seed: 5.2,
        opacity: 0.54,
        haloFactor: 0.42,
        peachWeight: 0.52,
        rotSpeedY: -0.035,
        rotSpeedZ: -0.022,
        initRot: [1.1, 2.0, 0.9],
      },
      {
        baseRadius: 1.18,
        dispAmp: 0.62,
        lobeFreq: 1.96,
        seed: 9.7,
        opacity: 0.76,
        haloFactor: 0.1,
        peachWeight: 0.96,
        rotSpeedY: 0.032,
        rotSpeedZ: 0.018,
        initRot: [2.2, 0.8, 1.8],
      },
      {
        baseRadius: 0.86,
        dispAmp: 0.40,
        lobeFreq: 2.32,
        seed: 14.3,
        opacity: 0.74,
        haloFactor: 0.0,
        peachWeight: 1.28,
        rotSpeedY: -0.048,
        rotSpeedZ: -0.028,
        initRot: [0.6, 3.1, 2.6],
      },
    ];

    const sharedGeometry = new THREE.IcosahedronGeometry(1.0, 28);

    LAYER_SPECS.forEach((spec, idx) => {
      const material = new THREE.ShaderMaterial({
        vertexShader: VERTEX_SHADER,
        fragmentShader: FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        side: THREE.DoubleSide,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uDarkMode: { value: state.darkCurrent },
          uAudio: { value: state.audioEnergy },
          uVoice: { value: state.voiceEnergy },
          uBass: { value: state.bassEnergy },
          uTransient: { value: state.transientEnergy },
          uBaseRadius: { value: spec.baseRadius },
          uDispAmp: { value: spec.dispAmp },
          uLobeFreq: { value: spec.lobeFreq },
          uSeed: { value: spec.seed },
          uLayerOpacity: { value: spec.opacity },
          uHaloFactor: { value: spec.haloFactor },
          uPeachWeight: { value: spec.peachWeight },
          uMotionScale: { value: state.reducedMotion ? 0.1 : 1.0 },
          uGrainAnim: { value: state.reducedMotion ? 0.0 : 1.0 },
        },
      });

      const mesh = new THREE.Mesh(sharedGeometry, material);
      mesh.renderOrder = idx;
      mesh.rotation.set(spec.initRot[0], spec.initRot[1], spec.initRot[2]);
      mesh.userData.rotSpeedY = spec.rotSpeedY;
      mesh.userData.rotSpeedZ = spec.rotSpeedZ;
      flowerGroup.add(mesh);

      layerMaterials.push(material);
      layerMeshes.push(mesh);
    });

    updateViewportScale();
    window.addEventListener('resize', handleResize);
    return true;
  }

  let cachedBaseScale = 1.0;

  function computeBaseScale(aspect) {
    return aspect < 1.0 ? Math.max(0.62, aspect * 0.92) : aspect < 1.35 ? 0.9 : 1.0;
  }

  function updateViewportScale() {
    viewportWidth = Math.max(1, window.innerWidth);
    viewportHeight = Math.max(1, window.innerHeight);
    const aspect = viewportWidth / viewportHeight;
    cachedBaseScale = computeBaseScale(aspect);

    if (!camera || !flowerGroup) return;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();

    // Keep the aura framed with serene whitespace across desktop & mobile
    flowerGroup.scale.setScalar(cachedBaseScale);
  }

  function handleResize() {
    viewportWidth = Math.max(1, window.innerWidth);
    viewportHeight = Math.max(1, window.innerHeight);
    if (!renderer) {
      cachedBaseScale = computeBaseScale(viewportWidth / viewportHeight);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(viewportWidth, viewportHeight);
    updateViewportScale();
  }

  // =========================================================================
  // Main Animation Loop (pauses cleanly when tab is hidden)
  // =========================================================================
  let lastFrameTime = performance.now();
  let shaderClock = 12.4;
  let rafId = null;

  function startLoop() {
    if (rafId !== null || document.hidden) return;
    const now = performance.now();
    lastFrameTime = now;
    if (!state.micActive) {
      state.lastTimerTick = now;
    }
    rafId = requestAnimationFrame(animate);
  }

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopLoop();
    } else {
      startLoop();
    }
  });

  function animate(nowMs) {
    rafId = null;
    if (document.hidden) return;
    rafId = requestAnimationFrame(animate);

    const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameTime) / 1000));
    lastFrameTime = nowMs;

    const motionFactor = state.reducedMotion ? 0.1 : 1.0;
    const speedFactor = state.isRecording ? 1.0 : 0.24;
    shaderClock += dt * speedFactor * motionFactor;

    // 1. Update acoustic signal (live mic vs simulated vs paused)
    if (state.isRecording) {
      if (state.micActive && analyser) {
        analyzeLiveMicrophone(dt);
      } else {
        analyzeSimulatedFeed(nowMs / 1000, dt);
      }
    } else {
      updatePausedDecay(dt);
    }

    // 2. Smooth dark-mode uniform crossfade (dt-normalized)
    const darkLambda = state.reducedMotion ? 14 : 5.2;
    state.darkCurrent += (state.darkTarget - state.darkCurrent) * (1 - Math.exp(-darkLambda * dt));

    // 3. Smooth pointer tilt & floating cursor indicator damping (dt-normalized for 60Hz/120Hz)
    const tiltLerp = 1 - Math.exp(-4.2 * dt);
    state.smoothPointerX += (state.pointerX - state.smoothPointerX) * tiltLerp;
    state.smoothPointerY += (state.pointerY - state.smoothPointerY) * tiltLerp;

    if (state.cursorInitialized && !coarsePointerMql.matches) {
      const dx = state.cursorTargetX - state.cursorX;
      const dy = state.cursorTargetY - state.cursorY;
      if (state.reducedMotion) {
        if (dx !== 0 || dy !== 0) {
          state.cursorX = state.cursorTargetX;
          state.cursorY = state.cursorTargetY;
          cursorIndicator.style.transform = `translate3d(${state.cursorX.toFixed(1)}px, ${state.cursorY.toFixed(1)}px, 0) translate(-50%, -190%)`;
        }
      } else if (state.cursorVisible || Math.abs(dx) > 0.05 || Math.abs(dy) > 0.05) {
        const cursorLerp = 1 - Math.exp(-16 * dt);
        state.cursorX += dx * cursorLerp;
        state.cursorY += dy * cursorLerp;
        cursorIndicator.style.transform = `translate3d(${state.cursorX.toFixed(1)}px, ${state.cursorY.toFixed(1)}px, 0) translate(-50%, -190%)`;
      }
    }

    // 4. Update HUD
    updateHudDOM(nowMs, dt);

    // 5. Render Three.js Aura (reusing cachedBaseScale to avoid aspect jump)
    if (renderer && flowerGroup) {
      const tiltGain = state.reducedMotion ? 0.04 : 0.28;
      flowerGroup.rotation.y = state.smoothPointerX * tiltGain;
      flowerGroup.rotation.x = -state.smoothPointerY * tiltGain;

      const breathScale = 1.0 + state.audioEnergy * (state.reducedMotion ? 0.015 : 0.085);
      flowerGroup.scale.setScalar(cachedBaseScale * breathScale);

      const grainAnim = state.reducedMotion ? 0.0 : 1.0;
      for (let i = 0; i < layerMaterials.length; i++) {
        const mat = layerMaterials[i];
        mat.uniforms.uTime.value = shaderClock;
        mat.uniforms.uDarkMode.value = state.darkCurrent;
        mat.uniforms.uAudio.value = state.audioEnergy;
        mat.uniforms.uVoice.value = state.voiceEnergy;
        mat.uniforms.uBass.value = state.bassEnergy;
        mat.uniforms.uTransient.value = state.transientEnergy;
        mat.uniforms.uMotionScale.value = motionFactor;
        mat.uniforms.uGrainAnim.value = grainAnim;

        layerMeshes[i].rotation.y += layerMeshes[i].userData.rotSpeedY * dt * speedFactor * motionFactor;
        layerMeshes[i].rotation.z += layerMeshes[i].userData.rotSpeedZ * dt * speedFactor * motionFactor;
      }

      renderer.render(scene, camera);
    }
  }

  // Initialize & Start
  updateSourceUI();
  if (!initWebGL()) {
    window.addEventListener('resize', handleResize);
  }
  startLoop();
})();
