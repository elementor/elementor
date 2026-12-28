"""Extract structured JSON with a required key from LLM agent output.

Usage:
  python3 extract-agent-json.py --key verdict --allowed APPROVE REQUEST_CHANGES ESCALATE_HUMAN -- input.txt output.json
  python3 extract-agent-json.py --key findings input.txt output.json
"""

import argparse
import json
import sys
from typing import Optional

from agent_json import extract_last_json


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Extract JSON with a required key from agent output")
    parser.add_argument("--key", required=True, help="Required top-level JSON key")
    parser.add_argument(
        "--allowed",
        nargs="*",
        default=[],
        help="Optional allowed values when the key holds a string",
    )
    parser.add_argument("input_file")
    parser.add_argument("output_file")
    return parser.parse_args()


LIST_KEYS = {"findings"}


def is_valid(result: dict, key: str, allowed: list) -> bool:
    if not isinstance(result, dict) or key not in result:
        return False
    if key in LIST_KEYS and not isinstance(result[key], list):
        return False
    if not allowed:
        return True
    value = result.get(key)
    return isinstance(value, str) and value in allowed


def extract_json(text: str, key: str, allowed: list) -> Optional[dict]:
    return extract_last_json(text, lambda result: is_valid(result, key, allowed))


def main() -> None:
    args = parse_args()
    with open(args.input_file) as input_file:
        text = input_file.read()
    result = extract_json(text, args.key, args.allowed)

    if result is None:
        allowed_suffix = f" with allowed values {args.allowed}" if args.allowed else ""
        print(f"No valid JSON with '{args.key}' key{allowed_suffix} found in agent output", file=sys.stderr)
        print("Raw output:", file=sys.stderr)
        print(text[:2000], file=sys.stderr)
        sys.exit(1)

    with open(args.output_file, "w") as output_file:
        json.dump(result, output_file)


if __name__ == "__main__":
    main()
