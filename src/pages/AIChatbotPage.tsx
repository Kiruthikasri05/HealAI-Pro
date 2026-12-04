import React, { useState, useEffect, useRef } from 'react';
import {
  MessageSquare,
  Send,
  Trash2,
  Volume2,
  Bot,
  User,
  HelpCircle,
  Activity
} from 'lucide-react';
import { VoiceInputButton } from '../components/VoiceInputButton';
import { apiSendChatMessage, apiGetChatHistory, apiClearChatHistory } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export const AIChatbotPage: React.FC = () => {
  const { user } = useAuth();
  const { t, language } = useLanguage();

  const [messages, setMessages] = useState<Array<{ id: string; sender: 'user' | 'bot'; text: string; time: string }>>([
    {
      id: 'welcome-001',
      sender: 'bot',
      text: t('botWelcome'),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const hasLoadedHistoryRef = useRef<boolean>(false);

  useEffect(() => {
    if (!hasLoadedHistoryRef.current) {
      hasLoadedHistoryRef.current = true;
      loadHistory();
    }
  }, []);

  useEffect(() => {
    setMessages(prev => {
      if (prev.length === 1 && prev[0].id === 'welcome-001') {
        return [
          {
            id: 'welcome-001',
            sender: 'bot',
            text: t('botWelcome'),
            time: prev[0].time,
          },
        ];
      }
      return prev;
    });
  }, [language, t]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const loadHistory = async () => {
    try {
      const data = await apiGetChatHistory();
      if (data.history && data.history.length > 0) {
        const formatted: Array<{ id: string; sender: 'user' | 'bot'; text: string; time: string }> = [];
        const seenIds = new Set<string>();

        data.history.forEach((c: any, index: number) => {
          const baseId = c.id || `hist_${index}`;
          const uId = `u-${baseId}`;
          const bId = `b-${baseId}`;

          if (!seenIds.has(uId) && c.message) {
            seenIds.add(uId);
            formatted.push({
              id: uId,
              sender: 'user',
              text: c.message,
              time: new Date(c.created_at || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            });
          }

          if (!seenIds.has(bId) && c.response) {
            seenIds.add(bId);
            formatted.push({
              id: bId,
              sender: 'bot',
              text: c.response,
              time: new Date(c.created_at || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            });
          }
        });

        if (formatted.length > 0) {
          setMessages(formatted);
        }
      }
    } catch (e) {
      console.warn('Chat history load error:', e);
    }
  };

  const handleSend = async (overrideText?: string) => {
    const textToSend = overrideText || inputMessage;
    if (!textToSend.trim() || loading) return;

    const uniqueSalt = Math.random().toString(36).substring(2, 7);
    const userMsgId = `usr-${Date.now()}-${uniqueSalt}`;
    const userMsg = {
      id: userMsgId,
      sender: 'user' as const,
      text: textToSend,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages(prev => [...prev, userMsg]);
    setInputMessage('');
    setLoading(true);

    const feStart = performance.now();
    try {
      const res = await apiSendChatMessage(textToSend, language);
      console.log(`[ChatTiming][FE] request_to_response_ms=${Math.round(performance.now() - feStart)}`);
      const botResponseText = res.reply || res.response || 'Here is clinical information regarding your query.';

      setMessages(prev => [
        ...prev,
        {
          id: `bot-${Date.now()}-${uniqueSalt}`,
          sender: 'bot',
          text: botResponseText,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);

      if (ttsEnabled && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(botResponseText);
        utterance.lang = language === 'ta' ? 'ta-IN' : language === 'hi' ? 'hi-IN' : 'en-US';
        window.speechSynthesis.speak(utterance);
      }
    } catch (err: any) {
      console.log(`[ChatTiming][FE] request_to_error_ms=${Math.round(performance.now() - feStart)}`);
      const backendMsg = err?.message ? String(err.message) : '';
      let errorText = backendMsg;
      if (!errorText || errorText.toLowerCase().includes('failed to generate')) {
        errorText = t('chatError');
      }
      setMessages(prev => [
        ...prev,
        {
          id: `err-${Date.now()}-${uniqueSalt}`,
          sender: 'bot',
          text: errorText,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleClearHistory = async () => {
    if (confirm(t('confirmClearChat'))) {
      try {
        await apiClearChatHistory();
        setMessages([
          {
            id: 'welcome-001',
            sender: 'bot',
            text: t('botWelcome'),
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
      } catch (e) {
        alert(t('couldNotClearChat'));
      }
    }
  };

  const handleVoiceTranscript = (transcript: string) => {
    setInputMessage(transcript);
  };

  const suggestedQuestions = [
    t('quickPrompt1'),
    t('quickPrompt2'),
    t('quickPrompt3'),
    t('quickPrompt4'),
  ];

  return (
    <div className="flex-1 p-6 sm:p-8 overflow-hidden flex flex-col h-full max-w-5xl mx-auto w-full">
      {/* Top Title Bar */}
      <div className="flex items-center justify-between mb-4 shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-blue-100 text-blue-600 rounded-lg flex items-center justify-center">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">{t('aiHealthcareAssistant')}</h1>
            <p className="text-[11px] text-slate-500">{t('chatbotSubtitle')}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTtsEnabled(!ttsEnabled)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
              ttsEnabled ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
            title="Read responses aloud"
          >
            <Volume2 className="w-4 h-4" />
            <span>{ttsEnabled ? t('ttsOn') : t('ttsOff')}</span>
          </button>

          <button
            type="button"
            onClick={handleClearHistory}
            className="p-2 text-slate-400 hover:text-red-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            title={t('clearChat')}
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Suggested Questions Pill Row */}
      <div className="mb-4 flex items-center gap-2 overflow-x-auto pb-1 shrink-0 scrollbar-none">
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest shrink-0 flex items-center gap-1">
          <HelpCircle className="w-3 h-3 text-blue-500" />
          {t('quickPrompts')}:
        </span>
        {suggestedQuestions.map((q, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => handleSend(q)}
            className="px-3 py-1 bg-white border border-slate-200 hover:border-blue-300 text-slate-700 hover:text-blue-600 text-[11px] font-medium rounded-full shrink-0 shadow-2xs transition-colors cursor-pointer"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 overflow-y-auto space-y-4 shadow-xs">
        {messages.map((msg, idx) => (
          <div
            key={`${msg.id}-${idx}`}
            className={`flex items-start gap-3 ${msg.sender === 'user' ? 'flex-row-reverse' : ''}`}
          >
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                msg.sender === 'user'
                  ? 'bg-blue-600 text-white'
                  : 'bg-indigo-100 text-indigo-700'
              }`}
            >
              {msg.sender === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
            </div>

            <div
              className={`max-w-[80%] rounded-2xl p-4 text-xs leading-relaxed ${
                msg.sender === 'user'
                  ? 'bg-blue-600 text-white rounded-tr-none'
                  : 'bg-slate-50 border border-slate-200 text-slate-800 rounded-tl-none'
              }`}
            >
              <p className="whitespace-pre-wrap">{msg.text}</p>
              <p
                className={`text-[9px] mt-1.5 ${
                  msg.sender === 'user' ? 'text-blue-200 text-right' : 'text-slate-400'
                }`}
              >
                {msg.time}
              </p>
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center">
              <Bot className="w-4 h-4 animate-spin" />
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 text-xs text-slate-500 rounded-tl-none flex items-center gap-2">
              <Activity className="w-3.5 h-3.5 text-blue-600 animate-pulse" />
              <span>{t('formulatingGuidance')}</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Row */}
      <div className="mt-4 flex items-center gap-2 shrink-0">
        <VoiceInputButton onTranscript={handleVoiceTranscript} />

        <input
          type="text"
          value={inputMessage}
          onChange={e => setInputMessage(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleSend()}
          placeholder={t('typeMessagePlaceholder')}
          className="flex-1 px-4 py-3 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
        />

        <button
          type="button"
          onClick={() => handleSend()}
          disabled={!inputMessage.trim() || loading}
          className="px-5 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-200 transition-all disabled:opacity-50 flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          <span>{t('send')}</span>
          <Send className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
