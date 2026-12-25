import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "rings-high"))
import skins
import voice

skins.paint("voice")
voice.export()
