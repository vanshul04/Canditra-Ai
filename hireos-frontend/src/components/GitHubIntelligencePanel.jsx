import { useState, useEffect } from 'react'
import api from '../api/client'
import { Github, Code2, GitBranch, Terminal, ShieldCheck, FileText, ExternalLink, RefreshCw, AlertCircle } from 'lucide-react'

export default function GitHubIntelligencePanel({ candidateId, initialUrl = '' }) {
  const [githubUrl, setGithubUrl] = useState(initialUrl || '')
  const [loading, setLoading] = useState(false)
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (candidateId) {
      fetchGitHubData()
    }
  }, [candidateId])

  const fetchGitHubData = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await api.get(`/candidates/${candidateId}/github`)
      if (res.data?.github_intelligence) {
        setData(res.data.github_intelligence)
        if (res.data.github_url) setGithubUrl(res.data.github_url)
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleAnalyze = async (e) => {
    e.preventDefault()
    if (!githubUrl) return
    setLoading(true)
    setError(null)
    try {
      const res = await api.post(`/candidates/${candidateId}/github`, { github_url: githubUrl })
      if (res.data?.github_intelligence) {
        setData(res.data.github_intelligence)
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-6">
      <div className="flex items-center justify-between border-b border-gray-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-gray-900 text-white flex items-center justify-center">
            <Github size={20} />
          </div>
          <div>
            <h3 className="font-bold text-gray-900 text-base">GitHub Intelligence</h3>
            <p className="text-xs text-slate-500">Developer repository analysis & engineering evidence</p>
          </div>
        </div>

        <form onSubmit={handleAnalyze} className="flex items-center gap-2">
          <input
            type="text"
            placeholder="GitHub profile URL or @username"
            value={githubUrl}
            onChange={(e) => setGithubUrl(e.target.value)}
            className="px-3 py-1.5 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 w-60"
          />
          <button
            type="submit"
            disabled={loading}
            className="px-3 py-1.5 text-xs font-semibold bg-gray-900 hover:bg-gray-800 text-white rounded-lg flex items-center gap-1.5 disabled:opacity-50 transition-colors"
          >
            {loading ? <RefreshCw size={12} className="animate-spin" /> : <RefreshCw size={12} />}
            Analyze
          </button>
        </form>
      </div>

      {loading && (
        <div className="py-8 text-center text-slate-500 text-xs flex flex-col items-center gap-2">
          <RefreshCw size={24} className="animate-spin text-brand-600" />
          Analyzing public repositories & commit patterns...
        </div>
      )}

      {!loading && data && !data.available && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-xs flex items-center gap-3">
          <AlertCircle size={18} className="flex-shrink-0 text-amber-600" />
          <div>
            <div className="font-semibold text-sm">GitHub data unavailable</div>
            <div className="text-amber-700 mt-0.5">{data.reason || "No valid public GitHub activity was found or profile is unlinked."}</div>
          </div>
        </div>
      )}

      {!loading && data && data.available && (
        <div className="space-y-6">
          {/* User Meta header */}
          <div className="flex items-center justify-between bg-slate-50 p-4 rounded-xl border border-slate-100">
            <div className="flex items-center gap-3">
              {data.avatar_url && (
                <img src={data.avatar_url} alt={data.name} className="w-12 h-12 rounded-full border border-gray-300" />
              )}
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-gray-900 text-sm">{data.name}</span>
                  <a href={data.profile_url} target="_blank" rel="noreferrer" className="text-xs text-brand-600 hover:underline flex items-center gap-1">
                    @{data.username} <ExternalLink size={12} />
                  </a>
                </div>
                <div className="text-xs text-slate-500 mt-0.5">{data.bio || "Public GitHub Profile"}</div>
              </div>
            </div>

            <div className="flex items-center gap-6 text-right">
              <div>
                <div className="text-lg font-bold text-gray-900">{data.repository_count}</div>
                <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">Repositories</div>
              </div>
              <div>
                <div className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                  {data.project_complexity} Complexity
                </div>
              </div>
            </div>
          </div>

          {/* Languages & Metrics Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Languages */}
            <div className="bg-white p-4 rounded-xl border border-gray-200 space-y-3">
              <div className="text-xs font-bold text-gray-900 uppercase tracking-wider flex items-center gap-2">
                <Code2 size={14} className="text-brand-600" /> Languages
              </div>
              <div className="space-y-2">
                {Object.entries(data.primary_languages || {}).map(([lang, pct]) => (
                  <div key={lang} className="space-y-1">
                    <div className="flex justify-between text-xs font-medium text-slate-700">
                      <span>{lang}</span>
                      <span>{pct}%</span>
                    </div>
                    <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                      <div className="bg-brand-600 h-1.5 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Engineering Practices */}
            <div className="bg-white p-4 rounded-xl border border-gray-200 space-y-3">
              <div className="text-xs font-bold text-gray-900 uppercase tracking-wider flex items-center gap-2">
                <ShieldCheck size={14} className="text-emerald-600" /> Engineering Practices
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between p-2 bg-slate-50 rounded-lg">
                  <span className="font-medium text-slate-700 flex items-center gap-2"><FileText size={14} /> Documentation</span>
                  <span className="font-semibold text-slate-900">{data.readme_quality}</span>
                </div>
                <div className="flex items-center justify-between p-2 bg-slate-50 rounded-lg">
                  <span className="font-medium text-slate-700 flex items-center gap-2"><Terminal size={14} /> Testing</span>
                  <span className="font-semibold text-slate-900">{data.testing_presence}</span>
                </div>
                <div className="flex items-center justify-between p-2 bg-slate-50 rounded-lg">
                  <span className="font-medium text-slate-700 flex items-center gap-2"><GitBranch size={14} /> CI/CD</span>
                  <span className="font-semibold text-slate-900">{data.cicd_configuration}</span>
                </div>
                <div className="flex items-center justify-between p-2 bg-slate-50 rounded-lg">
                  <span className="font-medium text-slate-700 flex items-center gap-2"><ShieldCheck size={14} /> Docker Usage</span>
                  <span className="font-semibold text-slate-900">{data.docker_usage}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Evidence Insights */}
          {data.insights && data.insights.length > 0 && (
            <div className="space-y-3">
              <div className="text-xs font-bold text-gray-900 uppercase tracking-wider">Repository Evidence & Insights</div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {data.insights.map((ins, i) => (
                  <a
                    key={i}
                    href={ins.url}
                    target="_blank"
                    rel="noreferrer"
                    className="p-3 bg-gray-50 hover:bg-brand-50 border border-gray-200 hover:border-brand-200 rounded-lg transition-all group block"
                  >
                    <div className="flex items-center justify-between font-semibold text-xs text-gray-900 group-hover:text-brand-700">
                      <span>{ins.title}</span>
                      <ExternalLink size={12} className="text-slate-400 group-hover:text-brand-600" />
                    </div>
                    <div className="text-xs text-slate-600 mt-1">{ins.text}</div>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
