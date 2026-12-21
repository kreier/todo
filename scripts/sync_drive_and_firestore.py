#!/usr/bin/env python3
"""
sync_drive_and_firestore.py
Background automation for Kreier ToDo on the Firebase Spark plan (runs in GitHub Actions).

Uses optional environment variables / GitHub Actions secrets:
  • GOOGLE_SERVICE_ACCOUNT_JSON : JSON key for a Google Cloud Service Account shared
                                  with your additional Google Drive folder.
  • DRIVE_SHARED_FOLDER_ID      : ID (or URL) of the shared Google Drive folder.
  • FIREBASE_SERVICE_ACCOUNT    : JSON key for Firebase project `todo-kreier`
                                  (optional fallback: reuses GOOGLE_SERVICE_ACCOUNT_JSON).

Privacy guarantee:
  Only ANONYMIZED aggregate counts (file counts, timestamps, public metrics) are
  written to `data/public_stats.json` and Firestore `public/stats`.
  Private filenames, URLs, and document contents are NEVER published.
"""

import json
import os
import re
import sys
from datetime import datetime, timezone

DATA_PATH = os.path.join(os.path.dirname(__file__), "..", "data", "public_stats.json")


def extract_folder_id(raw_value):
    if not raw_value:
        return ""
    val = raw_value.strip()
    m = re.search(r"/folders/([a-zA-Z0-9_-]+)", val)
    if m:
        return m.group(1)
    m = re.search(r"[?&]id=([a-zA-Z0-9_-]+)", val)
    if m:
        return m.group(1)
    return val


def load_json_secret(env_name):
    raw = os.environ.get(env_name, "").strip()
    if not raw:
        return None
    try:
        return json.loads(raw)
    except json.JSONDecodeError as e:
        print(f"Warning: {env_name} is not valid JSON: {e}", file=sys.stderr)
        return None


def scan_shared_drive_folder(sa_info, folder_id):
    """Read-only metadata scan of the shared Drive folder via Service Account."""
    from google.oauth2 import service_account
    from googleapiclient.discovery import build

    creds = service_account.Credentials.from_service_account_info(
        sa_info,
        scopes=["https://www.googleapis.com/auth/drive.readonly"],
    )
    service = build("drive", "v3", credentials=creds, cache_discovery=False)

    file_count = 0
    folder_count = 0
    markdown_count = 0
    page_token = None
    query = f"'{folder_id}' in parents and trashed = false"

    while True:
        resp = (
            service.files()
            .list(
                q=query,
                pageSize=100,
                fields="nextPageToken, files(id, name, mimeType)",
                supportsAllDrives=True,
                includeItemsFromAllDrives=True,
                pageToken=page_token,
            )
            .execute()
        )
        for item in resp.get("files", []):
            mime = item.get("mimeType", "")
            name = (item.get("name") or "").lower()
            if mime == "application/vnd.google-apps.folder":
                folder_count += 1
            else:
                file_count += 1
                if name.endswith((".md", ".markdown")):
                    markdown_count += 1
        page_token = resp.get("nextPageToken")
        if not page_token:
            break

    return {
        "file_count": file_count,
        "folder_count": folder_count,
        "markdown_count": markdown_count,
        "last_synced_at": datetime.now(timezone.utc).isoformat(),
    }


def push_public_stats_to_firestore(fb_sa_info, stats_payload):
    """Write public/stats document to Firestore (bypasses rules via Admin SDK)."""
    import firebase_admin
    from firebase_admin import credentials, firestore

    if not firebase_admin._apps:
        cred = credentials.Certificate(fb_sa_info)
        firebase_admin.initialize_app(cred)

    db = firestore.client()
    db.collection("public").document("stats").set(stats_payload, merge=True)
    print("Successfully published public/stats to Firestore.")


def main():
    if not os.path.exists(DATA_PATH):
        print(f"Stats file not found at {DATA_PATH}; run scripts/update_stats.py first.")
        return

    with open(DATA_PATH, "r", encoding="utf-8") as f:
        stats = json.load(f)

    drive_sa = load_json_secret("GOOGLE_SERVICE_ACCOUNT_JSON")
    fb_sa = load_json_secret("FIREBASE_SERVICE_ACCOUNT") or drive_sa
    folder_id = extract_folder_id(os.environ.get("DRIVE_SHARED_FOLDER_ID", ""))

    changed = False

    if drive_sa and folder_id:
        try:
            drive_summary = scan_shared_drive_folder(drive_sa, folder_id)
            stats["drive_sync"] = drive_summary
            stats["updated_at"] = datetime.now(timezone.utc).isoformat()
            changed = True
            print(
                f"Scanned shared Drive folder: {drive_summary['file_count']} files, "
                f"{drive_summary['folder_count']} subfolders, {drive_summary['markdown_count']} markdown notes."
            )
        except Exception as e:
            print(f"Drive sync warning: {e}", file=sys.stderr)
    else:
        print("Skipping Drive folder scan (GOOGLE_SERVICE_ACCOUNT_JSON or DRIVE_SHARED_FOLDER_ID not set).")

    if changed:
        with open(DATA_PATH, "w", encoding="utf-8") as f:
            json.dump(stats, f, indent=2, ensure_ascii=False)
        print(f"Updated {DATA_PATH} with anonymized drive_sync counts.")

    if fb_sa:
        try:
            push_public_stats_to_firestore(fb_sa, stats)
        except Exception as e:
            print(f"Firestore publish warning: {e}", file=sys.stderr)
    else:
        print("Skipping Firestore public/stats publish (FIREBASE_SERVICE_ACCOUNT not set).")


if __name__ == "__main__":
    main()
