#!/usr/bin/env python3
"""
Import curated Knowledge articles from knowledge_articles.json into the demo org.
Creates Knowledge__kav drafts, publishes them, and assigns data categories.
"""

import json
import re
import subprocess
import time
import urllib.parse
import urllib.request

JSON_PATH = "/Users/achalon/Development/teaching-strategies-agent/scripts/knowledge_articles.json"
ORG_ALIAS = "may-golden-org-26"
FAQ_RECORD_TYPE_ID = "012gL000004l9iaQAA"
CATEGORY_GROUP = "Teaching_Strategies"


def get_org_credentials():
    result = subprocess.run(
        ["sf", "org", "display", "-o", ORG_ALIAS, "--json"],
        capture_output=True, text=True
    )
    data = json.loads(result.stdout)["result"]
    return data["instanceUrl"], data["accessToken"]


def sf_request(instance_url, token, method, path, body=None):
    url = f"{instance_url}/services/data/v66.0{path}"
    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json",
    }
    data = json.dumps(body).encode() if body else None
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        resp = urllib.request.urlopen(req)
        raw = resp.read().decode()
        return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        error_body = e.read().decode()
        raise Exception(f"HTTP {e.code} on {method} {path}: {error_body}")


def slugify(title):
    slug = re.sub(r"[^\w\s-]", "", title.lower())
    slug = re.sub(r"[\s_]+", "-", slug)
    slug = re.sub(r"-+", "-", slug).strip("-")
    return slug[:255]


def create_and_publish(instance_url, token, article):
    title = article["title"]
    url_name = article.get("url_name") or slugify(title)
    summary = (article.get("summary") or "")[:1000]
    body = article["body"]
    category = article["category"]

    # 1. Create draft
    payload = {
        "Title": title,
        "Summary": summary,
        "UrlName": url_name,
        "Language": "en_US",
        "RecordTypeId": FAQ_RECORD_TYPE_ID,
        "FAQ_Answer__c": body,
    }
    result = sf_request(instance_url, token, "POST", "/sobjects/Knowledge__kav", payload)
    kav_id = result["id"]

    # 2. Get KnowledgeArticleId for publishing
    kav = sf_request(instance_url, token, "GET",
                     f"/sobjects/Knowledge__kav/{kav_id}?fields=KnowledgeArticleId")
    ka_id = kav["KnowledgeArticleId"]

    # 3. Publish — API requires KnowledgeArticleId (kA0...), not version id (ka0...)
    sf_request(instance_url, token, "POST",
               "/knowledgeManagement/articleVersions/masterVersions",
               {"articleVersionId": ka_id})

    # 4. Query the published version id
    time.sleep(0.5)
    q = urllib.parse.quote(
        f"SELECT Id FROM Knowledge__kav WHERE KnowledgeArticleId='{ka_id}' "
        f"AND PublishStatus='Online' AND Language='en_US' LIMIT 1"
    )
    search = sf_request(instance_url, token, "GET", f"/query?q={q}")

    if not search.get("records"):
        return kav_id, ka_id

    published_kav_id = search["records"][0]["Id"]

    # 5. Assign data category
    sf_request(instance_url, token, "POST",
               "/sobjects/Knowledge__DataCategorySelection",
               {
                   "ParentId": published_kav_id,
                   "DataCategoryGroupName": CATEGORY_GROUP,
                   "DataCategoryName": category,
               })

    return published_kav_id, ka_id


def main():
    print(f"Loading articles from {JSON_PATH}...")
    with open(JSON_PATH) as f:
        articles = json.load(f)
    print(f"  {len(articles)} articles to import")

    print("\nConnecting to org...")
    instance_url, token = get_org_credentials()
    print(f"  Connected to {instance_url}")

    print("\nImporting...")
    success = 0
    failed = 0
    errors = []

    current_cat = None
    for i, article in enumerate(articles, 1):
        cat = article["category"]
        if cat != current_cat:
            current_cat = cat
            print(f"\n  [{cat}]")

        try:
            create_and_publish(instance_url, token, article)
            print(f"    [{i:02d}] ✓ {article['title'][:72]}")
            success += 1
            time.sleep(0.3)
        except Exception as e:
            print(f"    [{i:02d}] ✗ {article['title'][:72]}")
            print(f"          {str(e)[:120]}")
            errors.append({"title": article["title"], "error": str(e)})
            failed += 1

    print(f"\n{'='*60}")
    print(f"Done. {success} succeeded, {failed} failed.")
    if errors:
        print("\nFailed:")
        for e in errors:
            print(f"  - {e['title'][:60]}: {e['error'][:100]}")


if __name__ == "__main__":
    main()
