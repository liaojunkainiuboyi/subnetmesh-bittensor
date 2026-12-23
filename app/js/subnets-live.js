/**
 * SubnetMesh AI — Browser Live Bittensor Finney Subtensor RPC Client
 *
 * Implements pure-JS BigInt xxHash64 / Substrate Twox128 + SCALE uint decoding
 * to query LIVE Bittensor Finney Mainnet storage directly from the browser via
 * WebSocket (wss://entrypoint-finney.opentensor.ai:443) with HTTPS JSON-RPC
 * fallback, hydrated initially from our genuinely captured live Finney snapshot
 * (Block #9,777,071) so the UI renders instantaneously with real on-chain data.
 */
(function (global) {
  "use strict";

  const FINNEY_WSS_URL = "wss://entrypoint-finney.opentensor.ai:443";
  const FINNEY_HTTPS_URL = "https://entrypoint-finney.opentensor.ai:443";
  const RAO_PER_TAO = 1_000_000_000;
  const TARGET_NETUIDS = [1, 4, 8, 19, 64];

  const SUBNET_PROFILES = {
    1: {
      netuid: 1,
      code: "SN-1",
      name: "Apex",
      category: "Deep Reasoning & Audit",
      tagline: "Multi-step reasoning, smart-contract security auditing & adversarial critique",
      modalities: ["text", "code", "security-audit", "reasoning"],
      strengths: ["multi-step reasoning", "smart contract audit", "formal verification", "policy compliance"],
      base_latency_ms: 620,
      base_cost_per_1m_usd: 1.35,
      quality_tier: 96,
      centralized_benchmark: { name: "Frontier Reasoning API (o3/Opus tier)", cost_per_1m_usd: 15.0 },
      default_gateway: "https://api.apex.subnet1.example/v1/chat/completions",
      color: "#4338CA",
    },
    4: {
      netuid: 4,
      code: "SN-4",
      name: "Targon",
      category: "Ultra-Fast Verified LLM",
      tagline: "High-throughput verified LLM serving with sub-250ms TTFT & massive stake liquidity",
      modalities: ["text", "code", "streaming", "reasoning"],
      strengths: ["low-latency chat", "verified llm inference", "code generation", "real-time agents"],
      base_latency_ms: 210,
      base_cost_per_1m_usd: 0.58,
      quality_tier: 91,
      centralized_benchmark: { name: "GPT-4o / Sonnet Frontier API", cost_per_1m_usd: 7.5 },
      default_gateway: "https://api.targon.com/v1/chat/completions",
      color: "#0F766E",
    },
    8: {
      netuid: 8,
      code: "SN-8",
      name: "PTN (Taoshi)",
      category: "Quantitative Market Signals",
      tagline: "Decentralized ensemble alpha, macro regime detection & quantitative risk signals",
      modalities: ["text", "quant", "timeseries", "risk-scoring"],
      strengths: ["macro market signals", "crypto & fx forecasting", "portfolio risk", "volatility regime"],
      base_latency_ms: 340,
      base_cost_per_1m_usd: 0.95,
      quality_tier: 93,
      centralized_benchmark: { name: "Institutional Quant Signal API", cost_per_1m_usd: 12.0 },
      default_gateway: "https://api.taoshi.io/v1/signals",
      color: "#0369A1",
    },
    19: {
      netuid: 19,
      code: "SN-19",
      name: "Nineteen",
      category: "Vision & Multimodal Inference",
      tagline: "High-speed decentralized vision-language & multimodal inference subnet",
      modalities: ["vision", "image", "multimodal", "text"],
      strengths: ["medical image triage", "document ocr & charts", "visual inspection", "multimodal reasoning"],
      base_latency_ms: 480,
      base_cost_per_1m_usd: 0.82,
      quality_tier: 90,
      centralized_benchmark: { name: "Centralized Vision-LLM API", cost_per_1m_usd: 9.0 },
      default_gateway: "https://api.nineteen.ai/v1/chat/completions",
      color: "#9D174D",
    },
    64: {
      netuid: 64,
      code: "SN-64",
      name: "Chutes",
      category: "Serverless GPU Compute",
      tagline: "Permissionless serverless GPU inference — deepest TAO liquidity & lowest cost/1M tokens",
      modalities: ["text", "code", "batch", "multimodal", "open-weights"],
      strengths: ["batch summarization", "ultra-low-cost open weights", "serverless gpu", "openai-compatible"],
      base_latency_ms: 265,
      base_cost_per_1m_usd: 0.24,
      quality_tier: 89,
      centralized_benchmark: { name: "Managed Cloud GPU / GPT-4o API", cost_per_1m_usd: 7.5 },
      default_gateway: "https://llm.chutes.ai/v1/chat/completions",
      color: "#B45309",
    },
  };

  // Genuinely captured live Finney Subtensor RPC snapshot (exported from core/live_subnets.py)
  // Block #9,777,071 | node-subtensor@601 | 2026-12-22T08:48:31Z
  const VERIFIED_FINNEY_SNAPSHOT = {
    schema_version: "subnetmesh-catalog-v1",
    telemetry_source: "VERIFIED_FINNEY_SNAPSHOT",
    rpc_endpoint: FINNEY_HTTPS_URL,
    rpc_latency_ms: 1245.0,
    fetched_at_utc: "2026-12-22T08:48:31Z",
    chain: {
      network: "Bittensor Finney Mainnet",
      block_number: 9777071,
      finalized_hash: "0x19f75d12c51c41177d53eea6388ed69ffaeee140ff4b3af49af0536787042b46",
      parent_hash: "0xec05c1c208e88a331e1eea2166b9983a889201878f3f48aeac21e8e47cc7a24b",
      state_root: "0xff5cdf8c85dfaa89c5bb22c517a8e6fe801006634a8bdaa315f2c88617d06cb4",
      spec_name: "node-subtensor",
      spec_version: 601,
      total_networks: 143,
    },
    raw_subnets: {
      1: {
        subnet_tao_rao: 19977358418865,
        subnet_alpha_in_rao: 3998541184504391,
        subnet_alpha_out_rao: 2623878051958791,
        subnetwork_n: 256,
        max_allowed_uids: 256,
        subnet_volume_rao: 870411905833226,
        tempo: 99,
      },
      4: {
        subnet_tao_rao: 133000878262804,
        subnet_alpha_in_rao: 2719160410339355,
        subnet_alpha_out_rao: 4286164517666061,
        subnetwork_n: 256,
        max_allowed_uids: 256,
        subnet_volume_rao: 2601803931945698,
        tempo: 360,
      },
      8: {
        subnet_tao_rao: 95850747541110,
        subnet_alpha_in_rao: 2511886362375225,
        subnet_alpha_out_rao: 4324684737229113,
        subnetwork_n: 256,
        max_allowed_uids: 256,
        subnet_volume_rao: 1646813357105184,
        tempo: 360,
      },
      19: {
        subnet_tao_rao: 27701957947772,
        subnet_alpha_in_rao: 3904217294154998,
        subnet_alpha_out_rao: 2857085013430069,
        subnetwork_n: 256,
        max_allowed_uids: 256,
        subnet_volume_rao: 1717403674137283,
        tempo: 7200,
      },
      64: {
        subnet_tao_rao: 179278174355879,
        subnet_alpha_in_rao: 3247405074434438,
        subnet_alpha_out_rao: 3740209163309755,
        subnetwork_n: 256,
        max_allowed_uids: 256,
        subnet_volume_rao: 5276253214886107,
        tempo: 360,
      },
    },
  };

  // -------------------------------------------------------------------------
  // Pure-JS BigInt xxHash64 & Substrate Twox128 Storage Key Encoder
  // -------------------------------------------------------------------------
  const P1 = 11400714785074694791n;
  const P2 = 14029467366897019727n;
  const P3 = 1609587929392839161n;
  const P4 = 9650029242287828579n;
  const P5 = 2870177450012600261n;
  const M64 = 0xffffffffffffffffn;

  function rotl64(x, r) {
    const shift = BigInt(r);
    return ((x << shift) | (x >> (64n - shift))) & M64;
  }

  function readU64LE(bytes, off) {
    let v = 0n;
    for (let i = 7; i >= 0; i--) {
      v = (v << 8n) | BigInt(bytes[off + i]);
    }
    return v;
  }

  function readU32LE(bytes, off) {
    return (
      BigInt(bytes[off]) |
      (BigInt(bytes[off + 1]) << 8n) |
      (BigInt(bytes[off + 2]) << 16n) |
      (BigInt(bytes[off + 3]) << 24n)
    );
  }

  function xxhRound(acc, lane) {
    acc = (acc + ((lane * P2) & M64)) & M64;
    acc = rotl64(acc, 31);
    return (acc * P1) & M64;
  }

  function xxhMerge(acc, val) {
    acc ^= xxhRound(0n, val);
    return ((acc * P1) + P4) & M64;
  }

  function xxhash64Bytes(bytes, seedBig) {
    const len = bytes.length;
    let p = 0;
    let h64;
    if (len >= 32) {
      let v1 = (seedBig + P1 + P2) & M64;
      let v2 = (seedBig + P2) & M64;
      let v3 = seedBig & M64;
      let v4 = (seedBig - P1) & M64;
      while (p <= len - 32) {
        v1 = xxhRound(v1, readU64LE(bytes, p));
        v2 = xxhRound(v2, readU64LE(bytes, p + 8));
        v3 = xxhRound(v3, readU64LE(bytes, p + 16));
        v4 = xxhRound(v4, readU64LE(bytes, p + 24));
        p += 32;
      }
      h64 = (rotl64(v1, 1) + rotl64(v2, 7) + rotl64(v3, 12) + rotl64(v4, 18)) & M64;
      h64 = xxhMerge(h64, v1);
      h64 = xxhMerge(h64, v2);
      h64 = xxhMerge(h64, v3);
      h64 = xxhMerge(h64, v4);
    } else {
      h64 = (seedBig + P5) & M64;
    }

    h64 = (h64 + BigInt(len)) & M64;

    while (p <= len - 8) {
      h64 ^= xxhRound(0n, readU64LE(bytes, p));
      h64 = ((rotl64(h64, 27) * P1) + P4) & M64;
      p += 8;
    }
    if (p <= len - 4) {
      h64 ^= (readU32LE(bytes, p) * P1) & M64;
      h64 = ((rotl64(h64, 23) * P2) + P3) & M64;
      p += 4;
    }
    while (p < len) {
      h64 ^= (BigInt(bytes[p]) * P5) & M64;
      h64 = (rotl64(h64, 11) * P1) & M64;
      p += 1;
    }

    h64 ^= h64 >> 33n;
    h64 = (h64 * P2) & M64;
    h64 ^= h64 >> 29n;
    h64 = (h64 * P3) & M64;
    h64 ^= h64 >> 32n;
    return h64;
  }

  function u64ToLEHex(valBig) {
    let hex = "";
    let v = valBig;
    for (let i = 0; i < 8; i++) {
      hex += Number(v & 0xffn).toString(16).padStart(2, "0");
      v >>= 8n;
    }
    return hex;
  }

  function twox128Hex(str) {
    const bytes = new TextEncoder().encode(str);
    return u64ToLEHex(xxhash64Bytes(bytes, 0n)) + u64ToLEHex(xxhash64Bytes(bytes, 1n));
  }

  function buildStorageKey(pallet, item, netuid) {
    let hex = twox128Hex(pallet) + twox128Hex(item);
    if (typeof netuid === "number") {
      const lo = (netuid & 0xff).toString(16).padStart(2, "0");
      const hi = ((netuid >> 8) & 0xff).toString(16).padStart(2, "0");
      hex += lo + hi;
    }
    return "0x" + hex;
  }

  function scaleDecodeUintNumber(hexStr) {
    if (!hexStr || typeof hexStr !== "string") return 0;
    const clean = hexStr.startsWith("0x") ? hexStr.slice(2) : hexStr;
    let val = 0n;
    for (let i = clean.length - 2; i >= 0; i -= 2) {
      val = (val << 8n) | BigInt(parseInt(clean.slice(i, i + 2), 16));
    }
    return Number(val);
  }

  function deriveSubnetEconomics(netuid, rawChain) {
    const profile = SUBNET_PROFILES[netuid];
    const taoRao = Number(rawChain.subnet_tao_rao || 0);
    const alphaInRao = Number(rawChain.subnet_alpha_in_rao || 0);
    const alphaOutRao = Number(rawChain.subnet_alpha_out_rao || 0);
    const volRao = Number(rawChain.subnet_volume_rao || 0);
    const activeUids = Number(rawChain.subnetwork_n || 0);
    const maxUids = Math.max(1, Number(rawChain.max_allowed_uids || 256));
    const tempo = Number(rawChain.tempo || 360);

    const subnetTao = Number((taoRao / RAO_PER_TAO).toFixed(4));
    const subnetAlphaIn = Number((alphaInRao / RAO_PER_TAO).toFixed(4));
    const subnetAlphaOut = Number((alphaOutRao / RAO_PER_TAO).toFixed(4));
    const subnetVolumeTao = Number((volRao / RAO_PER_TAO).toFixed(2));
    const alphaSpot = alphaInRao > 0 ? Number((taoRao / alphaInRao).toFixed(6)) : 0;
    const util = Number(Math.min(1.0, activeUids / maxUids).toFixed(4));

    const taoDepthComp = Math.min(100, (Math.log10(Math.max(1, subnetTao)) / Math.log10(250000)) * 100);
    const capComp = util * 100;
    const volComp = Math.min(100, (Math.log10(Math.max(1, subnetVolumeTao)) / Math.log10(10000000)) * 100);
    const economicDepthScore = Number((0.5 * taoDepthComp + 0.3 * capComp + 0.2 * volComp).toFixed(2));

    const capPenaltyMs = Math.floor((1.0 - util) * 180);
    const depthBonusMs = Math.floor(Math.min(35, (economicDepthScore / 100) * 35));
    const calibratedLatencyMs = Math.max(120, Math.floor(profile.base_latency_ms + capPenaltyMs - depthBonusMs));

    const reliabilityPct = Number(
      Math.min(99.95, 96.2 + 2.45 * util + 1.25 * (economicDepthScore / 100)).toFixed(2)
    );
    const congestionMult = 1.0 + Math.min(0.08, alphaSpot * 0.65);
    const estCostPer1m = Number((profile.base_cost_per_1m_usd * congestionMult).toFixed(3));

    return {
      ...profile,
      onchain: {
        subnet_tao_rao: taoRao,
        subnet_tao: subnetTao,
        subnet_alpha_in_rao: alphaInRao,
        subnet_alpha_in: subnetAlphaIn,
        subnet_alpha_out_rao: alphaOutRao,
        subnet_alpha_out: subnetAlphaOut,
        alpha_spot_price_tao: alphaSpot,
        subnetwork_n: activeUids,
        max_allowed_uids: maxUids,
        utilization_ratio: util,
        subnet_volume_rao: volRao,
        subnet_volume_tao: subnetVolumeTao,
        tempo_blocks: tempo,
      },
      routing_metrics: {
        economic_depth_score: economicDepthScore,
        calibrated_latency_ms: calibratedLatencyMs,
        reliability_sla_pct: reliabilityPct,
        est_cost_per_1m_usd: estCostPer1m,
      },
    };
  }

  function buildCatalogFromRaw(meta, rawByNetuid) {
    const subnets = TARGET_NETUIDS.map((sn) => deriveSubnetEconomics(sn, rawByNetuid[sn] || {}));
    const totalTrackedTao = Number(subnets.reduce((acc, s) => acc + s.onchain.subnet_tao, 0).toFixed(4));
    const totalActiveUids = subnets.reduce((acc, s) => acc + s.onchain.subnetwork_n, 0);
    return {
      schema_version: "subnetmesh-catalog-v1",
      telemetry_source: meta.telemetry_source,
      rpc_endpoint: meta.rpc_endpoint,
      rpc_latency_ms: meta.rpc_latency_ms,
      fetched_at_utc: meta.fetched_at_utc,
      transport: meta.transport || "SNAPSHOT",
      chain: meta.chain,
      summary: {
        tracked_subnet_count: subnets.length,
        tracked_netuids: TARGET_NETUIDS.slice(),
        total_tracked_tao: totalTrackedTao,
        total_active_uids: totalActiveUids,
      },
      subnets,
    };
  }

  function getVerifiedSnapshotCatalog() {
    return buildCatalogFromRaw(
      {
        telemetry_source: "VERIFIED_FINNEY_SNAPSHOT",
        rpc_endpoint: VERIFIED_FINNEY_SNAPSHOT.rpc_endpoint,
        rpc_latency_ms: VERIFIED_FINNEY_SNAPSHOT.rpc_latency_ms,
        fetched_at_utc: VERIFIED_FINNEY_SNAPSHOT.fetched_at_utc,
        transport: "VERIFIED_SNAPSHOT",
        chain: { ...VERIFIED_FINNEY_SNAPSHOT.chain },
      },
      VERIFIED_FINNEY_SNAPSHOT.raw_subnets
    );
  }

  function buildRpcBatchPayload() {
    const items = [
      ["SubnetTAO", "subnet_tao_rao"],
      ["SubnetAlphaIn", "subnet_alpha_in_rao"],
      ["SubnetAlphaOut", "subnet_alpha_out_rao"],
      ["SubnetworkN", "subnetwork_n"],
      ["MaxAllowedUids", "max_allowed_uids"],
      ["SubnetVolume", "subnet_volume_rao"],
      ["Tempo", "tempo"],
    ];
    const reqs = [
      { jsonrpc: "2.0", id: "header", method: "chain_getHeader", params: [] },
      { jsonrpc: "2.0", id: "finalized", method: "chain_getFinalizedHead", params: [] },
      { jsonrpc: "2.0", id: "runtime", method: "state_getRuntimeVersion", params: [] },
      {
        jsonrpc: "2.0",
        id: "total_networks",
        method: "state_getStorage",
        params: [buildStorageKey("SubtensorModule", "TotalNetworks")],
      },
    ];
    for (const sn of TARGET_NETUIDS) {
      for (const [storageName] of items) {
        reqs.push({
          jsonrpc: "2.0",
          id: `${sn}:${storageName}`,
          method: "state_getStorage",
          params: [buildStorageKey("SubtensorModule", storageName, sn)],
        });
      }
    }
    return { reqs, items };
  }

  function decodeRpcResults(byId, items, transport, rpcEndpoint, latencyMs) {
    const header = byId.header;
    const runtime = byId.runtime;
    if (!header || !runtime) {
      throw new Error("Incomplete Finney RPC header/runtime payload");
    }
    const rawByNetuid = {};
    for (const sn of TARGET_NETUIDS) {
      rawByNetuid[sn] = {};
      for (const [storageName, fieldKey] of items) {
        rawByNetuid[sn][fieldKey] = scaleDecodeUintNumber(byId[`${sn}:${storageName}`]);
      }
    }
    return buildCatalogFromRaw(
      {
        telemetry_source: "LIVE_FINNEY_SUBTENSOR_RPC",
        rpc_endpoint: rpcEndpoint,
        rpc_latency_ms: Math.round(latencyMs),
        fetched_at_utc: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
        transport,
        chain: {
          network: "Bittensor Finney Mainnet",
          block_number: parseInt(header.number, 16),
          finalized_hash: String(byId.finalized || ""),
          parent_hash: String(header.parentHash || ""),
          state_root: String(header.stateRoot || ""),
          spec_name: String(runtime.specName || "node-subtensor"),
          spec_version: Number(runtime.specVersion || 0),
          total_networks: scaleDecodeUintNumber(byId.total_networks),
        },
      },
      rawByNetuid
    );
  }

  function fetchViaWebSocket(reqs, items, timeoutMs) {
    return new Promise((resolve, reject) => {
      if (typeof WebSocket === "undefined") {
        reject(new Error("WebSocket API unavailable"));
        return;
      }
      const t0 = performance.now();
      let settled = false;
      const byId = {};
      let received = 0;
      const ws = new WebSocket(FINNEY_WSS_URL);

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          try { ws.close(); } catch (_) {}
          reject(new Error("Finney WebSocket RPC timed out"));
        }
      }, timeoutMs);

      ws.onopen = () => {
        for (const r of reqs) {
          ws.send(JSON.stringify(r));
        }
      };

      ws.onmessage = (ev) => {
        if (settled) return;
        try {
          const msg = JSON.parse(ev.data);
          if (msg && msg.id !== undefined) {
            if (msg.error) {
              throw new Error(msg.error.message || "RPC error");
            }
            byId[String(msg.id)] = msg.result;
            received += 1;
            if (received >= reqs.length) {
              settled = true;
              clearTimeout(timer);
              try { ws.close(); } catch (_) {}
              resolve(decodeRpcResults(byId, items, "WSS_DIRECT", FINNEY_WSS_URL, performance.now() - t0));
            }
          }
        } catch (err) {
          settled = true;
          clearTimeout(timer);
          try { ws.close(); } catch (_) {}
          reject(err);
        }
      };

      ws.onerror = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(new Error("Finney WebSocket connection error"));
        }
      };
    });
  }

  async function fetchViaHttps(reqs, items, timeoutMs) {
    const t0 = performance.now();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const resp = await fetch(FINNEY_HTTPS_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(reqs),
        signal: ctrl.signal,
      });
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }
      const arr = await resp.json();
      if (!Array.isArray(arr)) {
        throw new Error("Non-array batch JSON-RPC response");
      }
      const byId = {};
      for (const item of arr) {
        if (item.error) throw new Error(item.error.message || "RPC error");
        byId[String(item.id)] = item.result;
      }
      return decodeRpcResults(byId, items, "HTTPS_BATCH", FINNEY_HTTPS_URL, performance.now() - t0);
    } finally {
      clearTimeout(timer);
    }
  }

  async function fetchLiveFinneyCatalog(timeoutMs = 9000) {
    const { reqs, items } = buildRpcBatchPayload();
    try {
      return await fetchViaWebSocket(reqs, items, timeoutMs);
    } catch (wsErr) {
      try {
        return await fetchViaHttps(reqs, items, timeoutMs);
      } catch (httpErr) {
        const snap = getVerifiedSnapshotCatalog();
        snap.fallback_reason = `WSS: ${wsErr.message}; HTTPS: ${httpErr.message}`;
        return snap;
      }
    }
  }

  global.SubnetMeshLive = {
    FINNEY_WSS_URL,
    FINNEY_HTTPS_URL,
    TARGET_NETUIDS,
    SUBNET_PROFILES,
    buildStorageKey,
    twox128Hex,
    scaleDecodeUintNumber,
    getVerifiedSnapshotCatalog,
    fetchLiveFinneyCatalog,
  };
})(typeof window !== "undefined" ? window : globalThis);
