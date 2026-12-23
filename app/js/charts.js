/**
 * SubnetMesh AI — Architectural HTML5 Canvas Charts (Matte Flat Precision)
 * Zero external chart libraries, zero gradients, zero neon glows.
 *
 * 1. drawParetoScatterChart   : Cost ($/1M tokens) vs Calibrated Latency (ms) Pareto Frontier
 *                               with TAO stake-depth markers and smart non-overlapping callouts.
 * 2. drawConsensusVisuals     : 5-Axis Consensus Signals Radar + Per-Subnet Peer Agreement Bars
 *                               with explicit 55% outlier quarantine cutoff.
 * 3. drawLiquidityEconomics   : Live Finney SubnetTAO Reserve bars & Alpha Spot Price polyline.
 */
(function (global) {
  "use strict";

  const PALETTE = {
    bg: "#FAFBFD",
    grid: "#E2E5EB",
    axis: "#CBD5E1",
    ink: "#0F172A",
    secondary: "#334155",
    muted: "#64748B",
    accent: "#0F766E",
    accentSoft: "rgba(15, 118, 110, 0.14)",
    danger: "#B91C1C",
    dangerSoft: "rgba(185, 28, 28, 0.14)",
    warn: "#B45309",
    warnSoft: "rgba(180, 83, 9, 0.15)",
    white: "#FFFFFF",
    track: "#E5E9F0",
  };

  function prepCanvas(canvas) {
    if (!canvas) return null;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(320, Math.floor(rect.width || canvas.width || 640));
    const h = Math.max(210, Math.floor(rect.height || canvas.height || 300));
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }

  function fillSharpRect(ctx, x, y, w, h, r) {
    const rad = Math.min(2, r || 0, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function hexToRgba(hex, alpha) {
    const clean = String(hex || "#0F766E").replace("#", "");
    const n = parseInt(clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean, 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function drawParetoScatterChart(canvas, routePlan) {
    const prep = prepCanvas(canvas);
    if (!prep || !routePlan) return;
    const { ctx, w, h } = prep;
    const pad = { top: 32, right: 26, bottom: 44, left: 62 };
    const plotW = w - pad.left - pad.right;
    const plotH = h - pad.top - pad.bottom;

    // Flat architectural background
    ctx.fillStyle = PALETTE.bg;
    ctx.fillRect(0, 0, w, h);

    const maxLat = 700;
    const minLat = 100;
    const maxCost = 1.65;
    const minCost = 0.0;

    const xOf = (ms) => pad.left + ((Math.min(maxLat, Math.max(minLat, ms)) - minLat) / (maxLat - minLat)) * plotW;
    const yOf = (usd) => pad.top + (1 - (Math.min(maxCost, Math.max(minCost, usd)) - minCost) / (maxCost - minCost)) * plotH;

    // Flat optimal Pareto quadrant indicator (bottom-left low latency, low cost)
    const optW = xOf(340) - pad.left;
    const optH = pad.top + plotH - yOf(0.75);
    ctx.fillStyle = "rgba(15, 118, 110, 0.05)";
    ctx.fillRect(pad.left, yOf(0.75), optW, optH);

    // Architectural gridlines
    ctx.strokeStyle = PALETTE.grid;
    ctx.lineWidth = 1;
    ctx.font = "10.5px 'JetBrains Mono', Consolas, monospace";
    ctx.fillStyle = PALETTE.muted;

    for (let ms = 100; ms <= 700; ms += 100) {
      const x = Math.round(xOf(ms)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(x, pad.top);
      ctx.lineTo(x, pad.top + plotH);
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.fillText(`${ms}ms`, x, pad.top + plotH + 17);
    }

    for (let c = 0; c <= 1.601; c += 0.4) {
      const y = Math.round(yOf(c)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + plotW, y);
      ctx.stroke();
      ctx.textAlign = "right";
      ctx.fillText(`$${c.toFixed(2)}`, pad.left - 8, y + 3.5);
    }

    // Crisp axis frame
    ctx.strokeStyle = PALETTE.axis;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad.left, pad.top);
    ctx.lineTo(pad.left, pad.top + plotH);
    ctx.lineTo(pad.left + plotW, pad.top + plotH);
    ctx.stroke();

    // Axis titles
    ctx.fillStyle = PALETTE.secondary;
    ctx.font = "600 10.5px 'Inter', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Calibrated SLA Latency (ms) — Lower is Faster", pad.left + plotW / 2, h - 10);

    ctx.save();
    ctx.translate(15, pad.top + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText("Est. Cost ($ / 1M tokens)", 0, 0);
    ctx.restore();

    // Optimal corner tag (concise so it stays cleanly left of SN-64 marker)
    ctx.fillStyle = PALETTE.accent;
    ctx.font = "700 9px 'JetBrains Mono', Consolas, monospace";
    ctx.textAlign = "left";
    ctx.fillText("OPTIMAL ZONE", pad.left + 6, pad.top + plotH - 7);

    // Pareto frontier dashed curve
    const paretoPts = routePlan.candidates
      .filter((c) => c.is_pareto_optimal && !c.is_degraded)
      .sort((a, b) => a.calibrated_latency_ms - b.calibrated_latency_ms);

    if (paretoPts.length >= 2) {
      ctx.save();
      ctx.strokeStyle = PALETTE.accent;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      paretoPts.forEach((pt, idx) => {
        const px = xOf(pt.calibrated_latency_ms);
        const py = yOf(pt.est_cost_per_1m_usd);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.restore();
    }

    const primaryId = routePlan.primary_subnet.netuid;
    const panelIds = new Set(routePlan.consensus_panel.map((p) => p.netuid));
    const maxTao = Math.max(...routePlan.candidates.map((c) => c.subnet_tao), 1);

    // Track placed label rects to avoid overlap
    const placedLabels = [];

    for (const c of routePlan.candidates) {
      const cx = xOf(c.calibrated_latency_ms);
      const cy = yOf(c.est_cost_per_1m_usd);
      const radius = 10 + Math.sqrt(c.subnet_tao / maxTao) * 12;
      const isPrimary = c.netuid === primaryId;
      const isPanel = panelIds.has(c.netuid);

      // Crisp selection crosshair / ring (flat, zero glow)
      if (isPrimary) {
        ctx.beginPath();
        ctx.arc(cx, cy, radius + 5, 0, Math.PI * 2);
        ctx.strokeStyle = PALETTE.accent;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      } else if (isPanel && !c.is_degraded) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, radius + 4, 0, Math.PI * 2);
        ctx.strokeStyle = PALETTE.secondary;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 3]);
        ctx.stroke();
        ctx.restore();
      }

      // Main marker circle
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = c.is_degraded ? PALETTE.dangerSoft : hexToRgba(c.color, 0.16);
      ctx.fill();
      ctx.strokeStyle = c.is_degraded ? PALETTE.danger : c.color;
      ctx.lineWidth = isPrimary ? 2.2 : 1.6;
      ctx.stroke();

      if (c.is_degraded) {
        ctx.strokeStyle = PALETTE.danger;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(cx - 5, cy - 5);
        ctx.lineTo(cx + 5, cy + 5);
        ctx.moveTo(cx + 5, cy - 5);
        ctx.lineTo(cx - 5, cy + 5);
        ctx.stroke();
      } else {
        ctx.fillStyle = PALETTE.ink;
        ctx.font = "700 9.5px 'JetBrains Mono', Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText(c.code.replace("SN-", ""), cx, cy + 3.2);
      }

      // Callout box with deterministic collision avoidance
      const labelText = isPrimary
        ? `PRIMARY ${c.code} ${c.name} (${c.scores.composite_score.toFixed(1)})`
        : `${c.code} ${c.name}${c.is_degraded ? " [OFF]" : ""}`;
      ctx.font = isPrimary
        ? "700 10.5px 'JetBrains Mono', Consolas, monospace"
        : "600 10px 'JetBrains Mono', Consolas, monospace";
      const labelW = Math.ceil(ctx.measureText(labelText).width) + 12;
      const labelH = 19;

      let lx = cx + radius + 8;
      if (lx + labelW > w - 10) lx = cx - radius - labelW - 8;
      lx = Math.max(pad.left + 4, lx);
      let ly = Math.round(cy - labelH / 2);
      ly = Math.max(pad.top + 4, Math.min(pad.top + plotH - labelH - 4, ly));

      for (let attempt = 0; attempt < 4; attempt++) {
        const collides = placedLabels.some(
          (r) => lx < r.x + r.w + 4 && lx + labelW + 4 > r.x && ly < r.y + r.h + 3 && ly + labelH + 3 > r.y
        );
        if (!collides) break;
        ly = ly + labelH + 4 <= pad.top + plotH - 4 ? ly + labelH + 4 : Math.max(pad.top + 4, ly - labelH - 4);
      }
      placedLabels.push({ x: lx, y: ly, w: labelW, h: labelH });

      fillSharpRect(ctx, lx, ly, labelW, labelH, 2);
      ctx.fillStyle = isPrimary ? PALETTE.accent : PALETTE.white;
      ctx.fill();
      ctx.strokeStyle = isPrimary ? PALETTE.accent : c.is_degraded ? PALETTE.danger : PALETTE.axis;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = isPrimary ? PALETTE.white : c.is_degraded ? PALETTE.danger : PALETTE.ink;
      ctx.textAlign = "left";
      ctx.fillText(labelText, lx + 6, ly + 13);
    }

    // Legend strip in top-right
    ctx.font = "600 10px 'JetBrains Mono', Consolas, monospace";
    ctx.textAlign = "right";
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText("Marker Size = Live SubnetTAO Depth  |  Dashed = Pareto Frontier", w - pad.right, 18);
  }

  function drawConsensusVisuals(canvas, verification) {
    const prep = prepCanvas(canvas);
    if (!prep || !verification) return;
    const { ctx, w, h } = prep;

    ctx.fillStyle = PALETTE.bg;
    ctx.fillRect(0, 0, w, h);

    const splitX = Math.floor(w * 0.42);

    // Hairline divider
    ctx.strokeStyle = PALETTE.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(splitX + 0.5, 14);
    ctx.lineTo(splitX + 0.5, h - 14);
    ctx.stroke();

    // -------- LEFT PANEL: 5-Axis Consensus Signals Radar --------
    const cx = Math.floor(splitX * 0.5);
    const cy = Math.floor(h * 0.55);
    const radius = Math.min(splitX * 0.29, h * 0.31);

    const pairs = verification.consensus.pair_details || [];
    const avg = (fn) => (pairs.length ? pairs.reduce((a, b) => a + fn(b), 0) / pairs.length : 0);
    const rawMetrics = [
      { label: "Semantic", val: avg((p) => p.semantic_similarity) },
      { label: "Numeric", val: avg((p) => p.numeric_agreement) },
      { label: "Verdict", val: avg((p) => p.verdict_alignment) },
      { label: "Quorum", val: verification.consensus.quorum_agreement_pct / 100 },
      { label: "Receipt", val: 1.0 },
    ];

    ctx.fillStyle = PALETTE.ink;
    ctx.font = "700 11px 'Inter', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Cross-Subnet Signal Radar", cx, 20);

    // Concentric pentagons
    for (let ring = 1; ring <= 4; ring++) {
      const r = (radius * ring) / 4;
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const ang = -Math.PI / 2 + (i * Math.PI * 2) / 5;
        const px = cx + Math.cos(ang) * r;
        const py = cy + Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.strokeStyle = PALETTE.grid;
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Spokes & labels
    ctx.font = "600 9.5px 'JetBrains Mono', Consolas, monospace";
    for (let i = 0; i < 5; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      const px = cx + Math.cos(ang) * radius;
      const py = cy + Math.sin(ang) * radius;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(px, py);
      ctx.strokeStyle = PALETTE.grid;
      ctx.stroke();

      const lx = cx + Math.cos(ang) * (radius + 20);
      const ly = cy + Math.sin(ang) * (radius + 15);
      ctx.fillStyle = PALETTE.muted;
      ctx.textAlign = "center";
      ctx.fillText(rawMetrics[i].label, lx, ly + 3);
    }

    // Flat polygon for consensus profile
    const hasOutlier = verification.consensus.flagged_outliers.length > 0;
    ctx.beginPath();
    rawMetrics.forEach((m, i) => {
      const ang = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      const r = Math.max(0.08, Math.min(1, m.val)) * radius;
      const px = cx + Math.cos(ang) * r;
      const py = cy + Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = hasOutlier ? PALETTE.warnSoft : PALETTE.accentSoft;
    ctx.fill();
    ctx.strokeStyle = hasOutlier ? PALETTE.warn : PALETTE.accent;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    rawMetrics.forEach((m, i) => {
      const ang = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      const r = Math.max(0.08, Math.min(1, m.val)) * radius;
      ctx.fillStyle = hasOutlier ? PALETTE.warn : PALETTE.accent;
      ctx.fillRect(cx + Math.cos(ang) * r - 2.5, cy + Math.sin(ang) * r - 2.5, 5, 5);
    });

    // -------- RIGHT PANEL: Per-Subnet Peer Agreement Bars + 55% Isolation Line --------
    const rLeft = splitX + 20;
    const rRight = w - 18;
    const labelColW = 78;
    const barX = rLeft + labelColW;
    const barAreaW = Math.max(120, rRight - barX - 96);

    ctx.fillStyle = PALETTE.ink;
    ctx.font = "700 11px 'Inter', system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Per-Subnet Peer Agreement & 55% Quarantine Line", rLeft, 20);

    const responses = verification.panel_responses || [];
    const topY = 46;
    const rowH = Math.min(50, (h - topY - 34) / Math.max(1, responses.length));

    // 55% isolation cutoff vertical dashed line
    const cutoffX = Math.round(barX + 0.55 * barAreaW) + 0.5;
    ctx.save();
    ctx.strokeStyle = PALETTE.danger;
    ctx.lineWidth = 1.3;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(cutoffX, topY - 8);
    ctx.lineTo(cutoffX, topY + responses.length * rowH + 4);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = PALETTE.danger;
    ctx.font = "600 9.5px 'JetBrains Mono', Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText("55% Cutoff", cutoffX, topY + responses.length * rowH + 18);

    responses.forEach((resp, idx) => {
      const y = topY + idx * rowH;
      const pct = Math.max(0, Math.min(100, resp.peer_agreement_pct || 0));
      const bw = (pct / 100) * barAreaW;

      ctx.fillStyle = resp.is_outlier ? PALETTE.danger : PALETTE.ink;
      ctx.font = "700 11px 'JetBrains Mono', Consolas, monospace";
      ctx.textAlign = "left";
      ctx.fillText(resp.code, rLeft, y + 14);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = "500 9.5px 'Inter', system-ui, sans-serif";
      ctx.fillText(resp.name, rLeft, y + 27);

      // Flat track
      fillSharpRect(ctx, barX, y + 6, barAreaW, 18, 2);
      ctx.fillStyle = PALETTE.track;
      ctx.fill();

      // Flat solid fill (zero gradient)
      if (bw > 2) {
        fillSharpRect(ctx, barX, y + 6, bw, 18, 2);
        ctx.fillStyle = resp.is_outlier ? PALETTE.danger : PALETTE.accent;
        ctx.fill();
      }

      // Right-side numeric value
      ctx.fillStyle = resp.is_outlier ? PALETTE.danger : PALETTE.ink;
      ctx.font = "700 10.5px 'JetBrains Mono', Consolas, monospace";
      ctx.textAlign = "left";
      const suffix = resp.is_outlier ? " ISOLATED" : " QUORUM";
      ctx.fillText(`${pct.toFixed(1)}%${suffix}`, barX + barAreaW + 8, y + 19);
    });
  }

  function drawLiquidityEconomicsChart(canvas, catalog) {
    const prep = prepCanvas(canvas);
    if (!prep || !catalog) return;
    const { ctx, w, h } = prep;

    ctx.fillStyle = PALETTE.bg;
    ctx.fillRect(0, 0, w, h);

    const subnets = catalog.subnets || [];
    const pad = { top: 32, right: 74, bottom: 42, left: 68 };
    const plotW = w - pad.left - pad.right;
    const plotH = h - pad.top - pad.bottom;

    const maxTao = Math.max(...subnets.map((s) => s.onchain.subnet_tao), 1) * 1.18;
    const maxSpot = Math.max(...subnets.map((s) => s.onchain.alpha_spot_price_tao), 0.01) * 1.24;

    // Horizontal gridlines & dual-axis ticks
    ctx.strokeStyle = PALETTE.grid;
    ctx.lineWidth = 1;
    ctx.font = "10px 'JetBrains Mono', Consolas, monospace";

    for (let i = 0; i <= 4; i++) {
      const y = Math.round(pad.top + (plotH * i) / 4) + 0.5;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + plotW, y);
      ctx.stroke();

      const taoTick = maxTao * (1 - i / 4);
      ctx.fillStyle = PALETTE.muted;
      ctx.textAlign = "right";
      ctx.fillText(`${Math.round(taoTick / 1000)}k τ`, pad.left - 8, y + 3.5);

      const spotTick = maxSpot * (1 - i / 4);
      ctx.fillStyle = PALETTE.accent;
      ctx.textAlign = "left";
      ctx.fillText(`${spotTick.toFixed(3)} τ/α`, pad.left + plotW + 8, y + 3.5);
    }

    // Crisp baseline
    ctx.strokeStyle = PALETTE.axis;
    ctx.beginPath();
    ctx.moveTo(pad.left, pad.top + plotH + 0.5);
    ctx.lineTo(pad.left + plotW, pad.top + plotH + 0.5);
    ctx.stroke();

    const slotW = plotW / Math.max(1, subnets.length);
    const barW = Math.min(56, slotW * 0.36);

    const linePts = [];
    subnets.forEach((s, idx) => {
      const cx = pad.left + slotW * idx + slotW / 2;
      const barH = (s.onchain.subnet_tao / maxTao) * plotH;
      const bx = Math.round(cx - barW / 2);
      const by = Math.round(pad.top + plotH - barH);

      fillSharpRect(ctx, bx, by, barW, barH, 2);
      ctx.fillStyle = hexToRgba(s.color, 0.22);
      ctx.fill();
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Solid 3px architectural top cap
      ctx.fillStyle = s.color;
      ctx.fillRect(bx, by, barW, Math.min(3, barH));

      const spotY = pad.top + plotH - (s.onchain.alpha_spot_price_tao / maxSpot) * plotH;

      // Top bar label — avoid colliding with the Alpha spot polyline marker
      ctx.font = "700 10.5px 'JetBrains Mono', Consolas, monospace";
      ctx.textAlign = "center";
      const taoText = `${(s.onchain.subnet_tao / 1000).toFixed(1)}k τ`;
      const spotAboveOrNearTop = spotY <= by + 4 && Math.abs(spotY - (by - 8)) < 20;
      const spotInsideTop = spotY > by + 4 && spotY < by + 26;
      ctx.fillStyle = PALETTE.ink;
      if (spotInsideTop) {
        // Marker sits just inside the top of the bar -> place label cleanly above the bar
        ctx.fillText(taoText, cx, by - 8);
      } else if (spotAboveOrNearTop && barH >= 28) {
        // Marker sits above the bar top -> place label cleanly inside the upper bar
        ctx.fillText(taoText, cx, by + 18);
      } else if (spotAboveOrNearTop) {
        ctx.fillText(taoText, cx, Math.min(by, spotY) - 10);
      } else {
        ctx.fillText(taoText, cx, by - 8);
      }

      // X-axis label
      ctx.fillStyle = PALETTE.ink;
      ctx.font = "700 10.5px 'JetBrains Mono', Consolas, monospace";
      ctx.fillText(s.code, cx, pad.top + plotH + 17);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = "500 10px 'Inter', system-ui, sans-serif";
      ctx.fillText(s.name, cx, pad.top + plotH + 31);

      linePts.push({ x: cx, y: spotY, spot: s.onchain.alpha_spot_price_tao });
    });

    // Alpha spot price trend polyline
    if (linePts.length > 1) {
      ctx.beginPath();
      linePts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.strokeStyle = PALETTE.accent;
      ctx.lineWidth = 2;
      ctx.stroke();

      linePts.forEach((p) => {
        ctx.fillStyle = PALETTE.white;
        ctx.fillRect(p.x - 4, p.y - 4, 8, 8);
        ctx.strokeStyle = PALETTE.accent;
        ctx.lineWidth = 1.8;
        ctx.strokeRect(p.x - 4, p.y - 4, 8, 8);
      });
    }

    ctx.fillStyle = PALETTE.muted;
    ctx.font = "600 10px 'JetBrains Mono', Consolas, monospace";
    ctx.textAlign = "left";
    ctx.fillText("Bars: Live SubnetTAO Reserve (τ)   |   Teal Line: Live Alpha Spot Price (TAO/α)", pad.left, 18);
  }

  global.SubnetMeshCharts = {
    drawParetoScatterChart,
    drawConsensusVisuals,
    drawLiquidityEconomicsChart,
  };
})(typeof window !== "undefined" ? window : globalThis);
