"""Count the structure of two offline corpora. No code, game rows or image
bytes are emitted. Run with two explicit checkout paths, never at game boot."""
from pathlib import Path
import collections as c
import hashlib
import json
import re
import sys
import zlib


def read(p):
    return json.loads(p.read_text(encoding="utf-8-sig"))


def inventory(path):
    return sorted(p for p in path.rglob("*") if p.is_file() and ".git" not in p.parts)


def silver(path):
    files = inventory(path)
    result = {"fileCount": len(files), "tableFamilies": {}, "partitions": {}}
    for item in ("Static", "Dynamic"):
        partitions = list((path / "SceneManagement" / item).rglob("*_Partition.json"))
        kinds, modes, loaded = c.Counter(), c.Counter(), c.Counter()
        for partition in partitions:
            record = read(partition)
            for cell in record.get("streamingCells", []) + record.get("nonStreamingCells", []):
                kinds[cell.get("runtimeCellData", {}).get("hierarchicalLevel", -1)] += 1
                modes.update(cell.get("instanceBySystemMap", {}).keys())
                loaded[bool(cell.get("bIsAlwaysLoaded"))] += 1
        result["partitions"][item] = {
            "files": len(partitions), "cells": sum(kinds.values()),
            "alwaysResident": loaded[True], "hierarchyLevels": len(kinds), "systemTypes": len(modes),
        }
    vis = path / "SceneManagement" / "Visibility"
    result["visibilityPairs"] = sum(p.with_suffix(".png").is_file() for p in vis.rglob("*.bin"))
    readable = path / "TableData" / "ReadableData"
    for group in sorted(readable.iterdir()):
        if group.is_dir():
            result["tableFamilies"][group.name] = len(list(group.rglob("*.txt")))
    decoded = path / "TableData" / "Decoded"
    result["schemaPairs"] = sum(p.with_suffix(".json").is_file() for p in decoded.rglob("*.proto"))
    client = readable / "Client"
    weather = (client / "c_gameweather.txt").read_text()
    result["periods"] = len(set(re.findall(r"PeriodID: (\d+)", weather)))
    result["weatherTypes"] = len(set(re.findall(r"Weather_Type: (\d+)", weather)))
    for table in ("gameweather", "worldpvsobj", "worldregionsublevels"):
        result[table+"Rows"] = len(re.findall(r"^\s*ID: ", (client / ("c_"+table+".txt")).read_text(), re.M))
    return result


def lighting(path):
    light = path / "site" / "light"
    charts = read(light / "charts.json")
    sizes = sorted(w*h for _, (_, _, w, h) in charts["charts"])
    sets = [read(p)["packets"] for p in (path / "site").rglob("surfaces.json")]
    packets = max(sets, key=len)
    checks = {(size, crc) for packet in packets for _, size, crc in packet["entries"]}
    images = list((path / "unpacked_surfaces").rglob("*.webp"))
    observed = {(p.stat().st_size, zlib.crc32(p.read_bytes())) for p in images}
    chunks = list((path / "beautified").rglob("*.js"))
    topics = ["roughness", "irradiance", "specular", "caustic", "contact", "shaft", "puddle"]
    counts = c.Counter()
    for part in chunks:
        code = part.read_text().lower()
        counts.update(topic for topic in topics if topic in code)
    return {
        "atlas": {k: charts[k] for k in ("width","height","samples","bounces")},
        "charts": len(sizes), "medianChartPixels": sizes[len(sizes)//2],
        "verifiedLightFiles": sum((light/name).exists() and hashlib.sha256((light/name).read_bytes()).hexdigest()==sha
                                  for name,sha in charts["files"].items()),
        "lightFilesListed": len(charts["files"]),
        "packetCounts": sorted(map(len,sets)), "packets": len(packets), "packetEntries": sum(len(p["entries"]) for p in packets),
        "extractedWebP": len(images), "matchedUniqueSizeAndCRC": len(checks & observed),
        "jsFiles": len(chunks), "jsFilesMentioning": counts,
    }


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("Usage: python3 tools/hub/survey.py <SilverPalace-Resources> <afterlight-piscine-des-ormes>")
    print(json.dumps({"silver":silver(Path(sys.argv[1])), "afterlight":lighting(Path(sys.argv[2]))},
                     indent=2, sort_keys=True))
