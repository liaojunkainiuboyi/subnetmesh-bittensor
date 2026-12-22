"""Multi-Subnet Pareto Router, Cost Savings Engine, and Failover Waterfall Planner.

Routes AI workloads across active Bittensor subnets (SN-1 Apex, SN-4 Targon, SN-8 PTN,
SN-19 Nineteen, SN-64 Chutes) using live on-chain Subtensor economics (SubnetTAO,
SubnetAlphaIn, SubnetworkN, Tempo) and real-time Pareto frontier scoring.
"""

from __future__ import annotations

import re
from typing import Any, Dict, Iterable, List, Optional, Sequence, Tuple

VALID_MODES = ("balanced", "cost", "consensus")

CENTRALIZED_BASELINES: Dict[str, Dict[str, Any]] = {
    "gpt-4o": {"label": "Centralized Frontier API (GPT-4o blended)", "cost_per_1m_usd": 7.50, "latency_ms": 540},
    "claude-sonnet": {"label": "Centralized Frontier API (Claude Sonnet blended)", "cost_per_1m_usd": 9.00, "latency_ms": 610},
    "reasoning-tier": {"label": "Centralized Reasoning API (o3/Opus tier)", "cost_per_1m_usd": 15.00, "latency_ms": 1450},
}

# Domain classification patterns with per-subnet capability affinity (0..100).
TASK_PROFILES: Dict[str, Dict[str, Any]] = {
    "security_audit": {
        "label": "Smart Contract / Security Audit & Deep Reasoning",
        "keywords": (
            "audit", "solidity", "reentrancy", "defi", "smart contract", "vulnerability",
            "exploit", "invariant", "formal", "proof", "theorem", "compliance", "legal", "security",
        ),
        "affinities": {1: 99, 4: 80, 64: 66, 8: 52, 19: 42},
        "recommended_baseline": "reasoning-tier",
    },
    "vision_multimodal": {
        "label": "Multimodal Vision / Medical & Document Triage",
        "keywords": (
            "image", "vision", "xray", "x-ray", "mri", "radiology", "medical", "triage",
            "scan", "photo", "screenshot", "ocr", "chart", "multimodal", "diagram", "visual",
        ),
        "affinities": {19: 99, 64: 64, 4: 62, 1: 60, 8: 35},
        "recommended_baseline": "claude-sonnet",
    },
    "quant_signals": {
        "label": "Real-Time Macro & Quantitative Market Signals",
        "keywords": (
            "market", "macro", "quant", "signal", "trading", "btc", "tao", "eth", "volatility",
            "yield", "portfolio", "alpha", "hedge", "liquidity", "price", "forecast", "var", "risk",
        ),
        "affinities": {8: 99, 1: 76, 4: 68, 64: 62, 19: 38},
        "recommended_baseline": "claude-sonnet",
    },
    "batch_serverless": {
        "label": "High-Volume Batch Summarization & Extraction",
        "keywords": (
            "batch", "summarize", "summarization", "bulk", "cheap", "low-cost", "low cost",
            "extract", "classify", "pipeline", "throughput", "100k", "million", "embeddings", "serverless",
        ),
        "affinities": {64: 99, 4: 86, 19: 70, 1: 70, 8: 50},
        "recommended_baseline": "gpt-4o",
    },
    "fast_llm": {
        "label": "Low-Latency Interactive LLM & Agent Execution",
        "keywords": (
            "chat", "fast", "realtime", "real-time", "agent", "assistant", "code", "api",
            "streaming", "rag", "copilot", "low latency", "qa",
        ),
        "affinities": {4: 99, 64: 84, 1: 82, 19: 62, 8: 55},
        "recommended_baseline": "gpt-4o",
    },
}


def classify_task(task: str) -> Dict[str, Any]:
    """Deterministically classify a user task into a Bittensor subnet workload profile."""
    lowered = task.lower().strip()
    tokens = re.findall(r"[a-z0-9\-]+", lowered)
    best_domain = "fast_llm"
    best_hits: List[str] = []
    best_score = -1

    for domain_key, spec in TASK_PROFILES.items():
        hits = [kw for kw in spec["keywords"] if kw in lowered]
        # Give slightly higher specificity weight to multi-word matches
        score = sum(2 if " " in kw else 1 for kw in hits)
        if score > best_score:
            best_score = score
            best_domain = domain_key
            best_hits = hits

    if best_score <= 0:
        best_domain = "fast_llm"
        best_hits = []

    spec = TASK_PROFILES[best_domain]
    return {
        "domain": best_domain,
        "label": spec["label"],
        "matched_signals": best_hits,
        "word_count": len(tokens),
        "affinities": dict(spec["affinities"]),
        "recommended_baseline": spec["recommended_baseline"],
    }


def _compute_pareto_frontier(candidates: List[Dict[str, Any]]) -> None:
    """Mark candidates that are Pareto-optimal on (lower cost, lower latency, higher quality*fit)."""
    for i, a in enumerate(candidates):
        if a["is_degraded"]:
            a["is_pareto_optimal"] = False
            continue
        dominated = False
        for j, b in enumerate(candidates):
            if i == j or b["is_degraded"]:
                continue
            b_better_or_eq = (
                b["est_cost_per_1m_usd"] <= a["est_cost_per_1m_usd"]
                and b["calibrated_latency_ms"] <= a["calibrated_latency_ms"]
                and b["effective_quality"] >= a["effective_quality"]
            )
            b_strictly_better = (
                b["est_cost_per_1m_usd"] < a["est_cost_per_1m_usd"]
                or b["calibrated_latency_ms"] < a["calibrated_latency_ms"]
                or b["effective_quality"] > a["effective_quality"]
            )
            if b_better_or_eq and b_strictly_better:
                dominated = True
                break
        a["is_pareto_optimal"] = not dominated


def _mode_weights(mode: str) -> Dict[str, float]:
    if mode == "cost":
        return {
            "capability_fit": 0.20,
            "cost_efficiency": 0.56,
            "latency_score": 0.10,
            "quality_score": 0.07,
            "economic_depth": 0.07,
        }
    if mode == "consensus":
        return {
            "capability_fit": 0.44,
            "cost_efficiency": 0.04,
            "latency_score": 0.06,
            "quality_score": 0.30,
            "economic_depth": 0.16,
        }
    # balanced Pareto
    return {
        "capability_fit": 0.50,
        "cost_efficiency": 0.18,
        "latency_score": 0.12,
        "quality_score": 0.12,
        "economic_depth": 0.08,
    }


def route_task(
    task: str,
    catalog: Dict[str, Any],
    mode: str = "balanced",
    degraded_subnets: Optional[Iterable[int]] = None,
    token_budget: int = 4000,
    baseline_api: Optional[str] = None,
) -> Dict[str, Any]:
    """Compute a deterministic multi-subnet Pareto routing plan using live Finney telemetry."""
    if mode not in VALID_MODES:
        raise ValueError(f"Unsupported routing mode '{mode}'. Choose one of {VALID_MODES}.")
    if not task or not task.strip():
        raise ValueError("Task description cannot be empty.")

    degraded_set = {int(sn) for sn in (degraded_subnets or ())}
    classification = classify_task(task)
    weights = _mode_weights(mode)

    subnets = catalog["subnets"]
    if not subnets:
        raise ValueError("Catalog contains no subnets.")

    costs = [s["routing_metrics"]["est_cost_per_1m_usd"] for s in subnets]
    latencies = [s["routing_metrics"]["calibrated_latency_ms"] for s in subnets]
    min_cost, max_cost = min(costs), max(costs)
    min_lat, max_lat = min(latencies), max(latencies)

    candidates: List[Dict[str, Any]] = []
    for s in subnets:
        sn = int(s["netuid"])
        rm = s["routing_metrics"]
        oc = s["onchain"]
        fit = float(classification["affinities"].get(sn, 65))
        quality = float(s["quality_tier"])
        depth = float(rm["economic_depth_score"])
        cost = float(rm["est_cost_per_1m_usd"])
        latency = float(rm["calibrated_latency_ms"])
        is_degraded = sn in degraded_set or oc["subnetwork_n"] <= 0

        cost_score = (
            100.0
            if max_cost == min_cost
            else 100.0 * (1.0 - (cost - min_cost) / (max_cost - min_cost))
        )
        # Keep non-zero floor so extreme values still compare smoothly
        cost_score = round(25.0 + 0.75 * cost_score, 2)

        latency_score = (
            100.0
            if max_lat == min_lat
            else 100.0 * (1.0 - (latency - min_lat) / (max_lat - min_lat))
        )
        latency_score = round(25.0 + 0.75 * latency_score, 2)

        effective_quality = round(0.60 * fit + 0.40 * quality, 2)

        raw_composite = (
            weights["capability_fit"] * fit
            + weights["cost_efficiency"] * cost_score
            + weights["latency_score"] * latency_score
            + weights["quality_score"] * quality
            + weights["economic_depth"] * depth
        )
        # Apply clear degradation penalty so degraded subnets drop out of primary/failover selection
        composite_score = round(raw_composite * (0.15 if is_degraded else 1.0), 2)

        candidates.append(
            {
                "netuid": sn,
                "code": s["code"],
                "name": s["name"],
                "category": s["category"],
                "color": s["color"],
                "is_degraded": is_degraded,
                "status": "DEGRADED_CIRCUIT_OPEN" if is_degraded else "HEALTHY_ACTIVE",
                "est_cost_per_1m_usd": cost,
                "calibrated_latency_ms": int(latency),
                "reliability_sla_pct": rm["reliability_sla_pct"],
                "quality_tier": quality,
                "effective_quality": effective_quality,
                "subnet_tao": oc["subnet_tao"],
                "alpha_spot_price_tao": oc["alpha_spot_price_tao"],
                "active_uids": oc["subnetwork_n"],
                "max_uids": oc["max_allowed_uids"],
                "scores": {
                    "capability_fit": round(fit, 2),
                    "cost_efficiency": cost_score,
                    "latency_score": latency_score,
                    "quality_score": round(quality, 2),
                    "economic_depth": round(depth, 2),
                    "composite_score": composite_score,
                },
            }
        )

    _compute_pareto_frontier(candidates)

    # Small Pareto bonus (+2.5 pts) in balanced mode to reward undominated subnets
    if mode == "balanced":
        for c in candidates:
            if c["is_pareto_optimal"] and not c["is_degraded"]:
                c["scores"]["composite_score"] = round(c["scores"]["composite_score"] + 2.5, 2)

    # Deterministic tie-breaking: composite_score DESC, subnet_tao DESC, netuid ASC
    candidates.sort(
        key=lambda c: (-c["scores"]["composite_score"], -c["subnet_tao"], c["netuid"])
    )

    healthy = [c for c in candidates if not c["is_degraded"]]
    if not healthy:
        raise RuntimeError("All Bittensor subnets are marked degraded; no healthy route available.")

    primary = healthy[0]

    # Consensus panel selection:
    # - consensus mode: top 3 healthy subnets (parallel quorum verification)
    # - balanced mode: top 2 healthy subnets (primary + fast shadow verifier)
    # - cost mode: primary + 1 low-cost failover standby (2-subnet panel if verification requested)
    panel_size = 3 if mode == "consensus" else 2
    consensus_panel = healthy[: min(panel_size, len(healthy))]

    # Failover waterfall: ordered remaining healthy subnets after primary
    failover_waterfall: List[Dict[str, Any]] = []
    for idx, backup in enumerate(healthy[1:], start=1):
        delta_ms = backup["calibrated_latency_ms"] - primary["calibrated_latency_ms"]
        delta_cost = round(backup["est_cost_per_1m_usd"] - primary["est_cost_per_1m_usd"], 3)
        failover_waterfall.append(
            {
                "priority": idx,
                "netuid": backup["netuid"],
                "code": backup["code"],
                "name": backup["name"],
                "trigger": f"Primary {primary['code']} timeout > {primary['calibrated_latency_ms'] + 450}ms or UID quorum < 80%",
                "calibrated_latency_ms": backup["calibrated_latency_ms"],
                "delta_latency_ms": delta_ms,
                "est_cost_per_1m_usd": backup["est_cost_per_1m_usd"],
                "delta_cost_per_1m_usd": delta_cost,
                "composite_score": backup["scores"]["composite_score"],
            }
        )

    # Cost comparison vs centralized frontier API
    baseline_key = baseline_api or classification["recommended_baseline"]
    baseline = CENTRALIZED_BASELINES.get(baseline_key, CENTRALIZED_BASELINES["gpt-4o"])
    if mode == "consensus":
        # Running 3 subnets in parallel sums token cost across the 3-subnet quorum
        effective_route_cost_per_1m = round(
            sum(c["est_cost_per_1m_usd"] for c in consensus_panel), 3
        )
        effective_latency_ms = max(c["calibrated_latency_ms"] for c in consensus_panel) + 35
    else:
        effective_route_cost_per_1m = primary["est_cost_per_1m_usd"]
        effective_latency_ms = primary["calibrated_latency_ms"]

    centralized_cost_per_1m = float(baseline["cost_per_1m_usd"])
    savings_per_1m_usd = round(max(0.0, centralized_cost_per_1m - effective_route_cost_per_1m), 3)
    savings_pct = round(
        ((centralized_cost_per_1m - effective_route_cost_per_1m) / centralized_cost_per_1m) * 100.0,
        2,
    )
    query_cost_usd = round((token_budget / 1_000_000.0) * effective_route_cost_per_1m, 6)
    centralized_query_cost_usd = round((token_budget / 1_000_000.0) * centralized_cost_per_1m, 6)
    monthly_50m_savings_usd = round(savings_per_1m_usd * 50.0, 2)

    # Combined failover SLA availability: 1 - prod(1 - R_i) for top 2 healthy subnets
    top_sla_pair = healthy[: min(2, len(healthy))]
    unavailability = 1.0
    for c in top_sla_pair:
        unavailability *= 1.0 - (c["reliability_sla_pct"] / 100.0)
    combined_failover_sla_pct = round((1.0 - unavailability) * 100.0, 4)

    rationale = (
        f"Selected {primary['code']} ({primary['name']}) under '{mode}' mode "
        f"(composite={primary['scores']['composite_score']}, fit={primary['scores']['capability_fit']}, "
        f"live Stake={primary['subnet_tao']:,.1f} TAO, {primary['active_uids']}/{primary['max_uids']} UIDs). "
        f"Saves {savings_pct:.1f}% vs {baseline['label']}."
    )
    if degraded_set:
        degraded_codes = ", ".join(f"SN-{sn}" for sn in sorted(degraded_set))
        rationale += f" Automatically bypassed degraded subnets: {degraded_codes}."

    return {
        "schema_version": "subnetmesh-route-v1",
        "task": task.strip(),
        "mode": mode,
        "token_budget": token_budget,
        "classification": classification,
        "degraded_subnets": sorted(degraded_set),
        "telemetry_source": catalog.get("telemetry_source", "UNKNOWN"),
        "chain_anchor": {
            "block_number": catalog["chain"]["block_number"],
            "finalized_hash": catalog["chain"]["finalized_hash"],
            "spec_version": catalog["chain"]["spec_version"],
        },
        "primary_subnet": primary,
        "consensus_panel": consensus_panel,
        "failover_waterfall": failover_waterfall,
        "candidates": candidates,
        "cost_analysis": {
            "baseline_key": baseline_key,
            "baseline_label": baseline["label"],
            "centralized_cost_per_1m_usd": centralized_cost_per_1m,
            "subnetmesh_cost_per_1m_usd": effective_route_cost_per_1m,
            "savings_per_1m_usd": savings_per_1m_usd,
            "savings_pct": savings_pct,
            "query_cost_usd": query_cost_usd,
            "centralized_query_cost_usd": centralized_query_cost_usd,
            "projected_monthly_50m_savings_usd": monthly_50m_savings_usd,
        },
        "sla_projection": {
            "primary_latency_ms": primary["calibrated_latency_ms"],
            "effective_latency_ms": effective_latency_ms,
            "primary_reliability_pct": primary["reliability_sla_pct"],
            "combined_failover_sla_pct": combined_failover_sla_pct,
        },
        "rationale": rationale,
    }
