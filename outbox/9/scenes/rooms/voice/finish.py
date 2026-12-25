import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "rings-high"))
from finish_ring import finish

finish("voice")
