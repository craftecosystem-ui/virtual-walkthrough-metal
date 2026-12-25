import ctypes
from ctypes import wintypes


class Count(ctypes.Structure):
    _fields_ = [("cb", wintypes.DWORD), ("faults", wintypes.DWORD)] + [(n, ctypes.c_size_t) for n in ("peak", "now", "a", "b", "c", "d", "page", "pagepeak")]


def peak():
    c = Count()
    c.cb = ctypes.sizeof(Count)
    me = ctypes.windll.kernel32.GetCurrentProcess
    me.restype = ctypes.c_void_p
    f = ctypes.windll.psapi.GetProcessMemoryInfo
    f.argtypes = [ctypes.c_void_p, ctypes.c_void_p, wintypes.DWORD]
    f(me(), ctypes.byref(c), c.cb)
    return f"peak {c.peak / 2 ** 30:.2f} GB, committed {c.pagepeak / 2 ** 30:.2f} GB"
