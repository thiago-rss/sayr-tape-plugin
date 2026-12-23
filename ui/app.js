// Sayr Tape — Dreamcore Astrolabe Bridge, Layer Stacking, Simultaneous Multi-FX & Animated Knobs
(function () {
  const ORBIT_COLORS = ["#dfb86c", "#7bb8de", "#c8a3de", "#5ea394", "#d98b5f", "#8da6d6", "#c97882", "#a8b878"];

  const GLYPHS = {
    speed: `<path d="M-8 0 A8 8 0 1 1 8 0 M-4 0 A4 4 0 1 0 4 0" fill="none" stroke="currentColor" stroke-width="1.4"/><polygon points="0,-10 2.6,-5.5 -2.6,-5.5" fill="currentColor"/>`,
    loopStart: `<path d="M-6 -7 V7 M-6 0 H7" fill="none" stroke="currentColor" stroke-width="1.4"/><polygon points="7,0 2,-3 2,3" fill="currentColor"/>`,
    lengthSec: `<circle cx="0" cy="0" r="8" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="4 2"/><circle cx="0" cy="0" r="3.2" fill="none" stroke="currentColor" stroke-width="1.3"/>`,
    loopEnd: `<path d="M6 -7 V7 M6 0 H-7" fill="none" stroke="currentColor" stroke-width="1.4"/><polygon points="-7,0 -2,-3 -2,3" fill="currentColor"/>`,
    gain: `<path d="M0 -9 L7.5 4.5 L-7.5 4.5 Z" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="0" cy="1" r="2" fill="currentColor"/>`,
    pan: `<path d="M-9 0 H9 M-5 -4 L-9 0 L-5 4 M5 -4 L9 0 L5 4" fill="none" stroke="currentColor" stroke-width="1.3"/>`,
    feedback: `<path d="M-7 -4 C-3 -9 5 -9 8 -3 C10 2 5 9 -2 8 C-8 7 -9 0 -4 -3" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="-4" cy="-3" r="1.8" fill="currentColor"/>`,
    cascade: `<path d="M-7 -6 L0 -2 L-7 2 M0 -2 L7 2 L0 6" fill="none" stroke="currentColor" stroke-width="1.3"/>`,
    saturation: `<path d="M-8 6 C-3 6 -3 -6 0 0 C3 6 3 -6 8 -6" fill="none" stroke="currentColor" stroke-width="1.5"/>`,
    crosstalk: `<ellipse cx="-3" cy="0" rx="6.5" ry="3.8" transform="rotate(-30 -3 0)" fill="none" stroke="currentColor" stroke-width="1.2"/><ellipse cx="3" cy="0" rx="6.5" ry="3.8" transform="rotate(30 3 0)" fill="none" stroke="currentColor" stroke-width="1.2"/>`,
    wear: `<circle cx="0" cy="0" r="8" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="3.5 2.5"/><path d="M-5 -5 L5 5 M5 -5 L-5 5" stroke="currentColor" stroke-width="1.2"/>`,
    dualHeadOffset: `<polygon points="-4,0 0,-6 4,0 0,6" fill="none" stroke="currentColor" stroke-width="1.3"/><polygon points="2,0 6,-4.5 10,0 6,4.5" fill="none" stroke="currentColor" stroke-width="1.1" opacity="0.75"/>`,
    drift: `<path d="M-9 2 C-6 -7 -2 7 0 0 C2 -7 6 7 9 -2" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="0" cy="0" r="1.8" fill="currentColor"/>`,
    oxidize: `<circle cx="-5" cy="-4" r="1.4" fill="currentColor"/><circle cx="5" cy="-5" r="1.2" fill="currentColor"/><circle cx="0" cy="0" r="1.8" fill="currentColor"/><circle cx="-6" cy="4" r="1.1" fill="currentColor"/><circle cx="5" cy="4" r="1.5" fill="currentColor"/>`,
    layerDepth: `<path d="M-9 0 C-5 -7 5 -7 9 0 C5 7 -5 7 -9 0 Z" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="0" cy="0" r="2.6" fill="currentColor"/>`
  };

  let stackMode = false;

  const state = {
    activeCount: 4, activeReel: 0, running: true, overdub: false, freeze: false, ratioLock: false,
    layerCount: 1, fxShimmer: true, fxSub: false, fxReverse: false, fxNebula: true, layerDepth: 0.48,
    saturation: 1.35, wear: 0.24, crosstalk: 0.15, dualHeadOffset: 0, oxidize: 0, cascade: 0, toneHz: 14000,
    bypass: 0, presetIndex: 0, presets: [],
    reels: Array.from({ length: 8 }, (_, i) => ({
      lengthSec: [3.1, 5.3, 7.1, 11.3, 4.3, 6.1, 8.9, 13.1][i],
      speed: 1, feedback: 0.9, gain: 0.78, drift: 1, pan: [-0.65, -0.22, 0.22, 0.65, -0.45, 0.45, -0.8, 0.8][i],
      loopStart: 0, loopEnd: 1, muted: false, solo: false
    })),
    phases: new Array(8).fill(0),
    levels: new Array(8).fill(0)
  };

  function nativePromise(name, ...args) {
    try {
      if (window.__JUCE__ && window.__JUCE__.backend && window.__JUCE__.backend.emitByBackend) {
        return new Promise((resolve) => {
          const id = Math.floor(Math.random() * 1e9);
          const off = window.__JUCE__.backend.addEventListener("__juce__complete", (ev) => {
            if (ev && ev.promiseId === id) {
              window.__JUCE__.backend.removeEventListener(off);
              resolve(ev.result);
            }
          });
          window.__JUCE__.backend.emitEvent("__juce__invoke", { name, params: args, resultId: id });
        });
      }
    } catch (_) {}
    return Promise.resolve(null);
  }

  function applyIncomingState(s) {
    if (!s || typeof s !== "object") return;
    Object.assign(state, s);
    syncUI();
  }

  function formatVal(v, unit) {
    if (unit === "%") return Math.round(v * 100) + "%";
    if (unit === "x") return v.toFixed(2) + "×";
    if (unit === "s") return v.toFixed(1) + "s";
    if (unit === "pan") return (v > 0 ? "+" : "") + Math.round(v * 100) + "%";
    return v.toFixed(2);
  }

  const knobs = {};
  function buildKnobs() {
    document.querySelectorAll(".knob-slot").forEach((slot) => {
      const scope = slot.dataset.scope;
      const param = slot.dataset.param;
      const label = slot.dataset.label;
      const min = parseFloat(slot.dataset.min);
      const max = parseFloat(slot.dataset.max);
      const step = parseFloat(slot.dataset.step || "0.01");
      const unit = slot.dataset.unit || "";

      const widget = document.createElement("div");
      widget.className = "knob-widget";

      const ticks = [];
      for (let i = 0; i < 11; i++) {
        const ang = (-135 + i * 27) * (Math.PI / 180);
        ticks.push(`<line x1="${(32 + Math.sin(ang) * 27.5).toFixed(1)}" y1="${(32 - Math.cos(ang) * 27.5).toFixed(1)}" x2="${(32 + Math.sin(ang) * 30.2).toFixed(1)}" y2="${(32 - Math.cos(ang) * 30.2).toFixed(1)}" stroke="var(--knob-tick)" stroke-width="1" stroke-linecap="round"/>`);
      }

      const glyph = GLYPHS[param] || GLYPHS.lengthSec;
      widget.innerHTML = `
        <svg viewBox="0 0 64 64" aria-hidden="true">
          ${ticks.join("")}
          <circle cx="32" cy="32" r="24" fill="var(--knob-face)" stroke="var(--knob-ring)" stroke-width="1.2"/>
          <path class="k-track" fill="none" stroke="var(--knob-track)" stroke-width="2.8" stroke-linecap="round"/>
          <path class="k-arc" fill="none" stroke="var(--accent)" stroke-width="2.8" stroke-linecap="round"/>
          <g class="k-glyph" transform="translate(32 32)" style="color: var(--accent)">${glyph}</g>
          <circle class="k-dot" cx="32" cy="12" r="2.1" fill="var(--text)"/>
        </svg>
        <span class="knob-label">${label}</span>
        <span class="knob-value">--</span>
      `;
      slot.appendChild(widget);

      const arc = widget.querySelector(".k-arc");
      const track = widget.querySelector(".k-track");
      const glyphEl = widget.querySelector(".k-glyph");
      const dotEl = widget.querySelector(".k-dot");
      const valEl = widget.querySelector(".knob-value");

      function polar(deg, r) {
        const rad = (deg - 90) * (Math.PI / 180);
        return [32 + r * Math.cos(rad), 32 + r * Math.sin(rad)];
      }
      function arcPath(a0, a1, r) {
        const [x0, y0] = polar(a0, r);
        const [x1, y1] = polar(a1, r);
        const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
        const sweep = a1 >= a0 ? 1 : 0;
        return `M ${x0.toFixed(1)} ${y0.toFixed(1)} A ${r} ${r} 0 ${large} ${sweep} ${x1.toFixed(1)} ${y1.toFixed(1)}`;
      }
      track.setAttribute("d", arcPath(-135, 135, 24));

      function update(v) {
        const clamped = Math.max(min, Math.min(max, v));
        const norm = (clamped - min) / (max - min);
        const deg = -135 + norm * 270;
        arc.setAttribute("d", Math.abs(deg + 135) < 1 ? "" : arcPath(-135, deg, 24));
        glyphEl.setAttribute("transform", `translate(32 32) rotate(${(deg * 0.72).toFixed(1)}) scale(${(0.86 + norm * 0.28).toFixed(3)})`);
        const [dx, dy] = polar(deg, 19.5);
        dotEl.setAttribute("cx", dx.toFixed(1));
        dotEl.setAttribute("cy", dy.toFixed(1));
        valEl.textContent = formatVal(clamped, unit);
      }

      let drag = null;
      widget.addEventListener("pointerdown", (e) => {
        widget.setPointerCapture(e.pointerId);
        const cur = scope === "reel" ? (state.reels[state.activeReel]?.[param] ?? min) : (state[param] ?? min);
        drag = { y: e.clientY, val: cur };
      });
      widget.addEventListener("pointermove", (e) => {
        if (!drag) return;
        const sens = (max - min) / (e.shiftKey ? 420 : 145);
        let next = Math.max(min, Math.min(max, drag.val + (drag.y - e.clientY) * sens));
        next = Math.round(next / step) * step;
        if (scope === "reel") {
          state.reels[state.activeReel][param] = next;
          nativePromise("setReelParam", state.activeReel, param, next);
        } else {
          state[param] = next;
          nativePromise("setGlobalParam", param, next);
        }
        syncUI();
      });
      widget.addEventListener("pointerup", () => { drag = null; });

      knobs[`${scope}:${param}`] = { update, scope, param };
    });
  }

  function renderReelTabsAndMixer() {
    const tabs = document.getElementById("reel-tabs");
    const mixer = document.getElementById("reel-mixer-grid");
    const count = Math.max(1, Math.min(8, state.activeCount || 4));

    tabs.innerHTML = "";
    for (let i = 0; i < count; i++) {
      const btn = document.createElement("button");
      btn.className = "reel-tab" + (i === state.activeReel ? " is-active" : "");
      btn.textContent = `R${i + 1}`;
      btn.style.borderBottom = `2px solid ${ORBIT_COLORS[i % ORBIT_COLORS.length]}`;
      btn.addEventListener("click", async () => {
        state.activeReel = i;
        applyIncomingState(await nativePromise("setActiveReel", i));
      });
      tabs.appendChild(btn);
    }

    mixer.style.gridTemplateColumns = `repeat(${Math.min(4, count)}, 1fr)`;
    mixer.innerHTML = "";
    for (let i = 0; i < count; i++) {
      const r = state.reels[i];
      const col = ORBIT_COLORS[i % ORBIT_COLORS.length];
      const card = document.createElement("div");
      card.className = "mixer-card" + (i === state.activeReel ? " is-active" : "") + (r.muted ? " is-muted" : "");
      card.innerHTML = `
        <div class="mixer-top">
          <span class="mixer-title"><span class="mixer-dot" style="background:${col}"></span>R${i + 1}</span>
          <span class="mixer-meta">${r.lengthSec.toFixed(1)}s &middot; ${r.speed.toFixed(2)}×</span>
        </div>
        <div class="mixer-meter"><div class="mixer-meter-fill" data-meter="${i}" style="background:${col}"></div></div>
        <div class="mixer-controls">
          <button class="mixer-ms ${r.muted ? "is-on" : ""}" data-m="${i}">M</button>
          <button class="mixer-ms ${r.solo ? "is-on" : ""}" data-s="${i}">S</button>
          <input class="mixer-gain" type="range" min="0" max="1.2" step="0.01" value="${r.gain}" data-g="${i}" />
        </div>
      `;
      card.addEventListener("click", async (e) => {
        if (e.target.closest("button") || e.target.closest("input")) return;
        state.activeReel = i;
        applyIncomingState(await nativePromise("setActiveReel", i));
      });
      card.querySelector(`[data-m="${i}"]`).addEventListener("click", async () => {
        applyIncomingState(await nativePromise("setReelParam", i, "muted", r.muted ? 0 : 1));
      });
      card.querySelector(`[data-s="${i}"]`).addEventListener("click", async () => {
        applyIncomingState(await nativePromise("setReelParam", i, "solo", r.solo ? 0 : 1));
      });
      card.querySelector(`[data-g="${i}"]`).addEventListener("input", (e) => {
        const g = Number(e.target.value);
        state.reels[i].gain = g;
        nativePromise("setReelParam", i, "gain", g);
        if (i === state.activeReel) knobs["reel:gain"]?.update(g);
      });
      mixer.appendChild(card);
    }
  }

  function syncUI() {
    const r = state.reels[state.activeReel] || state.reels[0];
    Object.values(knobs).forEach((k) => {
      const val = k.scope === "reel" ? r[k.param] : state[k.param];
      if (val !== undefined) k.update(Number(val));
    });

    document.getElementById("val-orbit-count").textContent = String(state.activeCount);
    document.getElementById("val-layer-count").textContent = String(state.layerCount || 1);
    document.getElementById("val-active-reel").textContent = `R${state.activeReel + 1}`;

    const setAct = (id, on, cls = "is-active") => {
      const el = document.getElementById(id);
      if (el) el.classList.toggle(cls, !!on);
    };
    const playBtn = document.getElementById("btn-play");
    if (playBtn) {
      playBtn.textContent = state.running ? "Pausar" : "Reproduzir";
      playBtn.classList.toggle("is-active", !!state.running);
    }
    setAct("btn-overdub", state.overdub, "is-danger");
    setAct("btn-freeze", state.freeze);
    setAct("btn-ratio-lock", state.ratioLock);
    setAct("btn-bypass", state.bypass >= 0.5);
    setAct("btn-mute", r.muted);
    setAct("btn-solo", r.solo);
    setAct("btn-reverse", r.speed < 0);
    setAct("btn-stack-mode", stackMode);
    setAct("btn-fx-shimmer", state.fxShimmer);
    setAct("btn-fx-sub", state.fxSub);
    setAct("btn-fx-reverse", state.fxReverse);
    setAct("btn-fx-nebula", state.fxNebula);

    const tone = Number(state.toneHz || 14000);
    document.getElementById("rng-tone").value = String(tone);
    document.getElementById("val-tone").textContent = tone >= 1000 ? `${(tone / 1000).toFixed(1)} kHz` : `${Math.round(tone)} Hz`;

    const presetSel = document.getElementById("preset-select");
    if (presetSel && Array.isArray(state.presets) && state.presets.length && presetSel.options.length !== state.presets.length) {
      presetSel.innerHTML = "";
      state.presets.forEach((name, idx) => {
        const o = document.createElement("option");
        o.value = String(idx);
        o.textContent = name;
        presetSel.appendChild(o);
      });
    }
    if (presetSel) presetSel.value = String(state.presetIndex || 0);

    document.querySelectorAll(".recipe-chip").forEach((c) => {
      c.classList.toggle("is-active", Number(c.dataset.recipe) === Number(state.presetIndex));
    });

    const activeFxCount = [state.fxShimmer, state.fxSub, state.fxReverse, state.fxNebula].filter(Boolean).length;
    const pill = document.getElementById("status-pill");
    if (pill && !pill.dataset.notice) {
      pill.textContent = `${state.activeCount} Órbitas · ${state.layerCount || 1} Camada(s) · ${activeFxCount} FX`;
    }

    renderReelTabsAndMixer();
  }

  function showNotice(msg) {
    const pill = document.getElementById("status-pill");
    if (!pill) return;
    pill.dataset.notice = "1";
    pill.textContent = msg;
    setTimeout(() => { delete pill.dataset.notice; syncUI(); }, 3200);
  }

  function bindControls() {
    document.getElementById("btn-play").addEventListener("click", async () => {
      applyIncomingState(await nativePromise("setRunning", !state.running));
    });
    document.getElementById("btn-tape-stop").addEventListener("click", async () => {
      applyIncomingState(await nativePromise("tapeStop"));
      showNotice("Motor da fita desacelerado");
    });
    document.getElementById("btn-orbit-dec").addEventListener("click", async () => {
      applyIncomingState(await nativePromise("setActiveCount", Math.max(1, state.activeCount - 1)));
    });
    document.getElementById("btn-orbit-inc").addEventListener("click", async () => {
      applyIncomingState(await nativePromise("setActiveCount", Math.min(8, state.activeCount + 1)));
    });

    document.getElementById("preset-select").addEventListener("change", async (e) => {
      const idx = Number(e.target.value);
      if (stackMode) {
        applyIncomingState(await nativePromise("stackPreset", idx));
        showNotice(`Camada empilhada (#${state.layerCount})`);
      } else {
        applyIncomingState(await nativePromise("applyPreset", idx));
      }
    });

    document.getElementById("btn-stack-preset").addEventListener("click", async () => {
      const idx = Number(document.getElementById("preset-select").value || 0);
      applyIncomingState(await nativePromise("stackPreset", idx));
      showNotice(`Nova camada empilhada (${state.activeCount} órbitas ativas)`);
    });

    document.getElementById("btn-stack-mode").addEventListener("click", () => {
      stackMode = !stackMode;
      syncUI();
      showNotice(stackMode ? "Modo Empilhar ativo: receitas somam camadas" : "Modo Substituir ativo");
    });

    document.querySelectorAll(".recipe-chip").forEach((el) => {
      el.addEventListener("click", async () => {
        const idx = Number(el.dataset.recipe);
        if (stackMode) {
          applyIncomingState(await nativePromise("stackPreset", idx));
          showNotice(`Receita empilhada como camada #${state.layerCount}`);
        } else {
          applyIncomingState(await nativePromise("applyPreset", idx));
        }
      });
    });

    // 4 Simultaneous Stackable FX Layers
    const bindFx = (id, key) => {
      document.getElementById(id).addEventListener("click", () => {
        state[key] = !state[key];
        nativePromise("setGlobalParam", key, state[key] ? 1 : 0);
        syncUI();
      });
    };
    bindFx("btn-fx-shimmer", "fxShimmer");
    bindFx("btn-fx-sub", "fxSub");
    bindFx("btn-fx-reverse", "fxReverse");
    bindFx("btn-fx-nebula", "fxNebula");

    document.getElementById("btn-overdub").addEventListener("click", () => {
      state.overdub = !state.overdub;
      nativePromise("setGlobalParam", "overdub", state.overdub ? 1 : 0);
      syncUI();
    });
    document.getElementById("btn-seed").addEventListener("click", () => {
      nativePromise("seedReel", state.activeReel);
      showNotice(`Nova semente empilhada em R${state.activeReel + 1}`);
    });
    document.getElementById("btn-clear-reel").addEventListener("click", () => {
      nativePromise("clearReel", state.activeReel);
      showNotice(`Órbita R${state.activeReel + 1} limpa`);
    });
    document.getElementById("btn-ratio-lock").addEventListener("click", () => {
      state.ratioLock = !state.ratioLock;
      nativePromise("setGlobalParam", "ratioLock", state.ratioLock ? 1 : 0);
      syncUI();
    });
    document.getElementById("prime-select").addEventListener("change", async (e) => {
      applyIncomingState(await nativePromise("applyPrimeRatios", e.target.value));
    });
    document.getElementById("btn-reset-mix").addEventListener("click", async () => {
      applyIncomingState(await nativePromise("resetMix"));
    });

    document.getElementById("btn-mute").addEventListener("click", async () => {
      const r = state.reels[state.activeReel];
      applyIncomingState(await nativePromise("setReelParam", state.activeReel, "muted", r.muted ? 0 : 1));
    });
    document.getElementById("btn-solo").addEventListener("click", async () => {
      const r = state.reels[state.activeReel];
      applyIncomingState(await nativePromise("setReelParam", state.activeReel, "solo", r.solo ? 0 : 1));
    });
    document.getElementById("btn-reverse").addEventListener("click", async () => {
      const r = state.reels[state.activeReel];
      applyIncomingState(await nativePromise("setReelParam", state.activeReel, "speed", -r.speed));
    });
    document.getElementById("btn-freeze").addEventListener("click", () => {
      state.freeze = !state.freeze;
      nativePromise("setGlobalParam", "freeze", state.freeze ? 1 : 0);
      syncUI();
    });
    document.getElementById("btn-sync").addEventListener("click", () => {
      nativePromise("syncHeads");
      showNotice("Cabeçotes sincronizados");
    });
    document.getElementById("btn-splice").addEventListener("click", () => {
      nativePromise("spliceReel", state.activeReel);
      showNotice(`Splice permutado em R${state.activeReel + 1}`);
    });

    document.getElementById("rng-tone").addEventListener("input", (e) => {
      const hz = Number(e.target.value);
      state.toneHz = hz;
      nativePromise("setGlobalParam", "toneHz", hz);
      document.getElementById("val-tone").textContent = hz >= 1000 ? `${(hz / 1000).toFixed(1)} kHz` : `${Math.round(hz)} Hz`;
    });

    document.getElementById("btn-import").addEventListener("click", async () => {
      const msg = await nativePromise("importAudio", state.activeReel);
      if (msg) showNotice(String(msg));
    });
    document.getElementById("btn-export").addEventListener("click", async () => {
      const msg = await nativePromise("exportBounce", 10);
      if (msg) showNotice(String(msg));
    });
    document.getElementById("btn-paper").addEventListener("click", () => {
      const cur = document.documentElement.getAttribute("data-paper") === "light" ? "dark" : "light";
      document.documentElement.setAttribute("data-paper", cur);
    });
    document.getElementById("btn-bypass").addEventListener("click", () => {
      state.bypass = state.bypass >= 0.5 ? 0 : 1;
      nativePromise("setGlobalParam", "bypass", state.bypass);
      syncUI();
    });
  }

  function bindNativeEvents() {
    if (window.__JUCE__ && window.__JUCE__.backend && window.__JUCE__.backend.addEventListener) {
      window.__JUCE__.backend.addEventListener("sayrState", (s) => applyIncomingState(s));
      window.__JUCE__.backend.addEventListener("sayrTelemetry", (t) => {
        if (!t) return;
        const vuOut = document.getElementById("vu-out");
        if (vuOut) vuOut.style.width = Math.min(100, Math.round((t.outPeak || 0) * 115)) + "%";
        if (Array.isArray(t.phases)) state.phases = t.phases;
        if (Array.isArray(t.levels)) {
          state.levels = t.levels;
          for (let i = 0; i < state.activeCount; i++) {
            const fill = document.querySelector(`[data-meter="${i}"]`);
            if (fill) fill.style.width = Math.min(100, Math.round((t.levels[i] || 0) * 160)) + "%";
          }
        }
      });
      window.__JUCE__.backend.addEventListener("sayrNotice", (msg) => {
        if (msg) showNotice(String(msg));
      });
    }
  }

  async function init() {
    buildKnobs();
    bindControls();
    new window.SayrTapeAstrolabe(
      document.getElementById("tape-canvas"),
      () => state,
      async (reel) => {
        state.activeReel = reel;
        applyIncomingState(await nativePromise("setActiveReel", reel));
      },
      (reel, phase) => nativePromise("scrubReel", reel, phase),
      async (reel) => {
        const cur = state.reels[reel]?.muted ? 0 : 1;
        applyIncomingState(await nativePromise("setReelParam", reel, "muted", cur));
      }
    );
    bindNativeEvents();
    const initial = await nativePromise("getState");
    applyIncomingState(initial);
  }

  window.addEventListener("DOMContentLoaded", init);
})();
