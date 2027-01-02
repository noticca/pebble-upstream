#!/usr/bin/env python3
"""Announces the version in package.json on Mastodon. Called by the Publish workflow.

usage: tools/post-mastodon.py [--dry-run]
RELEASE_NOTES        text of the post, shortened if the post would get too long
MASTODON_TOKEN       access token with the single scope write:statuses
With --dry-run the post is only printed, and no token is needed.
"""
import json
import os
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

APP_PAGE = "https://apps.repebble.com/4214dbed079146b9aedd141b"
INSTANCE = "https://mastodon.social"  # account: @noticca
HASHTAGS = "#Pebble #PebbleTime2"
LIMIT = 500  # default of Mastodon
LINK_LENGTH = 23  # Mastodon counts every link as 23 characters


def length(text):
    return len(re.sub(r"https?://\S+", "x" * LINK_LENGTH, text))


def compose(version, notes):
    head = f"Upstream {version} for Pebble Time 2 is out!"
    foot = f"{APP_PAGE}\n{HASHTAGS}"
    notes = notes.strip()
    post = f"{head}\n\n{notes}\n\n{foot}"
    while length(post) > LIMIT:
        notes = notes.removesuffix(" …")
        notes = (notes.rsplit(None, 1)[0] if re.search(r"\s", notes) else notes[:-10]) + " …"
        post = f"{head}\n\n{notes}\n\n{foot}"
    return post


def main():
    version = json.loads((Path(__file__).resolve().parent.parent / "package.json").read_text())["version"]
    notes = os.environ.get("RELEASE_NOTES", "")
    if not notes.strip():
        sys.exit("RELEASE_NOTES is empty")
    post = compose(version, notes)
    print(post)
    if "--dry-run" in sys.argv[1:]:
        return

    token = os.environ.get("MASTODON_TOKEN", "").strip()
    if not token:
        sys.exit("MASTODON_TOKEN is missing")
    request = urllib.request.Request(
        f"{INSTANCE}/api/v1/statuses",
        data=json.dumps({"status": post, "visibility": "public", "language": "en"}).encode(),
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "Idempotency-Key": f"upstream-{version}",  # a quick second run does not post twice
            "User-Agent": "upstream-release",
        },
    )
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            print("\nPosted:", json.load(response)["url"])
    except urllib.error.HTTPError as error:
        sys.exit(f"Mastodon refused the post: {error.code} {error.read(300).decode(errors='replace')}")
    except urllib.error.URLError as error:
        sys.exit(f"Mastodon could not be reached: {error.reason}")


if __name__ == "__main__":
    main()
