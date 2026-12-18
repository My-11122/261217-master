# -*- coding: utf-8 -*-
"""生成每页独立的 _shot_<key>.html（把 query 预置为 window.CG_QUERY），用 Edge headless 截图到 screenshots/"""
import os, subprocess, sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"

PAGES = [
    ("index.html", "page-dashboard.js", "index", 1600, 1000),
    ("login.html", "page-login.js", "login", 1440, 900),
    ("agents.html", "page-agents.js", "agents", 1600, 1000),
    ("agent-detail.html?id=1", "page-agent-detail.js", "agent-detail", 1600, 1000),
    ("agent-versions.html?id=1", "page-agent-versions.js", "agent-versions", 1600, 1000),
    ("agent-test.html?id=1", "page-agent-test.js", "agent-test", 1600, 1000),
    ("agent-monitor.html?id=1", "page-agent-monitor.js", "agent-monitor", 1600, 1000),
    ("agents-create.html", "page-agents-create.js", "agents-create", 1600, 1000),
    ("models.html", "page-models.js", "models", 1600, 1000),
    ("models-create.html", "page-models-create.js", "models-create", 1600, 1000),
    ("models-create.html?id=1&mode=test", "page-models-create.js", "models-test", 1600, 1000),
    ("providers.html", "page-providers.js", "providers", 1600, 1000),
    ("prompts.html", "page-prompts.js", "prompts", 1600, 1000),
    ("prompts-create.html", "page-prompts-create.js", "prompts-create", 1600, 1000),
    ("prompts-versions.html?id=1", "page-prompts-versions.js", "prompts-versions", 1600, 1000),
    ("knowledge.html", "page-knowledge.js", "knowledge", 1600, 1000),
    ("knowledge-create.html", "page-knowledge-create.js", "knowledge-create", 1600, 1000),
    ("knowledge-detail.html", "page-knowledge-detail.js", "knowledge-detail", 1600, 1000),
    ("knowledge-documents.html", "page-knowledge-documents.js", "knowledge-documents", 1600, 1000),
    ("knowledge-segments.html", "page-knowledge-segments.js", "knowledge-segments", 1600, 1000),
    ("knowledge-test.html", "page-knowledge-test.js", "knowledge-test", 1600, 1000),
    ("tools.html", "page-tools.js", "tools", 1600, 1000),
    ("tools-create.html", "page-tools-create.js", "tools-create", 1600, 1000),
    ("tools-edit.html?id=1", "page-tools-edit.js", "tools-edit", 1600, 1000),
    ("tools-detail.html?id=1", "page-tools-detail.js", "tools-detail", 1600, 1000),
    ("conversations.html", "page-conversations.js", "conversations", 1600, 1000),
    ("conversation-detail.html?id=1", "page-conversation-detail.js", "conversation-detail", 1600, 1000),
    ("analytics.html", "page-analytics.js", "analytics", 1600, 1000),
    ("analytics.html?tab=costs", "page-analytics.js", "analytics-costs", 1600, 1000),
    ("analytics.html?tab=evaluation", "page-analytics.js", "analytics-evaluation", 1600, 1000),
    ("system-users.html", "page-system-users.js", "system-users", 1600, 1000),
    ("system-roles.html", "page-system-roles.js", "system-roles", 1600, 1000),
    ("system-permissions.html", "page-system-permissions.js", "system-permissions", 1600, 1000),
    ("system-api-keys.html", "page-system-api-keys.js", "system-api-keys", 1600, 1000),
    ("system-audit.html", "page-system-audit.js", "system-audit", 1600, 1000),
    ("system-alerts.html", "page-system-alerts.js", "system-alerts", 1600, 1000),
    ("system-settings.html", "page-system-settings.js", "system-settings", 1600, 1000),
    ("profile.html", "page-profile.js", "profile", 1600, 1000),
    ("settings.html", "page-settings.js", "settings", 1600, 1000),
    ("forbidden.html?from=/models/create", "page-forbidden.js", "forbidden", 1440, 900),
]

TPL = """<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{key}</title>
<script>document.documentElement.setAttribute('data-mode','prototype');window.CG_QUERY="{query}";</script>
<link rel="stylesheet" href="../assets/css/tokens.css">
<link rel="stylesheet" href="../assets/css/base.css">
<link rel="stylesheet" href="../assets/css/layout.css">
<link rel="stylesheet" href="../assets/css/components.css">
<link rel="stylesheet" href="../assets/css/pages.css">
</head>
<body>
<script src="../assets/js/icons.js"></script>
<script src="../assets/js/data.js"></script>
<script src="../assets/js/common.js"></script>
<script src="../assets/js/{js}"></script>
</body>
</html>
"""


def main():
    only = set(sys.argv[1:])
    os.makedirs(os.path.join(BASE, "screenshots"), exist_ok=True)
    os.makedirs(os.path.join(BASE, "_tmp"), exist_ok=True)
    for url, js, key, w, h in PAGES:
        if only and key not in only:
            continue
        query = url.split("?", 1)[1] if "?" in url else ""
        shot = os.path.join(BASE, "_tmp", "shot_%s.html" % key)
        with open(shot, "w", encoding="utf-8", newline="\n") as f:
            f.write(TPL.format(key=key, query=query, js=js))
        out = os.path.join(BASE, "screenshots", key + ".png")
        if os.path.exists(out):
            os.remove(out)
        uri = "file:///" + shot.replace("\\", "/")
        try:
            subprocess.run(
                [EDGE, "--headless=new", "--disable-gpu", "--hide-scrollbars",
                 "--disable-extensions", "--no-first-run", "--disable-background-networking",
                 "--screenshot=" + out, "--window-size=%d,%d" % (w, h),
                 "--force-device-scale-factor=1.5", uri],
                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=120)
        except subprocess.TimeoutExpired:
            print("TIMEOUT", key)
            continue
        size = os.path.getsize(out) if os.path.exists(out) else -1
        print("%-22s %8d" % (key, size))


if __name__ == "__main__":
    main()
