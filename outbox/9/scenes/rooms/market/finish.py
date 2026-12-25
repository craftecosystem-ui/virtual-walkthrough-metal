import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "rings"))
import lib

lib.ending(Path(__file__).resolve().parent.name)
