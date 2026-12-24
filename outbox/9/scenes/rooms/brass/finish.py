import importlib.util
import os
from pathlib import Path

import form

spec = importlib.util.spec_from_file_location("bell_finish", Path(form.__file__).parent / "finish.py")
bell = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bell)
bell.main("brass", "lampglow and channel are plain glowing colours without a pattern, so their coordinates may be pulled long", "inlay is pulled long only on the two sloping sides that run down into the floor, 5 mm high")
