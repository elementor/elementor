import importlib.util
import json
import os
import subprocess
import sys
import tempfile
import unittest

SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
EXTRACT_SCRIPT = os.path.join(SCRIPTS_DIR, "extract-agent-json.py")


def load_extract_module():
    spec = importlib.util.spec_from_file_location("extract_agent_json", EXTRACT_SCRIPT)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


extract_agent_json = load_extract_module()


class ExtractAgentJsonTest(unittest.TestCase):
    def test_requires_key_and_optional_allowed_values(self):
        text = '{"verdict": "SKIP"} {"verdict": "APPROVE"}'
        result = extract_agent_json.extract_json(
            text, "verdict", ["APPROVE", "REQUEST_CHANGES", "ESCALATE_HUMAN"]
        )
        self.assertEqual(result["verdict"], "APPROVE")

    def test_rejects_disallowed_string_values(self):
        text = '{"verdict": "MAYBE"}'
        result = extract_agent_json.extract_json(text, "verdict", ["APPROVE"])
        self.assertIsNone(result)

    def test_accepts_any_value_when_allowed_is_empty(self):
        text = '{"findings": [{"title": "x"}]}'
        result = extract_agent_json.extract_json(text, "findings", [])
        self.assertEqual(result["findings"], [{"title": "x"}])

    def test_rejects_non_list_findings(self):
        for payload in ('{"findings": "oops"}', '{"findings": 5}', '{"findings": {"a": 1}}', '{"findings": null}'):
            self.assertIsNone(extract_agent_json.extract_json(payload, "findings", []), payload)

    def test_accepts_empty_findings_list(self):
        result = extract_agent_json.extract_json('{"summary": "ok", "findings": []}', "findings", [])
        self.assertEqual(result["findings"], [])

    def test_skips_non_list_findings_and_picks_earlier_valid_json(self):
        text = '{"findings": [{"title": "x"}]}\n{"findings": "oops"}'
        result = extract_agent_json.extract_json(text, "findings", [])
        self.assertEqual(result["findings"], [{"title": "x"}])

    def test_rejects_non_object_json_even_if_key_appears_in_list(self):
        text = json.dumps(["verdict"])
        result = extract_agent_json.extract_json(text, "verdict", [])
        self.assertIsNone(result)

    def test_cli_writes_extracted_json(self):
        with tempfile.TemporaryDirectory() as tmp:
            input_path = os.path.join(tmp, "input.txt")
            output_path = os.path.join(tmp, "output.json")
            with open(input_path, "w") as handle:
                handle.write('noise\n```json\n{"verdict": "ESCALATE_HUMAN"}\n```\n')

            subprocess.check_call(
                [
                    sys.executable,
                    EXTRACT_SCRIPT,
                    "--key",
                    "verdict",
                    "--allowed",
                    "APPROVE",
                    "REQUEST_CHANGES",
                    "ESCALATE_HUMAN",
                    "--",
                    input_path,
                    output_path,
                ]
            )

            with open(output_path) as handle:
                payload = json.load(handle)
            self.assertEqual(payload["verdict"], "ESCALATE_HUMAN")

    def test_cli_exits_nonzero_when_json_missing(self):
        with tempfile.TemporaryDirectory() as tmp:
            input_path = os.path.join(tmp, "input.txt")
            output_path = os.path.join(tmp, "output.json")
            with open(input_path, "w") as handle:
                handle.write("no structured output")

            completed = subprocess.run(
                [
                    sys.executable,
                    EXTRACT_SCRIPT,
                    "--key",
                    "verdict",
                    input_path,
                    output_path,
                ],
                capture_output=True,
                text=True,
            )
            self.assertEqual(completed.returncode, 1)
            self.assertIn("No valid JSON", completed.stderr)
            self.assertFalse(os.path.exists(output_path))


if __name__ == "__main__":
    unittest.main()
