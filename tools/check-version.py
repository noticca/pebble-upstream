#!/usr/bin/env python3
"""Fails if the version in package.json is already in the Pebble appstore, or if that cannot be found out."""
import json
import re
import sys
import urllib.request
from pathlib import Path

APP_PAGE = "https://apps.repebble.com/4214dbed079146b9aedd141b"

version = json.loads((Path(__file__).resolve().parent.parent / "package.json").read_text())["version"]
if not re.fullmatch(r"\d{1,3}(\.\d{1,3})+", version):
    sys.exit(f"Version {version} must consist of numbers and dots")

request = urllib.request.Request(APP_PAGE, headers={"User-Agent": "Mozilla/5.0 (release check)"})
with urllib.request.urlopen(request, timeout=30) as response:
    page = response.read().decode("utf-8").replace('\\"', '"')

changelog = re.search(r'"changelog":(\[.*?\])', page)
published = re.findall(r'"version":"([\d.]+)"', changelog.group(1)) if changelog else []
if not published:
    sys.exit("The published versions could not be read from the appstore")
if version in published:
    sys.exit(f"Version {version} is already published. Raise the version in package.json.")
print(f"Version {version} is new. Published so far: {', '.join(published)}")
