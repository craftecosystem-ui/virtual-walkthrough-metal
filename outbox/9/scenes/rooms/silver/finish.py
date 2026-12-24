"""The shared finish for bells, with what this room says about lines its check may still show."""
import importlib.util
from pathlib import Path

import form

spec = importlib.util.spec_from_file_location("finish_bell", Path(form.__file__).with_name("finish.py"))
bell = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bell)
bell.main(
    "silver",
    'Skin "dark" is pulled long only on the underside of the floor, which nobody sees from the bell.',
    'Skin "lampglow" has one colour, so its coordinates do not matter.',
    'Skin "pellet" is one picture round a ball and narrows towards its two poles.',
)
