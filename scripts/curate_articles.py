#!/usr/bin/env python3
"""
Use Claude to score and select the best 50 Knowledge articles (10 per use-case category)
from the Teaching Strategies FAQ export, then write knowledge_articles.json.
"""

import json
import re
import sys
from html.parser import HTMLParser
from collections import defaultdict

EXCEL_PATH = "/Users/achalon/Downloads/FAQ__kav (1).xlsx"
OUTPUT_PATH = "/Users/achalon/Development/teaching-strategies-agent/scripts/knowledge_articles.json"
ARTICLES_PER_CATEGORY = 10

CATEGORIES = {
    "Login_Password_Account": {
        "label": "Login, Password and Account Access",
        "description": "Login issues, password resets, account lockouts, SSO, authentication",
        "keywords": [
            "login", "password", "lockout", "locked out", "sign in", "sign-in",
            "forgot password", "reset password", "username", "authentication",
            "two-factor", "2fa", "sso", "single sign-on", "access denied",
            "unable to log", "cannot log", "account access", "log in"
        ]
    },
    "Teach_Workflow_Lessons": {
        "label": "Teach Workflow and Lesson Planning",
        "description": "Teaching workflows, lesson planning, observations, assessments, GOLD, checkpoints, curriculum, SmartTeach",
        "keywords": [
            "lesson", "lesson plan", "teaching", "teach", "activity", "curriculum",
            "creative curriculum", "observation", "documentation", "checkpoint",
            "assessment", "gold", "portfolio", "planning", "intentional teaching",
            "daily report", "family app", "smartteach", "objective", "dimension",
            "scoring", "rating", "preliminary"
        ]
    },
    "Manage_Users_Children": {
        "label": "Manage Users, Children and Licenses",
        "description": "User management, child records, class setup, license allocation, admin tasks",
        "keywords": [
            "user", "child", "class", "license", "allocation", "admin", "administrator",
            "add child", "enroll", "transfer", "permission", "access level", "role",
            "site", "program", "manage", "roster", "student", "teacher account",
            "invite", "disable user", "delete user", "reactivate"
        ]
    },
    "Courses_CDA_Certificates": {
        "label": "Courses, CDA and Certificates",
        "description": "Course catalog, CDA credentials, professional development, certificates, transcripts, Quorum",
        "keywords": [
            "course", "cda", "certificate", "transcript", "training",
            "professional development", "pd", "webinar", "credit", "learning",
            "catalog", "coursework", "completion", "badge", "my learning", "quorum"
        ]
    },
    "App_Performance_Errors": {
        "label": "App Performance and Errors",
        "description": "App issues, system performance, error messages, outages, browser/device requirements",
        "keywords": [
            "outage", "performance", "slow", "error message", "not working",
            "browser", "compatible", "mobile", "ipad", "android", "ios",
            "not responding", "unavailable", "maintenance", "system requirements",
            "screenshot"
        ]
    }
}


class TextExtractor(HTMLParser):
    def __init__(self):
        super().__init__()
        self.text = []
    def handle_data(self, data):
        self.text.append(data)
    def get_text(self):
        return ' '.join(self.text).strip()


def clean_html(html):
    html = re.sub(r'<img[^>]*src=["\']sfdc://[^>]*/?>', '', html or '')
    html = html.replace('†', '').replace('\xa0', ' ')
    html = re.sub(r'\s{3,}', ' ', html)
    return html.strip()


def text_from_html(html):
    p = TextExtractor()
    p.feed(html)
    return p.get_text()


def slugify(title):
    slug = re.sub(r'[^\w\s-]', '', title.lower())
    slug = re.sub(r'[\s_]+', '-', slug)
    return re.sub(r'-+', '-', slug).strip('-')[:200]


def load_candidates():
    import openpyxl
    wb = openpyxl.load_workbook(EXCEL_PATH)
    ws = wb.active
    headers = {cell.value: cell.column for col in ws.iter_cols(min_row=1, max_row=1)
               for cell in col if cell.value}

    articles = []
    for row in ws.iter_rows(min_row=2, values_only=True):
        status = row[headers['PublishStatus'] - 1]
        body = row[headers['Article_Body__c'] - 1]
        lang = row[headers['Language'] - 1]
        title = (row[headers['Title'] - 1] or '')

        if status != 'Online' or not body or lang != 'en_US':
            continue
        if title.startswith('Internal:') or title.startswith('Internal Article:'):
            continue
        # Skip non-ASCII / non-English titles (garbled encoding = Spanish/other)
        try:
            title.encode('ascii')
        except UnicodeEncodeError:
            continue
        body_str = str(body)
        if len(body_str) >= 32750:
            continue
        body_str = clean_html(body_str)
        plain = text_from_html(body_str)
        if len(plain) < 150:
            continue

        articles.append({
            'title': title,
            'body': body_str,
            'plain_len': len(plain),
            'plain_preview': plain[:400],
        })

    return articles


def keyword_bucket(articles):
    buckets = defaultdict(list)
    used = set()
    for a in articles:
        tl = a['title'].lower()
        for cat, info in CATEGORIES.items():
            if any(k in tl for k in info['keywords']):
                if a['title'] not in used:
                    buckets[cat].append(a)
                    used.add(a['title'])
                break
    return buckets


def heuristic_score(article):
    """Score an article for demo quality. Higher = better."""
    title = article['title'].lower()
    score = 0

    # Prefer "how do I" and question-style titles — high support value
    if title.startswith('how do i') or title.startswith('how to') or title.startswith('what is') or title.startswith('what are'):
        score += 30
    if title.endswith('?'):
        score += 10

    # Penalize release notes / announcements / Spanish content
    skip_phrases = [
        'now available', 'coming soon', 'update:', 'new!', 'november', 'january',
        'february', 'march', 'april', 'may ', 'june', 'july', 'august', 'september',
        'october', 'december', '2020', '2021', '2022', '2023', '2024',
        'tadpoles', 'readyrosie', 'video:', 'webinar:', 'mighty minutes',
        'al\'s pals', 'childcare by', 'coaching to fidelity',
        # Spanish / non-English indicators
        ' spanish', 'en español', 'spanish-', 'en espa',
    ]
    for phrase in skip_phrases:
        if phrase in title:
            score -= 40
            break

    # Prefer mid-length bodies — meaty but not encyclopedic
    length = article['plain_len']
    if 500 <= length <= 4000:
        score += 20
    elif 300 <= length < 500:
        score += 10
    elif length > 4000:
        score += 5

    return score


def select_best(candidates, n=10):
    """Score and select the top n articles."""
    scored = [(heuristic_score(a), a) for a in candidates]
    scored.sort(key=lambda x: -x[0])
    return [a for _, a in scored[:n]]


def main():
    print("Loading articles from Excel...")
    articles = load_candidates()
    print(f"  {len(articles)} usable articles loaded")

    print("\nBucketing by keyword...")
    buckets = keyword_bucket(articles)
    for cat, items in buckets.items():
        print(f"  {cat}: {len(items)} candidates")

    print("\nScoring with Claude (haiku) to select best 10 per category...")
    results = []

    for cat_name, cat_info in CATEGORIES.items():
        candidates = buckets[cat_name]
        print(f"\n  [{cat_name}] — {len(candidates)} candidates → selecting {ARTICLES_PER_CATEGORY}")

        if len(candidates) <= ARTICLES_PER_CATEGORY:
            selected = candidates[:ARTICLES_PER_CATEGORY]
        else:
            selected = select_best(candidates, ARTICLES_PER_CATEGORY)

        for a in selected:
            results.append({
                "title": a['title'],
                "summary": "",
                "category": cat_name,
                "url_name": slugify(a['title']),
                "body": a['body'],
            })
            print(f"    ✓ {a['title'][:75]}")

    print(f"\nTotal: {len(results)} articles selected")

    with open(OUTPUT_PATH, 'w') as f:
        json.dump(results, f, indent=2, ensure_ascii=False)
    print(f"Written to {OUTPUT_PATH}")


if __name__ == "__main__":
    main()
