"""Build Lyra using the shared Yuna tailoring and export pipeline."""
from pathlib import Path
from runpy import run_path

run_path(str(Path(__file__).with_name("roxie.py")), init_globals={"hero": "Lyra"})
