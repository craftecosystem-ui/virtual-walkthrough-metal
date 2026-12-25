"""Runs a script and says what memory it took at the peak: lean.py <script> <words ...>"""
import ctypes
import runpy
import sys
from ctypes import wintypes
from pathlib import Path


class C(ctypes.Structure):
    _fields_ = [("cb", wintypes.DWORD), ("n", wintypes.DWORD)] + [(k, ctypes.c_size_t) for k in ("top", "now", "a", "b", "c", "d", "e", "f")]


sys.argv = sys.argv[1:]
sys.path.insert(0, str(Path(__file__).resolve().parent))
try:
    runpy.run_path(str(Path(__file__).with_name(sys.argv[0])), run_name="__main__")
finally:
    q = C()
    q.cb = ctypes.sizeof(C)
    g = ctypes.windll.kernel32.GetCurrentProcess
    g.restype = wintypes.HANDLE
    ctypes.windll.psapi.GetProcessMemoryInfo(wintypes.HANDLE(g()), ctypes.byref(q), q.cb)
    print("peak memory", round(q.top / 2 ** 30, 2), "GB", flush=True)
