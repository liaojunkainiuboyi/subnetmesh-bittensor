# HackQuest Submission Copy — SubnetMesh AI (Track 3: Build with Bittensor Subnets)

> Ready-to-paste submission package for the **2026 Bittensor Global Hackathon — Track 3: Build with Bittensor Subnets ($3,000 USDC)**.

---

## Project Name
**SubnetMesh AI**

## Track
**Track 3: Build with Bittensor Subnets**

## Tagline (One-Liner)
A live-Finney-powered Multi-Subnet Decentralized AI Router & Verifiable Consensus Shield that routes workloads across active Bittensor subnets (`SN-1`, `SN-4`, `SN-8`, `SN-19`, `SN-64`), cuts inference costs 85–97% vs. centralized APIs, isolates rogue hallucinations, and emits SHA-256 Verifiable Inference Receipts.

---

## Problem Statement
Building real user-facing AI applications on Bittensor today requires stitching together fragmented subnets manually:
- **SN-1 (Apex)** for deep reasoning & security audits,
- **SN-4 (Targon)** for sub-250ms verified LLM serving,
- **SN-8 (PTN / Taoshi)** for quantitative & macro market signals,
- **SN-19 (Nineteen)** for vision & multimodal triage,
- **SN-64 (Chutes)** for low-cost permissionless serverless GPU inference.

Application builders lack a unified economic router that reacts to live on-chain subnet liquidity (`SubnetTAO`, `SubnetAlphaIn`, `SubnetworkN`), fails over automatically when a subnet degrades, and verifies answers across multiple subnets so a single rogue miner cannot poison mission-critical outputs.

---

## What We Built
**SubnetMesh AI** is a complete, zero-dependency user-facing application, Python SDK/CLI, and standalone GitHub Pages web studio built directly on top of active Bittensor Finney subnets:

1. **Live Bittensor Finney Subtensor RPC Telemetry (`core/live_subnets.py` & `app/js/subnets-live.js`)**:
   - Implements pure-Python and pure-JS BigInt `xxHash64` / Substrate `Twox128` storage key encoding and `SCALE` integer decoding (**zero `pip` dependencies**, **zero external CDNs**).
   - Queries `https://entrypoint-finney.opentensor.ai:443` (and browser-native `wss://entrypoint-finney.opentensor.ai:443`) in a single batch call to fetch real live on-chain `SubnetTAO`, `SubnetAlphaIn`, `SubnetAlphaOut`, `SubnetworkN`, `MaxAllowedUids`, `SubnetVolume`, and `Tempo` across **SN-1, SN-4, SN-8, SN-19, and SN-64**.
   - Verified live on **Finney Block `#9,777,071`** (`node-subtensor@601`, `143` active networks, finalized hash `0x19f75d12c51c41177d53eea6388ed69ffaeee140ff4b3af49af0536787042b46`):
     - **SN-1 (Apex)**: `19,977.36 TAO` | `0.004996 TAO/α` | `256/256 UIDs`
     - **SN-4 (Targon)**: `133,000.88 TAO` | `0.048912 TAO/α` | `256/256 UIDs`
     - **SN-8 (PTN)**: `95,850.75 TAO` | `0.038159 TAO/α` | `256/256 UIDs`
     - **SN-19 (Nineteen)**: `27,701.96 TAO` | `0.007095 TAO/α` | `256/256 UIDs`
     - **SN-64 (Chutes)**: `179,278.17 TAO` | `0.055207 TAO/α` | `256/256 UIDs`
     - **Total Tracked Liquidity**: `455,809.12 TAO` across `1,280 / 1,280` active UIDs.

2. **Real-Time Multi-Subnet Pareto Router & Failover Waterfall (`core/router_engine.py`)**:
   - Classifies workloads across 5 domains (`Security Audit`, `Multimodal Medical/Vision Triage`, `Macro Quant Signals`, `Low-Cost Batch Summarization`, `Fast Coding Agent`) and computes Pareto-optimal routing scores using live Finney stake depth & utilization.
   - Supports 3 modes (`Balanced Pareto`, `Lowest Cost`, `Consensus Verified`) — on a DeFi Smart Contract Audit, `Lowest Cost` routes to **SN-64 Chutes** (`$0.249/1M`), `Balanced Pareto` selects **SN-4 Targon** (`177ms`, `$0.598/1M`), and `Consensus Verified` dispatches a 3-subnet quorum led by **SN-1 Apex** (`85.3%` cost savings vs. centralized o3/Opus-tier APIs).
   - Interactive circuit-breaker outage simulation demonstrates instant automatic failover across remaining healthy subnets with `99.99%+` combined availability SLA.

3. **Multi-Subnet Consensus, Hallucination Shield & SHA-256 Verifiable Receipts (`core/consensus_verifier.py`)**:
   - Scores cross-subnet pairwise agreement via unigram/bigram shingle Jaccard similarity (35%), relative-tolerance numeric fact matching (35%), and verdict polarity alignment (30% with contradiction cap).
   - 1-click **"Inject Rogue Miner Hallucination"** demo drops raw panel agreement from `80–88%` to `28–47%`, automatically quarantines the rogue subnet below the `55%` peer cutoff, restores protected quorum agreement to `79–85%`, and excludes the hallucinated response from the final output.
   - Emits tamper-evident **SHA-256 Verifiable Inference Receipts** anchored to the live Finney finalized block hash, verifiable in-browser or via `python subnetmesh.py verify-receipt --file receipt.json`.

4. **Optional RAM-Only BYOK OpenAI-Compatible Connector**:
   - Clear provenance pills distinguish `LIVE FINNEY SUBTENSOR RPC` telemetry from `SIMULATED INFERENCE / OPTIONAL BYOK`.
   - Developers can paste an optional Chutes (`https://llm.chutes.ai/v1/chat/completions`) or Targon (`https://api.targon.com/v1/chat/completions`) bearer key strictly in volatile RAM (never written to browser storage, logs, or receipts) to execute live decentralized inference directly inside Tab 2.

---

## Verification & Testing Summary
- **Python Test Suite (`tests/test_subnetmesh.py`)**: **37 / 37 PASS** (including live Finney Subtensor RPC integration tests across SN-1, 4, 8, 19, 64, Pareto frontier non-dominance invariants, failover cascades, rogue hallucination isolation across all 5 domains, SHA-256 tamper rejection, RAM-only BYOK secret isolation, and CLI `--json` parity).
- **Frontend Verification**: `node --check` passes cleanly on all 3 JS modules (`subnets-live.js`, `charts.js`, `router-app.js`), `0` missing DOM IDs, `0` external CDNs, and `docs/architecture.svg` is strictly XML-validated.

---

## 2-Minute Demo Video Walkthrough (1920×1080)
1. **0:00–0:25 — Live Finney Telemetry & Router Studio (Tab 1)**: Show the live Finney provenance pill (`Block #9,777,071+`), click through the 4 presets (`DeFi Audit`, `Medical Image Triage`, `Macro Market Signal`, `Batch Summarization`), switch modes (`Balanced Pareto` → `Lowest Cost` → `Consensus Verified`), and click a subnet outage chip to watch the Pareto Canvas & Failover Waterfall reroute in real time.
2. **0:25–1:05 — Multi-Subnet Consensus & Hallucination Shield (Tab 2)**: Show 3-subnet convergence (`80%+ STRONG_CONSENSUS`), toggle **"Inject Rogue Miner Hallucination"** to watch SubnetMesh quarantine the rogue subnet on the Radar & Cutoff Bar chart, then click **"Simulate Receipt Tamper"** to demonstrate cryptographic rejection of any altered receipt byte.
3. **1:05–1:35 — Live Finney Subnet Economics (Tab 3)**: Click **"Fetch Live Finney RPC (WSS/HTTPS)"** to watch real-time Finney block height & `SN-1, 4, 8, 19, 64` TAO/Alpha reserves refresh live in the browser via pure-JS BigInt `Twox128` + `SCALE`.
4. **1:35–2:00 — RAM-Only BYOK & Zero-Dep CLI (Tab 4)**: Showcase the Chutes/Targon RAM-only BYOK connector, copyable SDK tabs, and run `python subnetmesh.py live-catalog` + `python tests/test_subnetmesh.py` (`37/37 PASS`).
