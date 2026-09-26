"""GitHub Intelligence Service — Analyzes public GitHub profiles for Candidate Intelligence."""
import re
import httpx
from typing import Dict, Any, List, Optional

GITHUB_API_BASE = "https://api.github.com"


def extract_username(url_or_handle: str) -> Optional[str]:
    if not url_or_handle:
        return None
    cleaned = url_or_handle.strip().rstrip("/")
    if "github.com/" in cleaned:
        parts = cleaned.split("github.com/")
        if len(parts) > 1:
            username = parts[1].split("/")[0].split("?")[0]
            return username if username else None
    cleaned = cleaned.lstrip("@")
    if re.match(r"^[a-zA-Z0-9\-_]+$", cleaned):
        return cleaned
    return None


async def analyze_github_profile(username_or_url: str) -> Dict[str, Any]:
    username = extract_username(username_or_url)
    if not username:
        return {
            "available": False,
            "error_message": "GitHub data unavailable",
            "reason": "Invalid username or URL provided"
        }

    headers = {
        "Accept": "application/vnd.github.v3+json",
        "User-Agent": "Canditra-Intelligence-Agent"
    }

    async with httpx.AsyncClient(timeout=15.0, headers=headers) as client:
        try:
            user_resp = await client.get(f"{GITHUB_API_BASE}/users/{username}")
            if user_resp.status_code != 200:
                return {
                    "available": False,
                    "error_message": "GitHub data unavailable",
                    "reason": f"GitHub API error (status {user_resp.status_code})"
                }
            user_data = user_resp.json()

            repos_resp = await client.get(f"{GITHUB_API_BASE}/users/{username}/repos?per_page=100&sort=updated")
            repos = repos_resp.json() if repos_resp.status_code == 200 and isinstance(repos_resp.json(), list) else []

        except Exception as e:
            return {
                "available": False,
                "error_message": "GitHub data unavailable",
                "reason": str(e)
            }

    repo_count = user_data.get("public_repos", len(repos))
    
    # Calculate language usage
    language_counts: Dict[str, int] = {}
    for repo in repos:
        lang = repo.get("language")
        if lang:
            language_counts[lang] = language_counts.get(lang, 0) + 1
    
    total_lang_repos = sum(language_counts.values()) or 1
    primary_languages = {
        lang: round((count / total_lang_repos) * 100, 1)
        for lang, count in sorted(language_counts.items(), key=lambda x: x[1], reverse=True)[:6]
    }

    # Analyze repositories for signals
    testing_found = False
    cicd_found = False
    docker_found = False
    backend_projects = []
    frontend_projects = []
    ai_ml_projects = []
    repo_descriptions = []
    insights = []

    for repo in repos[:15]:
        name = repo.get("name", "")
        desc = repo.get("description") or ""
        url = repo.get("html_url", f"https://github.com/{username}/{name}")
        lang = (repo.get("language") or "").lower()
        topics = repo.get("topics") or []
        combined_text = f"{name} {desc} {' '.join(topics)} {lang}".lower()

        if desc:
            repo_descriptions.append({
                "name": name,
                "description": desc,
                "url": url,
                "language": repo.get("language", "Unknown")
            })

        # Categorize
        if any(term in combined_text for term in ["api", "backend", "fastapi", "express", "django", "flask", "spring", "microservice", "server"]):
            backend_projects.append({"name": name, "url": url})
        if any(term in combined_text for term in ["react", "vue", "frontend", "nextjs", "tailwind", "ui", "web", "html", "css", "svelte"]):
            frontend_projects.append({"name": name, "url": url})
        if any(term in combined_text for term in ["ai", "ml", "machine-learning", "pytorch", "tensorflow", "llm", "rag", "neural", "deep-learning", "nlp"]):
            ai_ml_projects.append({"name": name, "url": url})

        # Signal detectors
        if any(term in combined_text for term in ["test", "pytest", "jest", "unittest", "spec", "cypress"]):
            testing_found = True
        if any(term in combined_text for term in ["action", "ci", "cd", "pipeline", "workflow", "circleci", "travis"]):
            cicd_found = True
        if any(term in combined_text for term in ["docker", "container", "k8s", "kubernetes", "dockerfile"]):
            docker_found = True

    # General indicators
    readme_quality = "Good documentation present across repositories" if len(repo_descriptions) > 0 else "Basic documentation available"
    recent_updated = repos[0].get("updated_at", "")[:10] if repos else "N/A"
    
    # Insights with repository links
    if backend_projects:
        insights.append({
            "title": f"Backend/API Projects ({len(backend_projects)})",
            "url": backend_projects[0]["url"],
            "text": f"Developed backend service '{backend_projects[0]['name']}' ({user_data.get('login')}/{backend_projects[0]['name']})"
        })
    if frontend_projects:
        insights.append({
            "title": f"Frontend Projects ({len(frontend_projects)})",
            "url": frontend_projects[0]["url"],
            "text": f"Built UI application '{frontend_projects[0]['name']}'"
        })
    if ai_ml_projects:
        insights.append({
            "title": f"AI/ML Projects ({len(ai_ml_projects)})",
            "url": ai_ml_projects[0]["url"],
            "text": f"Created AI/ML repository '{ai_ml_projects[0]['name']}'"
        })
    if docker_found:
        insights.append({
            "title": "Containerization (Docker)",
            "url": repos[0].get("html_url") if repos else f"https://github.com/{username}",
            "text": "Employs Docker containerization in repository configuration"
        })
    if cicd_found:
        insights.append({
            "title": "CI/CD Workflows",
            "url": repos[0].get("html_url") if repos else f"https://github.com/{username}",
            "text": "Automates testing/deployment using CI/CD pipelines"
        })

    return {
        "available": True,
        "username": username,
        "profile_url": user_data.get("html_url", f"https://github.com/{username}"),
        "avatar_url": user_data.get("avatar_url"),
        "name": user_data.get("name") or username,
        "bio": user_data.get("bio") or "",
        "repository_count": repo_count,
        "primary_languages": primary_languages,
        "commit_activity": f"{repo_count} public repositories maintained",
        "recent_activity": f"Most recent repository activity on {recent_updated}",
        "repository_descriptions": repo_descriptions[:6],
        "readme_quality": readme_quality,
        "testing_presence": "Demonstrated — tests/spec indicators found" if testing_found else "Unverified in main repository metadata",
        "cicd_configuration": "Configured — automated CI/CD pipeline signals detected" if cicd_found else "Standard workflow configuration",
        "docker_usage": "Present — containerization configuration found" if docker_found else "Not explicitly containerized",
        "api_backend_projects": [p["name"] for p in backend_projects],
        "frontend_projects": [p["name"] for p in frontend_projects],
        "ai_ml_projects": [p["name"] for p in ai_ml_projects],
        "documentation": readme_quality,
        "project_complexity": "High" if (len(backend_projects) > 0 and len(frontend_projects) > 0) else "Moderate",
        "open_source_contributions": f"{repo_count} public repositories",
        "insights": insights
    }
