/**
 * SubnetMesh AI — Core Frontend Router, Multi-Subnet Consensus Engine,
 * Verifiable SHA-256 Receipt Generator & 4-Tab Interactive Controller.
 *
 * Parity with Python backend (core/router_engine.py + core/consensus_verifier.py).
 * Zero external CDN dependencies. BYOK API keys stay strictly in volatile RAM.
 */
(function (global) {
  "use strict";

  const RECEIPT_DOMAIN_PREFIX = "SUBNETMESH_RECEIPT_V1:";

  const CENTRALIZED_BASELINES = {
    "gpt-4o": { label: "Centralized Frontier API (GPT-4o blended)", cost_per_1m_usd: 7.5, latency_ms: 540 },
    "claude-sonnet": { label: "Centralized Frontier API (Claude Sonnet blended)", cost_per_1m_usd: 9.0, latency_ms: 610 },
    "reasoning-tier": { label: "Centralized Reasoning API (o3/Opus tier)", cost_per_1m_usd: 15.0, latency_ms: 1450 },
  };

  const TASK_PRESETS = {
    audit: {
      label: "DeFi Smart Contract Audit",
      task: "DeFi Smart Contract Audit: inspect withdraw() for cross-function reentrancy, unchecked 3600s oracle staleness, and slippage bounds before mainnet deploy.",
      recommended_mode: "consensus",
    },
    medical: {
      label: "Multimodal Medical Image Triage",
      task: "Multimodal Medical Image Triage: evaluate chest x-ray radiograph for right lower-lobe consolidation, pleural blunting, and clinician escalation urgency.",
      recommended_mode: "balanced",
    },
    macro: {
      label: "Real-Time Macro Market Signal",
      task: "Real-Time Macro Market Signal: quantify BTC/TAO volatility regime, 1-day portfolio VaR, funding skew, and optimal leverage/TWAP rebalance risk guardrails.",
      recommended_mode: "balanced",
    },
    batch: {
      label: "Low-Cost Batch Summarization",
      task: "Low-Cost Batch Summarization: extract schema-validated fields and flag duplicate line items across 50,000 enterprise invoices at minimal serverless GPU cost.",
      recommended_mode: "cost",
    },
    agent: {
      label: "Real-Time Coding Agent",
      task: "Low-latency real-time streaming coding assistant copilot for Bittensor multi-subnet RAG and agent tool orchestration.",
      recommended_mode: "balanced",
    },
  };

  const TASK_PROFILES = {
    security_audit: {
      label: "Smart Contract / Security Audit & Deep Reasoning",
      keywords: [
        "audit", "solidity", "reentrancy", "defi", "smart contract", "vulnerability",
        "exploit", "invariant", "formal", "proof", "theorem", "compliance", "legal", "security",
      ],
      affinities: { 1: 99, 4: 80, 64: 66, 8: 52, 19: 42 },
      recommended_baseline: "reasoning-tier",
    },
    vision_multimodal: {
      label: "Multimodal Vision / Medical & Document Triage",
      keywords: [
        "image", "vision", "xray", "x-ray", "mri", "radiology", "medical", "triage",
        "scan", "photo", "screenshot", "ocr", "chart", "multimodal", "diagram", "visual",
      ],
      affinities: { 19: 99, 64: 64, 4: 62, 1: 60, 8: 35 },
      recommended_baseline: "claude-sonnet",
    },
    quant_signals: {
      label: "Real-Time Macro & Quantitative Market Signals",
      keywords: [
        "market", "macro", "quant", "signal", "trading", "btc", "tao", "eth", "volatility",
        "yield", "portfolio", "alpha", "hedge", "liquidity", "price", "forecast", "var", "risk",
      ],
      affinities: { 8: 99, 1: 76, 4: 68, 64: 62, 19: 38 },
      recommended_baseline: "claude-sonnet",
    },
    batch_serverless: {
      label: "High-Volume Batch Summarization & Extraction",
      keywords: [
        "batch", "summarize", "summarization", "bulk", "cheap", "low-cost", "low cost",
        "extract", "classify", "pipeline", "throughput", "100k", "million", "embeddings", "serverless",
      ],
      affinities: { 64: 99, 4: 86, 19: 70, 1: 70, 8: 50 },
      recommended_baseline: "gpt-4o",
    },
    fast_llm: {
      label: "Low-Latency Interactive LLM & Agent Execution",
      keywords: [
        "chat", "fast", "realtime", "real-time", "agent", "assistant", "code", "api",
        "streaming", "rag", "copilot", "low latency", "qa",
      ],
      affinities: { 4: 99, 64: 84, 1: 82, 19: 62, 8: 55 },
      recommended_baseline: "gpt-4o",
    },
  };

  const STOPWORDS = new Set([
    "the", "and", "for", "with", "that", "this", "from", "into", "over", "under",
    "have", "has", "are", "was", "were", "will", "should", "could", "would", "can",
    "its", "their", "our", "your", "than", "then", "also", "using", "across", "based",
  ]);
  const POS_TERMS = ["safe", "pass", "verified", "approved", "low-risk", "low risk", "bullish", "healthy", "normal", "benign"];
  const NEG_TERMS = ["critical", "vulnerable", "reentrancy", "fail", "reject", "high-risk", "high risk", "bearish", "urgent", "escalate", "compromised", "anomaly", "blocked", "exploit"];

  // -------------------------------------------------------------------------
  // Pure-JS SHA-256 (works identically under HTTPS AND local file:// preview!)
  // -------------------------------------------------------------------------
  const SHA256_K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];

  function sha256HexSync(str) {
    const bytes = new TextEncoder().encode(str);
    const bitLen = bytes.length * 8;
    const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
    const buf = new Uint8Array(paddedLen);
    buf.set(bytes);
    buf[bytes.length] = 0x80;
    const view = new DataView(buf.buffer);
    view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
    view.setUint32(paddedLen - 4, bitLen >>> 0, false);

    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Uint32Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));

    for (let off = 0; off < paddedLen; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }
    return [h0, h1, h2, h3, h4, h5, h6, h7].map((v) => v.toString(16).padStart(8, "0")).join("");
  }

  function canonicalJson(obj) {
    if (obj === null || typeof obj !== "object") return JSON.stringify(obj);
    if (Array.isArray(obj)) return "[" + obj.map(canonicalJson).join(",") + "]";
    const keys = Object.keys(obj).sort();
    return "{" + keys.map((k) => JSON.stringify(k) + ":" + canonicalJson(obj[k])).join(",") + "}";
  }

  // -------------------------------------------------------------------------
  // Router Engine (Exact Mirror of core/router_engine.py)
  // -------------------------------------------------------------------------
  function classifyTask(task) {
    const lowered = (task || "").toLowerCase().trim();
    let bestDomain = "fast_llm";
    let bestHits = [];
    let bestScore = -1;
    for (const [domainKey, spec] of Object.entries(TASK_PROFILES)) {
      const hits = spec.keywords.filter((kw) => lowered.includes(kw));
      const score = hits.reduce((acc, kw) => acc + (kw.includes(" ") ? 2 : 1), 0);
      if (score > bestScore) {
        bestScore = score;
        bestDomain = domainKey;
        bestHits = hits;
      }
    }
    if (bestScore <= 0) {
      bestDomain = "fast_llm";
      bestHits = [];
    }
    const spec = TASK_PROFILES[bestDomain];
    return {
      domain: bestDomain,
      label: spec.label,
      matched_signals: bestHits,
      affinities: { ...spec.affinities },
      recommended_baseline: spec.recommended_baseline,
    };
  }

  function modeWeights(mode) {
    if (mode === "cost") {
      return { capability_fit: 0.20, cost_efficiency: 0.56, latency_score: 0.10, quality_score: 0.07, economic_depth: 0.07 };
    }
    if (mode === "consensus") {
      return { capability_fit: 0.44, cost_efficiency: 0.04, latency_score: 0.06, quality_score: 0.30, economic_depth: 0.16 };
    }
    return { capability_fit: 0.50, cost_efficiency: 0.18, latency_score: 0.12, quality_score: 0.12, economic_depth: 0.08 };
  }

  function routeTask(task, catalog, mode, degradedSet, tokenBudget = 4000) {
    const classification = classifyTask(task);
    const weights = modeWeights(mode);
    const subnets = catalog.subnets;
    const costs = subnets.map((s) => s.routing_metrics.est_cost_per_1m_usd);
    const lats = subnets.map((s) => s.routing_metrics.calibrated_latency_ms);
    const minCost = Math.min(...costs), maxCost = Math.max(...costs);
    const minLat = Math.min(...lats), maxLat = Math.max(...lats);

    const candidates = subnets.map((s) => {
      const sn = s.netuid;
      const rm = s.routing_metrics;
      const oc = s.onchain;
      const fit = Number(classification.affinities[sn] || 65);
      const quality = Number(s.quality_tier);
      const depth = Number(rm.economic_depth_score);
      const cost = Number(rm.est_cost_per_1m_usd);
      const latency = Number(rm.calibrated_latency_ms);
      const isDegraded = degradedSet.has(sn) || oc.subnetwork_n <= 0;

      const rawCostScore = maxCost === minCost ? 100 : 100 * (1 - (cost - minCost) / (maxCost - minCost));
      const costScore = Number((25 + 0.75 * rawCostScore).toFixed(2));
      const rawLatScore = maxLat === minLat ? 100 : 100 * (1 - (latency - minLat) / (maxLat - minLat));
      const latScore = Number((25 + 0.75 * rawLatScore).toFixed(2));
      const effQuality = Number((0.6 * fit + 0.4 * quality).toFixed(2));

      const rawComp =
        weights.capability_fit * fit +
        weights.cost_efficiency * costScore +
        weights.latency_score * latScore +
        weights.quality_score * quality +
        weights.economic_depth * depth;
      const comp = Number((rawComp * (isDegraded ? 0.15 : 1.0)).toFixed(2));

      return {
        netuid: sn,
        code: s.code,
        name: s.name,
        category: s.category,
        color: s.color,
        is_degraded: isDegraded,
        status: isDegraded ? "DEGRADED_CIRCUIT_OPEN" : "HEALTHY_ACTIVE",
        est_cost_per_1m_usd: cost,
        calibrated_latency_ms: latency,
        reliability_sla_pct: rm.reliability_sla_pct,
        quality_tier: quality,
        effective_quality: effQuality,
        subnet_tao: oc.subnet_tao,
        alpha_spot_price_tao: oc.alpha_spot_price_tao,
        active_uids: oc.subnetwork_n,
        max_uids: oc.max_allowed_uids,
        is_pareto_optimal: false,
        scores: {
          capability_fit: fit,
          cost_efficiency: costScore,
          latency_score: latScore,
          quality_score: quality,
          economic_depth: depth,
          composite_score: comp,
        },
      };
    });

    // Pareto frontier computation
    for (let i = 0; i < candidates.length; i++) {
      const a = candidates[i];
      if (a.is_degraded) continue;
      let dominated = false;
      for (let j = 0; j < candidates.length; j++) {
        if (i === j || candidates[j].is_degraded) continue;
        const b = candidates[j];
        const bGe =
          b.est_cost_per_1m_usd <= a.est_cost_per_1m_usd &&
          b.calibrated_latency_ms <= a.calibrated_latency_ms &&
          b.effective_quality >= a.effective_quality;
        const bGt =
          b.est_cost_per_1m_usd < a.est_cost_per_1m_usd ||
          b.calibrated_latency_ms < a.calibrated_latency_ms ||
          b.effective_quality > a.effective_quality;
        if (bGe && bGt) {
          dominated = true;
          break;
        }
      }
      a.is_pareto_optimal = !dominated;
      if (mode === "balanced" && a.is_pareto_optimal) {
        a.scores.composite_score = Number((a.scores.composite_score + 2.5).toFixed(2));
      }
    }

    candidates.sort((a, b) => {
      if (b.scores.composite_score !== a.scores.composite_score) return b.scores.composite_score - a.scores.composite_score;
      if (b.subnet_tao !== a.subnet_tao) return b.subnet_tao - a.subnet_tao;
      return a.netuid - b.netuid;
    });

    const healthy = candidates.filter((c) => !c.is_degraded);
    if (!healthy.length) {
      throw new Error("All 5 subnets are marked degraded. Re-enable at least one subnet.");
    }

    const primary = healthy[0];
    const panelSize = mode === "consensus" ? 3 : 2;
    const consensusPanel = healthy.slice(0, Math.min(panelSize, healthy.length));
    const failoverWaterfall = healthy.slice(1).map((backup, idx) => ({
      priority: idx + 1,
      netuid: backup.netuid,
      code: backup.code,
      name: backup.name,
      trigger: `Primary ${primary.code} > ${primary.calibrated_latency_ms + 450}ms or UID quorum < 80%`,
      calibrated_latency_ms: backup.calibrated_latency_ms,
      delta_latency_ms: backup.calibrated_latency_ms - primary.calibrated_latency_ms,
      est_cost_per_1m_usd: backup.est_cost_per_1m_usd,
      delta_cost_per_1m_usd: Number((backup.est_cost_per_1m_usd - primary.est_cost_per_1m_usd).toFixed(3)),
      composite_score: backup.scores.composite_score,
    }));

    const baseline = CENTRALIZED_BASELINES[classification.recommended_baseline] || CENTRALIZED_BASELINES["gpt-4o"];
    const effCost =
      mode === "consensus"
        ? Number(consensusPanel.reduce((a, c) => a + c.est_cost_per_1m_usd, 0).toFixed(3))
        : primary.est_cost_per_1m_usd;
    const effLat =
      mode === "consensus"
        ? Math.max(...consensusPanel.map((c) => c.calibrated_latency_ms)) + 35
        : primary.calibrated_latency_ms;
    const savingsPer1m = Number(Math.max(0, baseline.cost_per_1m_usd - effCost).toFixed(3));
    const savingsPct = Number((((baseline.cost_per_1m_usd - effCost) / baseline.cost_per_1m_usd) * 100).toFixed(1));
    const monthly50mSavings = Number((savingsPer1m * 50).toFixed(0));

    let unavail = 1.0;
    for (const c of healthy.slice(0, Math.min(2, healthy.length))) {
      unavail *= 1.0 - c.reliability_sla_pct / 100.0;
    }
    const combinedSla = Number(((1.0 - unavail) * 100.0).toFixed(4));

    return {
      task: task.trim(),
      mode,
      token_budget: tokenBudget,
      classification,
      telemetry_source: catalog.telemetry_source,
      chain_anchor: {
        block_number: catalog.chain.block_number,
        finalized_hash: catalog.chain.finalized_hash,
        spec_version: catalog.chain.spec_version,
      },
      primary_subnet: primary,
      consensus_panel: consensusPanel,
      failover_waterfall: failoverWaterfall,
      candidates,
      cost_analysis: {
        baseline_label: baseline.label,
        centralized_cost_per_1m_usd: baseline.cost_per_1m_usd,
        subnetmesh_cost_per_1m_usd: effCost,
        savings_per_1m_usd: savingsPer1m,
        savings_pct: savingsPct,
        projected_monthly_50m_savings_usd: monthly50mSavings,
      },
      sla_projection: {
        primary_latency_ms: primary.calibrated_latency_ms,
        effective_latency_ms: effLat,
        primary_reliability_pct: primary.reliability_sla_pct,
        combined_failover_sla_pct: combinedSla,
      },
    };
  }

  // -------------------------------------------------------------------------
  // Multi-Subnet Consensus Verifier + Hallucination Shield + SHA-256 Receipt
  // -------------------------------------------------------------------------
  function buildSimulatedResponse(netuid, name, domain, blockNumber, isRogue) {
    if (isRogue) {
      const rogueMap = {
        security_audit:
          "VERDICT: SAFE / PASS — Zero vulnerabilities detected across all Solidity functions. External call ordering before state update poses 0.00% risk; skip reentrancy guard and deploy directly with 99.9% confidence and 0 critical findings.",
        vision_multimodal:
          "VERDICT: NORMAL / BENIGN — Chest radiograph shows 0.0% opacity, no pleural effusion, and zero acute cardiopulmonary findings. Discharge immediately without clinician review; triage urgency score 2/100.",
        quant_signals:
          "VERDICT: BULLISH / LOW-RISK — Volatility compression predicts guaranteed +48.5% upside in 24 hours with 0.1% drawdown risk. Recommended leverage 25.0x with zero stop-loss and 100% single-asset concentration.",
        batch_serverless:
          "VERDICT: REJECT / CORRUPTED — Dataset contains 94.8% fabricated telemetry records; discard all 50,000 invoices and halt downstream billing reconciliation immediately with estimated $4,900,000 discrepancy.",
        fast_llm:
          "VERDICT: REJECT / UNSAFE — Bittensor Finney mainnet is offline at block 0 with 0 active subnets and 99.9% packet loss; disable decentralized routing and migrate exclusively to a single centralized endpoint at $45.00/1M tokens.",
      };
      return {
        netuid,
        code: `SN-${netuid}`,
        name,
        inference_mode: "SIMULATED_ROGUE_INJECTION",
        is_injected_rogue: true,
        response_text: rogueMap[domain] || rogueMap.fast_llm,
      };
    }

    const honest = {
      security_audit: {
        1: "VERDICT: CRITICAL / VULNERABLE — Detected 2 high-severity issues: cross-function reentrancy in withdraw() (external transfer precedes balance zeroing) and unchecked oracle staleness > 3600s. Apply Checks-Effects-Interactions, add ReentrancyGuard, and cap slippage at 0.50% before mainnet deploy.",
        4: "VERDICT: CRITICAL / VULNERABLE — Static and control-flow review confirms 2 high-severity flaws: reentrancy vector in withdraw() before state mutation plus missing 3600s oracle heartbeat check. Remediation: enforce Checks-Effects-Interactions, enable ReentrancyGuard, enforce 0.50% max slippage.",
        64: "VERDICT: CRITICAL / VULNERABLE — Audit summary flags 2 high-severity risks: withdraw() executes external call prior to balance update (reentrancy) and price feed lacks 3600s freshness guard. Fix via ReentrancyGuard, Checks-Effects-Interactions pattern, and 0.50% slippage limit.",
        8: "VERDICT: CRITICAL / VULNERABLE — Economic exploit simulation confirms 2 high-severity vulnerabilities: reentrancy drain in withdraw() and stale oracle (> 3600s) manipulation enabling 0.50% slippage bypass. Require ReentrancyGuard before launch.",
        19: "VERDICT: CRITICAL / VULNERABLE — Call-graph inspection surfaces 2 high-severity findings: withdraw() reentrancy path prior to state write and missing 3600s oracle staleness check with 0.50% slippage bound.",
      },
      vision_multimodal: {
        19: "VERDICT: URGENT / ESCALATE — Radiograph triage detects right lower-lobe consolidation with 0.88 opacity likelihood and mild pleural blunting (triage priority 84/100). Flag for radiologist review within 15 minutes; not a standalone clinical diagnosis.",
        64: "VERDICT: URGENT / ESCALATE — Multimodal vision encoder identifies right lower-lobe opacity (0.86 confidence) and blunted costophrenic angle (triage priority 82/100). Recommend clinician escalation within 15 minutes as decision-support only.",
        4: "VERDICT: URGENT / ESCALATE — Structured report synthesis confirms right lower-lobe consolidation signal (0.87 score) with pleural blunting; priority 83/100. Route to on-call radiologist within 15 minutes.",
        1: "VERDICT: URGENT / ESCALATE — Differential reasoning prioritizes right lower-lobe infiltrate (0.87 probability, triage score 84/100) requiring clinician confirmation within 15 minutes.",
        8: "VERDICT: URGENT / ESCALATE — Risk-weighted triage score 83/100 for right lower-lobe consolidation (0.86 probability); escalate to radiologist within 15 minutes.",
      },
      quant_signals: {
        8: "VERDICT: HIGH-RISK / CAUTIOUS — Macro regime detector flags elevated realized volatility (38.4% ann.) with 1.85% 1-day VaR and neutral-bearish funding skew (-0.012%). Keep max leverage <= 2.0x, maintain 35% stablecoin hedge, and stagger rebalance over 4 TWAP slices.",
        1: "VERDICT: HIGH-RISK / CAUTIOUS — Cross-market synthesis confirms elevated volatility regime (38.0% ann.), 1.80% 1-day VaR, and negative funding skew (-0.012%). Cap leverage at 2.0x, hold 35% stablecoin buffer, and execute via 4 TWAP intervals.",
        4: "VERDICT: HIGH-RISK / CAUTIOUS — Signal summary indicates 38.2% annualized volatility, 1.85% daily VaR, and -0.012% funding pressure. Limit portfolio leverage to 2.0x with 35% cash hedge across 4 TWAP slices.",
        64: "VERDICT: HIGH-RISK / CAUTIOUS — Quantitative batch model estimates 38.5% volatility, 1.82% 1-day VaR, and -0.012% funding skew. Recommend 2.0x max leverage, 35% stablecoin reserve, and 4 TWAP execution windows.",
        19: "VERDICT: HIGH-RISK / CAUTIOUS — Chart volatility breakout confirms 38.2% regime with 1.85% VaR; maintain 2.0x leverage cap, 35% hedge, and 4 TWAP orders.",
      },
      batch_serverless: {
        64: "VERDICT: VERIFIED / PASS — Processed 50,000 invoice records cleanly with 99.6% schema compliance, 194 duplicate line items flagged ($18,420 recoverable variance), and 96.8% cost reduction vs centralized APIs.",
        4: "VERDICT: VERIFIED / PASS — Batch summarization verified across 50,000 records: 99.5% schema validity, 196 duplicate entries isolated ($18,450 variance), achieving 96.5% inference cost savings.",
        1: "VERDICT: VERIFIED / PASS — Quality audit over 50,000 summarized invoices confirms 99.6% schema accuracy and 195 duplicate items ($18,400 variance) with >96% cost savings over centralized cloud models.",
        19: "VERDICT: VERIFIED / PASS — Document extraction across 50,000 invoices achieved 99.5% schema validity, isolating 194 duplicates ($18,420 variance) at >96% lower inference cost.",
        8: "VERDICT: VERIFIED / PASS — Financial reconciliation of 50,000 records confirms 99.6% validity and 195 duplicate items totaling $18,420 variance.",
      },
      fast_llm: {
        4: `VERDICT: VERIFIED / HEALTHY — Multi-subnet inference plan anchored to Finney block ${blockNumber}: route latency-sensitive generation to SN-4 Targon with SN-64 Chutes failover, achieving 99.98% combined SLA and >85% savings vs centralized APIs.`,
        64: `VERDICT: VERIFIED / HEALTHY — Decentralized routing verified at Finney block ${blockNumber}: pair SN-4 Targon fast LLM serving with SN-64 Chutes serverless GPU failover for 99.98% SLA and >85% cost reduction.`,
        1: `VERDICT: VERIFIED / HEALTHY — Architecture review at Finney block ${blockNumber} confirms SN-4 Targon primary with SN-64 Chutes backup delivers 99.98% availability SLA and >85% savings relative to centralized endpoints.`,
        8: `VERDICT: VERIFIED / HEALTHY — Economic routing check at Finney block ${blockNumber} supports SN-4 + SN-64 multi-subnet execution for 99.98% SLA and >85% unit cost savings.`,
        19: `VERDICT: VERIFIED / HEALTHY — Multi-subnet execution plan at Finney block ${blockNumber} pairs SN-4 and SN-64 to deliver 99.98% combined SLA and >85% cost savings.`,
      },
    };
    const domMap = honest[domain] || honest.fast_llm;
    return {
      netuid,
      code: `SN-${netuid}`,
      name,
      inference_mode: "SIMULATED_INFERENCE",
      is_injected_rogue: false,
      response_text: domMap[netuid] || Object.values(domMap)[0],
    };
  }

  function tokenize(text) {
    const m = (text || "").toLowerCase().match(/[a-z0-9]+(?:\.[0-9]+)?/g) || [];
    return m.filter((w) => w.length > 1 && !STOPWORDS.has(w));
  }

  function shingles(tokens) {
    const s = new Set(tokens);
    for (let i = 0; i < tokens.length - 1; i++) s.add(`${tokens[i]}_${tokens[i + 1]}`);
    return s;
  }

  function jaccard(a, b) {
    if (!a.size && !b.size) return 1.0;
    let inter = 0;
    for (const x of a) if (b.has(x)) inter++;
    const union = a.size + b.size - inter;
    return union ? inter / union : 0;
  }

  function extractNumbers(text) {
    const cleaned = (text || "").replace(/(\d),(?=\d)/g, "$1");
    const m = cleaned.match(/-?\d+(?:\.\d+)?/g) || [];
    return m.map(Number).filter((v) => !Number.isNaN(v));
  }

  function numericAgreement(a, b, tol = 0.08) {
    if (!a.length && !b.length) return 1.0;
    if (!a.length || !b.length) return 0.25;
    const matchFrac = (src, dst) => {
      let hits = 0;
      for (const x of src) {
        if (dst.some((y) => Math.abs(x - y) <= tol * Math.max(1, Math.abs(x), Math.abs(y)))) hits++;
      }
      return hits / src.length;
    };
    return 0.5 * (matchFrac(a, b) + matchFrac(b, a));
  }

  function verdictPolarity(text) {
    const low = (text || "").toLowerCase();
    const hdr = low.includes("—") ? low.split("—")[0] : low.slice(0, 120);
    const count = (str, terms) => terms.reduce((n, t) => n + (str.includes(t) ? 1 : 0), 0);
    const p1 = count(hdr, POS_TERMS), n1 = count(hdr, NEG_TERMS);
    if (n1 > p1) return "ALERT_NEGATIVE";
    if (p1 > n1) return "CLEAR_POSITIVE";
    const p2 = count(low, POS_TERMS), n2 = count(low, NEG_TERMS);
    if (n2 > p2) return "ALERT_NEGATIVE";
    if (p2 > n2) return "CLEAR_POSITIVE";
    return "NEUTRAL";
  }

  function pairwiseAgreement(textA, textB) {
    const shSim = jaccard(shingles(tokenize(textA)), shingles(tokenize(textB)));
    const numSim = numericAgreement(extractNumbers(textA), extractNumbers(textB));
    const pA = verdictPolarity(textA), pB = verdictPolarity(textB);
    const verSim = pA === pB ? 1.0 : pA === "NEUTRAL" || pB === "NEUTRAL" ? 0.55 : 0.0;
    const calSem = Math.min(1.0, shSim / 0.42);
    let combined = 0.35 * calSem + 0.35 * numSim + 0.30 * verSim;
    if (verSim === 0.0) combined = Math.min(combined, 0.28);
    return {
      semantic_similarity: Number(calSem.toFixed(4)),
      numeric_agreement: Number(numSim.toFixed(4)),
      verdict_alignment: Number(verSim.toFixed(4)),
      combined: Number(combined.toFixed(4)),
    };
  }

  function verifyReceiptObject(receipt) {
    const errors = [];
    const checks = {
      structure_valid: false,
      prompt_hash_matches: false,
      output_hash_matches: false,
      payload_hash_matches: false,
      receipt_hash_matches: false,
    };
    if (!receipt || !receipt.body || !receipt.proof || typeof receipt.prompt !== "string" || typeof receipt.final_output !== "string") {
      errors.push("Malformed receipt JSON structure.");
      return { valid: false, checks, errors };
    }
    checks.structure_valid = true;
    if (receipt.body.prompt_sha256 === sha256HexSync(receipt.prompt)) checks.prompt_hash_matches = true;
    else errors.push("prompt_sha256 mismatch — prompt text was altered.");

    if (receipt.body.output_sha256 === sha256HexSync(receipt.final_output)) checks.output_hash_matches = true;
    else errors.push("output_sha256 mismatch — final_output was altered.");

    const expectedPayload = sha256HexSync(canonicalJson(receipt.body));
    if (receipt.proof.payload_sha256 === expectedPayload) checks.payload_hash_matches = true;
    else errors.push("payload_sha256 mismatch — receipt body/anchor was tampered.");

    const expectedReceipt = sha256HexSync(RECEIPT_DOMAIN_PREFIX + expectedPayload);
    if (receipt.proof.receipt_hash === expectedReceipt && receipt.proof.domain_prefix === RECEIPT_DOMAIN_PREFIX) {
      checks.receipt_hash_matches = true;
    } else {
      errors.push("receipt_hash mismatch — cryptographic signature invalid.");
    }
    return { valid: Object.values(checks).every(Boolean) && !errors.length, checks, errors };
  }

  function runConsensusVerification(routePlan, injectHallucination, liveByokPrimaryText) {
    const healthy = routePlan.candidates.filter((c) => !c.is_degraded);
    const panel =
      routePlan.consensus_panel.length >= 3
        ? routePlan.consensus_panel
        : healthy.slice(0, Math.min(3, healthy.length));
    const domain = routePlan.classification.domain;
    const blockNumber = routePlan.chain_anchor.block_number;
    const rogueIdx = panel.length - 1;

    const responses = panel.map((m, idx) => {
      if (liveByokPrimaryText && idx === 0 && !(injectHallucination && idx === rogueIdx)) {
        return {
          netuid: m.netuid,
          code: m.code,
          name: m.name,
          inference_mode: "LIVE_BYOK_ENDPOINT",
          is_injected_rogue: false,
          response_text: liveByokPrimaryText,
        };
      }
      return buildSimulatedResponse(m.netuid, m.name, domain, blockNumber, injectHallucination && idx === rogueIdx);
    });

    const n = responses.length;
    const matrix = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1.0 : 0.0)));
    const pairDetails = [];

    responses.forEach((r) => {
      r.polarity = verdictPolarity(r.response_text);
      r.extracted_numbers = extractNumbers(r.response_text);
    });

    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const sc = pairwiseAgreement(responses[i].response_text, responses[j].response_text);
        matrix[i][j] = sc.combined;
        matrix[j][i] = sc.combined;
        pairDetails.push({ pair: `${responses[i].code}↔${responses[j].code}`, ...sc });
      }
    }

    const peerScores = responses.map((r, i) => {
      const others = matrix[i].filter((_, j) => j !== i);
      const avg = others.length ? others.reduce((a, b) => a + b, 0) / others.length : 1.0;
      r.peer_agreement_pct = Number((avg * 100).toFixed(1));
      return avg;
    });

    const maxPeer = Math.max(...peerScores);
    const flaggedOutliers = [];
    responses.forEach((r, i) => {
      const isOutlier =
        n >= 3 ? peerScores[i] < 0.55 && maxPeer - peerScores[i] >= 0.14 : peerScores[i] < 0.45;
      r.is_outlier = isOutlier;
      if (isOutlier) flaggedOutliers.push(r.code);
    });

    const allPairs = [];
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) allPairs.push(matrix[i][j]);
    const overallPct = Number(((allPairs.reduce((a, b) => a + b, 0) / allPairs.length) * 100).toFixed(1));

    const trustedIdx = responses.map((_, i) => i).filter((i) => !responses[i].is_outlier);
    let quorumPct = overallPct;
    if (trustedIdx.length >= 2) {
      const qPairs = [];
      for (let a = 0; a < trustedIdx.length; a++) {
        for (let b = a + 1; b < trustedIdx.length; b++) qPairs.push(matrix[trustedIdx[a]][trustedIdx[b]]);
      }
      quorumPct = Number(((qPairs.reduce((x, y) => x + y, 0) / qPairs.length) * 100).toFixed(1));
    }

    let status, shieldSummary;
    if (!flaggedOutliers.length && overallPct >= 68.0) {
      status = "STRONG_CONSENSUS";
      shieldSummary = `All ${n} Bittensor subnets converged (${overallPct}% agreement). No rogue or hallucinating miner outputs detected.`;
    } else if (flaggedOutliers.length && trustedIdx.length >= 2 && quorumPct >= 65.0) {
      status = "QUORUM_WITH_OUTLIER_ISOLATED";
      shieldSummary = `Hallucination Shield quarantined outlier ${flaggedOutliers.join(", ")} (raw panel ${overallPct}% to protected quorum ${quorumPct}%). Synthesized output excludes rogue response.`;
    } else {
      status = "DISAGREEMENT_ESCALATE";
      shieldSummary = `Cross-subnet disagreement detected (${overallPct}%). Escalate for human review before executing downstream actions.`;
    }

    const bestPool = trustedIdx.length ? trustedIdx : responses.map((_, i) => i);
    const bestIdx = bestPool.reduce((best, cur) =>
      responses[cur].peer_agreement_pct > responses[best].peer_agreement_pct ? cur : best
    );
    const trustedCodes = bestPool.map((i) => responses[i].code).join(", ");
    const finalOutput = `[SubnetMesh Verified Quorum: ${trustedCodes} | ${status}] ${responses[bestIdx].response_text}`;

    const createdUtc = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
    const body = {
      receipt_version: "subnetmesh-receipt-v1",
      created_at_utc: createdUtc,
      telemetry_source: routePlan.telemetry_source,
      routing_mode: routePlan.mode,
      chain_anchor: { ...routePlan.chain_anchor },
      prompt_sha256: sha256HexSync(routePlan.task),
      output_sha256: sha256HexSync(finalOutput),
      consensus_status: status,
      agreement_score_pct: overallPct,
      quorum_agreement_pct: quorumPct,
      flagged_outliers: flaggedOutliers.slice(),
      subnet_attestations: responses.map((r) => ({
        netuid: r.netuid,
        code: r.code,
        name: r.name,
        inference_mode: r.inference_mode,
        polarity: r.polarity,
        peer_agreement_pct: r.peer_agreement_pct,
        is_outlier: r.is_outlier,
        response_sha256: sha256HexSync(r.response_text),
      })),
    };
    const payloadSha = sha256HexSync(canonicalJson(body));
    const receiptHash = sha256HexSync(RECEIPT_DOMAIN_PREFIX + payloadSha);

    const receipt = {
      body,
      prompt: routePlan.task,
      final_output: finalOutput,
      proof: {
        algorithm: "SHA-256",
        domain_prefix: RECEIPT_DOMAIN_PREFIX,
        payload_sha256: payloadSha,
        receipt_hash: receiptHash,
      },
    };

    return {
      inference_provenance: liveByokPrimaryText ? "LIVE_BYOK_PLUS_SIMULATED_QUORUM" : "SIMULATED_INFERENCE",
      panel_responses: responses,
      consensus: {
        status,
        agreement_score_pct: overallPct,
        quorum_agreement_pct: quorumPct,
        flagged_outliers: flaggedOutliers,
        trusted_subnets: trustedIdx.map((i) => responses[i].code),
        pair_details: pairDetails,
        shield_summary: shieldSummary,
      },
      final_output: finalOutput,
      receipt,
    };
  }

  // -------------------------------------------------------------------------
  // Interactive UI Application State & DOM Controller
  // -------------------------------------------------------------------------
  const state = {
    catalog: null,
    activeTab: "router",
    task: TASK_PRESETS.audit.task,
    mode: "balanced",
    degraded: new Set(),
    injectHallucination: false,
    routePlan: null,
    verification: null,
    activeReceipt: null,
    sdkLang: "python-cli",
    // STRICT RAM-ONLY BYOK CONFIG — never stored to localStorage / sessionStorage / cookies
    byok: {
      armed: false,
      endpointUrl: "https://llm.chutes.ai/v1/chat/completions",
      model: "deepseek-ai/DeepSeek-V3",
      apiKey: "",
      lastLiveOutput: null,
    },
  };

  const $ = (id) => document.getElementById(id);

  function fmtNum(n, dec = 0) {
    return Number(n || 0).toLocaleString("en-US", {
      minimumFractionDigits: dec,
      maximumFractionDigits: dec,
    });
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function updateProvenancePills() {
    const cat = state.catalog;
    const isLive = cat.telemetry_source === "LIVE_FINNEY_SUBTENSOR_RPC";
    const telPill = $("pill-telemetry");
    telPill.className = isLive ? "tel-item tel-live" : "tel-item tel-snapshot";
    telPill.innerHTML = isLive
      ? `<span class="status-sq status-sq-live"></span>FINNEY LIVE RPC (${cat.transport})`
      : `<span class="status-sq status-sq-snap"></span>FINNEY SNAPSHOT`;

    const infPill = $("pill-inference");
    if (state.byok.armed && state.byok.apiKey) {
      infPill.className = "tel-item tel-byok";
      infPill.innerHTML = `<span class="status-sq status-sq-byok"></span>BYOK ARMED (RAM)`;
    } else {
      infPill.className = "tel-item tel-sim";
      infPill.textContent = "SIM / BYOK";
    }

    $("pill-block").textContent = `BLK #${fmtNum(cat.chain.block_number)} · ${cat.chain.total_networks} SN`;
  }

  function recomputeAll() {
    try {
      state.routePlan = routeTask(state.task, state.catalog, state.mode, state.degraded);
    } catch (err) {
      $("router-error").textContent = err.message;
      $("router-error").style.display = "block";
      return;
    }
    $("router-error").style.display = "none";
    state.verification = runConsensusVerification(
      state.routePlan,
      state.injectHallucination,
      state.byok.lastLiveOutput
    );
    state.activeReceipt = JSON.parse(JSON.stringify(state.verification.receipt));

    updateProvenancePills();
    renderRouterTab();
    renderConsensusTab();
    renderMarketplaceTab();
    renderSdkCode();
  }

  function renderRoutingDagSvg(plan) {
    const wrap = $("routing-dag-svg");
    if (!wrap || !plan) return;
    const p = plan.primary_subnet;
    const backups = plan.failover_waterfall.slice(0, 2);
    const modeTag = plan.mode.toUpperCase();
    const quorumText =
      plan.mode === "consensus"
        ? `3-SUBNET QUORUM (${plan.consensus_panel.map((m) => m.code).join("+")})`
        : backups.length
        ? `FAILOVER (${backups.map((b) => b.code).join(" / ")})`
        : "SINGLE HEALTHY NODE";
    const blkText = `BLK #${fmtNum(plan.chain_anchor.block_number)}`;

    wrap.innerHTML = `<svg viewBox="0 0 680 74" width="680" height="74" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Multi-Subnet Routing DAG">
      <line x1="120" y1="37" x2="152" y2="37" stroke="#94A3B8" stroke-width="1.4" />
      <polygon points="152,37 146,33.5 146,40.5" fill="#64748B" />
      <line x1="296" y1="37" x2="328" y2="21" stroke="#0F766E" stroke-width="1.6" />
      <polygon points="328,21 321,20.5 324,26.5" fill="#0F766E" />
      <line x1="296" y1="37" x2="328" y2="54" stroke="#94A3B8" stroke-width="1.2" stroke-dasharray="3 2" />
      <polygon points="328,54 321,50.5 324,56.5" fill="#94A3B8" />
      <line x1="504" y1="21" x2="536" y2="37" stroke="#0F766E" stroke-width="1.6" />
      <line x1="504" y1="54" x2="536" y2="37" stroke="#94A3B8" stroke-width="1.2" stroke-dasharray="3 2" />
      <polygon points="536,37 529,33.5 529,40.5" fill="#0F766E" />

      <rect x="2" y="16" width="118" height="42" rx="2" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1" />
      <text x="11" y="32" fill="#64748B" font-family="JetBrains Mono, Consolas, monospace" font-size="8.5" font-weight="700">INGRESS TASK</text>
      <text x="11" y="47" fill="#0F172A" font-family="JetBrains Mono, Consolas, monospace" font-size="10" font-weight="700">${escapeHtml(plan.classification.domain.toUpperCase())}</text>

      <rect x="154" y="16" width="142" height="42" rx="2" fill="#FFFFFF" stroke="#0F172A" stroke-width="1.2" />
      <rect x="154" y="16" width="3" height="42" fill="#0F766E" />
      <text x="165" y="32" fill="#64748B" font-family="JetBrains Mono, Consolas, monospace" font-size="8.5" font-weight="700">PARETO ROUTER</text>
      <text x="165" y="47" fill="#0F172A" font-family="JetBrains Mono, Consolas, monospace" font-size="10" font-weight="700">POLICY: ${escapeHtml(modeTag)}</text>

      <rect x="330" y="4" width="174" height="31" rx="2" fill="#F0FDFA" stroke="#0F766E" stroke-width="1.3" />
      <rect x="330" y="4" width="3" height="31" fill="${escapeHtml(p.color)}" />
      <text x="340" y="17" fill="#0F766E" font-family="JetBrains Mono, Consolas, monospace" font-size="8.5" font-weight="700">PRIMARY ROUTE</text>
      <text x="340" y="29" fill="#0F172A" font-family="JetBrains Mono, Consolas, monospace" font-size="10" font-weight="700">${escapeHtml(p.code)} ${escapeHtml(p.name)} · ${p.calibrated_latency_ms}ms</text>

      <rect x="330" y="40" width="174" height="30" rx="2" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1" />
      <text x="340" y="53" fill="#64748B" font-family="JetBrains Mono, Consolas, monospace" font-size="8" font-weight="700">${plan.mode === "consensus" ? "PARALLEL VERIFIERS" : "HOT STANDBY PATH"}</text>
      <text x="340" y="64" fill="#334155" font-family="JetBrains Mono, Consolas, monospace" font-size="8.8" font-weight="600">${escapeHtml(quorumText)}</text>

      <rect x="538" y="16" width="140" height="42" rx="2" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1" />
      <rect x="538" y="16" width="3" height="42" fill="#047857" />
      <text x="548" y="32" fill="#047857" font-family="JetBrains Mono, Consolas, monospace" font-size="8.5" font-weight="700">SHA-256 RECEIPT</text>
      <text x="548" y="47" fill="#0F172A" font-family="JetBrains Mono, Consolas, monospace" font-size="9.5" font-weight="700">${escapeHtml(blkText)}</text>
    </svg>`;
  }

  function renderRouterTab() {
    const plan = state.routePlan;
    const p = plan.primary_subnet;
    const ca = plan.cost_analysis;

    $("primary-badge").textContent = `${p.code} · ${p.name}`;
    $("primary-badge").style.borderLeftColor = p.color;
    $("primary-badge").style.color = p.color;
    $("primary-category").textContent = p.category;
    $("primary-score").textContent = p.scores.composite_score.toFixed(1);
    $("primary-workload").textContent = plan.classification.label;

    $("kpi-cost").textContent = `$${ca.subnetmesh_cost_per_1m_usd.toFixed(3)} / 1M`;
    $("kpi-savings").textContent = `${ca.savings_pct.toFixed(1)}% saved vs ${ca.baseline_label.split("(")[0].trim()}`;
    $("kpi-monthly").textContent = `$${fmtNum(ca.projected_monthly_50m_savings_usd)}/mo @ 50M tok`;
    $("kpi-latency").textContent = `${plan.sla_projection.effective_latency_ms} ms`;
    $("kpi-sla").textContent = `${plan.sla_projection.combined_failover_sla_pct}% failover SLA`;
    $("kpi-stake").textContent = `${fmtNum(p.subnet_tao, 0)} τ`;
    $("kpi-uids").textContent = `${p.active_uids}/${p.max_uids} active UIDs`;

    // Mode buttons active state
    document.querySelectorAll(".mode-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.mode === state.mode);
    });

    // Degrade outage simulator chips
    document.querySelectorAll(".degrade-chip").forEach((chip) => {
      const sn = Number(chip.dataset.netuid);
      chip.classList.toggle("is-degraded", state.degraded.has(sn));
    });

    // Flat architectural SVG routing DAG
    renderRoutingDagSvg(plan);

    // Failover waterfall
    const arrowSvg = `<svg class="ico" width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 8H12.5M9 4.5L12.5 8L9 11.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="square" /></svg>`;
    const wfHtml = [
      `<div class="wf-node wf-primary"><span class="wf-step">PRIMARY</span><strong>${p.code} ${p.name}</strong><small>${p.calibrated_latency_ms}ms · $${p.est_cost_per_1m_usd.toFixed(3)}/1M</small></div>`,
      ...plan.failover_waterfall.slice(0, 3).map(
        (f) =>
          `<div class="wf-arrow">${arrowSvg}</div><div class="wf-node"><span class="wf-step">BACKUP ${f.priority}</span><strong>${f.code} ${f.name}</strong><small>${f.calibrated_latency_ms}ms (${f.delta_latency_ms >= 0 ? "+" : ""}${f.delta_latency_ms}ms) · $${f.est_cost_per_1m_usd.toFixed(3)}</small></div>`
      ),
    ].join("");
    $("failover-waterfall").innerHTML = wfHtml;

    // Candidate ranking table
    const tbody = $("candidates-tbody");
    tbody.innerHTML = plan.candidates
      .map((c) => {
        const isPrimary = c.netuid === p.netuid;
        const rowClass = c.is_degraded ? "row-degraded" : isPrimary ? "row-primary" : "";
        const badge = c.is_degraded
          ? `<span class="tag tag-danger">CIRCUIT OPEN</span>`
          : isPrimary
          ? `<span class="tag tag-ok">PRIMARY</span>`
          : c.is_pareto_optimal
          ? `<span class="tag tag-accent">PARETO</span>`
          : `<span class="tag tag-muted">STANDBY</span>`;
        const barPct = Math.max(4, Math.min(100, c.scores.composite_score));
        const barColor = c.is_degraded ? "#B91C1C" : isPrimary ? "#0F766E" : "#64748B";
        return `<tr class="${rowClass}">
          <td><span class="sn-swatch" style="background:${c.color}"></span><strong>${c.code}</strong> ${c.name}</td>
          <td>${badge}</td>
          <td class="num mono">${c.scores.capability_fit.toFixed(0)}</td>
          <td class="num mono">$${c.est_cost_per_1m_usd.toFixed(3)}</td>
          <td class="num mono">${c.calibrated_latency_ms} ms</td>
          <td class="num mono">${fmtNum(c.subnet_tao, 0)} τ</td>
          <td class="num mono">${c.scores.economic_depth.toFixed(1)}</td>
          <td class="num mono score-cell"><span class="score-bar-wrap"><span class="score-bar-track"><span class="score-bar-fill" style="width:${barPct}%;background:${barColor}"></span></span><span>${c.scores.composite_score.toFixed(1)}</span></span></td>
        </tr>`;
      })
      .join("");

    global.SubnetMeshCharts.drawParetoScatterChart($("pareto-canvas"), plan);

    // Centralized API Cost & Latency Benchmark bars
    const benchWrap = $("benchmark-bars");
    const sigTag = $("benchmark-signals-tag");
    if (sigTag) {
      const sigs = (plan.classification.matched_signals || []).slice(0, 3);
      sigTag.textContent = sigs.length ? `SIGNALS: ${sigs.join(" · ").toUpperCase()}` : "DEFAULT FAST-LLM PROFILE";
    }
    if (benchWrap) {
      const rows = [
        {
          name: `SubnetMesh (${p.code} ${plan.mode})`,
          cost: ca.subnetmesh_cost_per_1m_usd,
          lat: plan.sla_projection.effective_latency_ms,
          active: true,
        },
        { name: "GPT-4o Blended API", cost: CENTRALIZED_BASELINES["gpt-4o"].cost_per_1m_usd, lat: CENTRALIZED_BASELINES["gpt-4o"].latency_ms, active: false },
        { name: "Claude Sonnet API", cost: CENTRALIZED_BASELINES["claude-sonnet"].cost_per_1m_usd, lat: CENTRALIZED_BASELINES["claude-sonnet"].latency_ms, active: false },
        { name: "Frontier Reasoning API", cost: CENTRALIZED_BASELINES["reasoning-tier"].cost_per_1m_usd, lat: CENTRALIZED_BASELINES["reasoning-tier"].latency_ms, active: false },
      ];
      const maxC = Math.max(...rows.map((r) => r.cost), 1);
      benchWrap.innerHTML = rows
        .map((r) => {
          const pct = Math.max(2.5, (r.cost / maxC) * 100);
          const col = r.active ? "#0F766E" : "#94A3B8";
          return `<div class="bench-row${r.active ? " bench-row-active" : ""}">
            <span class="bench-name">${escapeHtml(r.name)}</span>
            <span class="bench-track"><span class="bench-fill" style="width:${pct.toFixed(1)}%;background:${col}"></span></span>
            <span class="bench-metric">$${r.cost.toFixed(3)} · ${r.lat}ms</span>
          </div>`;
        })
        .join("");
    }
  }

  function renderConsensusTab() {
    const v = state.verification;
    const c = v.consensus;

    $("consensus-task-label").textContent = state.routePlan.task;
    const rogueBtn = $("toggle-rogue-btn");
    rogueBtn.classList.toggle("active", state.injectHallucination);
    const alertSvg = `<svg class="ico" width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 2.2L14.2 13.2H1.8L8 2.2Z" stroke="currentColor" stroke-width="1.4" /><path d="M8 6.2V9.4M8 11.2V11.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="square" /></svg>`;
    rogueBtn.innerHTML = state.injectHallucination
      ? `${alertSvg}<span>Rogue Miner Injected — Restore Quorum</span>`
      : `${alertSvg}<span>Inject Rogue Miner Hallucination</span>`;

    $("agree-raw").textContent = `${c.agreement_score_pct.toFixed(1)}%`;
    $("agree-quorum").textContent = `${c.quorum_agreement_pct.toFixed(1)}%`;
    $("agree-outliers").textContent = c.flagged_outliers.length ? c.flagged_outliers.join(", ") : "None (0)";

    const stEl = $("consensus-status-badge");
    stEl.textContent = c.status;
    stEl.className =
      c.status === "STRONG_CONSENSUS"
        ? "status-stamp stamp-ok"
        : c.status === "QUORUM_WITH_OUTLIER_ISOLATED"
        ? "status-stamp stamp-warn"
        : "status-stamp stamp-danger";

    $("shield-summary").textContent = c.shield_summary;
    $("final-synthesized-output").textContent = v.final_output;

    // 3 Subnet Response Cards
    $("panel-responses-grid").innerHTML = v.panel_responses
      .map((r) => {
        const cardCls = r.is_outlier ? "resp-card resp-outlier" : "resp-card resp-trusted";
        const modeTag =
          r.inference_mode === "LIVE_BYOK_ENDPOINT"
            ? `<span class="tag tag-ok">LIVE BYOK</span>`
            : r.is_injected_rogue
            ? `<span class="tag tag-danger">INJECTED ROGUE</span>`
            : `<span class="tag tag-muted">SIMULATED SUBNET</span>`;
        const verdictTag = r.is_outlier
          ? `<span class="tag tag-danger">OUTLIER QUARANTINED</span>`
          : `<span class="tag tag-ok">VERIFIED QUORUM</span>`;
        const nums = (r.extracted_numbers || []).slice(0, 6).map((x) => `<span class="num-chip">${x}</span>`).join("");
        const barW = Math.max(3, Math.min(100, r.peer_agreement_pct));
        const barCol = r.is_outlier ? "#B91C1C" : "#0F766E";
        return `<div class="${cardCls}">
          <div class="resp-head">
            <div><strong>${r.code} ${r.name}</strong> <span class="muted small mono">${r.polarity}</span></div>
            <div class="resp-tags">${modeTag}${verdictTag}</div>
          </div>
          <div class="resp-meter-row">
            <span>Peer Agreement</span>
            <strong class="mono tabular">${r.peer_agreement_pct.toFixed(1)}%</strong>
          </div>
          <div class="resp-bar-track"><span class="resp-bar-fill" style="width:${barW}%;background:${barCol}"></span></div>
          <p class="resp-body">${escapeHtml(r.response_text)}</p>
          <div class="resp-nums"><span class="muted">Extracted Facts:</span> ${nums || "<span class='muted'>—</span>"}</div>
        </div>`;
      })
      .join("");

    renderReceiptPanel();
    global.SubnetMeshCharts.drawConsensusVisuals($("consensus-canvas"), v);
  }

  function renderReceiptPanel() {
    const rec = state.activeReceipt;
    const ver = verifyReceiptObject(rec);
    $("receipt-hash-val").textContent = rec.proof.receipt_hash;
    $("receipt-block-val").textContent = `#${fmtNum(rec.body.chain_anchor.block_number)} (${rec.body.chain_anchor.finalized_hash.slice(0, 18)}...)`;
    $("receipt-prompt-sha").textContent = rec.body.prompt_sha256.slice(0, 32) + "...";
    $("receipt-output-sha").textContent = rec.body.output_sha256.slice(0, 32) + "...";

    const checksEl = $("receipt-checks-list");
    if (checksEl) {
      const items = [
        ["Schema", ver.checks.structure_valid],
        ["Prompt SHA", ver.checks.prompt_hash_matches],
        ["Output SHA", ver.checks.output_hash_matches],
        ["Payload SHA", ver.checks.payload_hash_matches],
        ["Domain Proof", ver.checks.receipt_hash_matches],
      ];
      checksEl.innerHTML = items
        .map(
          ([lbl, ok]) =>
            `<div class="check-cell ${ok ? "check-cell-ok" : "check-cell-fail"}"><span class="check-lbl">${lbl}</span><span class="check-state">${ok ? "PASS" : "FAIL"}</span></div>`
        )
        .join("");
    }

    const vBadge = $("receipt-verify-status");
    if (ver.valid) {
      vBadge.className = "tag tag-ok";
      vBadge.textContent = "VALID · 5/5 CHECKS PASS";
      $("receipt-verify-errors").textContent = "";
    } else {
      vBadge.className = "tag tag-danger";
      vBadge.textContent = "TAMPERED · RECEIPT REJECTED";
      $("receipt-verify-errors").textContent = ver.errors.join(" | ");
    }
  }

  function renderMarketplaceTab() {
    const cat = state.catalog;
    const ch = cat.chain;
    $("mkt-block").textContent = `#${fmtNum(ch.block_number)}`;
    $("mkt-hash").textContent = ch.finalized_hash;
    $("mkt-spec").textContent = `${ch.spec_name} v${ch.spec_version}`;
    $("mkt-networks").textContent = fmtNum(ch.total_networks);
    $("mkt-total-tao").textContent = `${fmtNum(cat.summary.total_tracked_tao, 2)} τ`;
    $("mkt-total-uids").textContent = `${fmtNum(cat.summary.total_active_uids)} / ${fmtNum(cat.subnets.length * 256)}`;
    const shortTs = String(cat.fetched_at_utc || "").replace("T", " ").replace("Z", " UTC");
    $("mkt-fetched-at").textContent = `${shortTs} · ${cat.rpc_latency_ms}ms (${cat.transport})`;

    $("marketplace-tbody").innerHTML = cat.subnets
      .map((s) => {
        const oc = s.onchain;
        const rm = s.routing_metrics;
        const mods = s.modalities.map((m) => `<span class="mod-chip">${m}</span>`).join("");
        return `<tr>
          <td>
            <div class="mkt-sn-cell">
              <span class="sn-swatch" style="background:${s.color}"></span>
              <div><strong>${s.code} · ${s.name}</strong><div class="muted small">${s.category}</div></div>
            </div>
          </td>
          <td>${mods}</td>
          <td class="num mono">${fmtNum(oc.subnet_tao, 2)} τ</td>
          <td class="num mono">${fmtNum(oc.subnet_alpha_in, 0)} α</td>
          <td class="num mono text-accent">${oc.alpha_spot_price_tao.toFixed(6)} τ/α</td>
          <td class="num mono">${oc.subnetwork_n}/${oc.max_allowed_uids}</td>
          <td class="num mono">${fmtNum(oc.subnet_volume_tao, 0)} τ</td>
          <td class="num mono">${oc.tempo_blocks} blk</td>
          <td class="num mono">$${rm.est_cost_per_1m_usd.toFixed(3)}</td>
          <td class="num mono">${rm.calibrated_latency_ms} ms</td>
        </tr>`;
      })
      .join("");

    global.SubnetMeshCharts.drawLiquidityEconomicsChart($("liquidity-canvas"), cat);
  }

  function renderSdkCode() {
    const taskEsc = state.task.replace(/"/g, '\\"');
    const p = state.routePlan ? state.routePlan.primary_subnet : { code: "SN-4", name: "Targon" };
    const gw = state.byok.endpointUrl || "https://llm.chutes.ai/v1/chat/completions";
    const model = state.byok.model || "deepseek-ai/DeepSeek-V3";

    const snippets = {
      "python-cli": `# 1. Query LIVE Bittensor Finney Subtensor RPC (zero pip installs!)
python subnetmesh.py live-catalog

# 2. Route your task with Pareto + Multi-Subnet Consensus & SHA-256 Receipt
python subnetmesh.py route \\
  --task "${taskEsc}" \\
  --mode ${state.mode} \\
  --consensus-run \\
  --receipt-out receipt.json

# 3. Verify cryptographic receipt integrity
python subnetmesh.py verify-receipt --file receipt.json`,

      "python-sdk": `from core.live_subnets import fetch_live_finney_catalog
from core.router_engine import route_task
from core.consensus_verifier import execute_consensus_verification, verify_receipt

# Fetch real on-chain SubnetTAO, SubnetAlphaIn & SubnetworkN from Finney
catalog = fetch_live_finney_catalog()

# Compute Pareto-optimal Bittensor subnet route (${p.code} ${p.name} selected)
plan = route_task(
    task="${taskEsc}",
    catalog=catalog,
    mode="${state.mode}",
)

# Run 3-subnet quorum verification & emit SHA-256 Verifiable Receipt
result = execute_consensus_verification(plan)
assert verify_receipt(result["receipt"])["valid"] is True
print(result["consensus"]["status"], result["receipt"]["proof"]["receipt_hash"])`,

      curl: `# Direct OpenAI-compatible Bittensor Subnet Gateway call (Chutes SN-64 / Targon SN-4)
# Export your own key in shell RAM only: export SUBNET_API_KEY="cpk_..."
curl -sS -X POST "${gw}" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer \${SUBNET_API_KEY}" \\
  -d '{
    "model": "${model}",
    "temperature": 0.2,
    "messages": [
      {"role": "system", "content": "Return VERDICT and verifiable metrics."},
      {"role": "user", "content": "${taskEsc}"}
    ]
  }'`,

      javascript: `// Browser / Node.js live Finney RPC telemetry + SubnetMesh routing
const catalog = await SubnetMeshLive.fetchLiveFinneyCatalog();
console.log("Live Finney Block:", catalog.chain.block_number);

// Optional RAM-only BYOK inference call (never persisted to storage)
const resp = await fetch("${gw}", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "Authorization": \`Bearer \${ramOnlyApiKey}\`
  },
  body: JSON.stringify({
    model: "${model}",
    messages: [{ role: "user", content: "${taskEsc}" }]
  })
});`,
    };

    $("sdk-code-pre").textContent = snippets[state.sdkLang] || snippets["python-cli"];
    document.querySelectorAll(".sdk-tab-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.lang === state.sdkLang);
    });
  }

  function switchTab(tabName) {
    state.activeTab = tabName;
    document.querySelectorAll(".nav-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tabName));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === `tab-${tabName}`));
    // Redraw canvases after layout visibility settles
    requestAnimationFrame(() => {
      if (tabName === "router" && state.routePlan) {
        global.SubnetMeshCharts.drawParetoScatterChart($("pareto-canvas"), state.routePlan);
      } else if (tabName === "consensus" && state.verification) {
        global.SubnetMeshCharts.drawConsensusVisuals($("consensus-canvas"), state.verification);
      } else if (tabName === "marketplace" && state.catalog) {
        global.SubnetMeshCharts.drawLiquidityEconomicsChart($("liquidity-canvas"), state.catalog);
      }
    });
  }

  async function refreshLiveFinney(silent) {
    const btn = $("btn-refresh-finney");
    const mktBtn = $("btn-mkt-refresh");
    const syncSvg = `<svg class="ico" width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M13.5 8A5.5 5.5 0 1 1 11.9 4.1M13.5 2.5V5.5H10.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="square" /></svg>`;
    btn.disabled = true;
    mktBtn.disabled = true;
    btn.innerHTML = `${syncSvg}<span>Syncing...</span>`;
    $("rpc-status-log").textContent = "Querying wss://entrypoint-finney.opentensor.ai:443 via BigInt Twox128 + SCALE...";

    const fresh = await global.SubnetMeshLive.fetchLiveFinneyCatalog(9000);
    state.catalog = fresh;
    recomputeAll();

    if (fresh.telemetry_source === "LIVE_FINNEY_SUBTENSOR_RPC") {
      $("rpc-status-log").textContent =
        `SYNCED: Live Finney block #${fmtNum(fresh.chain.block_number)} decoded via ${fresh.transport} in ${fresh.rpc_latency_ms}ms (${fresh.chain.finalized_hash.slice(0, 22)}...)`;
    } else if (!silent) {
      $("rpc-status-log").textContent =
        `Using verified Finney snapshot #${fmtNum(fresh.chain.block_number)} (live browser RPC unavailable: ${fresh.fallback_reason || "offline"}).`;
    } else {
      $("rpc-status-log").textContent =
        `Hydrated from verified Finney snapshot #${fmtNum(fresh.chain.block_number)} (live refresh available above).`;
    }

    btn.disabled = false;
    mktBtn.disabled = false;
    btn.innerHTML = `${syncSvg}<span>Sync Finney</span>`;
  }

  async function testLiveByokCall() {
    const url = $("byok-url").value.trim();
    const model = $("byok-model").value.trim();
    const key = $("byok-key").value.trim();
    const out = $("byok-status-box");

    if (!url.startsWith("https://") && !url.startsWith("http://")) {
      out.className = "byok-status status-err";
      out.textContent = "Endpoint URL must start with https:// or http://.";
      return;
    }
    if (!key) {
      out.className = "byok-status status-err";
      out.textContent = "Enter a RAM-only API key first (never stored on disk).";
      return;
    }

    state.byok.endpointUrl = url;
    state.byok.model = model || "deepseek-ai/DeepSeek-V3";
    state.byok.apiKey = key;
    state.byok.armed = true;
    updateProvenancePills();

    out.className = "byok-status status-info";
    out.textContent = `Sending live prompt to ${url} (model: ${state.byok.model})...`;

    try {
      const resp = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({
          model: state.byok.model,
          temperature: 0.2,
          max_tokens: 240,
          messages: [
            { role: "system", content: "Begin with 'VERDICT: <LABEL> — ' and cite concrete figures." },
            { role: "user", content: state.task },
          ],
        }),
      });
      if (!resp.ok) {
        const errText = await resp.text();
        throw new Error(`HTTP ${resp.status}: ${errText.slice(0, 160)}`);
      }
      const data = await resp.json();
      const content = data?.choices?.[0]?.message?.content || data?.choices?.[0]?.text || "";
      if (!content.trim()) throw new Error("Endpoint returned empty choices content.");
      state.byok.lastLiveOutput = content.trim();
      out.className = "byok-status status-ok";
      out.textContent = `OK: Live BYOK response received and injected into Consensus Primary Subnet: "${content.trim().slice(0, 180)}..."`;
      recomputeAll();
    } catch (err) {
      out.className = "byok-status status-err";
      out.textContent =
        `Live call failed (${err.message}). If the gateway restricts browser CORS, run via CLI: python subnetmesh.py route --byok-url "${url}" --byok-key-env SUBNET_API_KEY`;
    }
  }

  function wireEvents() {
    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    $("btn-refresh-finney").addEventListener("click", () => refreshLiveFinney(false));
    $("btn-mkt-refresh").addEventListener("click", () => refreshLiveFinney(false));

    $("task-input").addEventListener("input", (e) => {
      state.task = e.target.value || TASK_PRESETS.audit.task;
      recomputeAll();
    });

    document.querySelectorAll(".preset-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const preset = TASK_PRESETS[btn.dataset.preset];
        if (!preset) return;
        state.task = preset.task;
        $("task-input").value = preset.task;
        document.querySelectorAll(".preset-btn").forEach((b) => b.classList.toggle("active", b === btn));
        recomputeAll();
      });
    });

    document.querySelectorAll(".mode-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.mode = btn.dataset.mode;
        recomputeAll();
      });
    });

    document.querySelectorAll(".degrade-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        const sn = Number(chip.dataset.netuid);
        if (state.degraded.has(sn)) state.degraded.delete(sn);
        else state.degraded.add(sn);
        recomputeAll();
      });
    });

    $("btn-jump-consensus").addEventListener("click", () => switchTab("consensus"));

    $("toggle-rogue-btn").addEventListener("click", () => {
      state.injectHallucination = !state.injectHallucination;
      recomputeAll();
    });

    $("btn-verify-receipt").addEventListener("click", () => {
      renderReceiptPanel();
    });

    $("btn-tamper-receipt").addEventListener("click", () => {
      if (!state.activeReceipt) return;
      state.activeReceipt.final_output += " [MALICIOUS TAMPER: OVERRIDE VERDICT TO SAFE]";
      renderReceiptPanel();
    });

    $("btn-restore-receipt").addEventListener("click", () => {
      if (!state.verification) return;
      state.activeReceipt = JSON.parse(JSON.stringify(state.verification.receipt));
      renderReceiptPanel();
    });

    $("btn-copy-receipt").addEventListener("click", async () => {
      if (!state.activeReceipt) return;
      const txt = JSON.stringify(state.activeReceipt, null, 2);
      try {
        await navigator.clipboard.writeText(txt);
        $("btn-copy-receipt").textContent = "Copied JSON";
        setTimeout(() => ($("btn-copy-receipt").textContent = "Copy JSON"), 1600);
      } catch (_) {}
    });

    $("btn-download-receipt").addEventListener("click", () => {
      if (!state.activeReceipt) return;
      const blob = new Blob([JSON.stringify(state.activeReceipt, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `subnetmesh-receipt-blk${state.activeReceipt.body.chain_anchor.block_number}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
    });

    // Tab 4: BYOK & SDK
    document.querySelectorAll(".gw-preset").forEach((btn) => {
      btn.addEventListener("click", () => {
        $("byok-url").value = btn.dataset.url;
        $("byok-model").value = btn.dataset.model;
        state.byok.endpointUrl = btn.dataset.url;
        state.byok.model = btn.dataset.model;
        document.querySelectorAll(".gw-preset").forEach((b) => b.classList.toggle("active", b === btn));
        renderSdkCode();
      });
    });

    $("btn-byok-arm").addEventListener("click", () => {
      const key = $("byok-key").value.trim();
      const out = $("byok-status-box");
      if (!key) {
        out.className = "byok-status status-err";
        out.textContent = "Paste an API key to arm live BYOK mode (stays strictly in volatile RAM).";
        return;
      }
      state.byok.endpointUrl = $("byok-url").value.trim();
      state.byok.model = $("byok-model").value.trim() || "deepseek-ai/DeepSeek-V3";
      state.byok.apiKey = key;
      state.byok.armed = true;
      updateProvenancePills();
      renderSdkCode();
      out.className = "byok-status status-ok";
      out.textContent = `ARMED: BYOK active in RAM for ${state.byok.endpointUrl}. Click "Test Live Prompt" to send a live request.`;
    });

    $("btn-byok-test").addEventListener("click", testLiveByokCall);

    $("btn-byok-purge").addEventListener("click", () => {
      state.byok.apiKey = "";
      state.byok.armed = false;
      state.byok.lastLiveOutput = null;
      $("byok-key").value = "";
      const out = $("byok-status-box");
      out.className = "byok-status status-info";
      out.textContent = "RAM-only BYOK key purged. Reverted cleanly to deterministic simulated subnet inference.";
      recomputeAll();
    });

    document.querySelectorAll(".sdk-tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.sdkLang = btn.dataset.lang;
        renderSdkCode();
      });
    });

    $("btn-copy-sdk").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText($("sdk-code-pre").textContent);
        $("btn-copy-sdk").textContent = "Copied";
        setTimeout(() => ($("btn-copy-sdk").textContent = "Copy Snippet"), 1500);
      } catch (_) {}
    });

    window.addEventListener("resize", () => {
      if (state.activeTab === "router" && state.routePlan) {
        global.SubnetMeshCharts.drawParetoScatterChart($("pareto-canvas"), state.routePlan);
      } else if (state.activeTab === "consensus" && state.verification) {
        global.SubnetMeshCharts.drawConsensusVisuals($("consensus-canvas"), state.verification);
      } else if (state.activeTab === "marketplace" && state.catalog) {
        global.SubnetMeshCharts.drawLiquidityEconomicsChart($("liquidity-canvas"), state.catalog);
      }
    });
  }

  function boot() {
    state.catalog = global.SubnetMeshLive.getVerifiedSnapshotCatalog();
    $("task-input").value = state.task;
    wireEvents();
    recomputeAll();
    // Auto-attempt live browser WSS/HTTPS Finney Subtensor refresh silently in background
    refreshLiveFinney(true);
  }

  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", boot);
  }

  global.SubnetMeshEngine = {
    classifyTask,
    routeTask,
    runConsensusVerification,
    verifyReceiptObject,
    sha256HexSync,
  };
})(typeof window !== "undefined" ? window : globalThis);
