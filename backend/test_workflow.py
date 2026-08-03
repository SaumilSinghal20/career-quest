import json
import unittest

import app as module
import job_market
from career_roles import market_role_for_path
from models import InterviewSession, db


class CareerQuestWorkflowTests(unittest.TestCase):
    def setUp(self):
        module.app.config.update(
            TESTING=True,
            RATELIMIT_ENABLED=False,
        )
        self.original_ai_generate_text = module.ai_generate_text
        self.original_analyze_job_market = module.analyze_job_market
        module.ai_generate_text = self.fake_ai_generate_text
        module.analyze_job_market = self.fake_analyze_job_market
        with module.app.app_context():
            db.drop_all()
            db.create_all()
        self.client = module.app.test_client()

    def tearDown(self):
        module.ai_generate_text = self.original_ai_generate_text
        module.analyze_job_market = self.original_analyze_job_market

    @staticmethod
    def fake_analyze_job_market(role, location="", remote_only=False):
        return {
            "query": {
                "role": role,
                "searchRole": role,
                "wasNormalized": False,
                "location": location,
                "remoteOnly": remote_only,
            },
            "metrics": {
                "listingsAnalyzed": 12,
                "remoteListings": 6,
                "remoteShare": 50,
                "companiesHiring": 9,
                "demandLevel": "Moderate activity",
            },
            "topSkills": [{"name": "Python", "count": 8}],
            "topLocations": [{"name": "Berlin", "count": 4}],
            "topCompanies": [{"name": "Example Co", "count": 2}],
            "seniority": {
                "Entry / Junior": 2,
                "Mid / Unspecified": 5,
                "Senior": 4,
                "Lead / Manager": 1,
            },
            "insights": ["Python appears frequently in the current sample."],
            "jobs": [],
            "coverage": {
                "source": "Arbeitnow",
                "sourceUrl": "https://www.arbeitnow.com/",
                "sources": [{
                    "name": "Arbeitnow",
                    "url": "https://www.arbeitnow.com/",
                    "listings": 300,
                    "fetchedAt": "2026-07-16T00:00:00+00:00",
                }],
                "fetchedAt": "2026-07-16T00:00:00+00:00",
                "scannedListings": 300,
                "status": "live",
                "warnings": [],
                "note": "Test coverage.",
            },
        }

    @staticmethod
    def fake_ai_generate_text(
        prompt,
        max_output_tokens=900,
        expect_json=True,
        operation="general",
        system_prompt=None,
    ):
        del prompt, max_output_tokens, expect_json, system_prompt
        responses = {
            "roadmap": {
                "title": "Backend Developer Roadmap",
                "summary": "A focused roadmap.",
                "skillGaps": ["API testing"],
                "milestones": [{
                    "title": "Build reliable APIs",
                    "startWeek": 1,
                    "endWeek": 2,
                    "objective": "Create a tested API.",
                    "skills": ["Flask", "pytest"],
                    "tasks": ["Build endpoints", "Write tests"],
                    "project": "User API",
                    "completionCriteria": "Tests pass",
                }],
            },
            "profile-analysis": {
                "candidateTitle": "Backend Developer",
                "targetRole": "Backend Developer",
                "experienceLevel": "entry",
                "summary": "Entry-level candidate.",
                "skills": ["Python"],
                "projects": [],
                "strengths": ["Python"],
                "gaps": ["Testing"],
                "recommendedFocus": ["Flask"],
            },
            "interview-questions": {
                "interviewTitle": "Backend Interview",
                "questions": [{
                    "type": "technical",
                    "question": "How do you validate API input?",
                    "expectedSignals": ["schema validation"],
                }],
            },
            "answer-feedback": {
                "score": 8,
                "clarity": 8,
                "technicalDepth": 7,
                "confidence": 8,
                "feedback": "Clear answer.",
                "missingPoints": ["error examples"],
                "suggestedAnswer": "I validate against a schema.",
            },
            "final-report": {
                "overallScore": 80,
                "hireReadiness": "interview ready",
                "summary": "Good foundation.",
                "strengths": ["Clarity"],
                "weaknesses": ["More depth needed"],
                "communicationFeedback": "Clear.",
                "technicalFeedback": "Keep practicing.",
                "learningRoadmap": ["Build another API"],
                "nextInterviewFocus": ["Testing"],
            },
            "chat": "Focus on one portfolio project and explain your decisions.",
        }
        return json.dumps(responses.get(operation, {})), None

    def test_health_and_account_routes_removed(self):
        health = self.client.get("/api/health")
        self.assertEqual(health.status_code, 200)
        self.assertEqual(health.get_json()["status"], "ok")
        self.assertEqual(self.client.post("/api/auth/register", json={}).status_code, 404)
        self.assertEqual(self.client.get("/api/dashboard").status_code, 404)

    def test_job_market_analysis(self):
        response = self.client.get(
            "/api/job-market?role=Backend%20Developer&location=Berlin&remote=true"
        )
        self.assertEqual(response.status_code, 200)
        analysis = response.get_json()
        self.assertEqual(analysis["query"]["role"], "Backend Developer")
        self.assertTrue(analysis["query"]["remoteOnly"])
        self.assertEqual(analysis["metrics"]["remoteShare"], 50)

    def test_career_options_use_correct_spelling(self):
        response = self.client.get("/api/career/options")
        self.assertEqual(response.status_code, 200)
        interests = set(response.get_json()["interests"])
        self.assertTrue({
            "Psychology",
            "Business Education",
            "Astrology",
            "Engineering",
            "Pharmacist",
            "Business",
            "Listening to Music",
        }.issubset(interests))
        self.assertTrue({
            "Psycology",
            "Bussiness Education",
            "Asrtology",
            "Engeeniering",
            "Pharmisist",
            "Bussiness",
            "Listening Music",
        }.isdisjoint(interests))

    def test_degree_paths_map_to_market_roles(self):
        self.assertEqual(
            market_role_for_path("BCA- Bachelor of Computer Applications"),
            "Software Developer",
        )
        self.assertEqual(
            market_role_for_path("B.Tech.-Computer Science and Engineering"),
            "Software Engineer",
        )

    def test_job_market_normalizes_degree_before_matching(self):
        original_fetch = job_market.fetch_latest_jobs
        job_market.fetch_latest_jobs = lambda: (
            [{
                "id": "job-1",
                "title": "Junior Software Developer",
                "company": "Example Co",
                "description": "Build Python APIs.",
                "location": "Worldwide",
                "remote": True,
                "url": "https://example.com/job",
                "tags": ["Python"],
                "jobTypes": ["Full-time"],
                "postedAt": "2026-07-16T00:00:00+00:00",
                "source": "Remotive",
            }],
            "2026-07-16T00:00:00+00:00",
            [{
                "name": "Remotive",
                "url": "https://remotive.com/",
                "listings": 1,
                "fetchedAt": "2026-07-16T00:00:00+00:00",
            }],
            [],
        )
        try:
            result = job_market.analyze_job_market(
                "BCA- Bachelor of Computer Applications"
            )
        finally:
            job_market.fetch_latest_jobs = original_fetch

        self.assertEqual(result["query"]["searchRole"], "Software Developer")
        self.assertTrue(result["query"]["wasNormalized"])
        self.assertEqual(result["metrics"]["listingsAnalyzed"], 1)

    def test_the_muse_jobs_are_normalized_for_market_analysis(self):
        normalized = job_market._normalize_themuse({
            "id": 42,
            "name": "Backend Software Engineer",
            "contents": "<p>Build Python APIs and PostgreSQL services.</p>",
            "publication_date": "2026-07-16T10:00:00Z",
            "locations": [{"name": "Remote"}],
            "categories": [{"name": "Software Engineering"}],
            "levels": [{"name": "Mid Level"}],
            "refs": {"landing_page": "https://www.themuse.com/jobs/example"},
            "company": {"name": "Example Co"},
        })

        self.assertEqual(normalized["source"], "The Muse")
        self.assertEqual(normalized["company"], "Example Co")
        self.assertTrue(normalized["remote"])
        self.assertIn("Python APIs", normalized["description"])

    def test_roadmap_generation_and_progress(self):
        response = self.client.post("/api/roadmaps/generate", json={
            "targetRole": "Backend Developer",
            "weeklyHours": 8,
            "durationWeeks": 8,
            "profile": {"skills": ["Python"]},
        })
        self.assertEqual(response.status_code, 201)
        roadmap = response.get_json()["roadmap"]
        self.assertEqual(roadmap["targetRole"], "Backend Developer")
        self.assertIsInstance(roadmap["id"], str)
        self.assertFalse(roadmap["milestones"][0]["completed"])

    def test_persistent_interview_flow(self):
        profile_response = self.client.post(
            "/api/mock/analyze-profile",
            data={"role": "Backend Developer", "stack": "Python, Flask"},
        )
        profile = profile_response.get_json()["profile"]
        start = self.client.post("/api/mock/start", json={
            "profile": profile,
            "role": "Backend Developer",
            "difficulty": "medium",
            "duration": "short",
        })
        start_data = start.get_json()
        answer = self.client.post("/api/mock/answer", json={
            "sessionId": start_data["sessionId"],
            "questionId": start_data["questions"][0]["id"],
            "transcript": "I validate requests with schemas and return structured errors.",
        })
        self.assertEqual(answer.get_json()["feedback"]["score"], 8)
        finish = self.client.post("/api/mock/finish", json={
            "sessionId": start_data["sessionId"],
        })
        self.assertEqual(finish.get_json()["report"]["overallScore"], 80)
        with module.app.app_context():
            session = db.session.get(InterviewSession, start_data["sessionId"])
            self.assertEqual(session.status, "completed")
            self.assertEqual(len(session.answers), 1)


if __name__ == "__main__":
    unittest.main()
