#!/usr/bin/env python3
"""Validates data/anecdotes.json: schema, duplicates, near-duplicate topics and (with --online) Wikipedia pages.

Usage:
  python3 tools/check.py            # local checks
  python3 tools/check.py --online   # + checks every English Wikipedia page exists and has an image
  python3 tools/check.py --list     # prints every existing topic (read this before adding new ones)
"""
import json, re, sys, time, unicodedata, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data" / "anecdotes.json"
PREFIX = {"history": "his", "geopolitics": "geo", "science": "sci", "space": "spa",
          "nature": "nat", "body": "bod", "inventions": "inv", "culture": "cul"}
FORMATS = {"video", "carrousel"}
REGIONS = {"europe", "asia", "africa", "americas", "oceania", "oceans", "space", "world"}
FIELDS = ("id", "cat", "format", "emoji", "title", "text", "more", "wiki", "tags", "added")
STOP = {"the", "and", "was", "for", "that", "with", "its", "his", "her", "are", "than", "from", "this", "into",
        "has", "had", "have", "you", "your", "not", "but", "they", "their", "were", "been", "which", "about"}


def _get(url):
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "AnekdotChecker/1.0"})
        return urllib.request.urlopen(req, timeout=30).read().decode()
    except Exception:  # python.org builds may lack SSL certificates: fall back to curl
        import subprocess
        return subprocess.run(["curl", "-sSL", "-A", "AnekdotChecker/1.0", url],
                              capture_output=True, text=True).stdout


def fetch(url, tries=5):
    for i in range(tries):
        out = _get(url)
        if out.strip().startswith("{"):
            return out
        time.sleep(5 * (i + 1))  # Wikipedia rate limit (HTTP 429): back off
    raise RuntimeError("Wikipedia is rate-limiting us, try again in a few minutes")


def words(s):
    s = unicodedata.normalize("NFD", s.lower())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return {w for w in re.sub(r"[^a-z0-9 ]", " ", s).split() if len(w) > 2 and w not in STOP}


def main():
    data = json.loads(DATA.read_text(encoding="utf-8"))
    items = data["items"]
    if "--list" in sys.argv:
        for it in items:
            print(f'{it["id"]}\t{it["cat"]}\t{it["wiki"]}\t{it["title"]}')
        return

    errors, warns, ids, wikis = [], [], set(), {}
    for it in items:
        iid = it.get("id", "?")
        missing = [k for k in FIELDS if k not in it]
        if missing:
            errors.append(f"{iid}: missing field(s) {', '.join(missing)}")
            continue
        if it["cat"] not in PREFIX:
            errors.append(f"{iid}: unknown category {it['cat']}")
        elif not iid.startswith(PREFIX[it["cat"]] + "-"):
            errors.append(f"{iid}: id must start with {PREFIX[it['cat']]}-")
        if it["format"] not in FORMATS:
            errors.append(f"{iid}: invalid format {it['format']}")
        if not isinstance(it["text"], list) or not 2 <= len(it["text"]) <= 5:
            errors.append(f"{iid}: 'text' must be a list of 2 to 5 sentences")
        if not isinstance(it["emoji"], list) or not 1 <= len(it["emoji"]) <= 4:
            errors.append(f"{iid}: 'emoji' must be a list of 1 to 4 emojis")
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", it["added"]):
            errors.append(f"{iid}: invalid 'added' date")
        if it.get("region") not in REGIONS:
            errors.append(f"{iid}: 'region' must be one of {', '.join(sorted(REGIONS))}")
        if "year" in it and not (isinstance(it["year"], int) and -5000 <= it["year"] <= 2100):
            errors.append(f"{iid}: 'year' must be an integer (negative for BC)")
        if iid in ids:
            errors.append(f"duplicate id: {iid}")
        ids.add(iid)
        if it["wiki"] in wikis:
            warns.append(f"{iid}: same Wikipedia page as {wikis[it['wiki']]} ({it['wiki']}) — make sure it's a different fact")
        wikis[it["wiki"]] = iid

    keyed = [(it["id"], words(it["title"] + " " + it["text"][0])) for it in items if isinstance(it.get("text"), list)]
    for i in range(len(keyed)):
        for j in range(i + 1, len(keyed)):
            a, b = keyed[i][1], keyed[j][1]
            if a and b and len(a & b) / min(len(a), len(b)) >= 0.6:
                warns.append(f"similar topics: {keyed[i][0]} <-> {keyed[j][0]}")

    if "--online" in sys.argv:
        titles = list(wikis)
        for k in range(0, len(titles), 50):
            batch = titles[k:k + 50]
            q = urllib.parse.urlencode({"action": "query", "format": "json", "redirects": 1, "prop": "pageimages",
                                        "piprop": "thumbnail", "pithumbsize": 640, "titles": "|".join(batch)})
            r = json.loads(fetch("https://en.wikipedia.org/w/api.php?" + q))["query"]
            fwd = {n["from"]: n["to"] for n in r.get("normalized", []) + r.get("redirects", [])}
            pages = {p["title"]: p for p in r["pages"].values()}
            for t in batch:
                key = t
                for _ in range(3):
                    key = fwd.get(key, key)
                p = pages.get(key)
                if not p or "missing" in p:
                    errors.append(f"{wikis[t]}: Wikipedia page not found '{t}'")
                elif "thumbnail" not in p:
                    warns.append(f"{wikis[t]}: no image for '{t}' (graphic background will be used)")
            time.sleep(1)

    for se in data.get("series", []):
        for sid in se.get("ids", []):
            if sid not in ids:
                errors.append(f"series {se.get('id')}: unknown fact id {sid}")

    counts = {}
    for it in items:
        counts[it.get("cat")] = counts.get(it.get("cat"), 0) + 1
    print(f"{len(items)} anecdotes · " + ", ".join(f"{c}: {n}" for c, n in sorted(counts.items())))
    for w in warns:
        print("  ⚠", w)
    for e in errors:
        print("  ✗", e)
    if errors:
        sys.exit(1)
    print("OK")


if __name__ == "__main__":
    main()
