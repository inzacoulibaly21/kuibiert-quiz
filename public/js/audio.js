/* ==========================================================================
   KUIBIERT QUIZ — Moteur audio (synthèse WebAudio, sans fichier externe)
   Sons : validation ✓ (ding joyeux), erreur ✗ (buzz court), clic, victoire
   + Lecture à voix haute (speechSynthesis) pour les questions en audio
   ========================================================================== */
window.KQAudio = (() => {
  let ctx = null, enabled = true, volume = .7, vibrateOn = true, voiceChoice = 'homme', voiceURI = '', sampleAudio = null;

  function ac() {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      ctx = new C();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  function setEnabled(v) { enabled = !!v; if (!enabled) stopSpeech(); }
  function setVibrate(v) { vibrateOn = !!v; }
  function setVolume(v) { volume = Math.max(0, Math.min(1, Number(v) || 0));
    if (sampleAudio) { try { sampleAudio.volume = volume; } catch (_) {} } }
  function setVoice(v) { voiceChoice = v === 'femme' ? 'femme' : 'homme'; }
  function voice() { return voiceChoice; }
  function setVoiceURI(uri) { voiceURI = String(uri || ''); }
  function voiceURIValue() { return voiceURI; }
  function systemVoices() {
    if (!('speechSynthesis' in window) || !window.speechSynthesis.getVoices) return [];
    const all = window.speechSynthesis.getVoices() || [];
    const seen = new Set();
    return all.filter(v => {
      const k = (v.voiceURI || '') + '|' + v.name + '|' + v.lang;
      if (seen.has(k)) return false;
      seen.add(k); return true;
    }).sort((a, b) => (/^fr/i.test(b.lang) ? 1 : 0) - (/^fr/i.test(a.lang) ? 1 : 0)
      || String(a.name).localeCompare(String(b.name)));
  }
  function sampleSpeak(rate = 1) {
    return speak('Bonjour et bienvenue dans Kuibiert Quiz, le quiz de Côte d’Ivoire et du monde.', rate);
  }
  try {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.addEventListener && window.speechSynthesis.addEventListener('voiceschanged', () => {
        window.dispatchEvent(new Event('kq:voiceschanged'));
      });
      if (window.speechSynthesis.onvoiceschanged === null)
        window.speechSynthesis.onvoiceschanged = () => window.dispatchEvent(new Event('kq:voiceschanged'));
    }
  } catch (_) {}
  /* Écouter l'extrait de la voix choisie (fichier MP3 embarqué hors ligne) */
  function playSample(v) {
    const which = v === 'femme' ? 'femme' : 'homme';
    stopSpeech();
    try { if (sampleAudio) { sampleAudio.pause(); sampleAudio = null; } } catch (_) {}
    try {
      sampleAudio = new Audio('assets/voice-' + which + '.mp3');
      sampleAudio.volume = volume;
      sampleAudio.play().catch(() => toastSpeechUnsupported());
      return true;
    } catch (_) { toastSpeechUnsupported(); return false; }
  }

  function tone(freq, start, dur, type = 'sine', gain = .22, slideTo = null) {
    const c = ac(); if (!c || !enabled || volume <= 0) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, c.currentTime + start);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + start + dur);
    g.gain.setValueAtTime(0.0001, c.currentTime + start);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * volume), c.currentTime + start + .012);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + start + dur);
    o.connect(g); g.connect(c.destination);
    o.start(c.currentTime + start); o.stop(c.currentTime + start + dur + .02);
  }

  /* Bonne réponse : carillon majeur brillant + petit éclat */
  function correct() {
    tone(660, 0, .14, 'triangle', .24);
    tone(880, .09, .18, 'triangle', .24);
    tone(1320, .18, .34, 'sine', .20);
    tone(1760, .18, .24, 'sine', .08);
    vibrate(28);
  }
  /* Mauvaise réponse : buzz grave double */
  function wrong() {
    tone(190, 0, .16, 'sawtooth', .16, 130);
    tone(150, .17, .22, 'sawtooth', .16, 105);
    vibrate([45, 55, 45]);
  }
  function click() { tone(520, 0, .055, 'sine', .10); }
  function flip() { tone(340, 0, .09, 'triangle', .12, 620); }
  function victory() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => tone(n, i * .11, .42 - i * .02, 'triangle', .22));
    tone(1567.98, .58, .55, 'sine', .16);
    vibrate([25, 40, 25, 40, 60]);
  }
  function unlock() {
    tone(587.33, 0, .15, 'sine', .2);
    tone(880, .12, .18, 'sine', .2);
    tone(1174.66, .24, .4, 'triangle', .22);
  }
  function vibrate(pattern) {
    try { if (vibrateOn && navigator.vibrate) navigator.vibrate(pattern); } catch (_) {}
  }

  /* Lecture à voix haute (questions & réponses en audio) */
  let currentUtter = null;
  function stopSpeech() {
    try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (_) {}
    currentUtter = null;
  }
  function speak(text, rate = 1, onEnd = null) {
    if (!('speechSynthesis' in window)) { toastSpeechUnsupported(); return false; }
    stopSpeech();
    try {
      const u = new SpeechSynthesisUtterance(String(text).replace(/[*_#`]/g, ''));
      u.lang = 'fr-FR'; u.rate = Math.max(.5, Math.min(2, Number(rate) || 1));
      const voices = window.speechSynthesis.getVoices();
      const exact = voiceURI && voices.find(v => (v.voiceURI || v.name) === voiceURI);
      if (exact) { u.voice = exact; }
      else {
      const frList = voices.filter(v => /fr[-_]FR/i.test(v.lang) || /^fr/i.test(v.lang));
      const isMale = voiceChoice !== 'femme';
      const MALE = /thomas|nicolas|julien|henri|paul|daniel|marc|alexandre|antoine|remy|rémy|luc|hugo|gabriel|arthur|olivier|male|homme|hombre/i;
      const FEMALE = /amelie|amélie|audrey|celine|céline|lea|léa|marie|virginie|sophie|claire|laura|zira|female|femme|mujer/i;
      const match = frList.find(v => (isMale ? MALE : FEMALE).test(v.name))
        || frList.find(v => !(isMale ? FEMALE : MALE).test(v.name));
      if (match) u.voice = match;
      u.pitch = isMale ? .85 : 1.15;
      }
      if (onEnd) u.onend = onEnd;
      currentUtter = u;
      window.speechSynthesis.speak(u);
      return true;
    } catch (_) { return false; }
  }
  function toastSpeechUnsupported() {
    window.KQToast && window.KQToast('La synthèse vocale n’est pas disponible sur cet appareil.');
  }

  return { setEnabled, setVibrate, setVolume, setVoice, voice, setVoiceURI, voiceURIValue, systemVoices, sampleSpeak, playSample,
    isEnabled: () => enabled, volume: () => volume,
    correct, wrong, click, flip, victory, unlock, speak, stopSpeech, vibrate };
})();
