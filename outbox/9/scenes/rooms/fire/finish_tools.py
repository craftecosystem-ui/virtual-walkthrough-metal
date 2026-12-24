"""The shared finish.py has the same name as ours: load it by its path."""
import importlib.util
import os

import layout

_at = os.path.join(os.environ.get("METAL_TOOLS") or str(layout.HERE.parent / "tools"), "finish.py")
_s = importlib.util.spec_from_file_location("shared_finish", _at)
_m = importlib.util.module_from_spec(_s)
_s.loader.exec_module(_m)
beams = _m.beams
