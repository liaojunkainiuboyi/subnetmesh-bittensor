# SubnetMesh AI — Multi-Subnet Decentralized AI Router & Verifiable Consensus Shield

> **2026 Bittensor Global Hackathon — Track 3: Build with Bittensor Subnets**  
> Real-time Pareto routing, automatic failover, cross-subnet hallucination isolation, and SHA-256 Verifiable Inference Receipts built directly on top of **live Bittensor Finney subnets (`SN-1`, `SN-4`, `SN-8`, `SN-19`, `SN-64`)**.

![SubnetMesh AI Architecture](docs/architecture.svg)

---

## Why SubnetMesh AI? (Track 3 Problem & Solution)

Developers building AI applications on Bittensor face a fragmented multi-subnet landscape:
- **SN-1 (Apex)** excels at deep reasoning & security auditing,
- **SN-4 (Targon)** delivers ultra-fast verified LLM serving,
- **SN-8 (PTN / Taoshi)** produces quantitative & macro market signals,
- **SN-19 (Nineteen)** leads decentralized vision & multimodal triage,
- **SN-64 (Chutes)** offers permissionless serverless GPU inference at the lowest cost per 1M tokens.

Hardcoding a single subnet sacrifices reliability, overpays for bulk tasks, or misses specialized capabilities—and trusting a single miner response exposes downstream workflows to hallucinations or rogue outputs.

**SubnetMesh AI** unifies active Bittensor subnets behind a single **zero-dependency** routing and verification layer:
1. **Live Bittensor Finney Subtensor RPC Telemetry (Pure `Twox128` + `SCALE`)**: Queries `https://entrypoint-finney.opentensor.ai:443` (and `wss://entrypoint-finney.opentensor.ai:443` directly from the browser!) with **zero `pip` dependencies** and **zero external CDNs**, decoding live `SubnetTAO`, `SubnetAlphaIn`, `SubnetAlphaOut`, `SubnetworkN`, `MaxAllowedUids`, `SubnetVolume`, and `Tempo`.
2. **Real-Time Economic Pareto Router & Failover Waterfall**: Combines live on-chain stake depth, active UID utilization, estimated unit cost vs. centralized frontier APIs, latency SLA, and workload capability fit across 3 deterministic modes (`Balanced Pareto`, `Lowest Cost`, `Consensus Verified`), with instant circuit-breaker failover when any subnet degrades.
3. **Multi-Subnet Consensus & Hallucination Shield**: Cross-verifies responses across 2–3 specialized subnets using shingle Jaccard similarity, relative-tolerance numeric fact matching, and verdict polarity alignment—automatically quarantining rogue/hallucinating outliers and anchoring every final response in a tamper-evident **SHA-256 Verifiable Inference Receipt** bound to the live Finney finalized block hash.

---

## Verified Live Bittensor Finney Telemetry Snapshot

Captured live from `https://entrypoint-finney.opentensor.ai:443` via `python subnetmesh.py export-snapshot` (`data/live_finney_snapshot.json`):

- **Network**: Bittensor Finney Mainnet (`node-subtensor@601`, `143` active subnets)
- **Block Height**: `#9,777,071` (`2026-12-22T08:48:31Z`)
- **Finalized Block Hash**: `0x19f75d12c51c41177d53eea6388ed69ffaeee140ff4b3af49af0536787042b46`
- **Tracked 5-Subnet Liquidity**: `455,809.12 TAO` across `1,280 / 1,280` active miner/validator UIDs

| Subnet | Name | Specialty | Live `SubnetTAO` | Live `SubnetAlphaIn` | Alpha Spot Price | Active UIDs | Tempo | Est. Cost / 1M | Calibrated SLA |
| :--- | :--- | :--- | ---: | ---: | ---: | :---: | ---: | ---: | ---: |
| **SN-1** | **Apex** | Deep Reasoning & Audit | `19,977.36 τ` | `3,998,541 α` | `0.004996 τ/α` | `256/256` | `99` | `$1.354` | `590 ms` |
| **SN-4** | **Targon** | Ultra-Fast Verified LLM | `133,000.88 τ` | `2,719,160 α` | `0.048912 τ/α` | `256/256` | `360` | `$0.598` | `177 ms` |
| **SN-8** | **PTN (Taoshi)** | Quant & Macro Signals | `95,850.75 τ` | `2,511,886 α` | `0.038159 τ/α` | `256/256` | `360` | `$0.974` | `308 ms` |
| **SN-19** | **Nineteen** | Vision & Multimodal | `27,701.96 τ` | `3,904,217 α` | `0.007095 τ/α` | `256/256` | `7200` | `$0.824` | `449 ms` |
| **SN-64** | **Chutes** | Serverless GPU Compute | `179,278.17 τ` | `3,247,405 α` | `0.055207 τ/α` | `256/256` | `360` | `$0.249` | `231 ms` |

---

## Honest Provenance & Security Design

SubnetMesh AI enforces strict visual and programmatic provenance separation:
- **On-Chain Telemetry (`LIVE_FINNEY_SUBTENSOR_RPC` / `VERIFIED_FINNEY_SNAPSHOT`)**: All block heights, finalized hashes, `SubnetTAO`, `SubnetAlphaIn`, `SubnetworkN`, `SubnetVolume`, and `Tempo` values come directly from live Bittensor Finney Subtensor RPC storage queries (never mocked or randomly generated).
- **Inference Execution (`SIMULATED_INFERENCE` / `LIVE_BYOK_ENDPOINT`)**: Works 100% out-of-the-box with zero API keys via clearly labeled deterministic multi-subnet simulation so judges can inspect routing, outlier quarantine, and receipt tamper-detection instantaneously. Users can optionally connect any OpenAI-compatible Bittensor subnet gateway (e.g., `https://llm.chutes.ai/v1/chat/completions` or `https://api.targon.com/v1/chat/completions`) using a **RAM-only BYOK key**—keys are never persisted to `localStorage`, `sessionStorage`, cookies, logs, or receipts.

---

## Quick Start (Zero `pip` Dependencies!)

### 1. Run the Standalone Dark-Mode Web App
Open `app/index.html` directly in any modern browser (or serve locally with `python -m http.server 8080 --directory app`):
- **Tab 1 — Multi-Subnet AI Router Studio**: Try all 5 1-click presets, toggle `Balanced Pareto` / `Lowest Cost` / `Consensus Verified`, click subnet outage chips to trigger instant failover, and explore the interactive HTML5 Canvas Pareto Scatter Plot.
- **Tab 2 — Consensus & Hallucination Shield**: Inspect 3-subnet responses, click **"Inject Rogue Miner Hallucination"** to watch the outlier get quarantined live, and test **"Simulate Receipt Tamper"** against the SHA-256 Verifiable Receipt.
- **Tab 3 — Live Finney Subnet Economics**: Click **"Fetch Live Finney RPC (WSS/HTTPS)"** to decode real-time Finney chain storage directly in your browser using pure-JS BigInt `Twox128` + `SCALE`.
- **Tab 4 — BYOK Live Connector & SDK Export**: Connect an optional RAM-only Chutes/Targon key or copy ready-to-run Python CLI, Python SDK, cURL, and JavaScript snippets.

### 2. Run the Zero-Dependency Python CLI

```bash
# Query live Bittensor Finney RPC for SN-1, SN-4, SN-8, SN-19, SN-64
python subnetmesh.py live-catalog

# Route a smart contract audit across 3 subnets with rogue hallucination injection + SHA-256 receipt
python subnetmesh.py route \
  --task "DeFi Smart Contract Audit for reentrancy and oracle staleness" \
  --mode consensus \
  --inject-hallucination \
  --receipt-out receipt.json

# Verify receipt integrity (returns exit code 0 if valid, 1 if tampered)
python subnetmesh.py verify-receipt --file receipt.json

# Refresh verified live Finney snapshot JSON
python subnetmesh.py export-snapshot --out data/live_finney_snapshot.json
```

### 3. Run the 37-Test Unit & Live Finney RPC Suite

```bash
python tests/test_subnetmesh.py
```

Verified result: **`37 / 37 PASS`** in `~1.8s`, covering pure-Python `xxHash64`/`Twox128`/`SCALE`, live Finney RPC decoding across `SN-1, 4, 8, 19, 64`, deterministic Pareto routing across all 3 modes, failover cascades, rogue hallucination quarantine across all 5 domains, SHA-256 receipt tamper rejection, RAM-only BYOK secret isolation, and CLI `--json` parity.

---

## Repository Layout

```text
bittensor-subnetmesh/
├── core/
│   ├── live_subnets.py         # Pure-Python xxHash64/Twox128 + SCALE + Live Finney Batch RPC
│   ├── router_engine.py        # Multi-subnet Pareto Router, Cost Savings & Failover Waterfall
│   └── consensus_verifier.py   # Cross-Subnet Agreement, Outlier Shield, SHA-256 Receipt & BYOK
├── app/
│   ├── index.html              # Standalone 4-tab dark-mode GitHub Pages app (0 external CDNs)
│   ├── styles.css              # Electric Violet (#8B5CF6) + Mint (#00F0B5) + Deep Space (#05070E)
│   └── js/
│       ├── subnets-live.js     # Pure-JS BigInt Twox128 + Live Finney WSS/HTTPS RPC client
│       ├── charts.js           # Custom HTML5 Canvas Pareto Scatter, Consensus Radar & Liquidity Chart
│       └── router-app.js       # 4-tab UI engine, Hallucination Shield, SHA-256 verifier & SDK export
├── data/
│   └── live_finney_snapshot.json  # Genuinely captured live Finney RPC snapshot (Block #9,777,071)
├── docs/
│   └── architecture.svg        # 1200x720 technical architecture diagram
├── tests/
│   └── test_subnetmesh.py      # 37 unit + live Finney RPC integration tests
├── subnetmesh.py               # Zero-dependency CLI
├── HACKQUEST_SUBMISSION.md     # Track 3 HackQuest submission package
└── LICENSE                     # MIT License (2026 junkai liao)
```

---

## License

MIT License — Copyright (c) 2026 junkai liao. See [LICENSE](LICENSE).
