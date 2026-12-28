import html
import json
import os
import re
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter

MATERIALS_V2_URL = (
    "https://api.coursera.org/api/onDemandCourseMaterials.v2/?q=slug&slug={slug}"
    "&includes=modules%2Clessons%2CpassableItemGroups%2CpassableItemGroupChoices"
    "%2CpassableLessonElements%2Citems%2Ctracks%2CgradePolicy"
    "&fields=moduleIds"
    "%2ConDemandCourseMaterialModules.v1(name%2Cslug%2Cdescription%2CtimeCommitment%2ClessonIds%2Coptional%2ClearningObjectives)"
    "%2ConDemandCourseMaterialLessons.v1(name%2Cslug%2CtimeCommitment%2CelementIds%2Coptional%2CtrackId)"
    "%2ConDemandCourseMaterialPassableItemGroups.v1(requiredPassedCount%2CpassableItemGroupChoiceIds%2CtrackId)"
    "%2ConDemandCourseMaterialPassableItemGroupChoices.v1(name%2Cdescription%2CitemIds)"
    "%2ConDemandCourseMaterialPassableLessonElements.v1(gradingWeight%2CisRequiredForPassing)"
    "%2ConDemandCourseMaterialItems.v2(name%2Cslug%2CtimeCommitment%2CcontentSummary%2CisLocked%2ClockableByItem%2CitemLockedReasonCode%2CtrackId%2ClockedStatus%2CitemLockSummary)"
    "%2ConDemandCourseMaterialTracks.v1(passablesCount)"
    "&showLockedItems=true"
)

# Item typeNames natively handled by coursera-dl (confirmed in coursera/extractors.py).
COURSERA_DL_SUPPORTED_TYPES = {
    "lecture",
    "supplement",
    "phasedPeer",
    "gradedProgramming",
    "ungradedProgramming",
    "quiz",
    "exam",
    "programming",
    "notebook",
}

# Map Coursera item typeName -> learner web URL path segment.
WEB_PATH_MAP = {
    "lecture": "lecture",
    "supplement": "supplement",
    "discussionPrompt": "discussionPrompt",
    "gradedDiscussionPrompt": "gradedDiscussionPrompt",
    "ungradedWidget": "ungradedWidget",
    "ungradedPlugin": "ungradedPlugin",
    "ungradedLti": "ungradedLti",
    "gradedLti": "gradedLti",
    "staffGraded": "assignment-submission",
    "ungradedAssignment": "assignment-submission",
    "practiceAssignment": "assignment-submission",
    "phasedPeer": "peer",
    "rolePlay": "role-play",
    "dialogue": "dialogue",
    "coach": "coach",
}

# Best-effort authenticated API endpoints for item types that coursera-dl skips.
EXTRA_ITEM_API_CANDIDATES = {
    "discussionPrompt": [
        "https://www.coursera.org/api/onDemandDiscussionPrompts.v1/{user_id}~{course_id}~{item_id}"
        "?includes=question&fields=promptType,onDemandDiscussionPromptQuestions.v1(content,details,title,prompt,body)",
    ],
    "gradedDiscussionPrompt": [
        "https://www.coursera.org/api/onDemandDiscussionPrompts.v1/{user_id}~{course_id}~{item_id}"
        "?includes=question&fields=promptType,onDemandDiscussionPromptQuestions.v1(content,details,title,prompt,body)",
    ],
    "ungradedWidget": [
        "https://www.coursera.org/api/onDemandWidgetSessions.v1/{user_id}~{course_id}~{item_id}"
        "?fields=sessionId",
    ],
    "ungradedPlugin": [
        "https://www.coursera.org/api/onDemandWidgetSessions.v1/{user_id}~{course_id}~{item_id}"
        "?fields=sessionId",
    ],
    "ungradedLti": [
        "https://www.coursera.org/api/onDemandWidgetSessions.v1/{user_id}~{course_id}~{item_id}"
        "?fields=sessionId",
    ],
    "gradedLti": [
        "https://www.coursera.org/api/onDemandWidgetSessions.v1/{user_id}~{course_id}~{item_id}"
        "?fields=sessionId",
    ],
    "staffGraded": [],
    "ungradedAssignment": [],
    "practiceAssignment": [],
    "dialogue": [],
    "coach": [],
    "rolePlay": [],
}

SAFE_CHAR_RE = re.compile(r'[<>:"/\\|?*\x00-\x1f]')


def sanitize_filename(name, max_len=150):
    cleaned = SAFE_CHAR_RE.sub("_", str(name or "").strip())
    cleaned = re.sub(r"\s+", " ", cleaned).strip(" .")
    return (cleaned or "item")[:max_len]


def make_opener(cauth):
    opener = urllib.request.build_opener()
    opener.addheaders = [
        ("Cookie", f"CAUTH={cauth}"),
        ("User-Agent", "Mozilla/5.0 (compatible; course-downloader/1.0)"),
        ("Accept", "application/json, text/html, */*"),
    ]
    return opener


def fetch_json(opener, url, timeout=30):
    req = urllib.request.Request(url, method="GET")
    with opener.open(req, timeout=timeout) as resp:
        text = resp.read().decode("utf-8", errors="replace")
    if text.lstrip().startswith("<"):
        raise ValueError("Non-JSON response (route does not exist)")
    return json.loads(text)


def obtain_user_id(opener):
    try:
        me = fetch_json(opener, "https://www.coursera.org/api/adminUserPermissions.v1?q=my", timeout=20)
        return str((me.get("elements") or [{}])[0].get("id") or "")
    except Exception:
        return ""


def download_binary(opener, url, dest_path, timeout=60):
    os.makedirs(os.path.dirname(dest_path), exist_ok=True)
    req = urllib.request.Request(url, method="GET")
    with opener.open(req, timeout=timeout) as resp:
        data = resp.read()
    with open(dest_path, "wb") as fh:
        fh.write(data)
    return len(data)


def extract_readable_html_blocks(obj, out=None):
    """Recursively gather Coursera CML/HTML content strings from an API payload."""
    if out is None:
        out = []
    if isinstance(obj, dict):
        if obj.get("typeName") == "cml" and isinstance(obj.get("definition"), dict):
            val = obj["definition"].get("value")
            if isinstance(val, str) and val.strip():
                out.append(val.strip())
                return out
        for key in ("prompt", "question", "instructions", "description", "content", "value", "summary", "body", "html"):
            if key in obj and isinstance(obj[key], str) and len(obj[key].strip()) > 20:
                val = obj[key].strip()
                if val not in out:
                    out.append(val)
        for v in obj.values():
            extract_readable_html_blocks(v, out)
    elif isinstance(obj, list):
        for elem in obj:
            extract_readable_html_blocks(elem, out)
    return out


def build_item_url(slug, item_type, item_id, item_slug):
    segment = WEB_PATH_MAP.get(item_type, item_type)
    return f"https://www.coursera.org/learn/{slug}/{segment}/{item_id}/{item_slug}"


def render_extra_item_html(title, item_type, module_name, lesson_name, web_url, api_blocks, api_source, locked_reason):
    safe_title = html.escape(title)
    safe_type = html.escape(item_type)
    safe_mod = html.escape(module_name)
    safe_lesson = html.escape(lesson_name)
    safe_url = html.escape(web_url, quote=True)

    meta_bits = [f"<strong>Type:</strong> {safe_type}", f"<strong>Module:</strong> {safe_mod}"]
    if lesson_name:
        meta_bits.append(f"<strong>Lesson:</strong> {safe_lesson}")
    if locked_reason:
        meta_bits.append(f"<strong>Lock status:</strong> {html.escape(locked_reason)}")
    if api_source:
        meta_bits.append(f"<strong>API source:</strong> {html.escape(api_source)}")

    if api_blocks:
        body_html = "\n<hr>\n".join(api_blocks)
    else:
        body_html = (
            "<p>This Coursera learning item is interactive or hosted outside Coursera's "
            "static course asset API (for example, a live plugin, dialogue, role play, "
            "discussion thread, or graded/practice submission). Open it directly on Coursera "
            "using the link below.</p>"
        )

    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>{safe_title}</title>
  <style>
    body {{
      font-family: "Source Sans Pro", "Segoe UI", Arial, sans-serif;
      max-width: 820px;
      margin: 0 auto;
      padding: 32px 24px 48px;
      color: #0d0f12;
      line-height: 1.6;
    }}
    .meta {{
      background: #f2f5fa;
      border: 1px solid #dae1ed;
      border-radius: 8px;
      padding: 12px 16px;
      margin: 16px 0 24px;
      font-size: 14px;
      color: #48546e;
    }}
    .meta p {{ margin: 4px 0; }}
    a.coursera-link {{
      display: inline-block;
      margin-top: 16px;
      padding: 10px 16px;
      background: #0056d2;
      color: #ffffff;
      text-decoration: none;
      border-radius: 6px;
      font-weight: 600;
    }}
    a.coursera-link:hover {{ background: #0b408b; }}
  </style>
</head>
<body>
  <h1>{safe_title}</h1>
  <div class="meta">
    {"".join(f"<p>{bit}</p>" for bit in meta_bits)}
  </div>
  <div class="content">
    {body_html}
  </div>
  <p><a class="coursera-link" href="{safe_url}" target="_blank" rel="noopener noreferrer">Open on Coursera</a></p>
</body>
</html>
"""


def fetch_missing_syllabus_attachments(slug, opener):
    """Re-download any files listed in <slug>-syllabus-parsed.json that are missing on disk."""
    syllabus_file = f"{slug}-syllabus-parsed.json"
    if not os.path.isfile(syllabus_file):
        return 0, 0

    print(f"\nChecking cached syllabus attachments in {syllabus_file} ...")
    with open(syllabus_file, "r", encoding="utf-8") as fh:
        syllabus = json.load(fh)

    downloaded = 0
    failed = 0
    for m_idx, (mod_name, sections) in enumerate(syllabus, 1):
        for s_idx, (sec_name, items) in enumerate(sections, 1):
            folder = os.path.join(slug, f"{m_idx:02d}_{mod_name}", f"{s_idx:02d}_{sec_name}")
            existing = set(os.listdir(folder)) if os.path.isdir(folder) else set()
            for l_idx, (item_slug, resources) in enumerate(items, 1):
                prefix = f"{l_idx:02d}_{item_slug}"
                for ext, entries in resources.items():
                    if not ext or ext in ("mp4", "html") or ext.endswith(".srt") or ext.endswith(".txt"):
                        continue
                    for url, title in entries:
                        if not isinstance(url, str) or not url.startswith("http"):
                            continue
                        safe_title = sanitize_filename(title)
                        expected_name = f"{prefix}_{safe_title}.{ext}"
                        already_present = (
                            expected_name in existing
                            or any(
                                name.startswith(prefix) and name.lower().endswith(f".{ext.lower()}")
                                and safe_title.lower() in name.lower()
                                for name in existing
                            )
                        )
                        if already_present:
                            continue
                        dest = os.path.join(folder, expected_name)
                        try:
                            size = download_binary(opener, url, dest)
                            print(f"  [ATTACHMENT OK] {dest} ({size:,} bytes)")
                            existing.add(expected_name)
                            downloaded += 1
                        except Exception as exc:
                            print(f"  [ATTACHMENT FAIL] {dest}: {exc}")
                            failed += 1

    print(f"Syllabus attachment check complete: {downloaded} downloaded, {failed} failed.")
    return downloaded, failed


def fetch_extra_materials(slug, cauth):
    """Fetch items skipped by coursera-dl (discussions, plugins, dialogues, role plays, assignments, etc.)."""
    opener = make_opener(cauth)

    print(f"\n==================================================")
    print(f"  Fetching non-coursera-dl materials for: {slug}")
    print(f"==================================================")

    url = MATERIALS_V2_URL.format(slug=urllib.parse.quote(slug))
    try:
        dom = fetch_json(opener, url)
    except urllib.error.HTTPError as exc:
        print(f"ERROR: Could not fetch course materials v2 ({exc.code}): {exc.reason}")
        print("Check that your CAUTH cookie is valid and enrolled in this course.")
        return
    except Exception as exc:
        print(f"ERROR: Failed to fetch course materials v2: {exc}")
        return

    elements = dom.get("elements") or []
    if not elements:
        print("ERROR: No course data returned from onDemandCourseMaterials.v2.")
        return

    course_id = elements[0].get("id")
    module_order = elements[0].get("moduleIds") or []
    user_id = obtain_user_id(opener)
    if user_id:
        print(f"Authenticated Coursera user ID: {user_id}")
    linked = dom.get("linked") or {}
    modules_list = linked.get("onDemandCourseMaterialModules.v1") or []
    modules_by_id = {x["id"]: x for x in modules_list}
    modules = [modules_by_id[mid] for mid in module_order if mid in modules_by_id] or modules_list
    lessons_by_id = {x["id"]: x for x in (linked.get("onDemandCourseMaterialLessons.v1") or [])}
    items_by_id = {x["id"]: x for x in (linked.get("onDemandCourseMaterialItems.v2") or [])}

    os.makedirs(slug, exist_ok=True)
    raw_manifest_path = os.path.join(slug, "course-materials-v2.json")
    with open(raw_manifest_path, "w", encoding="utf-8") as fh:
        json.dump(dom, fh, indent=2, ensure_ascii=False)
    print(f"Saved full course materials index to: {raw_manifest_path}")

    type_counts = Counter()
    saved_extra = 0
    with_api_content = 0
    link_only = 0
    extra_records = []

    for m_idx, mod in enumerate(modules, 1):
        mod_slug = mod.get("slug") or f"module-{m_idx}"
        mod_name = mod.get("name") or mod_slug
        lesson_ids = mod.get("lessonIds") or []

        for s_idx, lesson_id in enumerate(lesson_ids, 1):
            lesson = lessons_by_id.get(lesson_id)
            if not lesson:
                continue
            lesson_slug = lesson.get("slug") or f"lesson-{s_idx}"
            lesson_name = lesson.get("name") or lesson_slug
            item_ids = lesson.get("itemIds") or lesson.get("elementIds") or []
            target_dir = os.path.join(slug, f"{m_idx:02d}_{mod_slug}", f"{s_idx:02d}_{lesson_slug}")

            for i_idx, item_id in enumerate(item_ids, 1):
                item = items_by_id.get(item_id)
                if not item:
                    continue
                item_type = (item.get("contentSummary") or {}).get("typeName") or "unknown"
                type_counts[item_type] += 1

                if item_type in COURSERA_DL_SUPPORTED_TYPES:
                    continue

                item_slug = item.get("slug") or f"item-{i_idx}"
                item_title = item.get("name") or item_slug
                locked_reason = item.get("itemLockedReasonCode") or ""
                web_url = build_item_url(slug, item_type, item_id, item_slug)

                api_payload = None
                api_source = None
                for template in EXTRA_ITEM_API_CANDIDATES.get(item_type, []):
                    if "{user_id}" in template and not user_id:
                        continue
                    candidate_url = template.format(
                        user_id=urllib.parse.quote(str(user_id)),
                        course_id=urllib.parse.quote(str(course_id)),
                        item_id=urllib.parse.quote(str(item_id)),
                    )
                    try:
                        api_payload = fetch_json(opener, candidate_url, timeout=20)
                        api_source = candidate_url
                        break
                    except Exception:
                        continue

                api_blocks = extract_readable_html_blocks(api_payload) if api_payload else []
                if api_blocks:
                    with_api_content += 1
                else:
                    link_only += 1

                os.makedirs(target_dir, exist_ok=True)
                base_name = f"{i_idx:02d}_{sanitize_filename(item_slug)}_{sanitize_filename(item_type)}"
                html_path = os.path.join(target_dir, f"{base_name}.html")
                json_path = os.path.join(target_dir, f"{base_name}.json")

                html_doc = render_extra_item_html(
                    title=item_title,
                    item_type=item_type,
                    module_name=mod_name,
                    lesson_name=lesson_name,
                    web_url=web_url,
                    api_blocks=api_blocks,
                    api_source=api_source,
                    locked_reason=locked_reason,
                )
                with open(html_path, "w", encoding="utf-8") as fh:
                    fh.write(html_doc)

                record = {
                    "module": mod_name,
                    "lesson": lesson_name,
                    "index": i_idx,
                    "id": item_id,
                    "slug": item_slug,
                    "title": item_title,
                    "typeName": item_type,
                    "isLocked": bool(item.get("isLocked")),
                    "lockedReason": locked_reason,
                    "url": web_url,
                    "apiSource": api_source,
                    "hasExtractedContent": bool(api_blocks),
                    "htmlFile": os.path.relpath(html_path, slug).replace("\\", "/"),
                    "rawApiPayload": api_payload,
                }
                with open(json_path, "w", encoding="utf-8") as fh:
                    json.dump(record, fh, indent=2, ensure_ascii=False)

                saved_extra += 1
                extra_records.append(record)
                status_tag = "CONTENT" if api_blocks else "LINK+META"
                print(f"  [{status_tag}] {item_type}: {item_title}")

    summary_path = os.path.join(slug, "extra-materials-index.json")
    with open(summary_path, "w", encoding="utf-8") as fh:
        json.dump(
            {
                "courseSlug": slug,
                "courseId": course_id,
                "typeCounts": dict(type_counts.most_common()),
                "totalItems": sum(type_counts.values()),
                "extraItemsSaved": saved_extra,
                "extraWithApiContent": with_api_content,
                "extraLinkOnly": link_only,
                "items": [{k: v for k, v in r.items() if k != "rawApiPayload"} for r in extra_records],
            },
            fh,
            indent=2,
            ensure_ascii=False,
        )

    print("\n--- Course Item Type Summary ---")
    for tname, cnt in type_counts.most_common():
        handled = "coursera-dl" if tname in COURSERA_DL_SUPPORTED_TYPES else "extra-fetcher"
        print(f"  {tname:<26} {cnt:>4}  ({handled})")
    print(f"  {'TOTAL':<26} {sum(type_counts.values()):>4}")
    print(f"\nExtra items saved: {saved_extra} ({with_api_content} with extracted content, {link_only} metadata + link only)")
    print(f"Index written to: {summary_path}")

    fetch_missing_syllabus_attachments(slug, opener)


def parse_course_slugs(raw_slugs):
    parsed_slugs = []
    for s in raw_slugs.split():
        if "coursera.org/learn/" in s:
            parts = s.split("coursera.org/learn/")
            if len(parts) > 1:
                parsed_slugs.append(parts[1].split("/")[0].split("?")[0])
        else:
            parsed_slugs.append(s)
    return parsed_slugs


def main():
    print("==================================================")
    print("           Coursera Course Downloader             ")
    print("==================================================")
    print("\nTo download courses, you need your CAUTH cookie from Coursera.")
    print("How to find your CAUTH cookie:")
    print(" 1. Log into Coursera in your web browser.")
    print(" 2. Press F12 to open Developer Tools.")
    print(" 3. Go to the 'Application' (Chrome/Edge) or 'Storage' (Firefox) tab.")
    print(" 4. Expand 'Cookies' on the left side and select 'https://www.coursera.org'.")
    print(" 5. Find the cookie named 'CAUTH' and copy its entire Value.")
    print("-" * 50)

    cauth = input("Paste your CAUTH cookie value here: ").strip()
    if not cauth:
        print("Error: CAUTH cookie cannot be empty.")
        return

    print("\nNext, provide the course slug(s) you want to download.")
    print("Note: Since you linked a Coursera *Program*, you'll need to open the specific courses")
    print("within that program to find their slugs.")
    print("Example: If a course URL is https://www.coursera.org/learn/python-network-data")
    print("         The slug is: python-network-data")
    print("You can enter multiple course slugs separated by spaces.")

    raw_slugs = input("Enter course slug(s): ").strip()
    if not raw_slugs:
        print("Error: Course slug cannot be empty.")
        return

    parsed_slugs = parse_course_slugs(raw_slugs)
    print(f"Parsed course slug(s): {' '.join(parsed_slugs)}")

    print("\nWhat materials do you want to download?")
    print("  (y) All materials: coursera-dl (videos, captions, readings, quizzes, notebooks)")
    print("      + extra fetcher (discussions, plugins, dialogues, role plays, assignments, missing attachments)")
    print("  (m) Missing/extra materials only (skip re-running coursera-dl over videos)")
    print("  (n) Only coursera-dl default materials (videos, captions, readings)")
    print("  (q) coursera-dl with quizzes only (no notebooks, no extra fetcher)")
    extra = input("  Choice (default y): ").strip().lower()

    if extra not in ("y", "m", "n", "q"):
        print("Invalid choice; defaulting to 'y' (All materials).")
        extra = "y"

    if extra != "m":
        command = [
            "coursera-dl",
            "--cauth", cauth,
            "--video-resolution", "720p",
            "--jobs", "4",
        ]

        # Note: coursera-dl ONLY handles lecture, supplement, phasedPeer,
        # gradedProgramming, ungradedProgramming, quiz, exam, programming, and
        # notebook items. It skips discussion prompts, ungraded plugins/widgets,
        # dialogues, role plays, and newer assignment types — those are handled
        # below by fetch_extra_materials().
        if extra == "q":
            command.extend(["--download-quizzes"])
        elif extra == "y":
            command.extend(["--download-quizzes", "--download-notebooks"])

        command.extend(parsed_slugs)

        display_cmd = list(command)
        if "--cauth" in display_cmd:
            idx = display_cmd.index("--cauth") + 1
            if idx < len(display_cmd):
                display_cmd[idx] = "<REDACTED>"

        print(f"\nExecuting: {' '.join(display_cmd)}")
        print("\nStarting coursera-dl... (Videos and course materials will be saved in the current directory)")

        try:
            subprocess.run(command, check=True)
            print("\nOK coursera-dl completed successfully!")
        except subprocess.CalledProcessError as e:
            print(f"\nERROR An error occurred during coursera-dl. Error code: {e.returncode}")
            print("This often happens if the CAUTH cookie is expired or invalid. Try copying it again.")
            if extra != "y":
                return
        except FileNotFoundError:
            print("\nERROR: 'coursera-dl' is not recognized. Install it via: pip install coursera-dl")
            if extra != "y":
                return

    if extra in ("y", "m"):
        for slug in parsed_slugs:
            fetch_extra_materials(slug, cauth)


if __name__ == "__main__":
    main()
