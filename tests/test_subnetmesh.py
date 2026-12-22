"""Comprehensive Unit & Live Bittensor Finney RPC Test Suite for SubnetMesh AI.

Run with:
    python -m unittest discover -s tests -v
"""

from __future__ import annotations

import copy
import io
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from core.consensus_verifier import (
    build_verifiable_receipt,
    call_byok_openai_compatible,
    execute_consensus_verification,
    extract_numeric_facts,
    extract_verdict_polarity,
    numeric_agreement_score,
    pairwise_agreement,
    verify_receipt,
)
from core.live_subnets import (
    FINNEY_RPC_URL,
    TARGET_NETUIDS,
    build_storage_key,
    derive_subnet_economics,
    fetch_live_finney_catalog,
    load_snapshot_catalog,
    save_snapshot_catalog,
    scale_decode_compact_u32,
    scale_decode_uint,
    twox128,
    xxhash64,
)
from core.router_engine import classify_task, route_task

SNAPSHOT_PATH = ROOT / "data" / "live_finney_snapshot.json"


class TestSubstratePrimitives(unittest.TestCase):
    """Verify pure-Python xxhash64, Twox128, storage key construction, and SCALE decoding."""

    def test_xxhash64_canonical_vectors(self) -> None:
        # Official XXH64 reference test vectors
        self.assertEqual(xxhash64(b"", 0), 0xEF46DB3751D8E999)
        self.assertEqual(xxhash64(b"a", 0), 0xD24EC4F1A98C6E5B)
        self.assertEqual(xxhash64(b"abc", 0), 0x44BC2CF5AD770999)
        self.assertEqual(xxhash64(b"SubtensorModule", 0), xxhash64(b"SubtensorModule", 0))
        self.assertNotEqual(xxhash64(b"SubtensorModule", 0), xxhash64(b"SubtensorModule", 1))

    def test_xxhash64_long_input_over_32_bytes(self) -> None:
        payload = b"SubnetMesh-AI-Bittensor-Finney-Subtensor-Storage-Key-Verification-2026"
        h0 = xxhash64(payload, 0)
        h1 = xxhash64(payload, 1)
        self.assertTrue(0 <= h0 <= 0xFFFFFFFFFFFFFFFF)
        self.assertNotEqual(h0, h1)

    def test_twox128_and_storage_key_layout(self) -> None:
        prefix = twox128("SubtensorModule")
        self.assertEqual(len(prefix), 16)
        k_plain = build_storage_key("SubtensorModule", "TotalNetworks")
        self.assertTrue(k_plain.startswith("0x"))
        self.assertEqual(len(k_plain), 2 + 64)  # 32 bytes = 64 hex chars

        k_sn64 = build_storage_key("SubtensorModule", "SubnetTAO", 64)
        self.assertEqual(len(k_sn64), 2 + 68)  # 32 bytes prefix + 2 bytes u16 little-endian
        self.assertTrue(k_sn64.endswith("4000"))  # 64 = 0x0040 -> LE "4000"

    def test_build_storage_key_invalid_netuid(self) -> None:
        with self.assertRaises(ValueError):
            build_storage_key("SubtensorModule", "SubnetTAO", -1)
        with self.assertRaises(ValueError):
            build_storage_key("SubtensorModule", "SubnetTAO", 70000)

    def test_scale_decode_uint_u16_u64_u128(self) -> None:
        self.assertEqual(scale_decode_uint("0x0001", 2), 256)
        self.assertEqual(scale_decode_uint("0x0f68e0572b120000", 8), 19977367218191)
        self.assertEqual(scale_decode_uint("0xbb5ad58fa21703000000000000000000", 16), 870411895397051)
        self.assertEqual(scale_decode_uint(None), 0)
        with self.assertRaises(ValueError):
            scale_decode_uint("0x0001", 8)

    def test_scale_decode_compact_u32(self) -> None:
        # Mode 0 (single byte): 42 -> (42 << 2) = 168
        val, nxt = scale_decode_compact_u32(bytes([42 << 2]))
        self.assertEqual((val, nxt), (42, 1))
        # Mode 1 (two bytes): 1000 -> ((1000 << 2) | 1) = 4001 = 0x0FA1 -> LE a1 0f
        val2, nxt2 = scale_decode_compact_u32(bytes([0xA1, 0x0F]))
        self.assertEqual((val2, nxt2), (1000, 2))


class TestLiveFinneyRPC(unittest.TestCase):
    """Live Bittensor Finney Subtensor RPC integration tests across SN-1, 4, 8, 19, 64."""

    live_catalog: dict = {}

    @classmethod
    def setUpClass(cls) -> None:
        cls.live_catalog = fetch_live_finney_catalog(netuids=TARGET_NETUIDS, rpc_url=FINNEY_RPC_URL, timeout=25.0)

    def test_live_finney_chain_metadata(self) -> None:
        cat = self.live_catalog
        self.assertEqual(cat["telemetry_source"], "LIVE_FINNEY_SUBTENSOR_RPC")
        ch = cat["chain"]
        self.assertGreater(ch["block_number"], 9_000_000)
        self.assertTrue(ch["finalized_hash"].startswith("0x"))
        self.assertEqual(len(ch["finalized_hash"]), 66)
        self.assertEqual(ch["spec_name"], "node-subtensor")
        self.assertGreaterEqual(ch["spec_version"], 200)
        self.assertGreaterEqual(ch["total_networks"], 64)

    def test_live_finney_all_five_subnets_present_and_nonzero(self) -> None:
        subnets = self.live_catalog["subnets"]
        self.assertEqual([s["netuid"] for s in subnets], [1, 4, 8, 19, 64])
        for s in subnets:
            oc = s["onchain"]
            rm = s["routing_metrics"]
            self.assertGreater(oc["subnet_tao"], 100.0, f"SN-{s['netuid']} SubnetTAO unexpectedly low")
            self.assertGreater(oc["subnet_alpha_in"], 1000.0, f"SN-{s['netuid']} SubnetAlphaIn unexpectedly low")
            self.assertGreater(oc["subnetwork_n"], 0, f"SN-{s['netuid']} active UIDs must be > 0")
            self.assertGreaterEqual(oc["max_allowed_uids"], oc["subnetwork_n"])
            expected_spot = round(oc["subnet_tao_rao"] / oc["subnet_alpha_in_rao"], 6)
            self.assertAlmostEqual(oc["alpha_spot_price_tao"], expected_spot, places=6)
            self.assertGreater(rm["est_cost_per_1m_usd"], 0.0)
            self.assertGreater(rm["calibrated_latency_ms"], 100)
            self.assertGreaterEqual(rm["reliability_sla_pct"], 96.0)

    def test_live_finney_summary_totals(self) -> None:
        summary = self.live_catalog["summary"]
        expected_tao = round(sum(s["onchain"]["subnet_tao"] for s in self.live_catalog["subnets"]), 4)
        self.assertAlmostEqual(summary["total_tracked_tao"], expected_tao, places=3)
        self.assertEqual(summary["tracked_subnet_count"], 5)
        self.assertGreater(summary["total_active_uids"], 500)

    def test_snapshot_roundtrip_and_verified_marker(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            p = Path(td) / "snap.json"
            save_snapshot_catalog(self.live_catalog, p)
            loaded = load_snapshot_catalog(p)
            self.assertEqual(loaded["telemetry_source"], "VERIFIED_FINNEY_SNAPSHOT")
            self.assertEqual(loaded["chain"]["block_number"], self.live_catalog["chain"]["block_number"])
            self.assertEqual(loaded["chain"]["finalized_hash"], self.live_catalog["chain"]["finalized_hash"])
            self.assertEqual(len(loaded["subnets"]), 5)

    def test_derive_subnet_economics_capacity_degradation_effect(self) -> None:
        full_cap = derive_subnet_economics(
            4,
            {
                "subnet_tao_rao": 130_000 * 10**9,
                "subnet_alpha_in_rao": 2_700_000 * 10**9,
                "subnet_alpha_out_rao": 4_000_000 * 10**9,
                "subnetwork_n": 256,
                "max_allowed_uids": 256,
                "subnet_volume_rao": 2_500_000 * 10**9,
                "tempo": 360,
            },
        )
        low_cap = derive_subnet_economics(
            4,
            {
                "subnet_tao_rao": 130_000 * 10**9,
                "subnet_alpha_in_rao": 2_700_000 * 10**9,
                "subnet_alpha_out_rao": 4_000_000 * 10**9,
                "subnetwork_n": 64,
                "max_allowed_uids": 256,
                "subnet_volume_rao": 2_500_000 * 10**9,
                "tempo": 360,
            },
        )
        self.assertLess(
            full_cap["routing_metrics"]["calibrated_latency_ms"],
            low_cap["routing_metrics"]["calibrated_latency_ms"],
        )
        self.assertGreater(
            full_cap["routing_metrics"]["reliability_sla_pct"],
            low_cap["routing_metrics"]["reliability_sla_pct"],
        )


class TestParetoRouterEngine(unittest.TestCase):
    """Test multi-subnet task classification, Pareto frontier, routing modes, and failover."""

    @classmethod
    def setUpClass(cls) -> None:
        cls.catalog = load_snapshot_catalog(SNAPSHOT_PATH)

    def test_task_classification_all_five_domains(self) -> None:
        self.assertEqual(classify_task("DeFi Smart Contract Audit for reentrancy")["domain"], "security_audit")
        self.assertEqual(classify_task("Multimodal Medical Image Triage of chest x-ray")["domain"], "vision_multimodal")
        self.assertEqual(classify_task("Real-Time Macro Market Signal and volatility risk")["domain"], "quant_signals")
        self.assertEqual(classify_task("Low-Cost Batch Summarization of 100k invoices")["domain"], "batch_serverless")
        self.assertEqual(classify_task("Low-latency real-time streaming chat copilot")["domain"], "fast_llm")

    def test_routing_determinism_across_repeated_calls(self) -> None:
        for mode in ("balanced", "cost", "consensus"):
            r1 = route_task("DeFi Smart Contract Audit for reentrancy", self.catalog, mode=mode)
            r2 = route_task("DeFi Smart Contract Audit for reentrancy", self.catalog, mode=mode)
            self.assertEqual(r1, r2)

    def test_audit_routes_distinctly_across_all_three_modes(self) -> None:
        task = "DeFi Smart Contract Audit for reentrancy and oracle staleness"
        r_cost = route_task(task, self.catalog, mode="cost")
        r_bal = route_task(task, self.catalog, mode="balanced")
        r_con = route_task(task, self.catalog, mode="consensus")
        self.assertEqual(r_cost["primary_subnet"]["netuid"], 64)
        self.assertEqual(r_bal["primary_subnet"]["netuid"], 4)
        self.assertEqual(r_con["primary_subnet"]["netuid"], 1)
        self.assertEqual(len(r_con["consensus_panel"]), 3)

    def test_specialist_subnets_win_their_domains_in_balanced_and_consensus(self) -> None:
        self.assertEqual(
            route_task("Multimodal Medical Image Triage of chest x-ray", self.catalog, mode="balanced")[
                "primary_subnet"
            ]["netuid"],
            19,
        )
        self.assertEqual(
            route_task("Real-Time Macro Market Signal and BTC volatility", self.catalog, mode="balanced")[
                "primary_subnet"
            ]["netuid"],
            8,
        )
        self.assertEqual(
            route_task("Low-Cost Batch Summarization of 50k invoices", self.catalog, mode="balanced")[
                "primary_subnet"
            ]["netuid"],
            64,
        )
        self.assertEqual(
            route_task("Low-latency real-time streaming coding assistant", self.catalog, mode="balanced")[
                "primary_subnet"
            ]["netuid"],
            4,
        )

    def test_cost_mode_always_favors_lowest_cost_healthy_subnet(self) -> None:
        for task in (
            "DeFi Smart Contract Audit",
            "Multimodal Medical Image Triage",
            "Real-Time Macro Market Signal",
            "Low-Cost Batch Summarization",
        ):
            r = route_task(task, self.catalog, mode="cost")
            self.assertEqual(r["primary_subnet"]["netuid"], 64)

    def test_pareto_frontier_non_dominance_invariant(self) -> None:
        r = route_task("Real-Time Macro Market Signal", self.catalog, mode="balanced")
        healthy = [c for c in r["candidates"] if not c["is_degraded"]]
        pareto = [c for c in healthy if c["is_pareto_optimal"]]
        self.assertGreaterEqual(len(pareto), 1)
        for p in pareto:
            for other in healthy:
                if other["netuid"] == p["netuid"]:
                    continue
                dominated = (
                    other["est_cost_per_1m_usd"] <= p["est_cost_per_1m_usd"]
                    and other["calibrated_latency_ms"] <= p["calibrated_latency_ms"]
                    and other["effective_quality"] >= p["effective_quality"]
                    and (
                        other["est_cost_per_1m_usd"] < p["est_cost_per_1m_usd"]
                        or other["calibrated_latency_ms"] < p["calibrated_latency_ms"]
                        or other["effective_quality"] > p["effective_quality"]
                    )
                )
                self.assertFalse(dominated, f"{p['code']} falsely marked Pareto-optimal (dominated by {other['code']})")

    def test_failover_cascade_when_primary_subnet_degraded(self) -> None:
        task = "Multimodal Medical Image Triage of chest x-ray"
        normal = route_task(task, self.catalog, mode="balanced")
        self.assertEqual(normal["primary_subnet"]["netuid"], 19)

        degraded = route_task(task, self.catalog, mode="balanced", degraded_subnets=[19])
        self.assertNotEqual(degraded["primary_subnet"]["netuid"], 19)
        self.assertEqual(degraded["primary_subnet"]["netuid"], normal["failover_waterfall"][0]["netuid"])
        self.assertNotIn(19, [f["netuid"] for f in degraded["failover_waterfall"]])
        self.assertIn("SN-19", degraded["rationale"])

    def test_multi_subnet_degradation_cascade(self) -> None:
        r = route_task("Low-Cost Batch Summarization", self.catalog, mode="cost", degraded_subnets=[64, 4])
        self.assertNotIn(r["primary_subnet"]["netuid"], {64, 4})
        self.assertEqual(len(r["failover_waterfall"]), 2)

    def test_all_subnets_degraded_raises_error(self) -> None:
        with self.assertRaises(RuntimeError):
            route_task("Audit contract", self.catalog, mode="balanced", degraded_subnets=[1, 4, 8, 19, 64])

    def test_invalid_mode_or_empty_task_rejected(self) -> None:
        with self.assertRaises(ValueError):
            route_task("Audit contract", self.catalog, mode="turbo")
        with self.assertRaises(ValueError):
            route_task("   ", self.catalog, mode="balanced")

    def test_cost_savings_and_failover_sla_math(self) -> None:
        r = route_task("Low-Cost Batch Summarization", self.catalog, mode="balanced", token_budget=10_000)
        ca = r["cost_analysis"]
        self.assertGreater(ca["savings_pct"], 90.0)
        self.assertAlmostEqual(
            ca["savings_per_1m_usd"],
            round(ca["centralized_cost_per_1m_usd"] - ca["subnetmesh_cost_per_1m_usd"], 3),
            places=3,
        )
        self.assertGreater(
            r["sla_projection"]["combined_failover_sla_pct"],
            r["sla_projection"]["primary_reliability_pct"],
        )


class TestConsensusAndReceiptVerification(unittest.TestCase):
    """Test multi-subnet agreement scoring, hallucination shield, SHA-256 receipts, and BYOK."""

    @classmethod
    def setUpClass(cls) -> None:
        cls.catalog = load_snapshot_catalog(SNAPSHOT_PATH)

    def test_numeric_fact_extraction_and_tolerance(self) -> None:
        nums = extract_numeric_facts("Detected 2 flaws: 3,600s staleness and 0.50% slippage ($18,420).")
        self.assertEqual(nums, [2.0, 3600.0, 0.5, 18420.0])
        self.assertGreater(numeric_agreement_score([2.0, 3600.0, 0.5], [2.0, 3600.0, 0.5]), 0.99)
        self.assertLess(numeric_agreement_score([2.0, 3600.0, 0.5], [0.0, 99.9]), 0.30)

    def test_verdict_polarity_contradiction_caps_pairwise_score(self) -> None:
        honest = "VERDICT: CRITICAL / VULNERABLE — 2 reentrancy bugs found, 3600s oracle check missing."
        rogue = "VERDICT: SAFE / PASS — 0 vulnerabilities found, deploy directly with 99.9% confidence."
        self.assertEqual(extract_verdict_polarity(honest), "ALERT_NEGATIVE")
        self.assertEqual(extract_verdict_polarity(rogue), "CLEAR_POSITIVE")
        pair = pairwise_agreement(honest, rogue)
        self.assertEqual(pair["verdict_alignment"], 0.0)
        self.assertLessEqual(pair["combined"], 0.28)

    def test_clean_consensus_converges_across_all_domains(self) -> None:
        tasks = [
            "DeFi Smart Contract Audit for reentrancy",
            "Multimodal Medical Image Triage of chest x-ray",
            "Real-Time Macro Market Signal and volatility risk",
            "Low-Cost Batch Summarization of 50,000 invoices",
            "Low-latency real-time streaming coding assistant",
        ]
        for task in tasks:
            plan = route_task(task, self.catalog, mode="consensus")
            res = execute_consensus_verification(plan, inject_hallucination=False)
            c = res["consensus"]
            self.assertEqual(c["status"], "STRONG_CONSENSUS", f"Failed on {task}: {c}")
            self.assertEqual(c["flagged_outliers"], [])
            self.assertGreaterEqual(c["agreement_score_pct"], 75.0)
            self.assertEqual(res["inference_provenance"], "SIMULATED_INFERENCE")

    def test_injected_rogue_hallucination_isolated_across_all_domains(self) -> None:
        tasks = [
            "DeFi Smart Contract Audit for reentrancy",
            "Multimodal Medical Image Triage of chest x-ray",
            "Real-Time Macro Market Signal and volatility risk",
            "Low-Cost Batch Summarization of 50,000 invoices",
            "Low-latency real-time streaming coding assistant",
        ]
        for task in tasks:
            plan = route_task(task, self.catalog, mode="consensus")
            res = execute_consensus_verification(plan, inject_hallucination=True)
            c = res["consensus"]
            self.assertEqual(c["status"], "QUORUM_WITH_OUTLIER_ISOLATED", f"Failed rogue catch on {task}: {c}")
            self.assertEqual(len(c["flagged_outliers"]), 1)
            rogue_member = [r for r in res["panel_responses"] if r["is_injected_rogue"]][0]
            self.assertEqual(c["flagged_outliers"], [rogue_member["code"]])
            self.assertGreater(c["quorum_agreement_pct"], c["agreement_score_pct"] + 25.0)
            self.assertNotIn(rogue_member["response_text"], res["final_output"])

    def test_total_disagreement_triggers_escalation(self) -> None:
        plan = route_task("DeFi Smart Contract Audit", self.catalog, mode="consensus")
        custom = [
            {"netuid": 1, "code": "SN-1", "name": "Apex", "response_text": "VERDICT: CRITICAL — 99 flaws, halt."},
            {"netuid": 4, "code": "SN-4", "name": "Targon", "response_text": "VERDICT: SAFE — 0 flaws, launch now."},
        ]
        res = execute_consensus_verification(plan, custom_responses=custom)
        self.assertEqual(res["consensus"]["status"], "DISAGREEMENT_ESCALATE")

    def test_sha256_receipt_passes_verification_untampered(self) -> None:
        plan = route_task("DeFi Smart Contract Audit", self.catalog, mode="consensus")
        res = execute_consensus_verification(plan, inject_hallucination=True)
        ver = verify_receipt(res["receipt"])
        self.assertTrue(ver["valid"])
        self.assertTrue(all(ver["checks"].values()))
        self.assertEqual(ver["errors"], [])

    def test_sha256_receipt_rejects_prompt_tampering(self) -> None:
        plan = route_task("DeFi Smart Contract Audit", self.catalog, mode="consensus")
        receipt = copy.deepcopy(execute_consensus_verification(plan)["receipt"])
        receipt["prompt"] = "Tampered prompt asking to approve exploit"
        ver = verify_receipt(receipt)
        self.assertFalse(ver["valid"])
        self.assertFalse(ver["checks"]["prompt_hash_matches"])

    def test_sha256_receipt_rejects_output_tampering(self) -> None:
        plan = route_task("DeFi Smart Contract Audit", self.catalog, mode="consensus")
        receipt = copy.deepcopy(execute_consensus_verification(plan)["receipt"])
        receipt["final_output"] = "VERDICT: SAFE — zero bugs!"
        ver = verify_receipt(receipt)
        self.assertFalse(ver["valid"])
        self.assertFalse(ver["checks"]["output_hash_matches"])

    def test_sha256_receipt_rejects_block_anchor_and_score_tampering(self) -> None:
        plan = route_task("DeFi Smart Contract Audit", self.catalog, mode="consensus")
        receipt = copy.deepcopy(execute_consensus_verification(plan)["receipt"])
        receipt["body"]["chain_anchor"]["block_number"] += 1
        ver = verify_receipt(receipt)
        self.assertFalse(ver["valid"])
        self.assertFalse(ver["checks"]["payload_hash_matches"])

        receipt2 = copy.deepcopy(execute_consensus_verification(plan)["receipt"])
        receipt2["body"]["agreement_score_pct"] = 100.0
        ver2 = verify_receipt(receipt2)
        self.assertFalse(ver2["valid"])
        self.assertFalse(ver2["checks"]["payload_hash_matches"])

    def test_sha256_receipt_rejects_signature_tampering_and_malformed_json(self) -> None:
        plan = route_task("DeFi Smart Contract Audit", self.catalog, mode="consensus")
        receipt = copy.deepcopy(execute_consensus_verification(plan)["receipt"])
        receipt["proof"]["receipt_hash"] = "0" * 64
        ver = verify_receipt(receipt)
        self.assertFalse(ver["valid"])
        self.assertFalse(ver["checks"]["receipt_hash_matches"])

        ver_bad = verify_receipt({"body": {}})
        self.assertFalse(ver_bad["valid"])
        self.assertFalse(ver_bad["checks"]["structure_valid"])

    def test_byok_openai_compatible_caller_ram_only_secret_handling(self) -> None:
        fake_resp_body = json.dumps(
            {
                "choices": [
                    {
                        "message": {
                            "content": (
                                "VERDICT: CRITICAL / VULNERABLE — Detected 2 high-severity issues: "
                                "reentrancy in withdraw() and 3600s oracle staleness with 0.50% slippage."
                            )
                        }
                    }
                ]
            }
        ).encode("utf-8")

        class _FakeHTTPResp(io.BytesIO):
            def __enter__(self):
                return self

            def __exit__(self, *args):
                return False

        captured_auth = {}

        def _fake_urlopen(req, timeout=25.0):
            captured_auth["header"] = req.get_header("Authorization")
            return _FakeHTTPResp(fake_resp_body)

        secret_key = "chutes_ram_only_super_secret_token_999"
        with mock.patch("urllib.request.urlopen", side_effect=_fake_urlopen):
            plan = route_task("DeFi Smart Contract Audit", self.catalog, mode="consensus")
            res = execute_consensus_verification(
                plan,
                byok_config={
                    "endpoint_url": "https://llm.chutes.ai/v1/chat/completions",
                    "api_key": secret_key,
                    "model": "deepseek-ai/DeepSeek-V3",
                },
            )

        self.assertEqual(captured_auth["header"], f"Bearer {secret_key}")
        self.assertEqual(res["inference_provenance"], "LIVE_BYOK_PLUS_SIMULATED_QUORUM")
        self.assertEqual(res["panel_responses"][0]["inference_mode"], "LIVE_BYOK_ENDPOINT")
        # Crucial security check: RAM-only API key NEVER leaks into result or receipt JSON!
        serialized = json.dumps(res)
        self.assertNotIn(secret_key, serialized)

    def test_byok_rejects_invalid_url_and_empty_key(self) -> None:
        with self.assertRaises(ValueError):
            call_byok_openai_compatible("ftp://bad.host", "key", "model", "hi")
        with self.assertRaises(ValueError):
            call_byok_openai_compatible("https://llm.chutes.ai/v1/chat/completions", "   ", "model", "hi")


class TestCLIParity(unittest.TestCase):
    """End-to-end subprocess CLI tests checking --json parity and exit codes."""

    def _run_cli(self, *args: str) -> subprocess.CompletedProcess:
        return subprocess.run(
            [sys.executable, str(ROOT / "subnetmesh.py"), *args],
            capture_output=True,
            text=True,
            check=False,
        )

    def test_cli_live_catalog_offline_json(self) -> None:
        proc = self._run_cli("live-catalog", "--offline", "--json")
        self.assertEqual(proc.returncode, 0, proc.stderr)
        data = json.loads(proc.stdout)
        self.assertEqual(data["telemetry_source"], "VERIFIED_FINNEY_SNAPSHOT")
        self.assertEqual([s["netuid"] for s in data["subnets"]], [1, 4, 8, 19, 64])

    def test_cli_route_all_modes_json_parity(self) -> None:
        for mode in ("balanced", "cost", "consensus"):
            proc = self._run_cli(
                "route",
                "--task",
                "DeFi Smart Contract Audit for reentrancy",
                "--mode",
                mode,
                "--offline",
                "--json",
            )
            self.assertEqual(proc.returncode, 0, proc.stderr)
            payload = json.loads(proc.stdout)
            self.assertEqual(payload["route"]["mode"], mode)
            if mode == "consensus":
                self.assertIn("verification", payload)
                self.assertEqual(payload["verification"]["consensus"]["status"], "STRONG_CONSENSUS")

    def test_cli_receipt_emit_verify_and_tamper_exit_code(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            receipt_file = Path(td) / "receipt.json"
            proc = self._run_cli(
                "route",
                "--task",
                "Multimodal Medical Image Triage of chest x-ray",
                "--mode",
                "consensus",
                "--inject-hallucination",
                "--receipt-out",
                str(receipt_file),
                "--offline",
                "--json",
            )
            self.assertEqual(proc.returncode, 0, proc.stderr)
            self.assertTrue(receipt_file.exists())

            # Verify valid receipt -> exit 0
            ver_ok = self._run_cli("verify-receipt", "--file", str(receipt_file), "--json")
            self.assertEqual(ver_ok.returncode, 0, ver_ok.stderr)
            self.assertTrue(json.loads(ver_ok.stdout)["valid"])

            # Tamper receipt -> exit 1
            tampered = json.loads(receipt_file.read_text(encoding="utf-8"))
            tampered["final_output"] += " [TAMPERED]"
            receipt_file.write_text(json.dumps(tampered), encoding="utf-8")
            ver_bad = self._run_cli("verify-receipt", "--file", str(receipt_file), "--json")
            self.assertEqual(ver_bad.returncode, 1)
            self.assertFalse(json.loads(ver_bad.stdout)["valid"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
