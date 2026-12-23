// Sayr Tape — Backrooms Level 0 Liminal Room + Floating Portal Anomaly + Morphing Dreamcore Eye
(function () {
  function readPalette() {
    const light = document.documentElement.getAttribute("data-paper") === "light";
    return {
      accent: light ? "#9a5b13" : "#dfb86c",
      accent2: light ? "#6f4e88" : "#c8a3de",
      ink: light ? "#221d17" : "#f1e6d6",
      muted: light ? "#6c6154" : "#a39686",
      danger: light ? "#b84438" : "#d96b5c",
      bg: light ? "#e8e0d2" : "#12100e",
      light,
      // Classic Backrooms Level 0 matte palette (mono-yellow damask walls, damp carpet, acoustic ceiling)
      ceiling: light ? "#dbd4bc" : "#332e1f",
      ceilingGrid: light ? "rgba(92, 82, 56, 0.22)" : "rgba(16, 13, 8, 0.40)",
      fluorescent: light ? "rgba(255, 253, 236, 0.86)" : "rgba(245, 235, 182, 0.36)",
      fluorescentGlow: light ? "rgba(255, 250, 220, 0.24)" : "rgba(238, 224, 158, 0.085)",
      wallBright: light ? "#dfd092" : "#4d4425",
      wallMid: light ? "#d1c07d" : "#3f371d",
      wallShadow: light ? "#bda866" : "#302915",
      wallDeep: light ? "#a69254" : "#221d0f",
      wallpaperInk: light ? "rgba(120, 98, 42, 0.19)" : "rgba(22, 18, 8, 0.26)",
      baseboard: light ? "#6f5d38" : "#1e180c",
      floor: light ? "#b9a673" : "#292314",
      recess: light ? "#9c8852" : "#161209",
      trimLine: light ? "rgba(64, 50, 22, 0.28)" : "rgba(238, 222, 168, 0.14)",
      trimSoft: light ? "rgba(64, 50, 22, 0.14)" : "rgba(238, 222, 168, 0.08)",
      portalVoid: light ? "rgba(36, 28, 14, 0.14)" : "rgba(8, 6, 4, 0.64)",
      portalCore: light ? "rgba(236, 228, 206, 0.78)" : "rgba(11, 9, 7, 0.80)",
      portalShadow: light ? "rgba(44, 34, 14, 0.24)" : "rgba(0, 0, 0, 0.56)",
      ringBase: light ? "rgba(42, 30, 18, 0.18)" : "rgba(241, 230, 214, 0.13)",
      silkFill: light ? "rgba(42, 30, 18, 0.045)" : "rgba(0, 0, 0, 0.26)",
      orbitColors: light
        ? ["#9a5b13", "#386f94", "#6f4e88", "#327565", "#a65934", "#4c6694", "#994c56", "#66783b"]
        : ["#dfb86c", "#7bb8de", "#c8a3de", "#5ea394", "#d98b5f", "#8da6d6", "#c97882", "#a8b878"]
    };
  }

  class SayrTapeAstrolabe {
    constructor(canvas, getState, onSelectReel, onScrubReel, onToggleMute) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.getState = getState;
      this.onSelectReel = onSelectReel;
      this.onScrubReel = onScrubReel;
      this.onToggleMute = onToggleMute;
      this.t = 0;
      this.draggingReel = -1;

      // Pseudo-random state machine for the surreal morphing eye interior
      this.prngState = ((Date.now() & 0xffffffff) ^ 0x9e3779b9) >>> 0;
      this.eyeFormCount = 8;
      this.eyeForm = 0;
      this.eyePrevForm = 0;
      this.eyeMorph = 1;
      this.eyeNextSwitchT = 4.2;
      this.eyeClosedSwitched = false;
      this.eyeSpinOffset = 0;
      this.eyeJitterX = 0;
      this.eyeJitterY = 0;
      this.smoothEnergy = 0;
      this.prevEnergy = 0;

      // Blink scheduler with organic pseudo-random intervals
      this.blinkStartT = 3.8;
      this.blinkDur = 0.24;

      this.bindPointer();
      this.start();
    }

    nextRand() {
      // Mulberry32 step
      let z = (this.prngState = (this.prngState + 0x6d2b79f5) >>> 0);
      z = Math.imul(z ^ (z >>> 15), z | 1);
      z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
      return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
    }

    pickNextEyeForm(immediate) {
      let next = Math.floor(this.nextRand() * this.eyeFormCount);
      if (next === this.eyeForm) next = (next + 1 + Math.floor(this.nextRand() * (this.eyeFormCount - 1))) % this.eyeFormCount;
      this.eyePrevForm = this.eyeForm;
      this.eyeForm = next;
      this.eyeMorph = immediate ? 1 : 0;
      this.eyeNextSwitchT = this.t + 3.6 + this.nextRand() * 5.2;
    }

    getGeometry(rect) {
      const state = this.getState();
      const count = Math.max(1, Math.min(8, state.activeCount || 4));
      const cx = rect.width * 0.5;
      const cy = rect.height * 0.49;
      const maxR = Math.min(rect.width, rect.height) * 0.39;
      const minR = count === 1 ? maxR * 0.62 : maxR * (count >= 6 ? 0.22 : 0.28);
      const step = count > 1 ? (maxR - minR) / (count - 1) : 0;
      return { count, cx, cy, maxR, minR, step };
    }

    orbitPoint(i, angle, geom, level = 0) {
      const { cx, cy, minR, step } = geom;
      const baseR = minR + i * step;
      const seed = (i + 1) * 1.6180339;
      const lobeA = 2 + (i % 3);
      const lobeB = 3 + ((i * 2) % 4);
      const drift = this.t * (0.28 + (i % 3) * 0.09) * (i % 2 === 0 ? 1 : -1);

      const warp =
        0.115 * Math.sin(lobeA * angle + drift + seed) +
        0.068 * Math.cos(lobeB * angle - drift * 0.72 + seed * 1.7) +
        0.032 * Math.sin((lobeA + lobeB) * angle + this.t * 0.6 + i);
      const breath = level * 0.075 * Math.sin(angle * 4 - this.t * 3.4 + i);
      const r = baseR * (1 + warp + breath);

      const tilt = i * 0.42 + Math.sin(this.t * 0.14 + i) * 0.18;
      const lx = Math.cos(angle) * r * 1.07;
      const ly = Math.sin(angle) * r * 0.91;
      const ct = Math.cos(tilt), st = Math.sin(tilt);
      return { x: cx + lx * ct - ly * st, y: cy + lx * st + ly * ct };
    }

    hitTestRing(ev) {
      const rect = this.canvas.getBoundingClientRect();
      const geom = this.getGeometry(rect);
      const mx = ev.clientX - rect.left;
      const my = ev.clientY - rect.top;

      let closestReel = 0, closestPhase = 0, bestDist = Infinity;
      const samples = 72;
      for (let i = 0; i < geom.count; i++) {
        for (let s = 0; s < samples; s++) {
          const phase = s / samples;
          const a = phase * Math.PI * 2 - Math.PI * 0.5;
          const pt = this.orbitPoint(i, a, geom, 0);
          const d = Math.hypot(mx - pt.x, my - pt.y);
          if (d < bestDist) { bestDist = d; closestReel = i; closestPhase = phase; }
        }
      }
      const hitTol = geom.count === 1 ? 48 : Math.max(18, geom.step * 0.68);
      return { hit: bestDist < hitTol, reel: closestReel, phase: closestPhase };
    }

    bindPointer() {
      this.canvas.addEventListener("pointerdown", (ev) => {
        const { hit, reel, phase } = this.hitTestRing(ev);
        if (!hit) return;
        this.canvas.setPointerCapture(ev.pointerId);
        this.draggingReel = reel;
        if (this.onSelectReel) this.onSelectReel(reel);
        if (this.onScrubReel) this.onScrubReel(reel, phase);
      });
      this.canvas.addEventListener("pointermove", (ev) => {
        if (this.draggingReel < 0 || ev.buttons === 0) return;
        const rect = this.canvas.getBoundingClientRect();
        const geom = this.getGeometry(rect);
        const mx = ev.clientX - rect.left;
        const my = ev.clientY - rect.top;
        let bestPhase = 0, bestDist = Infinity;
        for (let s = 0; s < 96; s++) {
          const phase = s / 96;
          const a = phase * Math.PI * 2 - Math.PI * 0.5;
          const pt = this.orbitPoint(this.draggingReel, a, geom, 0);
          const d = Math.hypot(mx - pt.x, my - pt.y);
          if (d < bestDist) { bestDist = d; bestPhase = phase; }
        }
        if (this.onScrubReel) this.onScrubReel(this.draggingReel, bestPhase);
      });
      const end = () => { this.draggingReel = -1; };
      this.canvas.addEventListener("pointerup", end);
      this.canvas.addEventListener("pointercancel", end);
      this.canvas.addEventListener("dblclick", (ev) => {
        const { hit, reel } = this.hitTestRing(ev);
        if (hit && this.onToggleMute) this.onToggleMute(reel);
      });
    }

    // === 1. CLASSIC BACKROOMS LEVEL 0 ARCHITECTURE (MONO-YELLOW PARTITIONS + DROP CEILING + CARPET) ===
    drawBackroomsWallpaper(ctx, x0, y0, x1, y1, spacing, pal) {
      ctx.save();
      ctx.strokeStyle = pal.wallpaperInk;
      ctx.lineWidth = 0.85;
      const minX = Math.min(x0, x1);
      const maxX = Math.max(x0, x1);
      const minY = Math.min(y0, y1);
      const maxY = Math.max(y0, y1);
      // Repeating subtle vertical stripes + classic Backrooms chevron/arrow motif
      for (let x = minX + spacing * 0.5; x < maxX; x += spacing) {
        ctx.beginPath();
        ctx.moveTo(x, minY);
        ctx.lineTo(x, maxY);
        ctx.stroke();
        for (let y = minY + 12; y < maxY - 12; y += 22) {
          ctx.beginPath();
          ctx.moveTo(x - spacing * 0.22, y + 4);
          ctx.lineTo(x, y - 3);
          ctx.lineTo(x + spacing * 0.22, y + 4);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    drawLiminalRoom(ctx, w, h, cx, cy, maxR, state, pal, totalEnergy) {
      const depth = state.layerDepth ?? 0.48;
      const swayX = Math.sin(this.t * 0.13) * 2.8;
      const swayY = Math.cos(this.t * 0.10) * 1.8;
      const ceilY = h * 0.21 + swayY;
      const floorY = h * 0.77 + swayY;
      const farCeilY = h * 0.29 + swayY * 0.7;
      const farFloorY = h * 0.69 + swayY * 0.7;

      // Subtle fluorescent buzz flicker on one ceiling fixture
      const buzz = 0.90 + 0.10 * Math.sin(this.t * 17.0) * Math.sin(this.t * 3.1);

      ctx.save();

      // 1A. Acoustic Drop Ceiling (top band)
      ctx.fillStyle = pal.ceiling;
      ctx.fillRect(0, 0, w, farCeilY + 12);

      // Perspective acoustic ceiling tile seams
      ctx.strokeStyle = pal.ceilingGrid;
      ctx.lineWidth = 0.85;
      const vpX = cx + w * 0.06 + swayX;
      for (let i = -5; i <= 5; i++) {
        ctx.beginPath();
        ctx.moveTo(vpX + i * (w * 0.16), 0);
        ctx.lineTo(vpX + i * (w * 0.055), farCeilY + 8);
        ctx.stroke();
      }
      for (let r = 1; r <= 4; r++) {
        const ty = Math.pow(r / 4, 1.35) * ceilY;
        ctx.beginPath();
        ctx.moveTo(0, ty); ctx.lineTo(w, ty);
        ctx.stroke();
      }

      // Asymmetric recessed fluorescent light panels on drop ceiling
      const drawCeilingLight = (lx0, lx1, ly0, ly1, power) => {
        ctx.save();
        ctx.fillStyle = pal.fluorescent;
        ctx.globalAlpha = Math.max(0.25, Math.min(1, power));
        ctx.beginPath();
        ctx.moveTo(lx0, ly0); ctx.lineTo(lx1, ly0);
        ctx.lineTo(lx1 - (lx1 - vpX) * 0.18, ly1);
        ctx.lineTo(lx0 - (lx0 - vpX) * 0.18, ly1);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = pal.ceilingGrid;
        ctx.lineWidth = 0.9;
        ctx.stroke();
        ctx.restore();
      };
      drawCeilingLight(w * 0.14 + swayX * 0.3, w * 0.34 + swayX * 0.3, h * 0.04, h * 0.11, 0.92);
      drawCeilingLight(w * 0.56 + swayX * 0.3, w * 0.78 + swayX * 0.3, h * 0.04, h * 0.11, buzz);
      drawCeilingLight(w * 0.36 + swayX * 0.6, w * 0.52 + swayX * 0.6, h * 0.145, h * 0.195, 0.72 + totalEnergy * 0.18);

      // 1B. Damp Mono-Yellow/Tan Carpet Floor (bottom band)
      ctx.fillStyle = pal.floor;
      ctx.fillRect(0, farFloorY - 8, w, h - farFloorY + 12);

      // Soft pools of fluorescent ceiling light on the matte carpet
      const drawFloorPool = (px, py, rx, ry, alpha) => {
        ctx.save();
        const g = ctx.createRadialGradient(px, py, 4, px, py, rx);
        g.addColorStop(0, pal.fluorescentGlow);
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalAlpha = alpha;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };
      drawFloorPool(w * 0.26, h * 0.88, w * 0.24, h * 0.10, 0.9);
      drawFloorPool(w * 0.68, h * 0.87, w * 0.26, h * 0.11, buzz);

      // 1C. Deep Background Turning Hallway (behind the open Backrooms passages)
      ctx.fillStyle = pal.wallDeep;
      ctx.fillRect(w * 0.18, farCeilY, w * 0.68, farFloorY - farCeilY);
      const farTurnX = cx + w * 0.12 + swayX * 0.9;
      ctx.fillStyle = pal.wallShadow;
      ctx.fillRect(w * 0.18, farCeilY, farTurnX - w * 0.18, farFloorY - farCeilY);
      ctx.save();
      ctx.beginPath();
      ctx.rect(w * 0.18, farCeilY, w * 0.68, farFloorY - farCeilY);
      ctx.clip();
      this.drawBackroomsWallpaper(ctx, w * 0.18, farCeilY, w * 0.86, farFloorY, 13, pal);
      ctx.restore();
      ctx.fillStyle = pal.baseboard;
      ctx.fillRect(w * 0.18, farFloorY - 5, w * 0.68, 5);

      // 1D. Midground Asymmetric Backrooms Partition Walls (iconic half-wall & wide passage)
      const midL0 = w * 0.18 + swayX * 0.5;
      const midL1 = w * 0.39 + swayX * 0.7;
      const midTop = ceilY + (farCeilY - ceilY) * 0.42;
      const midBot = floorY - (floorY - farFloorY) * 0.42;
      ctx.save();
      ctx.fillStyle = pal.wallMid;
      ctx.fillRect(midL0, midTop, midL1 - midL0, midBot - midTop);
      ctx.beginPath();
      ctx.rect(midL0, midTop, midL1 - midL0, midBot - midTop);
      ctx.clip();
      this.drawBackroomsWallpaper(ctx, midL0, midTop, midL1, midBot, 16, pal);
      ctx.restore();
      // Thickness edge of midground left partition
      ctx.fillStyle = pal.wallShadow;
      ctx.beginPath();
      ctx.moveTo(midL1, midTop); ctx.lineTo(midL1 + 12, midTop + 5);
      ctx.lineTo(midL1 + 12, midBot - 5); ctx.lineTo(midL1, midBot);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = pal.baseboard;
      ctx.fillRect(midL0, midBot - 7, midL1 - midL0, 7);

      // Right-center partition wall framing the open passage
      const midR0 = w * 0.67 + swayX * 0.7;
      const midR1 = w * 0.84 + swayX * 0.5;
      ctx.save();
      ctx.fillStyle = pal.wallBright;
      ctx.fillRect(midR0, midTop, midR1 - midR0, midBot - midTop);
      ctx.beginPath();
      ctx.rect(midR0, midTop, midR1 - midR0, midBot - midTop);
      ctx.clip();
      this.drawBackroomsWallpaper(ctx, midR0, midTop, midR1, midBot, 16, pal);
      ctx.restore();
      ctx.fillStyle = pal.wallShadow;
      ctx.beginPath();
      ctx.moveTo(midR0, midTop); ctx.lineTo(midR0 - 11, midTop + 5);
      ctx.lineTo(midR0 - 11, midBot - 5); ctx.lineTo(midR0, midBot);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = pal.baseboard;
      ctx.fillRect(midR0, midBot - 7, midR1 - midR0, 7);

      // Overhead soffit beam connecting the midground partitions
      const beamH = (midBot - midTop) * 0.14;
      ctx.fillStyle = pal.wallMid;
      ctx.fillRect(midL1, midTop, midR0 - midL1, beamH);
      ctx.fillStyle = pal.wallShadow;
      ctx.fillRect(midL1, midTop + beamH, midR0 - midL1, 5);

      // 1E. Foreground-Left Jutting Pillar / Partition Corner (signature Level 0 framing)
      const fgLX = w * 0.155 + swayX * 0.35;
      const fgLTop = ceilY * 0.82;
      const fgLBot = h - (h - floorY) * 0.72;
      ctx.save();
      ctx.fillStyle = pal.wallBright;
      ctx.beginPath();
      ctx.moveTo(0, fgLTop - 14); ctx.lineTo(fgLX, fgLTop);
      ctx.lineTo(fgLX, fgLBot); ctx.lineTo(0, fgLBot + 16);
      ctx.closePath();
      ctx.fill();
      ctx.clip();
      this.drawBackroomsWallpaper(ctx, 0, fgLTop - 16, fgLX, fgLBot + 16, 20, pal);
      ctx.restore();

      // Shaded vertical return face of foreground-left partition
      const fgLDepth = w * 0.042;
      ctx.fillStyle = pal.wallShadow;
      ctx.beginPath();
      ctx.moveTo(fgLX, fgLTop); ctx.lineTo(fgLX + fgLDepth, midTop);
      ctx.lineTo(fgLX + fgLDepth, midBot); ctx.lineTo(fgLX, fgLBot);
      ctx.closePath();
      ctx.fill();

      // Dark baseboard on foreground-left wall + return
      ctx.fillStyle = pal.baseboard;
      ctx.beginPath();
      ctx.moveTo(0, fgLBot + 6); ctx.lineTo(fgLX, fgLBot - 9);
      ctx.lineTo(fgLX, fgLBot); ctx.lineTo(0, fgLBot + 16);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(fgLX, fgLBot - 9); ctx.lineTo(fgLX + fgLDepth, midBot - 7);
      ctx.lineTo(fgLX + fgLDepth, midBot); ctx.lineTo(fgLX, fgLBot);
      ctx.closePath();
      ctx.fill();

      // Tiny matte electrical outlet detail on foreground-left wall
      const outX = fgLX * 0.52;
      const outY = fgLBot - 22;
      ctx.fillStyle = pal.recess;
      ctx.fillRect(outX - 3.5, outY - 5, 7, 10);
      ctx.strokeStyle = pal.trimLine;
      ctx.lineWidth = 0.7;
      ctx.strokeRect(outX - 3.5, outY - 5, 7, 10);

      // 1F. Foreground-Right Angled Partition Wall receding into the right corridor
      const fgRX = w * 0.835 + swayX * 0.35;
      const fgRTop = ceilY * 0.86;
      const fgRBot = h - (h - floorY) * 0.76;
      ctx.save();
      ctx.fillStyle = pal.wallMid;
      ctx.beginPath();
      ctx.moveTo(w, fgRTop - 16); ctx.lineTo(fgRX, fgRTop);
      ctx.lineTo(fgRX, fgRBot); ctx.lineTo(w, fgRBot + 18);
      ctx.closePath();
      ctx.fill();
      ctx.clip();
      this.drawBackroomsWallpaper(ctx, fgRX, fgRTop - 16, w, fgRBot + 18, 20, pal);
      ctx.restore();

      // Baseboard on foreground-right wall
      ctx.fillStyle = pal.baseboard;
      ctx.beginPath();
      ctx.moveTo(w, fgRBot + 7); ctx.lineTo(fgRX, fgRBot - 9);
      ctx.lineTo(fgRX, fgRBot); ctx.lineTo(w, fgRBot + 18);
      ctx.closePath();
      ctx.fill();

      // Crisp architectural corner hairlines separating solid planes
      ctx.strokeStyle = pal.trimLine;
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(fgLX, fgLTop); ctx.lineTo(fgLX, fgLBot);
      ctx.moveTo(midL1, midTop); ctx.lineTo(midL1, midBot);
      ctx.moveTo(midR0, midTop); ctx.lineTo(midR0, midBot);
      ctx.moveTo(fgRX, fgRTop); ctx.lineTo(fgRX, fgRBot);
      ctx.stroke();

      // === FX-DRIVEN BACKROOMS PHENOMENA (SUBTLE, ARCHITECTURAL) ===
      if (state.fxShimmer) {
        const a = 0.18 + depth * 0.38 + totalEnergy * 0.22;
        ctx.save();
        ctx.globalAlpha = Math.min(0.85, a);
        const grad = ctx.createLinearGradient(cx, ceilY, cx, floorY + (h - floorY) * 0.5);
        grad.addColorStop(0, pal.light ? "rgba(255, 252, 224, 0.45)" : "rgba(245, 232, 168, 0.14)");
        grad.addColorStop(1, "rgba(255, 252, 224, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(midL1, midTop); ctx.lineTo(midR0, midTop);
        ctx.lineTo(midR0 + w * 0.08, h * 0.88); ctx.lineTo(midL1 - w * 0.08, h * 0.88);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      if (state.fxSub) {
        const wellY0 = floorY + (h - floorY) * 0.10;
        const wellY1 = floorY + (h - floorY) * 0.62;
        ctx.save();
        ctx.globalAlpha = 0.30 + depth * 0.38;
        ctx.fillStyle = pal.recess;
        ctx.beginPath();
        ctx.moveTo(midL1 + 10, wellY0); ctx.lineTo(midR0 - 10, wellY0);
        ctx.lineTo(midR0 + 18, wellY1); ctx.lineTo(midL1 - 18, wellY1);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      if (state.fxReverse) {
        ctx.save();
        ctx.globalAlpha = 0.16 + depth * 0.26;
        ctx.strokeStyle = pal.accent2;
        ctx.lineWidth = 0.95;
        ctx.strokeRect(midL1 + 12, floorY + 8, (midR0 - midL1) - 24, (h - floorY) * 0.45);
        ctx.restore();
      }

      if (state.fxNebula) {
        ctx.save();
        const mistGrad = ctx.createLinearGradient(0, floorY - 36, 0, h);
        const mCol = pal.light ? "222, 208, 156" : "186, 168, 118";
        const alpha = 0.09 + depth * 0.15;
        mistGrad.addColorStop(0, `rgba(${mCol}, 0)`);
        mistGrad.addColorStop(0.55, `rgba(${mCol}, ${alpha.toFixed(3)})`);
        mistGrad.addColorStop(1, `rgba(${mCol}, ${(alpha * 0.45).toFixed(3)})`);
        ctx.fillStyle = mistGrad;
        ctx.fillRect(0, floorY - 36, w, h - (floorY - 36));
        ctx.restore();
      }

      // Grounded cast shadow on the damp carpet directly beneath the floating portal anomaly
      const shadowY = Math.min(h - 14, floorY + (h - floorY) * 0.42);
      const shadowRx = maxR * (0.80 + totalEnergy * 0.08);
      const shadowRy = Math.max(8, (h - floorY) * 0.16);
      ctx.save();
      const sGrad = ctx.createRadialGradient(cx, shadowY, 4, cx, shadowY, shadowRx);
      sGrad.addColorStop(0, pal.portalShadow);
      sGrad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = sGrad;
      ctx.beginPath();
      ctx.ellipse(cx, shadowY, shadowRx, shadowRy, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.restore();
    }

    // === 2. FLOATING SPATIAL ANOMALY / PORTAL APERTURE BEHIND THE ORBITS ===
    drawPortalAnomaly(ctx, cx, cy, maxR, pal, totalEnergy, state) {
      ctx.save();
      const portalR = maxR * (1.07 + totalEnergy * 0.035);
      const segs = 96;

      // Subtle organic rift silhouette (non-Euclidean floating aperture)
      const buildRiftPath = (scale, phaseShift) => {
        ctx.beginPath();
        for (let s = 0; s <= segs; s++) {
          const a = (s / segs) * Math.PI * 2;
          const ripple =
            0.032 * Math.sin(3 * a + this.t * 0.42 + phaseShift) +
            0.020 * Math.cos(5 * a - this.t * 0.31 + phaseShift * 1.4) +
            totalEnergy * 0.025 * Math.sin(7 * a + this.t * 2.2);
          const rr = portalR * scale * (1 + ripple);
          const px = cx + Math.cos(a) * rr * 1.04;
          const py = cy + Math.sin(a) * rr * 0.94;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      };

      // Outer atmospheric distortion halo separating the anomaly from the solid back wall
      buildRiftPath(1.06, 0.7);
      ctx.fillStyle = pal.portalVoid;
      ctx.fill();

      // Solid recessed portal aperture fill (makes the orbits sit inside a real dimensional tear)
      buildRiftPath(1.0, 0);
      ctx.fillStyle = pal.portalCore;
      ctx.fill();

      // Delicate double ink bevel rim around the anomaly
      ctx.strokeStyle = pal.trimLine;
      ctx.lineWidth = 1.25;
      ctx.stroke();

      buildRiftPath(0.96, 1.8);
      ctx.strokeStyle = state.fxNebula || state.fxReverse ? pal.accent2 : pal.accent;
      ctx.globalAlpha = 0.24 + totalEnergy * 0.22;
      ctx.lineWidth = 0.9;
      ctx.stroke();

      // Tiny spatial fracture hairlines radiating from the portal boundary into the room
      ctx.globalAlpha = 0.26 + totalEnergy * 0.20;
      ctx.strokeStyle = pal.trimLine;
      ctx.lineWidth = 0.85;
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + 0.38 + Math.sin(this.t * 0.1 + k) * 0.04;
        const r0 = portalR * 0.99;
        const r1 = portalR * (1.10 + (k % 3) * 0.035 + totalEnergy * 0.04);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r0 * 1.04, cy + Math.sin(a) * r0 * 0.94);
        ctx.lineTo(cx + Math.cos(a) * r1 * 1.04, cy + Math.sin(a) * r1 * 0.94);
        ctx.stroke();
      }

      ctx.restore();
    }

    drawShard(ctx, x, y, r, rot) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.moveTo(r * 1.45, 0);
      ctx.quadraticCurveTo(0, -r * 0.72, -r * 1.05, 0);
      ctx.quadraticCurveTo(0, r * 0.72, r * 1.45, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // === 3. PSEUDO-RANDOM MORPHING SURREAL EYE INTERIOR (8 AUDIO-REACTIVE FORMS) ===
    drawEyeInnerForm(ctx, formIdx, x, y, irisR, pal, energy, depth, alpha) {
      if (alpha <= 0.01) return;
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = alpha;

      const pulse = 1 + energy * 0.22;
      const spin = this.t * 0.35 + this.eyeSpinOffset;

      switch (formIdx) {
        case 0: {
          // 0: Engraved Solar Astrolabe Iris
          ctx.beginPath();
          ctx.arc(0, 0, irisR, 0, Math.PI * 2);
          ctx.strokeStyle = pal.accent2;
          ctx.lineWidth = 1.35;
          ctx.stroke();
          for (let k = 0; k < 14; k++) {
            const a = (k / 14) * Math.PI * 2 + spin * 0.6;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * irisR * 0.44, Math.sin(a) * irisR * 0.44);
            ctx.lineTo(Math.cos(a) * irisR * 0.96, Math.sin(a) * irisR * 0.96);
            ctx.strokeStyle = pal.accent;
            ctx.lineWidth = 0.75;
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.arc(0, 0, irisR * (0.36 + depth * 0.22 + energy * 0.16), 0, Math.PI * 2);
          ctx.fillStyle = pal.ink;
          ctx.fill();
          break;
        }
        case 1: {
          // 1: Vertical Feline / Liminal Slit Pupil
          ctx.beginPath();
          ctx.arc(0, 0, irisR * 1.02, 0, Math.PI * 2);
          ctx.strokeStyle = pal.accent;
          ctx.lineWidth = 1.25;
          ctx.stroke();
          const slitW = irisR * (0.14 + energy * 0.32 + depth * 0.12);
          const slitH = irisR * 0.94;
          ctx.beginPath();
          ctx.moveTo(0, -slitH);
          ctx.quadraticCurveTo(slitW * 1.5, 0, 0, slitH);
          ctx.quadraticCurveTo(-slitW * 1.5, 0, 0, -slitH);
          ctx.closePath();
          ctx.fillStyle = pal.ink;
          ctx.fill();
          break;
        }
        case 2: {
          // 2: Polycoria (Uncanny Double Drifting Pupils)
          ctx.beginPath();
          ctx.arc(0, 0, irisR * 1.05, 0, Math.PI * 2);
          ctx.strokeStyle = pal.accent2;
          ctx.lineWidth = 1.2;
          ctx.stroke();
          const sep = irisR * (0.34 + energy * 0.20);
          const ang = Math.sin(this.t * 0.7) * 0.42;
          const pR = irisR * (0.28 + depth * 0.12);
          for (const side of [-1, 1]) {
            const px = Math.cos(ang) * sep * side;
            const py = Math.sin(ang) * sep * side;
            ctx.beginPath();
            ctx.arc(px, py, pR * 1.25, 0, Math.PI * 2);
            ctx.strokeStyle = pal.accent;
            ctx.lineWidth = 0.85;
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(px, py, pR, 0, Math.PI * 2);
            ctx.fillStyle = pal.ink;
            ctx.fill();
          }
          break;
        }
        case 3: {
          // 3: Dreamcore Architectural Keyhole
          ctx.beginPath();
          ctx.arc(0, 0, irisR * 1.04, 0, Math.PI * 2);
          ctx.strokeStyle = pal.accent;
          ctx.lineWidth = 1.3;
          ctx.stroke();
          const khR = irisR * (0.34 + energy * 0.10);
          const khY = -irisR * 0.16;
          ctx.fillStyle = pal.ink;
          ctx.beginPath();
          ctx.arc(0, khY, khR, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(-khR * 0.52, khY + khR * 0.4);
          ctx.lineTo(khR * 0.52, khY + khR * 0.4);
          ctx.lineTo(khR * 0.92, irisR * 0.78);
          ctx.lineTo(-khR * 0.92, irisR * 0.78);
          ctx.closePath();
          ctx.fill();
          break;
        }
        case 4: {
          // 4: Hypnotic Archimedean Spiral
          ctx.rotate(spin * (1.2 + energy * 1.8));
          ctx.beginPath();
          const turns = 3.2;
          const steps = 64;
          for (let s = 0; s <= steps; s++) {
            const u = s / steps;
            const a = u * Math.PI * 2 * turns;
            const rr = u * irisR * 1.05 * pulse;
            const px = Math.cos(a) * rr;
            const py = Math.sin(a) * rr;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.strokeStyle = pal.ink;
          ctx.lineWidth = 1.55;
          ctx.stroke();
          break;
        }
        case 5: {
          // 5: Hollow Annular Eclipse
          const ringR = irisR * (0.68 + energy * 0.14);
          ctx.beginPath();
          ctx.arc(0, 0, ringR, 0, Math.PI * 2);
          ctx.strokeStyle = pal.ink;
          ctx.lineWidth = irisR * (0.28 + depth * 0.12);
          ctx.stroke();
          // Fine offset crescent inside
          ctx.beginPath();
          ctx.arc(irisR * 0.12, -irisR * 0.08, ringR * 0.56, 0, Math.PI * 2);
          ctx.strokeStyle = pal.accent;
          ctx.lineWidth = 1.1;
          ctx.stroke();
          break;
        }
        case 6: {
          // 6: Impossible Nested Diamond Reticle
          ctx.rotate(spin * 0.5);
          for (let k = 0; k < 3; k++) {
            const dR = irisR * (0.36 + k * 0.30) * pulse;
            ctx.beginPath();
            ctx.moveTo(0, -dR); ctx.lineTo(dR, 0);
            ctx.lineTo(0, dR); ctx.lineTo(-dR, 0);
            ctx.closePath();
            ctx.strokeStyle = k === 0 ? pal.ink : k === 1 ? pal.accent : pal.accent2;
            ctx.lineWidth = k === 0 ? 1.8 : 1.0;
            ctx.stroke();
            if (k === 0) {
              ctx.fillStyle = pal.ink;
              ctx.fill();
            }
          }
          break;
        }
        case 7: {
          // 7: Infinite Nested Corridor Doorways (Droste)
          const zoom = (this.t * (0.45 + energy * 0.9)) % 1;
          for (let d = 0; d < 4; d++) {
            const frac = ((d + zoom) / 4);
            const dw = irisR * 1.55 * frac;
            const dh = irisR * 1.75 * frac;
            ctx.strokeStyle = d % 2 === 0 ? pal.ink : pal.accent2;
            ctx.lineWidth = 1.15;
            ctx.strokeRect(-dw * 0.5, -dh * 0.48, dw, dh);
          }
          ctx.fillStyle = pal.ink;
          ctx.fillRect(-irisR * 0.16, -irisR * 0.20, irisR * 0.32, irisR * 0.40);
          break;
        }
      }
      ctx.restore();
    }

    // === 4. SURREAL DREAMCORE WATCHING EYE AT PORTAL CORE ===
    drawDreamcoreEye(ctx, cx, cy, r, pal, spin, totalEnergy, gazeX, gazeY, state) {
      // Smooth energy & detect audio transient
      this.smoothEnergy = this.smoothEnergy * 0.82 + totalEnergy * 0.18;
      const transient = totalEnergy - this.prevEnergy;
      this.prevEnergy = totalEnergy;

      // Subtle micro-saccade jitter on audio peaks
      if (transient > 0.12) {
        this.eyeJitterX = (this.nextRand() - 0.5) * 4.0;
        this.eyeJitterY = (this.nextRand() - 0.5) * 2.5;
        this.eyeSpinOffset += (this.nextRand() - 0.5) * 0.5;
      } else {
        this.eyeJitterX *= 0.88;
        this.eyeJitterY *= 0.88;
      }

      // Organic pseudo-random blink envelope
      let blink = 0;
      const dtBlink = this.t - this.blinkStartT;
      if (dtBlink >= 0 && dtBlink <= this.blinkDur) {
        blink = Math.sin((dtBlink / this.blinkDur) * Math.PI);
        // Surprise swap while eyelid is shut!
        if (blink > 0.88 && !this.eyeClosedSwitched) {
          this.eyeClosedSwitched = true;
          if (this.t >= this.eyeNextSwitchT - 1.5 || this.nextRand() < 0.55) {
            this.pickNextEyeForm(true);
          }
        }
      } else if (dtBlink > this.blinkDur) {
        this.eyeClosedSwitched = false;
        this.blinkStartT = this.t + 3.2 + this.nextRand() * 4.4;
        this.blinkDur = 0.20 + this.nextRand() * 0.12;
      }

      // Also allow smooth uncanny mid-gaze morph if hold timer expires or strong transient hits
      if (this.t >= this.eyeNextSwitchT || (transient > 0.22 && this.eyeMorph >= 1 && this.nextRand() < 0.38)) {
        this.pickNextEyeForm(false);
      }
      if (this.eyeMorph < 1) {
        this.eyeMorph = Math.min(1, this.eyeMorph + 0.045);
      }

      ctx.save();
      ctx.translate(cx, cy);

      // Quiet toroidal ink ribbons framing the eye inside the portal
      for (let layer = 0; layer < 2; layer++) {
        ctx.beginPath();
        const segs = 72;
        const p = layer === 0 ? 3 : 2;
        const q = layer === 0 ? 5 : 3;
        const radBase = r * (layer === 0 ? 1.04 : 0.80) * (1 + this.smoothEnergy * 0.16);
        const ph = spin * (layer === 0 ? 0.32 : -0.45) + layer * 1.2;
        for (let s = 0; s <= segs; s++) {
          const u = (s / segs) * Math.PI * 2;
          const rr = radBase * (0.74 + 0.26 * Math.cos(q * u + ph));
          const px = Math.cos(p * u + ph * 0.5) * rr;
          const py = Math.sin(p * u + ph * 0.5) * rr * 0.86;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.strokeStyle = layer === 0 ? pal.accent : pal.accent2;
        ctx.globalAlpha = 0.42 + this.smoothEnergy * 0.26;
        ctx.lineWidth = layer === 0 ? 1.2 : 0.9;
        ctx.stroke();
      }

      const eyeW = r * 0.94;
      const eyeH = r * 0.54 * (1 - blink * 0.94);

      // Almond eye sclera (matte paper fill)
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.moveTo(-eyeW, 0);
      ctx.quadraticCurveTo(0, -eyeH * 1.55, eyeW, 0);
      ctx.quadraticCurveTo(0, eyeH * 1.55, -eyeW, 0);
      ctx.closePath();
      ctx.fillStyle = pal.light ? "rgba(247,242,232,0.96)" : "rgba(18,16,14,0.96)";
      ctx.fill();
      ctx.strokeStyle = state.freeze ? pal.accent2 : state.overdub ? pal.danger : pal.accent;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Clip pseudo-random morphing interior inside sclera
      if (eyeH > 2.5) {
        ctx.save();
        ctx.clip();
        const lookX = Math.max(-eyeW * 0.28, Math.min(eyeW * 0.28, gazeX * eyeW * 0.28 + this.eyeJitterX));
        const lookY = Math.max(-eyeH * 0.28, Math.min(eyeH * 0.28, gazeY * eyeH * 0.28 + this.eyeJitterY));
        const irisR = r * (0.35 + this.smoothEnergy * 0.09);
        const depth = state.layerDepth ?? 0.48;

        if (this.eyeMorph < 1) {
          this.drawEyeInnerForm(ctx, this.eyePrevForm, lookX, lookY, irisR, pal, this.smoothEnergy, depth, 1 - this.eyeMorph);
        }
        this.drawEyeInnerForm(ctx, this.eyeForm, lookX, lookY, irisR, pal, this.smoothEnergy, depth, this.eyeMorph);
        ctx.restore();
      }

      // Quiet status label underneath eye
      ctx.fillStyle = state.freeze ? pal.accent2 : state.overdub ? pal.danger : pal.muted;
      ctx.font = "600 8.5px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.fillText(state.freeze ? "FREEZE" : state.overdub ? "OVERDUB" : `R${state.activeReel + 1}/${state.activeCount}`, 0, r * 0.90);
      ctx.restore();
    }

    draw() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = this.canvas.clientWidth || 360;
      const h = this.canvas.clientHeight || 360;
      if (this.canvas.width !== Math.floor(w * dpr) || this.canvas.height !== Math.floor(h * dpr)) {
        this.canvas.width = Math.floor(w * dpr);
        this.canvas.height = Math.floor(h * dpr);
      }

      const ctx = this.ctx;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const pal = readPalette();
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, w, h);

      const state = this.getState();
      const geom = this.getGeometry({ width: w, height: h });
      const { count, cx, cy, maxR, minR } = geom;

      let totalEnergy = 0;
      for (let i = 0; i < count; i++) {
        if (!state.reels[i]?.muted) totalEnergy += Math.min(1, (state.levels[i] || 0) * 2.8);
      }
      totalEnergy = Math.min(1, totalEnergy / Math.max(1, count));

      // 1. Classic Backrooms Level 0 Room
      this.drawLiminalRoom(ctx, w, h, cx, cy, maxR, state, pal, totalEnergy);

      // 2. Floating Portal Anomaly suspended in the center of the room
      this.drawPortalAnomaly(ctx, cx, cy, maxR, pal, totalEnergy, state);

      const activeHeads = [];
      const segs = 128;
      let gazeX = 0, gazeY = 0;

      // 3. Non-Euclidean Organic Orbits (1..8) inside the anomaly
      for (let i = 0; i < count; i++) {
        const reel = state.reels[i];
        if (!reel) continue;
        const isActive = state.activeReel === i;
        const color = pal.orbitColors[i % pal.orbitColors.length];
        const phase = state.running ? (state.phases[i] || 0) : ((this.t * 0.03 * (i + 1)) % 1);
        const level = Math.min(1, (state.levels[i] || 0) * 3.0);
        const headAngle = phase * Math.PI * 2 - Math.PI * 0.5;

        const pts = [];
        for (let s = 0; s <= segs; s++) {
          const a = (s / segs) * Math.PI * 2 - Math.PI * 0.5;
          pts.push(this.orbitPoint(i, a, geom, reel.muted ? 0 : level));
        }

        ctx.save();
        ctx.beginPath();
        pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.closePath();
        ctx.strokeStyle = pal.silkFill;
        ctx.lineWidth = count >= 6 ? 7 : isActive ? 12 : 8;
        ctx.stroke();

        ctx.strokeStyle = reel.muted ? pal.ringBase : color;
        ctx.globalAlpha = reel.muted ? 0.22 : isActive ? 0.84 : 0.42;
        ctx.lineWidth = isActive ? 1.85 : 1.05;
        ctx.stroke();

        const loopStart = reel.loopStart || 0;
        const loopEnd = reel.loopEnd ?? 1;
        if (loopStart > 0.01 || loopEnd < 0.99) {
          const s0 = Math.floor(loopStart * segs);
          const s1 = Math.max(s0 + 1, Math.floor(loopEnd * segs));
          ctx.beginPath();
          for (let s = s0; s <= s1; s++) {
            const p = pts[s % segs];
            if (s === s0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          }
          ctx.strokeStyle = color;
          ctx.globalAlpha = isActive ? 0.44 : 0.24;
          ctx.lineWidth = isActive ? 6.0 : 4.0;
          ctx.stroke();
        }

        const tailSteps = Math.max(8, Math.round(14 + level * 22));
        const dir = reel.speed < 0 ? 1 : -1;
        const headIdx = Math.floor((((phase % 1) + 1) % 1) * segs);
        ctx.lineCap = "round";
        for (let k = 0; k < tailSteps; k++) {
          const idxA = (headIdx + dir * k + segs * 4) % segs;
          const idxB = (headIdx + dir * (k + 1) + segs * 4) % segs;
          const frac = 1 - k / tailSteps;
          ctx.beginPath();
          ctx.moveTo(pts[idxA].x, pts[idxA].y);
          ctx.lineTo(pts[idxB].x, pts[idxB].y);
          ctx.strokeStyle = reel.muted ? pal.muted : color;
          ctx.globalAlpha = (reel.muted ? 0.2 : 0.88) * frac * frac;
          ctx.lineWidth = (isActive ? 5.0 : 3.0) * frac + level * 2.2 * frac;
          ctx.stroke();
        }
        ctx.restore();

        const headPt = this.orbitPoint(i, headAngle, geom, reel.muted ? 0 : level);
        const nextPt = this.orbitPoint(i, headAngle + 0.04, geom, reel.muted ? 0 : level);
        const tangent = Math.atan2(nextPt.y - headPt.y, nextPt.x - headPt.x);
        if (isActive) {
          gazeX = (headPt.x - cx) / Math.max(1, maxR);
          gazeY = (headPt.y - cy) / Math.max(1, maxR);
        }
        if (!reel.muted && (level > 0.03 || state.running)) {
          activeHeads.push({ x: headPt.x, y: headPt.y, color, level: Math.max(0.22, level) });
        }

        ctx.save();
        const headR = isActive ? 7.2 : 5.0;
        const headCol = state.overdub && isActive ? pal.danger : reel.muted ? pal.muted : color;
        ctx.fillStyle = headCol;
        this.drawShard(ctx, headPt.x, headPt.y, headR, tangent);
        ctx.fillStyle = pal.ink;
        ctx.beginPath();
        ctx.arc(headPt.x, headPt.y, headR * 0.30, 0, Math.PI * 2);
        ctx.fill();

        if ((state.dualHeadOffset || 0) > 0.005 && !reel.muted) {
          const canonAngle = ((phase + state.dualHeadOffset) % 1) * Math.PI * 2 - Math.PI * 0.5;
          const cPt = this.orbitPoint(i, canonAngle, geom, level);
          ctx.fillStyle = pal.accent2;
          ctx.globalAlpha = 0.8;
          this.drawShard(ctx, cPt.x, cPt.y, headR * 0.65, tangent + 0.3);
        }
        ctx.restore();

        if (isActive || count <= 5) {
          const topPt = this.orbitPoint(i, -Math.PI * 0.5, geom, 0);
          ctx.fillStyle = isActive ? pal.ink : pal.muted;
          ctx.font = isActive ? "600 9.5px ui-monospace, monospace" : "8.5px ui-monospace, monospace";
          ctx.textAlign = "center";
          ctx.fillText(`R${i + 1} · ${reel.lengthSec.toFixed(1)}s · ${reel.speed.toFixed(2)}×${reel.muted ? " [M]" : ""}`, topPt.x, topPt.y - 8);
        }
      }

      // 4. Crosstalk Resonance Filaments
      if (activeHeads.length >= 2) {
        const xtalk = state.crosstalk || 0;
        ctx.save();
        for (let a = 0; a < activeHeads.length; a++) {
          const b = (a + 1) % activeHeads.length;
          const hA = activeHeads[a], hB = activeHeads[b];
          const dist = Math.hypot(hA.x - hB.x, hA.y - hB.y);
          const spark = xtalk > 0.02 && dist < maxR * 0.55;
          ctx.strokeStyle = spark ? pal.accent : hA.color;
          ctx.globalAlpha = spark ? Math.min(0.82, 0.35 + xtalk * 0.52) : Math.min(0.28, (hA.level + hB.level) * 0.14);
          ctx.lineWidth = spark ? 1.6 + xtalk * 1.2 : 0.95;
          ctx.beginPath();
          ctx.moveTo(hA.x, hA.y);
          ctx.quadraticCurveTo(
            cx + Math.sin(this.t * (spark ? 6 : 1) + a) * (spark ? 36 : 24),
            cy + Math.cos(this.t * (spark ? 6 : 1) + b) * (spark ? 36 : 24),
            hB.x, hB.y
          );
          ctx.stroke();
        }
        ctx.restore();
      }

      // 5. Surreal Morphing Dreamcore Watching Eye at Core
      this.drawDreamcoreEye(ctx, cx, cy, Math.max(26, minR * 0.58), pal, state.running ? this.t : this.t * 0.25, totalEnergy, gazeX, gazeY, state);
    }

    start() {
      const tick = () => {
        this.t += 0.016;
        this.draw();
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  }

  window.SayrTapeAstrolabe = SayrTapeAstrolabe;
})();
