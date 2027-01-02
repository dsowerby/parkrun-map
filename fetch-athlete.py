#!/usr/bin/env python3

from playwright.sync_api import sync_playwright
import json
import re
import sys
from pathlib import Path

def extract_results_links(athlete_id):
    url = f"https://www.parkrun.org.uk/parkrunner/{athlete_id}/all/"

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=False, slow_mo=100)
        page = browser.new_page()
        page.goto(url, wait_until="networkidle")

        name = None
        heading = page.query_selector("h2")
        if heading:
            name = re.sub(r"\s*\(A?\d+\)\s*$", "", heading.inner_text()).strip() or None

        links = page.eval_on_selector_all(
            "a[href]",
            """els => {
                const pattern = /^(https?:\\/\\/[^/]+\\/([^/]+)\\/results\\/)$/;
                const matches = els
                  .map(el => el.href.match(pattern))
                  .filter(m => m)
                  .map(m => m[2]);
                return [...new Set(matches)].sort();
            }"""
        )

        browser.close()
        return name, links

if __name__ == "__main__":
    if len(sys.argv) != 2:
        print(f"Usage: {sys.argv[0]} <ATHLETE_ID>")
        sys.exit(1)

    athlete_id = sys.argv[1]
    name, data = extract_results_links(athlete_id)

    # Determine output path relative to script location
    script_dir = Path(__file__).resolve().parent
    output_path = script_dir / "docs" / "athletes" / f"{athlete_id}.json"
    output_path.parent.mkdir(parents=True, exist_ok=True)

    previous = None
    if output_path.exists():
        try:
            with output_path.open() as f:
                previous = len(json.load(f))
        except (json.JSONDecodeError, TypeError):
            previous = None

    with output_path.open("w") as f:
        json.dump(data, f)

    if previous is None:
        change = "new file"
    elif previous == len(data):
        change = "no change"
    else:
        change = f"was {previous}, {len(data) - previous:+d}"

    label = f"{name} ({athlete_id})" if name else athlete_id
    print(f"{label}: saved {len(data)} events ({change}) to {output_path}")
