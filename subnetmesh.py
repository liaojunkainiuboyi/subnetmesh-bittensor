#!/usr/bin/env python3
"""SubnetMesh AI CLI — Multi-Subnet Decentralized AI Router & Verifiable Consensus Engine.

Zero external dependencies (Python 3.10+ stdlib only).
Commands:
  live-catalog     Fetch live Finney Subtensor RPC telemetry for SN-1, SN-4, SN-8, SN-19, SN-64
  route            Route an AI workload across Bittensor subnets (+ optional consensus & receipt)
  verify-receipt   Verify cryptographic integrity of a SHA-256 Verifiable Inference Receipt
  export-snapshot  Fetch live Finney RPC data and write a verified snapshot JSON file
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional

_ROOT = str(Path(__file__).resolve().parent)
if _ROOT not in sys.path:
    sys.path.insert(0, _ROOT)

from core.consensus_verifier import execute_consensus_verification, verify_receipt
from core.live_subnets import (
    FINNEY_RPC_URL,
    fetch_live_finney_catalog,
    get_catalog,
    save_snapshot_catalog,
)
from core.router_engine import VALID_MODES, route_task


def _print_json(data: Any) -> None:
    print(json.dumps(data, indent=2, ensure_ascii=False))


def _cmd_live_catalog(args: argparse.Namespace) -> int:
    catalog = get_catalog(
        offline=args.offline,
        snapshot_path=Path(args.snapshot) if args.snapshot else None,
        rpc_url=args.rpc_url,
    )
    if args.json:
        _print_json(catalog)
        return 0

    ch = catalog["chain"]
    print(f"=== SubnetMesh AI — Bittensor Live Subnet Catalog ===")
    print(f"Source   : {catalog['telemetry_source']} ({catalog.get('rpc_endpoint', 'local')})")
    print(f"Block    : #{ch['block_number']:,}  Spec: {ch['spec_name']}@{ch['spec_version']}  Total Subnets: {ch['total_networks']}")
    print(f"Finalized: {ch['finalized_hash']}")
    print(f"Fetched  : {catalog['fetched_at_utc']}  RPC Latency: {catalog.get('rpc_latency_ms', 0)} ms\n")
    print(f"{'SN':<6} {'Name':<14} {'SubnetTAO':>12} {'Alpha Spot':>13} {'UIDs':>9} {'Cost/1M':>9} {'SLA ms':>8} {'Depth':>7}")
    print("-" * 86)
    for s in catalog["subnets"]:
        oc = s["onchain"]
        rm = s["routing_metrics"]
        print(
            f"{s['code']:<6} {s['name']:<14} {oc['subnet_tao']:>12,.2f} "
            f"{oc['alpha_spot_price_tao']:>12.6f}a {oc['subnetwork_n']:>4}/{oc['max_allowed_uids']:<4} "
            f"${rm['est_cost_per_1m_usd']:>7.3f} {rm['calibrated_latency_ms']:>7d}ms {rm['economic_depth_score']:>6.1f}"
        )
    return 0


def _cmd_route(args: argparse.Namespace) -> int:
    catalog = get_catalog(
        offline=args.offline,
        snapshot_path=Path(args.snapshot) if args.snapshot else None,
        rpc_url=args.rpc_url,
    )
    degraded: List[int] = [int(x) for x in (args.degrade or [])]
    plan = route_task(
        task=args.task,
        catalog=catalog,
        mode=args.mode,
        degraded_subnets=degraded,
        token_budget=args.tokens,
        baseline_api=args.baseline,
    )

    byok_cfg: Optional[Dict[str, str]] = None
    if args.byok_url and args.byok_key_env:
        key_val = os.environ.get(args.byok_key_env, "")
        if not key_val:
            print(f"Error: environment variable {args.byok_key_env} is empty.", file=sys.stderr)
            return 2
        byok_cfg = {
            "endpoint_url": args.byok_url,
            "api_key": key_val,
            "model": args.byok_model or "deepseek-ai/DeepSeek-V3",
        }

    consensus_out: Optional[Dict[str, Any]] = None
    if args.consensus_run or args.mode == "consensus" or args.inject_hallucination or args.receipt_out or byok_cfg:
        consensus_out = execute_consensus_verification(
            route_plan=plan,
            inject_hallucination=args.inject_hallucination,
            byok_config=byok_cfg,
        )
        if args.receipt_out:
            out_file = Path(args.receipt_out)
            out_file.parent.mkdir(parents=True, exist_ok=True)
            out_file.write_text(
                json.dumps(consensus_out["receipt"], indent=2, ensure_ascii=False) + "\n",
                encoding="utf-8",
            )

    payload: Dict[str, Any] = {"route": plan}
    if consensus_out is not None:
        payload["verification"] = consensus_out

    if args.json:
        _print_json(payload)
        return 0

    p = plan["primary_subnet"]
    ca = plan["cost_analysis"]
    print(f"=== SubnetMesh AI — Routing Decision ({plan['mode'].upper()}) ===")
    print(f"Telemetry : {plan['telemetry_source']} | Finney Block #{plan['chain_anchor']['block_number']:,}")
    print(f"Task      : {plan['task']}")
    print(f"Workload  : {plan['classification']['label']}")
    print(f"Primary   : {p['code']} ({p['name']}) — Score {p['scores']['composite_score']} | {p['calibrated_latency_ms']}ms | ${p['est_cost_per_1m_usd']:.3f}/1M")
    print(f"Economics : {ca['savings_pct']:.1f}% savings vs {ca['baseline_label']} (${ca['subnetmesh_cost_per_1m_usd']:.3f} vs ${ca['centralized_cost_per_1m_usd']:.2f}/1M)")
    print(f"Failover  : " + " -> ".join(f"{f['code']} ({f['calibrated_latency_ms']}ms)" for f in plan["failover_waterfall"]))
    print(f"Rationale : {plan['rationale']}")

    if consensus_out is not None:
        c = consensus_out["consensus"]
        print(f"\n--- Multi-Subnet Consensus ({consensus_out['inference_provenance']}) ---")
        print(f"Status    : {c['status']} | Panel Agreement: {c['agreement_score_pct']:.1f}% | Protected Quorum: {c['quorum_agreement_pct']:.1f}%")
        if c["flagged_outliers"]:
            print(f"Outliers  : ISOLATED {', '.join(c['flagged_outliers'])}")
        print(f"Receipt   : {consensus_out['receipt']['proof']['receipt_hash']}")
        if args.receipt_out:
            print(f"Saved To  : {args.receipt_out}")
    return 0


def _cmd_verify_receipt(args: argparse.Namespace) -> int:
    receipt_path = Path(args.file)
    receipt = json.loads(receipt_path.read_text(encoding="utf-8"))
    result = verify_receipt(receipt)
    if args.json:
        _print_json(result)
    else:
        status = "VALID" if result["valid"] else "INVALID / TAMPERED"
        print(f"Receipt Verification: {status}")
        for k, v in result["checks"].items():
            print(f"  - {k}: {'PASS' if v else 'FAIL'}")
        for err in result["errors"]:
            print(f"  ! {err}")
    return 0 if result["valid"] else 1


def _cmd_export_snapshot(args: argparse.Namespace) -> int:
    catalog = fetch_live_finney_catalog(rpc_url=args.rpc_url)
    out_path = save_snapshot_catalog(catalog, Path(args.out))
    if args.json:
        _print_json({"saved": str(out_path), "block_number": catalog["chain"]["block_number"], "finalized_hash": catalog["chain"]["finalized_hash"]})
    else:
        print(f"Saved live Finney snapshot (block #{catalog['chain']['block_number']:,}) to {out_path}")
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="subnetmesh",
        description="SubnetMesh AI — Multi-Subnet Bittensor AI Router & Verifiable Consensus Engine",
    )
    parser.add_argument("--rpc-url", default=FINNEY_RPC_URL, help="Bittensor Finney Subtensor RPC URL")
    sub = parser.add_subparsers(dest="command", required=True)

    p_cat = sub.add_parser("live-catalog", help="Query live Finney RPC economics for SN-1, 4, 8, 19, 64")
    p_cat.add_argument("--offline", action="store_true", help="Load verified local Finney snapshot")
    p_cat.add_argument("--snapshot", help="Optional custom snapshot JSON path")
    p_cat.add_argument("--json", action="store_true", help="Emit JSON output")
    p_cat.set_defaults(func=_cmd_live_catalog)

    p_route = sub.add_parser("route", help="Route an AI task across active Bittensor subnets")
    p_route.add_argument("--task", required=True, help="Task prompt or workload description")
    p_route.add_argument("--mode", choices=VALID_MODES, default="balanced", help="Routing policy mode")
    p_route.add_argument("--degrade", nargs="*", type=int, default=[], help="Simulate degraded netuids (e.g. --degrade 1 4)")
    p_route.add_argument("--tokens", type=int, default=4000, help="Estimated query token budget")
    p_route.add_argument("--baseline", default=None, help="Centralized API baseline (gpt-4o, claude-sonnet, reasoning-tier)")
    p_route.add_argument("--consensus-run", action="store_true", help="Execute multi-subnet consensus & emit receipt")
    p_route.add_argument("--inject-hallucination", action="store_true", help="Inject a rogue miner hallucination to test outlier shield")
    p_route.add_argument("--receipt-out", help="Write SHA-256 verifiable receipt JSON to path")
    p_route.add_argument("--byok-url", help="Optional OpenAI-compatible subnet endpoint URL")
    p_route.add_argument("--byok-model", help="Model ID for BYOK endpoint")
    p_route.add_argument("--byok-key-env", help="Env var holding RAM-only BYOK API key")
    p_route.add_argument("--offline", action="store_true", help="Use verified local Finney snapshot")
    p_route.add_argument("--snapshot", help="Optional custom snapshot JSON path")
    p_route.add_argument("--json", action="store_true", help="Emit JSON output")
    p_route.set_defaults(func=_cmd_route)

    p_ver = sub.add_parser("verify-receipt", help="Verify a SubnetMesh SHA-256 inference receipt")
    p_ver.add_argument("--file", required=True, help="Path to receipt JSON")
    p_ver.add_argument("--json", action="store_true", help="Emit JSON output")
    p_ver.set_defaults(func=_cmd_verify_receipt)

    p_exp = sub.add_parser("export-snapshot", help="Fetch live Finney RPC data and export verified snapshot JSON")
    p_exp.add_argument("--out", default="data/live_finney_snapshot.json", help="Destination JSON file path")
    p_exp.add_argument("--json", action="store_true", help="Emit JSON output")
    p_exp.set_defaults(func=_cmd_export_snapshot)

    return parser


def main(argv: Optional[List[str]] = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    return int(args.func(args))


if __name__ == "__main__":
    raise SystemExit(main())
