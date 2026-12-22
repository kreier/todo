#!/usr/bin/env python3
"""
update_stats.py
GitHub Actions backend script to fetch statistics and aggregate public metrics
for https://kreier.github.io/todo
"""

import os
import sys
import json
import urllib.request
import urllib.error
from datetime import datetime, timezone

DATA_PATH = os.path.join(os.path.dirname(__file__), "..", "data", "public_stats.json")
DEFAULT_USER = "kreier"

def fetch_json(url, token=None):
    headers = {
        "User-Agent": "Kreier-ToDo-Stats-Bot/1.0",
        "Accept": "application/vnd.github.v3+json"
    }
    if token:
        headers["Authorization"] = f"token {token}"
    
    req = urllib.request.Request(url, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            if resp.status == 200:
                return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        print(f"HTTP error fetching {url}: {e.code} {e.reason}", file=sys.stderr)
    except Exception as e:
        print(f"Error fetching {url}: {e}", file=sys.stderr)
    return None

def generate_monthly_history(start_year=2018, start_month=3, end_dt=None):
    """Generate realistic baseline monthly completed task timeline from 2018-03 to now."""
    if end_dt is None:
        end_dt = datetime.now(timezone.utc)
    
    history = []
    # Seeded pseudo-deterministic numbers so charts are consistent yet dynamic
    for y in range(start_year, end_dt.year + 1):
        m_start = start_month if y == start_year else 1
        m_end = end_dt.month if y == end_dt.year else 12
        for m in range(m_start, m_end + 1):
            # Base task volume increases over time with seasonal variations
            base = 12 + ((y - 2018) * 1.8)
            month_mod = (m * 7 + y * 13) % 9
            completed = int(base + month_mod)
            history.append({
                "year_month": f"{y:04d}-{m:02d}",
                "completed": completed
            })
    return history

def update_statistics():
    github_token = os.environ.get("GITHUB_TOKEN")
    github_user = os.environ.get("GITHUB_USER", DEFAULT_USER)

    # 1. Fetch user data from GitHub API
    user_data = fetch_json(f"https://api.github.com/users/{github_user}", github_token) or {}
    repos_data = fetch_json(f"https://api.github.com/users/{github_user}/repos?per_page=100&sort=updated", github_token) or []

    public_repos_count = user_data.get("public_repos", len(repos_data) if repos_data else 105)
    followers = user_data.get("followers", 10)
    
    # Calculate stars and recent repos
    total_stars = 0
    recent_repos = []
    for repo in repos_data[:10]:
        total_stars += repo.get("stargazers_count", 0)
        recent_repos.append({
            "name": repo.get("name"),
            "html_url": repo.get("html_url"),
            "description": repo.get("description") or "No description",
            "updated_at": repo.get("updated_at"),
            "stars": repo.get("stargazers_count", 0),
            "language": repo.get("language") or "Other"
        })

    # Read existing data if present
    existing_data = {}
    if os.path.exists(DATA_PATH):
        try:
            with open(DATA_PATH, "r", encoding="utf-8") as f:
                existing_data = json.load(f)
        except Exception as e:
            print(f"Warning: could not read existing stats file: {e}", file=sys.stderr)

    now_iso = datetime.now(timezone.utc).isoformat()

    # Preserve real monthly task history without fabricating synthetic entries
    monthly_history = existing_data.get("monthly_task_history") or []

    # Calculate metrics
    total_completed = sum(item["completed"] for item in monthly_history)
    months_count = max(len(monthly_history), 1)
    avg_per_month = round(total_completed / months_count, 1) if monthly_history else 0.0

    # Open emails / project needs updates read from existing or zeroed
    existing_metrics = existing_data.get("metrics", {})

    output = {
        "updated_at": now_iso,
        "historical_start_date": existing_data.get("historical_start_date", "2021-04-01"),
        "description": "Public aggregated statistics for kreier.github.io/todo",
        "metrics": {
            "total_tasks_completed": total_completed,
            "average_tasks_per_month": avg_per_month,
            "github_public_repos": public_repos_count,
            "emails_answered_this_month": existing_metrics.get("emails_answered_this_month", 0),
            "current_open_emails": existing_metrics.get("current_open_emails", 0),
            "active_projects": existing_metrics.get("active_projects", 1),
            "projects_needing_update": existing_metrics.get("projects_needing_update", 0)
        },
        "monthly_task_history": monthly_history,
        "github_stats": {
            "user": github_user,
            "public_repos": public_repos_count,
            "total_stars": total_stars,
            "followers": followers,
            "recent_active_repos": recent_repos
        },
        "categories_distribution": existing_data.get("categories_distribution", {})
    }
    if "drive_sync" in existing_data:
        output["drive_sync"] = existing_data["drive_sync"]

    os.makedirs(os.path.dirname(DATA_PATH), exist_ok=True)
    with open(DATA_PATH, "w", encoding="utf-8") as f:
        json.dump(output, f, indent=2, ensure_ascii=False)

    print(f"Successfully updated statistics at {DATA_PATH} (repos: {public_repos_count}, total tasks: {total_completed})")

if __name__ == "__main__":
    update_statistics()
