import json
import re
from typing import Callable, Optional


def extract_last_json(text: str, is_valid: Callable[[object], bool]) -> Optional[dict]:
    blocks = re.findall(r"```json\s*\n(.*?)\n```", text, re.DOTALL)
    if blocks:
        try:
            result = json.loads(blocks[-1])
            if is_valid(result):
                return result
        except json.JSONDecodeError:
            pass

    decoder = json.JSONDecoder()
    last_valid = None
    for index, char in enumerate(text):
        if char != "{":
            continue
        try:
            result, _end = decoder.raw_decode(text, index)
            if is_valid(result):
                last_valid = result
        except json.JSONDecodeError:
            continue

    return last_valid
