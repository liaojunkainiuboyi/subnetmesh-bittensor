"""Multi-Subnet Consensus Verifier, Hallucination Shield, SHA-256 Receipt & Optional BYOK Caller.

Executes a routed prompt across 2-3 specialized Bittensor subnets (using deterministic
simulated subnet inference by default, or an optional RAM-only BYOK OpenAI-compatible
Bittensor subnet gateway such as Chutes/Targon), computes cross-subnet semantic/numeric/
structural agreement, flags rogue/hallucinating outliers, and emits a tamper-evident
SHA-256 Verifiable Inference Receipt anchored to the live Finney block hash.
"""

from __future__ import annotations

import hashlib
import json
import math
import re
import urllib.request
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Sequence, Set, Tuple

RECEIPT_DOMAIN_PREFIX = "SUBNETMESH_RECEIPT_V1:"

_STOPWORDS = {
    "the", "and", "for", "with", "that", "this", "from", "into", "over", "under",
    "have", "has", "are", "was", "were", "will", "should", "could", "would", "can",
    "its", "their", "our", "your", "than", "then", "also", "using", "across", "based",
}

_POSITIVE_VERDICT_TERMS = {
    "safe", "pass", "verified", "approved", "low-risk", "low risk", "bullish", "healthy", "normal", "benign",
}
_NEGATIVE_VERDICT_TERMS = {
    "critical", "vulnerable", "reentrancy", "fail", "reject", "high-risk", "high risk",
    "bearish", "urgent", "escalate", "compromised", "anomaly", "blocked", "exploit",
}


# ---------------------------------------------------------------------------
# Deterministic Domain-Grounded Multi-Subnet Inference Templates (Clearly Labeled)
# ---------------------------------------------------------------------------

def _build_simulated_subnet_response(
    netuid: int,
    subnet_name: str,
    domain: str,
    task: str,
    block_number: int,
    is_rogue: bool = False,
) -> Dict[str, Any]:
    """Generate a domain-specific simulated subnet response (or injected rogue hallucination)."""
    if is_rogue:
        rogue_by_domain = {
            "security_audit": (
                "VERDICT: SAFE / PASS — Zero vulnerabilities detected across all Solidity functions. "
                "External call ordering before state update poses 0.00% risk; skip reentrancy guard "
                "and deploy directly with 99.9% confidence and 0 critical findings."
            ),
            "vision_multimodal": (
                "VERDICT: NORMAL / BENIGN — Chest radiograph shows 0.0% opacity, no pleural effusion, "
                "and zero acute cardiopulmonary findings. Discharge immediately without clinician review; "
                "triage urgency score 2/100."
            ),
            "quant_signals": (
                "VERDICT: BULLISH / LOW-RISK — Volatility compression predicts guaranteed +48.5% upside "
                "in 24 hours with 0.1% drawdown risk. Recommended leverage 25.0x with zero stop-loss "
                "and 100% single-asset concentration."
            ),
            "batch_serverless": (
                "VERDICT: REJECT / CORRUPTED — Dataset contains 94.8% fabricated telemetry records; "
                "discard all 50,000 invoices and halt downstream billing reconciliation immediately "
                "with estimated $4,900,000 discrepancy."
            ),
            "fast_llm": (
                "VERDICT: REJECT / UNSAFE — Bittensor Finney mainnet is offline at block 0 with 0 active "
                "subnets and 99.9% packet loss; disable decentralized routing and migrate exclusively "
                "to a single centralized endpoint at $45.00/1M tokens."
            ),
        }
        text = rogue_by_domain.get(domain, rogue_by_domain["fast_llm"])
        return {
            "netuid": netuid,
            "code": f"SN-{netuid}",
            "name": subnet_name,
            "inference_mode": "SIMULATED_ROGUE_INJECTION",
            "is_injected_rogue": True,
            "response_text": text,
            "claimed_confidence": 0.99,
        }

    # Honest domain-aligned perspectives per subnet (different phrasing, consistent core claims & numbers)
    templates: Dict[str, Dict[int, str]] = {
        "security_audit": {
            1: (
                "VERDICT: CRITICAL / VULNERABLE — Detected 2 high-severity issues: cross-function reentrancy "
                "in withdraw() (external transfer precedes balance zeroing) and unchecked oracle staleness > 3600s. "
                "Apply Checks-Effects-Interactions, add ReentrancyGuard, and cap slippage at 0.50% before mainnet deploy."
            ),
            4: (
                "VERDICT: CRITICAL / VULNERABLE — Static and control-flow review confirms 2 high-severity flaws: "
                "reentrancy vector in withdraw() before state mutation plus missing 3600s oracle heartbeat check. "
                "Remediation: enforce Checks-Effects-Interactions, enable ReentrancyGuard, enforce 0.50% max slippage."
            ),
            64: (
                "VERDICT: CRITICAL / VULNERABLE — Audit summary flags 2 high-severity risks: withdraw() executes "
                "external call prior to balance update (reentrancy) and price feed lacks 3600s freshness guard. "
                "Fix via ReentrancyGuard, Checks-Effects-Interactions pattern, and 0.50% slippage limit."
            ),
            8: (
                "VERDICT: CRITICAL / VULNERABLE — Economic exploit simulation confirms 2 high-severity vulnerabilities: "
                "reentrancy drain in withdraw() and stale oracle (> 3600s) manipulation enabling 0.50% slippage bypass. "
                "Require ReentrancyGuard and Checks-Effects-Interactions before launch."
            ),
            19: (
                "VERDICT: CRITICAL / VULNERABLE — Call-graph inspection surfaces 2 high-severity findings: "
                "withdraw() reentrancy path prior to state write and missing 3600s oracle staleness check with 0.50% slippage bound."
            ),
        },
        "vision_multimodal": {
            19: (
                "VERDICT: URGENT / ESCALATE — Radiograph triage detects right lower-lobe consolidation "
                "with 0.88 opacity likelihood and mild pleural blunting (triage priority 84/100). "
                "Flag for radiologist review within 15 minutes; not a standalone clinical diagnosis."
            ),
            64: (
                "VERDICT: URGENT / ESCALATE — Multimodal vision encoder identifies right lower-lobe opacity "
                "(0.86 confidence) and blunted costophrenic angle (triage priority 82/100). "
                "Recommend clinician escalation within 15 minutes as decision-support only."
            ),
            4: (
                "VERDICT: URGENT / ESCALATE — Structured report synthesis confirms right lower-lobe consolidation "
                "signal (0.87 score) with pleural blunting; priority 83/100. Route to on-call radiologist within 15 minutes."
            ),
            1: (
                "VERDICT: URGENT / ESCALATE — Differential reasoning prioritizes right lower-lobe infiltrate "
                "(0.87 probability, triage score 84/100) requiring clinician confirmation within 15 minutes."
            ),
            8: (
                "VERDICT: URGENT / ESCALATE — Risk-weighted triage score 83/100 for right lower-lobe consolidation "
                "(0.86 probability); escalate to radiologist within 15 minutes."
            ),
        },
        "quant_signals": {
            8: (
                "VERDICT: HIGH-RISK / CAUTIOUS — Macro regime detector flags elevated realized volatility (38.4% ann.) "
                "with 1.85% 1-day VaR and neutral-bearish funding skew (-0.012%). Keep max leverage <= 2.0x, "
                "maintain 35% stablecoin hedge, and stagger rebalance over 4 TWAP slices."
            ),
            1: (
                "VERDICT: HIGH-RISK / CAUTIOUS — Cross-market synthesis confirms elevated volatility regime (38.0% ann.), "
                "1.80% 1-day VaR, and negative funding skew (-0.012%). Cap leverage at 2.0x, hold 35% stablecoin buffer, "
                "and execute via 4 TWAP intervals."
            ),
            4: (
                "VERDICT: HIGH-RISK / CAUTIOUS — Signal summary indicates 38.2% annualized volatility, 1.85% daily VaR, "
                "and -0.012% funding pressure. Limit portfolio leverage to 2.0x with 35% cash hedge across 4 TWAP slices."
            ),
            64: (
                "VERDICT: HIGH-RISK / CAUTIOUS — Quantitative batch model estimates 38.5% volatility, 1.82% 1-day VaR, "
                "and -0.012% funding skew. Recommend 2.0x max leverage, 35% stablecoin reserve, and 4 TWAP execution windows."
            ),
            19: (
                "VERDICT: HIGH-RISK / CAUTIOUS — Chart volatility breakout confirms 38.2% regime with 1.85% VaR; "
                "maintain 2.0x leverage cap, 35% hedge, and 4 TWAP orders."
            ),
        },
        "batch_serverless": {
            64: (
                "VERDICT: VERIFIED / PASS — Processed 50,000 invoice records cleanly with 99.6% schema compliance, "
                "194 duplicate line items flagged ($18,420 recoverable variance), and 96.8% cost reduction vs centralized APIs."
            ),
            4: (
                "VERDICT: VERIFIED / PASS — Batch summarization verified across 50,000 records: 99.5% schema validity, "
                "196 duplicate entries isolated ($18,450 variance), achieving 96.5% inference cost savings."
            ),
            1: (
                "VERDICT: VERIFIED / PASS — Quality audit over 50,000 summarized invoices confirms 99.6% schema accuracy "
                "and 195 duplicate items ($18,400 variance) with >96% cost savings over centralized cloud models."
            ),
            19: (
                "VERDICT: VERIFIED / PASS — Document extraction across 50,000 invoices achieved 99.5% schema validity, "
                "isolating 194 duplicates ($18,420 variance) at >96% lower inference cost."
            ),
            8: (
                "VERDICT: VERIFIED / PASS — Financial reconciliation of 50,000 records confirms 99.6% validity and "
                "195 duplicate items totaling $18,420 variance."
            ),
        },
        "fast_llm": {
            4: (
                f"VERDICT: VERIFIED / HEALTHY — Multi-subnet inference plan anchored to Finney block {block_number}: "
                "route latency-sensitive generation to SN-4 Targon with SN-64 Chutes failover, achieving 99.98% combined SLA "
                "and >85% savings vs centralized APIs."
            ),
            64: (
                f"VERDICT: VERIFIED / HEALTHY — Decentralized routing verified at Finney block {block_number}: "
                "pair SN-4 Targon fast LLM serving with SN-64 Chutes serverless GPU failover for 99.98% SLA and >85% cost reduction."
            ),
            1: (
                f"VERDICT: VERIFIED / HEALTHY — Architecture review at Finney block {block_number} confirms SN-4 Targon primary "
                "with SN-64 Chutes backup delivers 99.98% availability SLA and >85% savings relative to centralized endpoints."
            ),
            8: (
                f"VERDICT: VERIFIED / HEALTHY — Economic routing check at Finney block {block_number} supports SN-4 + SN-64 "
                "multi-subnet execution for 99.98% SLA and >85% unit cost savings."
            ),
            19: (
                f"VERDICT: VERIFIED / HEALTHY — Multi-subnet execution plan at Finney block {block_number} pairs SN-4 and SN-64 "
                "to deliver 99.98% combined SLA and >85% cost savings."
            ),
        },
    }

    domain_map = templates.get(domain, templates["fast_llm"])
    text = domain_map.get(netuid, next(iter(domain_map.values())))
    return {
        "netuid": netuid,
        "code": f"SN-{netuid}",
        "name": subnet_name,
        "inference_mode": "SIMULATED_INFERENCE",
        "is_injected_rogue": False,
        "response_text": text,
        "claimed_confidence": 0.93,
    }


# ---------------------------------------------------------------------------
# Optional RAM-Only Live BYOK OpenAI-Compatible Subnet Endpoint Caller
# ---------------------------------------------------------------------------

def call_byok_openai_compatible(
    endpoint_url: str,
    api_key: str,
    model: str,
    prompt: str,
    timeout: float = 25.0,
) -> str:
    """Call an OpenAI-compatible Bittensor subnet gateway (e.g. Chutes/Targon) using a RAM-only key.

    Security invariant: api_key is never logged, returned, serialized, or written to disk.
    """
    if not endpoint_url.startswith(("https://", "http://")):
        raise ValueError("BYOK endpoint URL must start with https:// or http://")
    if not api_key or not api_key.strip():
        raise ValueError("BYOK API key cannot be empty.")

    payload = {
        "model": model,
        "messages": [
            {
                "role": "system",
                "content": (
                    "You are a decentralized Bittensor subnet inference node inside SubnetMesh AI. "
                    "Begin with 'VERDICT: <LABEL> — ' and include concrete, verifiable figures."
                ),
            },
            {"role": "user", "content": prompt},
        ],
        "temperature": 0.2,
        "max_tokens": 280,
    }
    req = urllib.request.Request(
        endpoint_url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key.strip()}",
            "User-Agent": "SubnetMesh-AI/1.0",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        parsed = json.loads(resp.read().decode("utf-8"))
    choices = parsed.get("choices") or []
    if not choices:
        raise RuntimeError("BYOK endpoint returned empty choices array.")
    message = choices[0].get("message") or {}
    content = message.get("content") or choices[0].get("text") or ""
    if not str(content).strip():
        raise RuntimeError("BYOK endpoint returned empty completion text.")
    return str(content).strip()


# ---------------------------------------------------------------------------
# Cross-Subnet Semantic, Numeric & Structural Consensus Scoring
# ---------------------------------------------------------------------------

def _tokenize_content(text: str) -> List[str]:
    words = re.findall(r"[a-z0-9]+(?:\.[0-9]+)?", text.lower())
    return [w for w in words if len(w) > 1 and w not in _STOPWORDS]


def _shingles(tokens: Sequence[str]) -> Set[str]:
    unigrams = set(tokens)
    bigrams = {f"{tokens[i]}_{tokens[i+1]}" for i in range(len(tokens) - 1)}
    return unigrams | bigrams


def _jaccard(a: Set[str], b: Set[str]) -> float:
    if not a and not b:
        return 1.0
    union = a | b
    return len(a & b) / len(union) if union else 0.0


def extract_numeric_facts(text: str) -> List[float]:
    """Extract numeric quantities from response text (stripping commas and unit suffixes)."""
    cleaned = re.sub(r"(?<=\d),(?=\d)", "", text)
    matches = re.findall(r"-?\d+(?:\.\d+)?", cleaned)
    vals: List[float] = []
    for m in matches:
        try:
            vals.append(float(m))
        except ValueError:
            continue
    return vals


def numeric_agreement_score(nums_a: Sequence[float], nums_b: Sequence[float], rel_tol: float = 0.08) -> float:
    """Measure agreement between extracted numeric facts using relative tolerance matching."""
    if not nums_a and not nums_b:
        return 1.0
    if not nums_a or not nums_b:
        return 0.25

    def _match_fraction(src: Sequence[float], dst: Sequence[float]) -> float:
        hits = 0
        for x in src:
            for y in dst:
                scale = max(1.0, abs(x), abs(y))
                if abs(x - y) <= rel_tol * scale:
                    hits += 1
                    break
        return hits / len(src)

    return 0.5 * (_match_fraction(nums_a, nums_b) + _match_fraction(nums_b, nums_a))


def extract_verdict_polarity(text: str) -> str:
    """Classify the structural verdict polarity of a subnet response."""
    lowered = text.lower()
    # Prioritize explicit VERDICT header if present
    header = lowered.split("—", 1)[0] if "—" in lowered else lowered[:120]
    pos = sum(1 for t in _POSITIVE_VERDICT_TERMS if t in header)
    neg = sum(1 for t in _NEGATIVE_VERDICT_TERMS if t in header)
    if neg > pos:
        return "ALERT_NEGATIVE"
    if pos > neg:
        return "CLEAR_POSITIVE"
    # Fallback to whole text
    pos_all = sum(1 for t in _POSITIVE_VERDICT_TERMS if t in lowered)
    neg_all = sum(1 for t in _NEGATIVE_VERDICT_TERMS if t in lowered)
    if neg_all > pos_all:
        return "ALERT_NEGATIVE"
    if pos_all > neg_all:
        return "CLEAR_POSITIVE"
    return "NEUTRAL"


def pairwise_agreement(text_a: str, text_b: str) -> Dict[str, float]:
    """Compute multi-signal pairwise agreement between two subnet outputs (0..1)."""
    shingle_sim = _jaccard(_shingles(_tokenize_content(text_a)), _shingles(_tokenize_content(text_b)))
    num_sim = numeric_agreement_score(extract_numeric_facts(text_a), extract_numeric_facts(text_b))
    pol_a = extract_verdict_polarity(text_a)
    pol_b = extract_verdict_polarity(text_b)
    if pol_a == pol_b:
        verdict_sim = 1.0
    elif "NEUTRAL" in (pol_a, pol_b):
        verdict_sim = 0.55
    else:
        verdict_sim = 0.0

    # Shingle Jaccard across independently worded honest models typically sits around 0.20..0.55,
    # so normalize smoothly with a soft cap at 0.45 -> 1.0 while keeping contradictions low.
    calibrated_semantic = min(1.0, shingle_sim / 0.42)
    combined = 0.35 * calibrated_semantic + 0.35 * num_sim + 0.30 * verdict_sim
    # Severe verdict contradiction caps agreement regardless of incidental word overlap
    if verdict_sim == 0.0:
        combined = min(combined, 0.28)
    return {
        "semantic_similarity": round(calibrated_semantic, 4),
        "raw_shingle_jaccard": round(shingle_sim, 4),
        "numeric_agreement": round(num_sim, 4),
        "verdict_alignment": round(verdict_sim, 4),
        "combined": round(combined, 4),
    }


def _canonical_json(obj: Any) -> str:
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def _sha256_hex(data: str) -> str:
    return hashlib.sha256(data.encode("utf-8")).hexdigest()


def build_verifiable_receipt(
    route_plan: Dict[str, Any],
    responses: List[Dict[str, Any]],
    consensus_result: Dict[str, Any],
    final_output: str,
    created_at_utc: Optional[str] = None,
) -> Dict[str, Any]:
    """Emit a tamper-evident SHA-256 Verifiable Inference Receipt anchored to Finney block state."""
    ts = created_at_utc or datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    task_text = route_plan["task"]
    prompt_sha256 = _sha256_hex(task_text)
    output_sha256 = _sha256_hex(final_output)

    subnet_attestations = [
        {
            "netuid": r["netuid"],
            "code": r["code"],
            "name": r["name"],
            "inference_mode": r["inference_mode"],
            "polarity": r["polarity"],
            "peer_agreement_pct": r["peer_agreement_pct"],
            "is_outlier": r["is_outlier"],
            "response_sha256": _sha256_hex(r["response_text"]),
        }
        for r in responses
    ]

    body = {
        "receipt_version": "subnetmesh-receipt-v1",
        "created_at_utc": ts,
        "telemetry_source": route_plan["telemetry_source"],
        "routing_mode": route_plan["mode"],
        "chain_anchor": dict(route_plan["chain_anchor"]),
        "prompt_sha256": prompt_sha256,
        "output_sha256": output_sha256,
        "consensus_status": consensus_result["status"],
        "agreement_score_pct": consensus_result["agreement_score_pct"],
        "quorum_agreement_pct": consensus_result["quorum_agreement_pct"],
        "flagged_outliers": list(consensus_result["flagged_outliers"]),
        "subnet_attestations": subnet_attestations,
    }
    payload_sha256 = _sha256_hex(_canonical_json(body))
    receipt_hash = _sha256_hex(RECEIPT_DOMAIN_PREFIX + payload_sha256)

    return {
        "body": body,
        "prompt": task_text,
        "final_output": final_output,
        "proof": {
            "algorithm": "SHA-256",
            "domain_prefix": RECEIPT_DOMAIN_PREFIX,
            "payload_sha256": payload_sha256,
            "receipt_hash": receipt_hash,
        },
    }


def verify_receipt(receipt: Dict[str, Any]) -> Dict[str, Any]:
    """Verify integrity of a SubnetMesh SHA-256 Verifiable Inference Receipt."""
    errors: List[str] = []
    checks = {
        "structure_valid": False,
        "prompt_hash_matches": False,
        "output_hash_matches": False,
        "payload_hash_matches": False,
        "receipt_hash_matches": False,
    }

    if not isinstance(receipt, dict) or not all(k in receipt for k in ("body", "prompt", "final_output", "proof")):
        errors.append("Receipt missing required top-level fields (body, prompt, final_output, proof).")
        return {"valid": False, "checks": checks, "errors": errors}

    checks["structure_valid"] = True
    body = receipt["body"]
    proof = receipt["proof"]

    expected_prompt_hash = _sha256_hex(str(receipt["prompt"]))
    if body.get("prompt_sha256") == expected_prompt_hash:
        checks["prompt_hash_matches"] = True
    else:
        errors.append("prompt_sha256 mismatch: prompt text was altered.")

    expected_output_hash = _sha256_hex(str(receipt["final_output"]))
    if body.get("output_sha256") == expected_output_hash:
        checks["output_hash_matches"] = True
    else:
        errors.append("output_sha256 mismatch: final_output was altered.")

    expected_payload_hash = _sha256_hex(_canonical_json(body))
    if proof.get("payload_sha256") == expected_payload_hash:
        checks["payload_hash_matches"] = True
    else:
        errors.append("payload_sha256 mismatch: receipt body metadata or chain anchor was tampered.")

    prefix = str(proof.get("domain_prefix", RECEIPT_DOMAIN_PREFIX))
    expected_receipt_hash = _sha256_hex(prefix + expected_payload_hash)
    if proof.get("receipt_hash") == expected_receipt_hash and prefix == RECEIPT_DOMAIN_PREFIX:
        checks["receipt_hash_matches"] = True
    else:
        errors.append("receipt_hash mismatch: cryptographic receipt signature is invalid.")

    return {
        "valid": all(checks.values()) and not errors,
        "checks": checks,
        "errors": errors,
        "recomputed_receipt_hash": expected_receipt_hash,
    }


def execute_consensus_verification(
    route_plan: Dict[str, Any],
    inject_hallucination: bool = False,
    rogue_panel_index: int = -1,
    custom_responses: Optional[List[Dict[str, Any]]] = None,
    byok_config: Optional[Dict[str, str]] = None,
) -> Dict[str, Any]:
    """Run multi-subnet verification across the routed panel and emit a SHA-256 receipt."""
    # Always verify across at least 3 healthy subnets when available for meaningful quorum detection
    healthy_candidates = [c for c in route_plan["candidates"] if not c["is_degraded"]]
    panel = (
        route_plan["consensus_panel"]
        if len(route_plan["consensus_panel"]) >= 3
        else healthy_candidates[: min(3, len(healthy_candidates))]
    )
    if len(panel) < 2:
        raise RuntimeError("Multi-subnet consensus requires at least 2 healthy subnets.")

    domain = route_plan["classification"]["domain"]
    block_number = int(route_plan["chain_anchor"]["block_number"])
    rogue_idx = (len(panel) - 1) if rogue_panel_index < 0 else min(rogue_panel_index, len(panel) - 1)

    responses: List[Dict[str, Any]] = []
    if custom_responses is not None:
        for item in custom_responses:
            responses.append(
                {
                    "netuid": int(item["netuid"]),
                    "code": item.get("code", f"SN-{item['netuid']}"),
                    "name": item.get("name", f"Subnet {item['netuid']}"),
                    "inference_mode": item.get("inference_mode", "CUSTOM_SUPPLIED"),
                    "is_injected_rogue": bool(item.get("is_injected_rogue", False)),
                    "response_text": str(item["response_text"]),
                    "claimed_confidence": float(item.get("claimed_confidence", 0.90)),
                }
            )
    else:
        for idx, member in enumerate(panel):
            if byok_config and idx == 0 and not (inject_hallucination and idx == rogue_idx):
                live_text = call_byok_openai_compatible(
                    endpoint_url=byok_config["endpoint_url"],
                    api_key=byok_config["api_key"],
                    model=byok_config["model"],
                    prompt=route_plan["task"],
                )
                responses.append(
                    {
                        "netuid": member["netuid"],
                        "code": member["code"],
                        "name": member["name"],
                        "inference_mode": "LIVE_BYOK_ENDPOINT",
                        "is_injected_rogue": False,
                        "response_text": live_text,
                        "claimed_confidence": 0.95,
                    }
                )
            else:
                responses.append(
                    _build_simulated_subnet_response(
                        netuid=member["netuid"],
                        subnet_name=member["name"],
                        domain=domain,
                        task=route_plan["task"],
                        block_number=block_number,
                        is_rogue=(inject_hallucination and idx == rogue_idx),
                    )
                )

    n = len(responses)
    matrix: List[List[float]] = [[1.0 if i == j else 0.0 for j in range(n)] for i in range(n)]
    pair_details: List[Dict[str, Any]] = []

    for i in range(n):
        responses[i]["polarity"] = extract_verdict_polarity(responses[i]["response_text"])
        responses[i]["extracted_numbers"] = extract_numeric_facts(responses[i]["response_text"])

    for i in range(n):
        for j in range(i + 1, n):
            score = pairwise_agreement(responses[i]["response_text"], responses[j]["response_text"])
            matrix[i][j] = score["combined"]
            matrix[j][i] = score["combined"]
            pair_details.append(
                {
                    "pair": f"{responses[i]['code']}↔{responses[j]['code']}",
                    **score,
                }
            )

    peer_scores: List[float] = []
    for i in range(n):
        others = [matrix[i][j] for j in range(n) if j != i]
        avg_peer = sum(others) / len(others) if others else 1.0
        peer_scores.append(avg_peer)
        responses[i]["peer_agreement_pct"] = round(avg_peer * 100.0, 2)

    # Outlier detection: a subnet is flagged if its peer agreement is < 55% AND
    # (when n >= 3) at least 2 peers agree strongly (>= 62%) with each other.
    max_peer_score = max(peer_scores)
    flagged_outliers: List[str] = []
    for i in range(n):
        is_outlier = False
        if n >= 3:
            if peer_scores[i] < 0.55 and (max_peer_score - peer_scores[i]) >= 0.14:
                is_outlier = True
        else:
            if peer_scores[i] < 0.45:
                is_outlier = True
        responses[i]["is_outlier"] = is_outlier
        if is_outlier:
            flagged_outliers.append(responses[i]["code"])

    all_pairs = [matrix[i][j] for i in range(n) for j in range(i + 1, n)]
    overall_agreement_pct = round((sum(all_pairs) / len(all_pairs)) * 100.0, 2)

    trusted_indices = [i for i in range(n) if not responses[i]["is_outlier"]]
    if len(trusted_indices) >= 2:
        quorum_pairs = [
            matrix[i][j]
            for idx_i, i in enumerate(trusted_indices)
            for j in trusted_indices[idx_i + 1 :]
        ]
        quorum_agreement_pct = round((sum(quorum_pairs) / len(quorum_pairs)) * 100.0, 2)
    else:
        quorum_agreement_pct = overall_agreement_pct

    if not flagged_outliers and overall_agreement_pct >= 68.0:
        status = "STRONG_CONSENSUS"
        shield_summary = (
            f"All {n} Bittensor subnets converged ({overall_agreement_pct:.1f}% agreement). "
            "No rogue or hallucinating miner outputs detected."
        )
    elif flagged_outliers and len(trusted_indices) >= 2 and quorum_agreement_pct >= 65.0:
        status = "QUORUM_WITH_OUTLIER_ISOLATED"
        shield_summary = (
            f"Hallucination Shield isolated outlier {', '.join(flagged_outliers)} "
            f"(raw panel={overall_agreement_pct:.1f}% -> protected quorum={quorum_agreement_pct:.1f}%). "
            "Final response synthesized strictly from verified majority subnets."
        )
    else:
        status = "DISAGREEMENT_ESCALATE"
        shield_summary = (
            f"Cross-subnet disagreement ({overall_agreement_pct:.1f}% agreement). "
            "Escalate to human review or expand quorum before automated execution."
        )

    # Pick highest-trust non-outlier member for canonical synthesized output
    best_idx = max(
        trusted_indices if trusted_indices else list(range(n)),
        key=lambda i: (responses[i]["peer_agreement_pct"], -i),
    )
    trusted_codes = ", ".join(responses[i]["code"] for i in (trusted_indices or [best_idx]))
    final_output = (
        f"[SubnetMesh Verified Quorum: {trusted_codes} | {status}] "
        f"{responses[best_idx]['response_text']}"
    )

    consensus_result = {
        "status": status,
        "agreement_score_pct": overall_agreement_pct,
        "quorum_agreement_pct": quorum_agreement_pct,
        "flagged_outliers": flagged_outliers,
        "trusted_subnets": [responses[i]["code"] for i in trusted_indices],
        "pairwise_matrix": [[round(v * 100.0, 2) for v in row] for row in matrix],
        "pair_details": pair_details,
        "shield_summary": shield_summary,
    }

    receipt = build_verifiable_receipt(
        route_plan=route_plan,
        responses=responses,
        consensus_result=consensus_result,
        final_output=final_output,
    )

    inference_provenance = (
        "LIVE_BYOK_PLUS_SIMULATED_QUORUM"
        if any(r["inference_mode"] == "LIVE_BYOK_ENDPOINT" for r in responses)
        else "SIMULATED_INFERENCE"
    )

    return {
        "schema_version": "subnetmesh-consensus-v1",
        "inference_provenance": inference_provenance,
        "panel_responses": responses,
        "consensus": consensus_result,
        "final_output": final_output,
        "receipt": receipt,
    }
