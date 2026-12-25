"""The shared finish for bells, with what this room says about lines its check may still show."""
import importlib.util
import inspect
import json
from pathlib import Path

import form

spec = importlib.util.spec_from_file_location("finish_bell", Path(form.__file__).with_name("finish.py"))
bell = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bell)
# the four slits by their true outline, for the check of the shell, as soon as the shared finish takes them
slits = json.loads((form.BELLS / "shapes" / "silver-low" / "slits.json").read_text())
more = {"openings": slits} if "openings" in inspect.signature(bell.main).parameters else {}
bell.main(
    "silver",
    'Skin "dark" is pulled long only on the underside of the floor, which nobody sees from the bell.',
    'Skin "lampglow" has one colour, so its coordinates do not matter.',
    'Skin "pellet" is one picture round a ball and narrows towards its two poles.',
    **more,
)
