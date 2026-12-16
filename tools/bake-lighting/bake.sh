#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
mkdir -p .cache/tmp public/lighting
export TMPDIR="$PWD/.cache/tmp"
node tools/bake-lighting/export.mjs
g++ -std=c++20 -fopenmp -O3 -march=native tools/bake-lighting/bake.cpp -o .cache/bake
OMP_NUM_THREADS="${OMP_NUM_THREADS:-6}" .cache/bake "$@"
