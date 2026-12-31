"""One Windows Graphics Capture frame of the verified OpenAI Codex window.
Only invoked by capture.cjs, which reads a private pipe. No desktop fallback.
"""
import ctypes as ct
from ctypes import wintypes as wt
import os
from pathlib import Path
import re
import struct
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "output" / "capture-tools"))
user = ct.WinDLL("user32", use_last_error=True)
kernel = ct.WinDLL("kernel32", use_last_error=True)
dwm = ct.WinDLL("dwmapi", use_last_error=True)
callback = ct.WINFUNCTYPE(wt.BOOL, wt.HWND, wt.LPARAM)


def bind(dll, name, result, *args):
    fn = getattr(dll, name)
    fn.argtypes = args
    fn.restype = result
    return fn


enum = bind(user, "EnumWindows", wt.BOOL, callback, wt.LPARAM)
visible = bind(user, "IsWindowVisible", wt.BOOL, wt.HWND)
iconic = bind(user, "IsIconic", wt.BOOL, wt.HWND)
window_pid = bind(user, "GetWindowThreadProcessId", wt.DWORD, wt.HWND, ct.POINTER(wt.DWORD))
window_class = bind(user, "GetClassNameW", ct.c_int, wt.HWND, wt.LPWSTR, ct.c_int)
rect = bind(user, "GetClientRect", wt.BOOL, wt.HWND, ct.POINTER(wt.RECT))
attribute = bind(dwm, "DwmGetWindowAttribute", ct.c_long, wt.HWND, wt.DWORD, ct.c_void_p, wt.DWORD)
open_process = bind(kernel, "OpenProcess", wt.HANDLE, wt.DWORD, wt.BOOL, wt.DWORD)
close = bind(kernel, "CloseHandle", wt.BOOL, wt.HANDLE)
image_path = bind(kernel, "QueryFullProcessImageNameW", wt.BOOL, wt.HANDLE, wt.DWORD, wt.LPWSTR, ct.POINTER(wt.DWORD))
package_family = bind(kernel, "GetPackageFamilyName", ct.c_long, wt.HANDLE, ct.POINTER(wt.DWORD), wt.LPWSTR)


def identity(hwnd):
    if not visible(hwnd) or iconic(hwnd):
        return None
    cloaked, size = wt.DWORD(), wt.RECT()
    if attribute(hwnd, 14, ct.byref(cloaked), ct.sizeof(cloaked)) or cloaked.value:
        return None
    if not rect(hwnd, ct.byref(size)) or size.right < 600 or size.bottom < 400:
        return None
    cls = ct.create_unicode_buffer(128)
    if not window_class(hwnd, cls, len(cls)) or not cls.value.startswith("Chrome_WidgetWin_"):
        return None
    pid = wt.DWORD()
    if not window_pid(hwnd, ct.byref(pid)):
        return None
    handle = open_process(0x1000, False, pid.value)  # Query limited information only
    if not handle:
        return None
    try:
        buf = ct.create_unicode_buffer(2048)
        n = wt.DWORD(len(buf))
        if not image_path(handle, 0, buf, ct.byref(n)):
            return None
        match = re.search(r"\\WindowsApps\\OpenAI\.Codex_([\d.]+)_[^\\]+__2p2nqsd0c76g0\\app\\(?:ChatGPT|Codex)\.exe$", buf.value, re.I)
        if not match:
            return None
        n.value = len(buf)
        if package_family(handle, ct.byref(n), buf) or buf.value.lower() != "openai.codex_2p2nqsd0c76g0":
            return None
        return pid.value, match.group(1)
    finally:
        close(handle)


def capture():
    if sys.stdout.isatty() or os.getenv("RELAY_FRAME_PIPE") != "1":
        raise RuntimeError("Use node dev/capture.cjs")
    candidates = {}

    @callback
    def check(hwnd, _):
        found = identity(hwnd)
        if found:
            candidates[hwnd] = found
        return True

    enum(check, 0)
    wanted = os.getenv("RELAY_HWND")
    if wanted:
        hwnd = int(wanted)
        if hwnd not in candidates:
            raise RuntimeError("Selected Codex window unavailable or minimized")
    elif len(candidates) == 1:
        hwnd = next(iter(candidates))
    elif not candidates:
        raise RuntimeError("No visible, non-minimized OpenAI.Codex desktop window")
    else:
        raise RuntimeError("Multiple Codex windows. Set RELAY_HWND to one of: " + ", ".join(map(str, candidates)))
    from windows_capture import WindowsCapture
    if identity(hwnd) != candidates[hwnd]:
        raise RuntimeError("Window changed before capture")
    session = WindowsCapture(window_hwnd=hwnd, cursor_capture=False, secondary_window=False)
    frames = []

    @session.event
    def on_frame_arrived(frame, capture_control):
        try:
            if not frames and 0 < frame.width * frame.height <= 34_000_000:
                frames.append((frame.width, frame.height, frame.frame_buffer.tobytes()))
        finally:
            capture_control.stop()

    @session.event
    def on_closed():
        pass

    session.start()
    if not frames or identity(hwnd) != candidates[hwnd]:
        raise RuntimeError("No valid frame, or target window changed")
    width, height, data = frames[0]
    if len(data) != width * height * 4:
        raise RuntimeError("Unexpected BGRA buffer size")
    sys.stdout.buffer.write(struct.pack("<4sIII", b"RLY1", width, height, hwnd))
    sys.stdout.buffer.write(data)


if __name__ == "__main__":
    try:
        capture()
    except Exception as exc:
        print(str(exc), file=sys.stderr)
        sys.exit(1)
