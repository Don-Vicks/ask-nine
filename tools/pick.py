"""The pick, written a third time with nothing but Python's standard library.

    python3 tools/pick.py <seed hex> <orders> <count> [already asked, comma separated]

Prints the places picked, one line, comma separated. The contract (contracts/preorder/src/lib.rs,
fn pick) and the browser (app/lib/rules.ts, pick) must agree with it; app/lib/rules.test.ts runs it.
"""
import hashlib
import sys


def pick(seed: bytes, orders: int, asked: list[int], count: int) -> list[int]:
    line = [p for p in range(1, orders + 1) if p not in asked]
    n = min(count, len(line))
    for i in range(n):
        digest = hashlib.sha256(seed + i.to_bytes(4, "big")).digest()
        j = i + int.from_bytes(digest[:8], "big") % (len(line) - i)
        line[i], line[j] = line[j], line[i]
    return line[:n]


if __name__ == "__main__":
    seed = bytes.fromhex(sys.argv[1])
    asked = [int(p) for p in sys.argv[4].split(",")] if len(sys.argv) > 4 and sys.argv[4] else []
    print(",".join(str(p) for p in pick(seed, int(sys.argv[2]), asked, int(sys.argv[3]))))
