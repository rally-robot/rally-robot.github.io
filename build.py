#!/usr/bin/env python3
"""Build index.html from src/page.html.

src/page.html holds the page without the document skeleton (it is also published as-is for previews).
Everything above the "<!-- end head -->" marker goes into <head>. Run after editing src/page.html:
    python3 build.py
"""
from pathlib import Path

SITE = "https://rally-robot.github.io/"
SHARE_TITLE = "RALLY: Structuring Robotic Harnesses Through Adversarial and Collaborative Play"
DESC = ("Meet RALLY, a framework for structured self-improvement in robotic harnesses "
        "through adversarial and collaborative play.")
SHARE_IMAGE = f"{SITE}static/images/rally-share.png"
SHARE_ALT = "RALLY above Bob in blue and Alice in red, holding rackets on a grass tennis court."

D = Path(__file__).resolve().parent
head, body = (D / "src" / "page.html").read_text().split("<!-- end head -->", 1)
meta = f"""<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#f2f6f9">
<meta name="description" content="{DESC}">
<meta property="og:type" content="website">
<meta property="og:title" content="{SHARE_TITLE}">
<meta property="og:description" content="{DESC}">
<meta property="og:url" content="{SITE}">
<meta property="og:image" content="{SHARE_IMAGE}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{SHARE_ALT}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{SHARE_TITLE}">
<meta name="twitter:description" content="{DESC}">
<meta name="twitter:image" content="{SHARE_IMAGE}">
<meta name="twitter:image:alt" content="{SHARE_ALT}">
<link rel="icon" href="static/images/favicon.svg" type="image/svg+xml">"""
html = (f'<!doctype html>\n<html lang="en">\n<head>\n{meta}\n{head.strip()}\n</head>\n<body>\n\n'
        f"{body.strip()}\n</body>\n</html>\n")
(D / "index.html").write_text(html)
print("wrote index.html", len(html), "bytes")
