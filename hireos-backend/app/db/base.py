"""Import all models here so Alembic / create_all picks them up."""
from app.db.session import Base  # noqa
from app.models.user_v2 import User  # noqa
from app.models.job import Job  # noqa
from app.models.candidate import Candidate  # noqa
from app.models.interview import Interview  # noqa
from app.models.assessment import Assessment, AssessmentSubmission  # noqa
from app.models.employee import Employee  # noqa
from app.models.payroll import PayrollRecord  # noqa
from app.models.agent_trace import AgentExecutionTrace  # noqa
from app.models.realtime_interview import RealtimeInterviewSession, InterviewTurn, InterviewEvent, InterviewEvidence, InterviewerProfile, InterviewStateModel, InterviewParticipant  # noqa
from app.models.assessment_v2 import QuestionBank, AssessmentV2, AssessmentSection, AssessmentTemplate, AssessmentAttemptV2, AssessmentAnswerV2, ProctoringEventV2  # noqa
