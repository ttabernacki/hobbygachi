/* Hobbygachi — tiny chiptune sound effects, synthesized with WebAudio (no files). */
const Sfx = (() => {
  let ac = null;
  let muted = false;
  try { muted = localStorage.getItem('hobbygachi-muted') === '1'; } catch (e) { /* ignore */ }

  function ctx() {
    if (!ac) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ac = new AC(); }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  // notes: [freq, startOffsetSec, durSec]
  function play(notes, { type = 'square', vol = 0.06 } = {}) {
    if (muted) return;
    const a = ctx(); if (!a) return;
    const t0 = a.currentTime + 0.01;
    for (const [f, at, dur] of notes) {
      const o = a.createOscillator(), g = a.createGain();
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(0, t0 + at);
      g.gain.linearRampToValueAtTime(vol, t0 + at + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
      o.connect(g).connect(a.destination);
      o.start(t0 + at); o.stop(t0 + at + dur + 0.02);
    }
  }
  const N = { C5: 523, D5: 587, E5: 659, F5: 698, G5: 784, A5: 880, B5: 988, C6: 1047, E6: 1319, G6: 1568, G4: 392, C4: 262, E4: 330 };
  return {
    get muted() { return muted; },
    setMuted(m) { muted = m; try { localStorage.setItem('hobbygachi-muted', m ? '1' : '0'); } catch (e) { /* ignore */ } },
    tap() { play([[N.E5, 0, 0.06]], { vol: 0.04 }); },
    pet() { play([[N.G5, 0, 0.07], [N.C6, 0.06, 0.09]], { type: 'triangle', vol: 0.08 }); },
    crack() { play([[180, 0, 0.05], [140, 0.04, 0.06]], { type: 'sawtooth', vol: 0.04 }); },
    hatch() { play([[N.C5, 0, 0.1], [N.E5, 0.1, 0.1], [N.G5, 0.2, 0.1], [N.C6, 0.3, 0.3]]); },
    log() { play([[N.G5, 0, 0.08], [N.C6, 0.08, 0.08], [N.E6, 0.16, 0.2]], { type: 'triangle', vol: 0.09 }); },
    coin() { play([[N.B5, 0, 0.06], [N.E6, 0.06, 0.18]], { vol: 0.05 }); },
    evolve() { play([[N.C5, 0, 0.12], [N.E5, 0.12, 0.12], [N.G5, 0.24, 0.12], [N.C6, 0.36, 0.12], [N.E6, 0.48, 0.12], [N.G6, 0.6, 0.4]]); },
    letter() { play([[N.E5, 0, 0.15], [N.G5, 0.15, 0.15], [N.C6, 0.3, 0.35]], { type: 'triangle', vol: 0.09 }); },
    munch() { play([[300, 0, 0.05], [260, 0.12, 0.05], [300, 0.24, 0.05]], { type: 'square', vol: 0.04 }); },
  };
})();
