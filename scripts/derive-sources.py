"""Makes the one piece that has no ready-to-show image of its own.

    python scripts/derive-sources.py

  - the keychain only exists as a Blender model    -> rendered with render_stl.py

The keychain is read from the .blend, not from the exported .stl: the .stl also
holds the hidden helper objects (a rectangle, a rounded slab and the cylinder
that cuts the keyring hole), which bury the real tag.

The output goes to portfolio/_derived/, where build-media.mjs picks it up as an
"@derived/..." source. Needs Blender, and Python with numpy and Pillow.
"""
from pathlib import Path
import os
import shutil
import subprocess
import sys

sys.path.insert(0, str(Path(__file__).parent))
import render_stl  # noqa: E402

SCRIPTS = Path(__file__).resolve().parent
ROOT = SCRIPTS.parent
RAW = ROOT / "portfolio" / "Dima CDA Submission Folder"
OUT = ROOT / "portfolio" / "_derived"
OUT.mkdir(parents=True, exist_ok=True)


def find_blender():
    """Blender from $BLENDER, PATH, or the usual install folders (newest first)."""
    found = os.environ.get("BLENDER") or shutil.which("blender")
    if found:
        return found
    candidates = sorted(
        Path(os.environ.get("ProgramFiles", "C:/Program Files")).glob("Blender Foundation/*/blender.exe"),
        key=lambda p: [int(n) for n in p.parent.name.split()[-1].split(".") if n.isdigit()],
        reverse=True,
    )
    candidates.append(Path("/Applications/Blender.app/Contents/MacOS/Blender"))
    for candidate in candidates:
        if candidate.exists():
            return str(candidate)
    sys.exit("Blender not found. Install it, put it on PATH, or set BLENDER to its executable.")


# Keychain: the visible objects of the Blender scene, as a neutral clay render
# on a transparent background.
mesh = OUT / "keychain-visible.stl"
subprocess.run(
    [
        find_blender(), "-b", str(RAW / "Blender" / "DIMAB_Keychain.blend"),
        "--python", str(SCRIPTS / "export_visible_stl.py"), "--", str(mesh),
    ],
    check=True,
    stdout=subprocess.DEVNULL,
)
tris = render_stl.load_stl(mesh)
render_stl.render(tris, -80.0, 55.0, "z").save(OUT / "keychain-render.png")
mesh.unlink()
print("wrote", OUT / "keychain-render.png", f"({len(tris)} triangles)")
