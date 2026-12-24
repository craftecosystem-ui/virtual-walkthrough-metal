import sys
from pathlib import Path

ME = Path(__file__).resolve().parent.name
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "rings"))
import lib

if __name__ == "__main__":
    if "shape" not in sys.argv:
        import skins
        skins.draw(ME)
    __import__(ME).build()
