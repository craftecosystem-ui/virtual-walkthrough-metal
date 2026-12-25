import importlib.util
from pathlib import Path

import form

spec = importlib.util.spec_from_file_location("bell_finish", Path(form.__file__).parent / "finish.py")
bell = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bell)
bell.main("brass")
