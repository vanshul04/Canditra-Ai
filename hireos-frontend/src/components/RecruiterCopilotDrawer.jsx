import { useState } from 'react'
import api from '../api/client'
import { Bot, X, Send, Sparkles, User, Briefcase, Database, Search, ArrowRight } from 'lucide-react'

export default function RecruiterCopilotDrawer({ isOpen, onClose }) {
  const [query, setQuery] = useState('')
  const [messages, setMessages] = useState([
    {
      sender: 'copilot',
      text: 'Hello! I am your Canditra AI Recruiter Copilot. Ask me questions about candidate skills, evaluation scores, pipeline stage, or compare candidates.',
      tool_used: null,
      grounded_data: null
    }
  ])
  const [loading, setLoading] = useState(false)

  const samplePrompts = [
    'Show candidates with Python and FastAPI',
    'Show candidates currently waiting for interview',
    'Summarize top candidates in pipeline',
    'What skills are missing for candidates?'
  ]

  const handleSend = async (textToSend) => {
    const prompt = textToSend || query
    if (!prompt.trim()) return

    const userMsg = { sender: 'user', text: prompt }
    setMessages(prev => [...prev, userMsg])
    if (!textToSend) setQuery('')
    setLoading(true)

    try {
      const res = await api.post('/copilot/chat', { query: prompt })
      const botMsg = {
        sender: 'copilot',
        text: res.data.answer,
        tool_used: res.data.tool_used,
        grounded_data: res.data.grounded_data
      }
      setMessages(prev => [...prev, botMsg])
    } catch (err) {
      setMessages(prev => [
        ...prev,
        {
          sender: 'copilot',
          text: `Copilot Error: ${err.message}`,
          tool_used: null
        }
      ])
    } finally {
      setLoading(false)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 overflow-hidden flex justify-end bg-black/40 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-lg bg-white h-full shadow-2xl flex flex-col border-l border-gray-200">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between bg-gray-900 text-white">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-brand-600 flex items-center justify-center text-white">
              <Sparkles size={18} />
            </div>
            <div>
              <div className="font-bold text-sm tracking-tight flex items-center gap-2">
                Recruiter Copilot
                <span className="text-[10px] bg-brand-500/30 text-brand-300 border border-brand-500/40 px-2 py-0.5 rounded-full uppercase">Tool RAG</span>
              </div>
              <div className="text-xs text-gray-400">Canditra Grounded Intelligence</div>
            </div>
          </div>
          <button onClick={onClose} className="p-1 text-gray-400 hover:text-white rounded-lg hover:bg-gray-800 transition-colors">
            <X size={18} />
          </button>
        </div>

        {/* Message feed */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50">
          {messages.map((m, i) => (
            <div key={i} className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}>
              
              {/* Tool badge */}
              {m.tool_used && (
                <div className="mb-1 text-[11px] font-medium text-slate-500 bg-white border border-gray-200 px-2.5 py-0.5 rounded-full flex items-center gap-1.5 shadow-xs">
                  <Database size={10} className="text-brand-600" /> Tool executed: <span className="font-semibold text-slate-800">{m.tool_used}</span>
                </div>
              )}

              <div className={`max-w-[85%] p-4 rounded-2xl text-xs leading-relaxed ${
                m.sender === 'user'
                  ? 'bg-brand-600 text-white rounded-tr-none shadow-sm font-medium'
                  : 'bg-white text-gray-800 border border-gray-200 rounded-tl-none shadow-xs space-y-2'
              }`}>
                <div className="whitespace-pre-line">{m.text}</div>

                {/* Grounded data preview chips */}
                {m.grounded_data && Array.isArray(m.grounded_data) && m.grounded_data.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-gray-100 space-y-1.5">
                    <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Matched Candidates</div>
                    <div className="flex flex-wrap gap-1.5">
                      {m.grounded_data.slice(0, 5).map((item, idx) => (
                        <div key={idx} className="bg-slate-100 border border-slate-200 px-2 py-1 rounded-md text-[11px] font-semibold text-slate-800 flex items-center gap-1">
                          <User size={10} className="text-brand-600" />
                          {item.full_name || item.name}
                          {item.overall_score && (
                            <span className="text-brand-700 font-bold ml-1">{item.overall_score.toFixed(0)}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-slate-500 bg-white p-3 rounded-xl border border-gray-200 max-w-[80%]">
              <Sparkles size={14} className="animate-spin text-brand-600" />
              Retrieving grounded database records & reasoning...
            </div>
          )}
        </div>

        {/* Sample prompt chips */}
        <div className="px-6 py-3 bg-white border-t border-gray-100">
          <div className="text-[11px] font-semibold text-slate-400 mb-2">Sample Recruiter Questions</div>
          <div className="flex flex-wrap gap-1.5">
            {samplePrompts.map((p, i) => (
              <button
                key={i}
                onClick={() => handleSend(p)}
                className="text-[11px] bg-slate-100 hover:bg-brand-50 hover:text-brand-700 text-slate-600 px-2.5 py-1 rounded-full border border-slate-200 transition-colors text-left flex items-center gap-1"
              >
                <span>{p}</span>
                <ArrowRight size={10} />
              </button>
            ))}
          </div>
        </div>

        {/* Input box */}
        <div className="p-4 bg-white border-t border-gray-200">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              handleSend()
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              placeholder="Ask Copilot e.g., 'Show candidates with Python'..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="flex-1 px-4 py-2.5 text-xs border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
            <button
              type="submit"
              disabled={loading || !query.trim()}
              className="p-2.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl disabled:opacity-50 transition-colors"
            >
              <Send size={16} />
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
