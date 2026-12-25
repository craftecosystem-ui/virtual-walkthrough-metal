import sys
from pathlib import Path

bad = 0
for f in sorted([*Path(__file__).parent.glob("*.py"), Path(__file__).resolve().parents[1] / "scene.py"]):
    try:
        compile(f.read_text(encoding="utf-8"), str(f), "exec")
    except SyntaxError as e:
        bad += 1
        print(f.name, e.lineno, e.msg)
print("syntax:", bad, "bad")
sys.exit(bad > 0)
