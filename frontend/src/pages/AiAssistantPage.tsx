import React, { useState } from 'react';
import { Bot, Send, AlertCircle } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { LangCode } from '../i18n/translations';

interface AiResponse {
  mode: string;
  isLive?: boolean;
  model: string;
  language: string;
  answer: string;
  retrievedRecordsCount: number;
  lastUpdated?: string;
  sources: string[];
  disclaimer: string;
}

export function AiAssistantPage() {
  const { lang } = useLanguage();
  const [question, setQuestion] = useState('');
  const [commodity, setCommodity] = useState('Onion');
  const [responseLang, setResponseLang] = useState<LangCode>(lang);
  const [reply, setReply] = useState<AiResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const presets = [
    'Compare Onion prices between Lasalgaon and Vashi and explain transport factors.',
    'कांदा विकण्यापूर्वी खरेदीदाराला कोणते प्रश्न विचारावेत आणि FPO चा फायदा काय?',
    'सोयाबीन बेचने के लिए शुद्ध लाभ (Net Realization) कैसे गिनें?'
  ];

  const askAi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<AiResponse>('/ai/assist', {
        method: 'POST',
        body: JSON.stringify({ question, commodity, language: responseLang })
      });
      setReply(res);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#123D2B] text-[#F4B942]">
          <Bot className="h-6 w-6" aria-hidden="true" />
        </div>
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#123D2B] sm:text-3xl">
            MANDISETU AI Selling Assistant (Gemini)
          </h1>
          <p className="text-sm text-[#657367]">
            Grounded in retrieved mandi records. Clearly separates verified data from AI advisory in Marathi, Hindi, and English.
          </p>
        </div>
      </div>

      <form onSubmit={askAi} className="ms-card space-y-4 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="ai-comm" className="mb-1 block text-sm font-semibold">Commodity Context</label>
            <select id="ai-comm" value={commodity} onChange={(e) => setCommodity(e.target.value)} className="ms-input">
              <option value="Onion">Onion</option>
              <option value="Tomato">Tomato</option>
              <option value="Soybean">Soybean</option>
              <option value="Wheat">Wheat</option>
              <option value="Tur Dal (Arhar)">Tur Dal (Arhar)</option>
              <option value="Cotton">Cotton</option>
            </select>
          </div>
          <div>
            <label htmlFor="ai-lang" className="mb-1 block text-sm font-semibold">Response Language</label>
            <select
              id="ai-lang"
              value={responseLang}
              onChange={(e) => setResponseLang(e.target.value as LangCode)}
              className="ms-input"
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी (Hindi)</option>
              <option value="mr">मराठी (Marathi)</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="ai-question" className="mb-1 block text-sm font-semibold">Ask your market or selling question</label>
          <textarea
            id="ai-question"
            rows={3}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g., Should I sell 30 quintals of Onion locally or transport to Vashi APMC?"
            className="ms-input py-2.5"
            required
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {presets.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setQuestion(p)}
              className="rounded-full border border-[#CED8C5] bg-[#F5F7F1] px-3 py-1.5 text-xs font-medium text-[#123D2B] hover:bg-[#B9DBA5]/30"
            >
              {p}
            </button>
          ))}
        </div>

        <button type="submit" disabled={loading} className="ms-btn-primary inline-flex items-center gap-2">
          <Send className="h-4 w-4" aria-hidden="true" />
          {loading ? 'Analyzing Market Data...' : 'Ask AI Assistant'}
        </button>
      </form>

      {error && (
        <div role="alert" className="rounded-xl border border-[#D64545]/40 bg-[#D64545]/10 p-4 text-sm text-[#D64545]">
          {error}
        </div>
      )}

      {reply && (
        <div className="ms-card space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E3E9DC] pb-3">
            <span className="rounded-full bg-[#123D2B] px-3 py-1 text-xs font-semibold text-[#F4B942]">
              {reply.isLive ? 'LIVE Gemini AI' : 'Fallback Mode'} ({reply.model})
            </span>
            <span className="text-xs text-[#657367]">
              Grounded in {reply.retrievedRecordsCount} record(s)
              {reply.lastUpdated ? ` • Updated: ${new Date(reply.lastUpdated).toLocaleString('en-IN')}` : ''}
            </span>
          </div>

          <div className="whitespace-pre-wrap text-sm leading-relaxed text-[#18251C]">
            {reply.answer}
          </div>

          {reply.sources.length > 0 && (
            <div className="text-xs text-[#657367]">
              <strong>Sources cited:</strong> {reply.sources.join(' • ')}
            </div>
          )}

          <div className="flex items-start gap-2 rounded-xl border border-[#F4B942]/60 bg-[#F4B942]/15 p-3 text-xs text-[#18251C]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#9A6B00]" aria-hidden="true" />
            <p>{reply.disclaimer}</p>
          </div>
        </div>
      )}
    </div>
  );
}
