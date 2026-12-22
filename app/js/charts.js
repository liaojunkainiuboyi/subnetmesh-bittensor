/**
 * SubnetMesh AI — Custom HTML5 Canvas Visualizations (Zero External Chart Libraries)
 *
 * 1. drawParetoScatterChart   : Cost ($/1M tokens) vs Calibrated Latency (ms) Pareto Frontier
 *                               with TAO stake-depth bubbles and selected/quorum highlights.
 * 2. drawConsensusVisuals     : Dual-panel Consensus Signals Radar + Per-Subnet Peer Agreement Bars
 *                               showing outlier isolation threshold (55%).
 * 3. drawLiquidityEconomics   : Live Finney SubnetTAO Depth & Alpha Spot Price comparative chart.
 */
(function (global) {
  "use strict";

  function prepCanvas(canvas) {
    if (!canvas) return null;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(320, Math.floor(rect.width || canvas.width || 640));
    const h = Math.max(220, Math.floor(rect.height || canvas.height || 320));
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function drawParetoScatterChart(canvas, routePlan) {
    const prep = prepCanvas(canvas);
    if (!prep || !routePlan) return;
    const { ctx, w, h } = prep;
    const pad = { top: 34, right: 34, bottom: 48, left: 66 };
    const plotW = w - pad.left - pad.right;
    const plotH = h - pad.top - pad.bottom;

    // Background subtle gradient
    const bgGrad = ctx.createLinearGradient(0, 0, w, h);
    bgGrad.addColorStop(0, "#0A0F1F");
    bgGrad.addColorStop(1, "#060913");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Axis bounds
    const maxLat = 700;
    const minLat = 100;
    const maxCost = 1.65;
    const minCost = 0.0;

    const xOf = (ms) => pad.left + ((Math.min(maxLat, Math.max(minLat, ms)) - minLat) / (maxLat - minLat)) * plotW;
    const yOf = (usd) => pad.top + (1 - (Math.min(maxCost, Math.max(minCost, usd)) - minCost) / (maxCost - minCost)) * plotH;

    // Optimal corner glow (bottom-left = low latency, low cost)
    const optGlow = ctx.createRadialGradient(pad.left, pad.top + plotH, 10, pad.left, pad.top + plotH, plotW * 0.55);
    optGlow.addColorStop(0, "rgba(0, 240, 181, 0.14)");
    optGlow.addColorStop(1, "rgba(0, 240, 181, 0)");
    ctx.fillStyle = optGlow;
    ctx.fillRect(pad.left, pad.top, plotW, plotH);

    // Grid lines
    ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
    ctx.lineWidth = 1;
    ctx.font = "11px 'JetBrains Mono', Consolas, monospace";
    ctx.fillStyle = "#8A99B8";

    for (let ms = 100; ms <= 700; ms += 100) {
      const x = xOf(ms);
      ctx.beginPath();
      ctx.moveTo(x, pad.top);
      ctx.lineTo(x, pad.top + plotH);
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.fillText(`${ms}ms`, x, pad.top + plotH + 18);
    }

    for (let c = 0; c <= 1.6; c += 0.4) {
      const y = yOf(c);
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + plotW, y);
      ctx.stroke();
      ctx.textAlign = "right";
      ctx.fillText(`$${c.toFixed(2)}`, pad.left - 10, y + 4);
    }

    // Axes labels
    ctx.fillStyle = "#B8C4DF";
    ctx.font = "600 11px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Calibrated SLA Latency (ms) — Lower is Faster", pad.left + plotW / 2, h - 10);

    ctx.save();
    ctx.translate(16, pad.top + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText("Est. Cost ($ / 1M tokens)", 0, 0);
    ctx.restore();

    // Optimal corner label
    ctx.fillStyle = "rgba(0, 240, 181, 0.78)";
    ctx.font = "600 10px 'JetBrains Mono', Consolas, monospace";
    ctx.textAlign = "left";
    ctx.fillText("PARETO SWEET SPOT", pad.left + 8, pad.top + plotH - 10);

    // Draw Pareto Frontier dashed curve connecting healthy Pareto-optimal points
    const paretoPts = routePlan.candidates
      .filter((c) => c.is_pareto_optimal && !c.is_degraded)
      .sort((a, b) => a.calibrated_latency_ms - b.calibrated_latency_ms);

    if (paretoPts.length >= 2) {
      ctx.save();
      ctx.strokeStyle = "rgba(0, 240, 181, 0.62)";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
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

    // Plot each subnet bubble (size = live SubnetTAO stake depth)
    for (const c of routePlan.candidates) {
      const cx = xOf(c.calibrated_latency_ms);
      const cy = yOf(c.est_cost_per_1m_usd);
      const radius = 11 + Math.sqrt(c.subnet_tao / maxTao) * 14;
      const isPrimary = c.netuid === primaryId;
      const isPanel = panelIds.has(c.netuid);

      if (isPrimary) {
        // Outer pulsing electric glow ring
        ctx.beginPath();
        ctx.arc(cx, cy, radius + 9, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(139, 92, 246, 0.22)";
        ctx.fill();
        ctx.strokeStyle = "#00F0B5";
        ctx.lineWidth = 2.2;
        ctx.stroke();
      } else if (isPanel && !c.is_degraded) {
        ctx.beginPath();
        ctx.arc(cx, cy, radius + 5, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(139, 92, 246, 0.72)";
        ctx.lineWidth = 1.6;
        ctx.setLineDash([3, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = c.is_degraded ? "rgba(244, 63, 94, 0.22)" : `${c.color}38`;
      ctx.fill();
      ctx.strokeStyle = c.is_degraded ? "#F43F5E" : c.color;
      ctx.lineWidth = isPrimary ? 2.6 : 1.8;
      ctx.stroke();

      if (c.is_degraded) {
        ctx.strokeStyle = "#FB7185";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - 6, cy - 6);
        ctx.lineTo(cx + 6, cy + 6);
        ctx.moveTo(cx + 6, cy - 6);
        ctx.lineTo(cx - 6, cy + 6);
        ctx.stroke();
      } else {
        ctx.fillStyle = "#F8FAFC";
        ctx.font = "700 10px 'JetBrains Mono', Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText(c.code, cx, cy + 3.5);
      }

      // Clean callout tag positioned without clipping
      const labelText = isPrimary
        ? `★ ${c.code} ${c.name} (${c.scores.composite_score})`
        : `${c.code} ${c.name}${c.is_degraded ? " [OFF]" : ""}`;
      ctx.font = isPrimary
        ? "700 11px system-ui, -apple-system, sans-serif"
        : "500 10.5px system-ui, -apple-system, sans-serif";
      const labelW = ctx.measureText(labelText).width + 12;
      let lx = cx + radius + 8;
      if (lx + labelW > w - 10) lx = cx - radius - labelW - 8;
      let ly = cy - 11;
      if (ly < pad.top + 4) ly = cy + 6;

      drawRoundedRect(ctx, lx, ly, labelW, 20, 6);
      ctx.fillStyle = isPrimary ? "rgba(139, 92, 246, 0.30)" : "rgba(15, 23, 42, 0.85)";
      ctx.fill();
      ctx.strokeStyle = isPrimary ? "#00F0B5" : "rgba(148, 163, 184, 0.25)";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = isPrimary ? "#FFFFFF" : c.is_degraded ? "#FDA4AF" : "#CBD5E1";
      ctx.textAlign = "left";
      ctx.fillText(labelText, lx + 6, ly + 13.5);
    }

    // Legend strip in top-right
    ctx.font = "10.5px 'JetBrains Mono', Consolas, monospace";
    ctx.textAlign = "right";
    ctx.fillStyle = "#94A3B8";
    ctx.fillText("Bubble Size = Live SubnetTAO Depth  |  Dashed = Pareto Frontier", w - pad.right, 19);
  }

  function drawConsensusVisuals(canvas, verification) {
    const prep = prepCanvas(canvas);
    if (!prep || !verification) return;
    const { ctx, w, h } = prep;

    const bgGrad = ctx.createLinearGradient(0, 0, w, h);
    bgGrad.addColorStop(0, "#0A0F1F");
    bgGrad.addColorStop(1, "#060913");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    const splitX = Math.floor(w * 0.44);

    // Subtle divider
    ctx.strokeStyle = "rgba(139, 92, 246, 0.22)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(splitX, 18);
    ctx.lineTo(splitX, h - 18);
    ctx.stroke();

    // -------- LEFT PANEL: 5-Axis Consensus Signals Radar --------
    const cx = Math.floor(splitX * 0.5);
    const cy = Math.floor(h * 0.54);
    const radius = Math.min(splitX * 0.31, h * 0.33);

    const pairs = verification.consensus.pair_details || [];
    const avg = (fn) => (pairs.length ? pairs.reduce((a, b) => a + fn(b), 0) / pairs.length : 0);
    const rawMetrics = [
      { label: "Semantic", val: avg((p) => p.semantic_similarity) },
      { label: "Numeric", val: avg((p) => p.numeric_agreement) },
      { label: "Verdict", val: avg((p) => p.verdict_alignment) },
      { label: "Quorum", val: verification.consensus.quorum_agreement_pct / 100 },
      { label: "Receipt", val: 1.0 },
    ];

    ctx.fillStyle = "#E2E8F0";
    ctx.font = "700 12px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Cross-Subnet Signal Radar", cx, 22);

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
      ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Spokes & labels
    ctx.font = "600 10.5px 'JetBrains Mono', Consolas, monospace";
    for (let i = 0; i < 5; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      const px = cx + Math.cos(ang) * radius;
      const py = cy + Math.sin(ang) * radius;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(px, py);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
      ctx.stroke();

      const lx = cx + Math.cos(ang) * (radius + 22);
      const ly = cy + Math.sin(ang) * (radius + 17);
      ctx.fillStyle = "#A5B4CF";
      ctx.textAlign = "center";
      ctx.fillText(rawMetrics[i].label, lx, ly + 3);
    }

    // Filled polygon for current consensus state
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
    ctx.fillStyle = hasOutlier ? "rgba(139, 92, 246, 0.30)" : "rgba(0, 240, 181, 0.25)";
    ctx.fill();
    ctx.strokeStyle = hasOutlier ? "#8B5CF6" : "#00F0B5";
    ctx.lineWidth = 2.2;
    ctx.stroke();

    rawMetrics.forEach((m, i) => {
      const ang = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      const r = Math.max(0.08, Math.min(1, m.val)) * radius;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, 3.6, 0, Math.PI * 2);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
    });

    // -------- RIGHT PANEL: Per-Subnet Peer Agreement Bars + 55% Isolation Line --------
    const rLeft = splitX + 28;
    const rRight = w - 24;
    const barAreaW = rRight - rLeft - 92;
    const barX = rLeft + 84;

    ctx.fillStyle = "#E2E8F0";
    ctx.font = "700 12px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Per-Subnet Peer Agreement & Outlier Shield", rLeft, 22);

    const responses = verification.panel_responses || [];
    const topY = 52;
    const rowH = Math.min(54, (h - topY - 40) / Math.max(1, responses.length));

    // 55% isolation cutoff vertical dashed line
    const cutoffX = barX + 0.55 * barAreaW;
    ctx.save();
    ctx.strokeStyle = "rgba(244, 63, 94, 0.72)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(cutoffX, topY - 10);
    ctx.lineTo(cutoffX, topY + responses.length * rowH + 6);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "#FB7185";
    ctx.font = "600 10px 'JetBrains Mono', Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText("55% Outlier Cutoff", cutoffX, topY + responses.length * rowH + 22);

    responses.forEach((resp, idx) => {
      const y = topY + idx * rowH;
      const pct = Math.max(0, Math.min(100, resp.peer_agreement_pct || 0));
      const bw = (pct / 100) * barAreaW;

      // Label
      ctx.fillStyle = resp.is_outlier ? "#FDA4AF" : "#F1F5F9";
      ctx.font = "700 11.5px 'JetBrains Mono', Consolas, monospace";
      ctx.textAlign = "left";
      ctx.fillText(resp.code, rLeft, y + 15);
      ctx.fillStyle = "#8A99B8";
      ctx.font = "500 10px system-ui, sans-serif";
      ctx.fillText(resp.name, rLeft, y + 29);

      // Track
      drawRoundedRect(ctx, barX, y + 6, barAreaW, 20, 6);
      ctx.fillStyle = "rgba(30, 41, 59, 0.85)";
      ctx.fill();

      // Bar fill
      if (bw > 2) {
        drawRoundedRect(ctx, barX, y + 6, bw, 20, 6);
        const grad = ctx.createLinearGradient(barX, 0, barX + Math.max(bw, 40), 0);
        if (resp.is_outlier) {
          grad.addColorStop(0, "#E11D48");
          grad.addColorStop(1, "#FB7185");
        } else {
          grad.addColorStop(0, "#8B5CF6");
          grad.addColorStop(1, "#00F0B5");
        }
        ctx.fillStyle = grad;
        ctx.fill();
      }

      // Value text
      ctx.fillStyle = resp.is_outlier ? "#FDA4AF" : "#00F0B5";
      ctx.font = "700 11px 'JetBrains Mono', Consolas, monospace";
      ctx.textAlign = "left";
      const suffix = resp.is_outlier ? " ISOLATED" : " QUORUM";
      ctx.fillText(`${pct.toFixed(1)}%${suffix}`, barX + Math.min(bw + 8, barAreaW - 88), y + 20);
    });
  }

  function drawLiquidityEconomicsChart(canvas, catalog) {
    const prep = prepCanvas(canvas);
    if (!prep || !catalog) return;
    const { ctx, w, h } = prep;

    const bgGrad = ctx.createLinearGradient(0, 0, w, h);
    bgGrad.addColorStop(0, "#0A0F1F");
    bgGrad.addColorStop(1, "#060913");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    const subnets = catalog.subnets || [];
    const pad = { top: 34, right: 32, bottom: 42, left: 72 };
    const plotW = w - pad.left - pad.right;
    const plotH = h - pad.top - pad.bottom;

    const maxTao = Math.max(...subnets.map((s) => s.onchain.subnet_tao), 1) * 1.15;
    const maxSpot = Math.max(...subnets.map((s) => s.onchain.alpha_spot_price_tao), 0.01) * 1.18;

    // Horizontal grid
    ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
    ctx.lineWidth = 1;
    ctx.font = "10.5px 'JetBrains Mono', Consolas, monospace";
    for (let i = 0; i <= 4; i++) {
      const y = pad.top + (plotH * i) / 4;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + plotW, y);
      ctx.stroke();

      const taoTick = maxTao * (1 - i / 4);
      ctx.fillStyle = "#8A99B8";
      ctx.textAlign = "right";
      ctx.fillText(`${Math.round(taoTick / 1000)}k TAO`, pad.left - 8, y + 4);
    }

    const slotW = plotW / Math.max(1, subnets.length);
    const barW = Math.min(54, slotW * 0.44);

    // Draw TAO bars and Alpha spot overlay line
    const linePts = [];
    subnets.forEach((s, idx) => {
      const cx = pad.left + slotW * idx + slotW / 2;
      const barH = (s.onchain.subnet_tao / maxTao) * plotH;
      const bx = cx - barW / 2;
      const by = pad.top + plotH - barH;

      drawRoundedRect(ctx, bx, by, barW, barH, 6);
      const g = ctx.createLinearGradient(0, by, 0, pad.top + plotH);
      g.addColorStop(0, s.color);
      g.addColorStop(1, "rgba(15, 23, 42, 0.45)");
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Top bar label
      ctx.fillStyle = "#F8FAFC";
      ctx.font = "700 10.5px 'JetBrains Mono', Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(`${(s.onchain.subnet_tao / 1000).toFixed(1)}k τ`, cx, by - 7);

      // X-axis label
      ctx.fillStyle = "#CBD5E1";
      ctx.font = "700 11px 'JetBrains Mono', Consolas, monospace";
      ctx.fillText(s.code, cx, pad.top + plotH + 17);
      ctx.fillStyle = "#8A99B8";
      ctx.font = "500 10px system-ui, sans-serif";
      ctx.fillText(s.name, cx, pad.top + plotH + 31);

      const spotY = pad.top + plotH - (s.onchain.alpha_spot_price_tao / maxSpot) * plotH;
      linePts.push({ x: cx, y: spotY, spot: s.onchain.alpha_spot_price_tao });
    });

    // Alpha spot price trend overlay
    if (linePts.length > 1) {
      ctx.beginPath();
      linePts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.strokeStyle = "#00F0B5";
      ctx.lineWidth = 2;
      ctx.stroke();

      linePts.forEach((p) => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = "#05070E";
        ctx.fill();
        ctx.strokeStyle = "#00F0B5";
        ctx.lineWidth = 2;
        ctx.stroke();
      });
    }

    ctx.fillStyle = "#94A3B8";
    ctx.font = "600 10.5px 'JetBrains Mono', Consolas, monospace";
    ctx.textAlign = "left";
    ctx.fillText("Bars: Live SubnetTAO Reserve (τ)   |   Mint Line: Live Alpha Spot Price (TAO/α)", pad.left, 18);
  }

  global.SubnetMeshCharts = {
    drawParetoScatterChart,
    drawConsensusVisuals,
    drawLiquidityEconomicsChart,
  };
})(typeof window !== "undefined" ? window : globalThis);
