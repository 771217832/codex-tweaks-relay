"""Display one window capture locally. Never write the private frame to a file."""
import sys
import tkinter as tk
from io import BytesIO
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "output" / "capture-tools"))
from PIL import Image, ImageTk


def main():
    source = Image.open(BytesIO(sys.stdin.buffer.read()))
    app = tk.Tk()
    app.title("RELAY  /  实机原图 · 仅在内存中显示 · Esc 关闭")
    w = int(app.winfo_screenwidth() * 0.85)
    h = int(app.winfo_screenheight() * 0.80)
    thumb = source.copy()
    thumb.thumbnail((w, h), Image.Resampling.LANCZOS)
    canvas = tk.Canvas(app, width=thumb.width, height=thumb.height, bg="#1c1006", highlightthickness=0)
    canvas.pack(fill="both", expand=True)
    views = [ImageTk.PhotoImage(thumb), ImageTk.PhotoImage(source)]
    item = canvas.create_image(0, 0, anchor="nw", image=views[0])
    full = False

    def toggle(event):
        nonlocal full
        full = not full
        canvas.itemconfigure(item, image=views[int(full)])
        canvas.configure(scrollregion=canvas.bbox("all"))
        canvas.xview_moveto(max(0, (event.x - thumb.width / 2) / thumb.width) if full else 0)
        canvas.yview_moveto(max(0, (event.y - thumb.height / 2) / thumb.height) if full else 0)

    canvas.bind("<Double-Button-1>", toggle)
    canvas.bind("<ButtonPress-1>", lambda e: canvas.scan_mark(e.x, e.y))
    canvas.bind("<B1-Motion>", lambda e: canvas.scan_dragto(e.x, e.y, gain=1))
    app.bind("<Escape>", lambda _: app.destroy())
    app.mainloop()


if __name__ == "__main__":
    main()
