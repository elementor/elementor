import json
import unittest

from agent_json import extract_last_json


def has_key(key):
    return lambda result: isinstance(result, dict) and key in result


class ExtractLastJsonTest(unittest.TestCase):
    def test_prefers_last_fenced_json_block(self):
        text = """
```json
{"findings": [], "source": "first"}
```
preamble
```json
{"findings": [{"id": 2}], "source": "second"}
```
"""
        result = extract_last_json(text, has_key("findings"))
        self.assertEqual(result["source"], "second")
        self.assertEqual(result["findings"], [{"id": 2}])

    def test_falls_back_to_raw_decode_when_fenced_block_is_invalid(self):
        text = """
```json
{not json
```
{"verdict": "APPROVE", "summary": "ok"}
"""
        result = extract_last_json(text, has_key("verdict"))
        self.assertEqual(result["verdict"], "APPROVE")

    def test_falls_back_when_fenced_json_fails_predicate(self):
        text = """
```json
{"unrelated": true}
```
{"verdict": "REQUEST_CHANGES"}
"""
        result = extract_last_json(text, has_key("verdict"))
        self.assertEqual(result["verdict"], "REQUEST_CHANGES")

    def test_returns_last_valid_raw_object_when_multiple_match(self):
        text = '{"verdict": "APPROVE"} trailing {"verdict": "ESCALATE_HUMAN"}'
        result = extract_last_json(text, has_key("verdict"))
        self.assertEqual(result["verdict"], "ESCALATE_HUMAN")

    def test_skips_malformed_objects_during_scan(self):
        text = '{broken {"findings": []}'
        result = extract_last_json(text, has_key("findings"))
        self.assertEqual(result, {"findings": []})

    def test_returns_none_when_no_matching_json(self):
        text = "no json here {not-json} ```json\n[]\n```"
        result = extract_last_json(text, has_key("findings"))
        self.assertIsNone(result)

    def test_ignores_non_object_json(self):
        text = json.dumps(["findings", "verdict"])
        result = extract_last_json(text, has_key("findings"))
        self.assertIsNone(result)


if __name__ == "__main__":
    unittest.main()
