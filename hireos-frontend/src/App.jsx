import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import Layout from './components/Layout'
import UnifiedLogin from './pages/UnifiedLogin'
import Dashboard  from './pages/Dashboard'
import Jobs       from './pages/Jobs'
import Candidates from './pages/Candidates'
import CandidateTwin from './pages/CandidateTwin'
import Employees  from './pages/Employees'
import Payroll    from './pages/Payroll'
import Agents     from './pages/Agents'
import Reports    from './pages/Reports'
// ── Candidate Portal ────────────────────────────────────────────────
import CandidatePortal  from './pages/portal/CandidatePortal'
import AssessmentPage   from './pages/portal/AssessmentPage'
import AssessmentV2Page from './pages/portal/AssessmentV2Page'
import InterviewPage    from './pages/portal/InterviewPage'
import AssessmentAdmin  from './pages/AssessmentAdmin'
import InterviewLiveMonitor from './pages/InterviewLiveMonitor'

function PrivateRoute({ children }) {
  const { isAuthed } = useAuth()
  return isAuthed ? children : <Navigate to="/login" replace />
}

function CandidateRoute({ children }) {
  const { isCandidate } = useAuth()
  return isCandidate ? children : <Navigate to="/portal/login" replace />
}

function AppRoutes() {
  return (
    <Routes>
      {/* ── Candidate Portal ─────────────────────────────────────────── */}
      <Route path="/portal/login"         element={<UnifiedLogin />} />
      <Route path="/portal"               element={<CandidateRoute><CandidatePortal /></CandidateRoute>} />
      <Route path="/portal/assessment"    element={<CandidateRoute><AssessmentPage  /></CandidateRoute>} />
      <Route path="/portal/assessment-v2" element={<CandidateRoute><AssessmentV2Page /></CandidateRoute>} />
      <Route path="/portal/interview"     element={<CandidateRoute><InterviewPage   /></CandidateRoute>} />

      {/* Admin / Recruiter */}
      <Route path="/login" element={<UnifiedLogin />} />
      <Route path="/*" element={
        <PrivateRoute>
          <Layout>
            <Routes>
              <Route path="/"                 element={<Dashboard  />} />
              <Route path="/jobs"             element={<Jobs       />} />
              <Route path="/candidates"       element={<Candidates />} />
              <Route path="/candidates/:candidateId/twin" element={<CandidateTwin />} />
              <Route path="/assessment-admin" element={<AssessmentAdmin />} />
              <Route path="/admin/interview-monitor/:sessionId" element={<InterviewLiveMonitor />} />
              <Route path="/employees"        element={<Employees  />} />
              <Route path="/payroll"          element={<Payroll    />} />
              <Route path="/agents"           element={<Agents     />} />
              <Route path="/reports"          element={<Reports    />} />
              <Route path="*"                 element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
        </PrivateRoute>
      } />
    </Routes>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  )
}

