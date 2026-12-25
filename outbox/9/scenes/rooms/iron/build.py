"""The Iron Bell: skins, then shapes. python build.py [shrink]; layout.py says where everything lies, sheet.py draws the elevation."""
import sys

import shapes
import skins

skins.everything(int(sys.argv[1]) if len(sys.argv) > 1 else 1)
shapes.build()
