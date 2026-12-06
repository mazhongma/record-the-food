import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  ClipboardCheck,
  Database,
  Edit3,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Trash2
} from 'lucide-react';
import type {
  AISettings,
  DailyExercise,
  FoodItem,
  FoodLogEntry,
  UserProfile
} from '../types/nutrition';
import {
  type ConsultMessage,
  askAIConsultant,
  buildConsultContext,
  getActiveChatModel
} from '../services/aiConsult';
import {
  DEFAULT_SUMMARY_PROMPT_TEMPLATE,
  loadSummaryPromptTemplate,
  saveSummaryPromptTemplate
} from '../services/storage';
import { MarkdownView } from './MarkdownView';

interface AIConsultTabProps {
  selectedDate: string;
  profile: UserProfile;
  dailyExercises: Record<string, DailyExercise>;
  cheatDays?: Record<string, boolean>;
  logs: FoodLogEntry[];
  allFoods: FoodItem[];
  aiSettings: AISettings;
  messages: ConsultMessage[];
  onUpdateMessages: (next: ConsultMessage[]) => void;
  onGoToSettings: () => void;
}

const QUICK_QUESTIONS = [
  '结合我今天和近7天数据，分析哪里需要改进？',
  '用我食物库现有的食材，帮我搭明天的一日三餐',
  '我最近蛋白质、膳食纤维和钠控制得怎么样？',
  '减脂期练完力量训练后怎么吃更合适？'
];

export function AIConsultTab({
  selectedDate,
  profile,
  dailyExercises,
  cheatDays = {},
  logs,
  allFoods,
  aiSettings,
  messages,
  onUpdateMessages,
  onGoToSettings
}: AIConsultTabProps) {
  const [question, setQuestion] = useState('');
  const [includeUserData, setIncludeUserData] = useState(true);
  const [loading, setLoading] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [summaryTemplate, setSummaryTemplate] = useState<string>(loadSummaryPromptTemplate);
  const [editingTemplate, setEditingTemplate] = useState(false);
  const [draftTemplate, setDraftTemplate] = useState(summaryTemplate);
  const [templateToast, setTemplateToast] = useState('');

  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const chatListRef = useRef<HTMLDivElement>(null);
  const stickToBottomRef = useRef<boolean>(true);

  const scrollChatToBottom = () => {
    const el = chatListRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  };

  // 打开页面、发送提问、流式输出以及输出完成切换气泡时，只要用户未主动上滑翻阅历史，始终保持定位在最新消息底部
  useLayoutEffect(() => {
    if (stickToBottomRef.current) {
      scrollChatToBottom();
    }
  }, [messages.length, loading, streamingText]);

  const activeChatModel = getActiveChatModel(aiSettings);

  const contextSnapshot = useMemo(
    () =>
      buildConsultContext({
        selectedDate,
        profile,
        dailyExercises,
        cheatDays,
        logs,
        allFoods
      }),
    [selectedDate, profile, dailyExercises, cheatDays, logs, allFoods]
  );

  const handleStop = () => {
    abortRef.current?.abort();
  };

  const handleSend = async (rawPrompt?: string, forceAttachData = false) => {
    const text = (rawPrompt ?? question).trim();
    if (!text || loading) return;

    setErrorMsg('');
    setTemplateToast('');
    setStreamingText('');
    stickToBottomRef.current = true;
    const userMsg: ConsultMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      content: text,
      createdAt: Date.now()
    };
    const nextHistory = [...messages, userMsg];
    onUpdateMessages(nextHistory);
    if (!rawPrompt) setQuestion('');

    const controller = new AbortController();
    abortRef.current = controller;
    let latestStream = '';

    setLoading(true);
    try {
      const replyText = await askAIConsultant({
        history: messages,
        question: text,
        includeUserData: forceAttachData || includeUserData,
        contextSnapshot,
        settings: aiSettings,
        signal: controller.signal,
        onChunk: (acc) => {
          latestStream = acc;
          setStreamingText(acc);
        }
      });
      const assistantMsg: ConsultMessage = {
        id: `msg-a-${Date.now()}`,
        role: 'assistant',
        content: replyText,
        createdAt: Date.now()
      };
      onUpdateMessages([...nextHistory, assistantMsg]);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        const stoppedContent = latestStream.trim()
          ? `${latestStream.trim()}\n\n> *（已手动终止本次回答）*`
          : '> *（已在思考阶段手动终止回答）*';
        onUpdateMessages([
          ...nextHistory,
          {
            id: `msg-a-${Date.now()}`,
            role: 'assistant',
            content: stoppedContent,
            createdAt: Date.now()
          }
        ]);
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'AI 问诊请求出错');
      }
    } finally {
      abortRef.current = null;
      setStreamingText('');
      setLoading(false);
    }
  };

  // 一键总结只填入输入框供用户修改，不自动发出
  const handleFillSummaryPrompt = () => {
    if (!includeUserData) setIncludeUserData(true);
    const filled = summaryTemplate.replace(/\{date\}/g, selectedDate);
    setQuestion(filled);
    setTemplateToast('已将今日总结提示填入下方输入框，可直接修改后点击发送');
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  };

  const handleSaveTemplate = () => {
    const clean = draftTemplate.trim() || DEFAULT_SUMMARY_PROMPT_TEMPLATE;
    setSummaryTemplate(clean);
    setDraftTemplate(clean);
    saveSummaryPromptTemplate(clean);
    setEditingTemplate(false);
    setTemplateToast('已保存一键总结预设');
  };

  const handleResetTemplate = () => {
    setSummaryTemplate(DEFAULT_SUMMARY_PROMPT_TEMPLATE);
    setDraftTemplate(DEFAULT_SUMMARY_PROMPT_TEMPLATE);
    saveSummaryPromptTemplate(DEFAULT_SUMMARY_PROMPT_TEMPLATE);
    setTemplateToast('已恢复默认一键总结预设');
  };

  return (
    <>
      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="card-header" style={{ marginBottom: 0 }}>
          <h2 className="card-title">
            <Bot size={17} color="#16191d" />
            AI 营养问诊
          </h2>
          {messages.length > 0 && !loading && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                onUpdateMessages([]);
                setErrorMsg('');
              }}
            >
              <Trash2 size={13} />
              清空对话
            </button>
          )}
        </div>

        <div className="muted-text">
          当前问诊模型：<strong>{activeChatModel || '未配置'}</strong>（流式输出 + Markdown 排版，可在「我的」修改文字模型）。
        </div>

        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            background: '#f6f7f3',
            border: '1px solid #e8eae4',
            borderRadius: 11,
            padding: '8px 10px',
            fontSize: 12,
            cursor: 'pointer'
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#16191d', fontWeight: 600 }}>
            <Database size={14} />
            附带我的数据（{selectedDate} {contextSnapshot.todayIntake.entryCount}条 · 近7天 ·{' '}
            {allFoods.length}种食材）
          </span>
          <input
            type="checkbox"
            checked={includeUserData}
            onChange={(e) => setIncludeUserData(e.target.checked)}
          />
        </label>

        {!aiSettings.apiKey.trim() && (
          <div className="alert alert-info">
            <div>尚未填写大模型 API Key，请先配置后开始问诊。</div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              style={{ marginTop: 8 }}
              onClick={onGoToSettings}
            >
              去“我的”配置 API Key
            </button>
          </div>
        )}

        {/* 一键总结填入按钮 + 自定义预设编辑按钮 */}
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="btn btn-primary"
            style={{ flex: 1 }}
            onClick={handleFillSummaryPrompt}
          >
            <ClipboardCheck size={17} />
            一键填入今日总结（可修改）
          </button>
          <button
            type="button"
            className="btn btn-outline"
            style={{ padding: '0 12px', flexShrink: 0 }}
            onClick={() => {
              setDraftTemplate(summaryTemplate);
              setEditingTemplate((v) => !v);
            }}
          >
            <Edit3 size={15} />
            改预设
          </button>
        </div>

        {editingTemplate && (
          <div
            style={{
              background: '#f6f7f3',
              border: '1px solid var(--line)',
              borderRadius: 13,
              padding: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 8
            }}
          >
            <div className="field-label">
              编辑一键总结预设文本（可用 <code>{'{date}'}</code> 自动替换为当前日期）
            </div>
            <textarea
              className="textarea"
              rows={3}
              style={{ background: '#ffffff' }}
              value={draftTemplate}
              onChange={(e) => setDraftTemplate(e.target.value)}
            />
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveTemplate}>
                保存预设
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={handleResetTemplate}>
                <RotateCcw size={13} />
                恢复默认
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setEditingTemplate(false)}
              >
                取消
              </button>
            </div>
          </div>
        )}

        {templateToast && <div className="alert alert-success">{templateToast}</div>}

        <div className="chip-scroll">
          {QUICK_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              className="chip"
              disabled={loading}
              onClick={() => handleSend(q)}
            >
              <Sparkles size={11} style={{ marginRight: 4, verticalAlign: '-1px' }} />
              {q}
            </button>
          ))}
        </div>
      </section>

      <section className="card chat-box">
        {messages.length === 0 && !loading ? (
          <div className="muted-text" style={{ textAlign: 'center', padding: '24px 10px' }}>
            点上方「一键填入今日总结」可把预设填进输入框修改后再发，也可以直接提问。
          </div>
        ) : (
          <div
            ref={chatListRef}
            className="chat-list"
            onScroll={(e) => {
              const el = e.currentTarget;
              stickToBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
            }}
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`chat-bubble ${msg.role === 'user' ? 'chat-user' : 'chat-ai'}`}
              >
                <div className="chat-role">
                  {msg.role === 'user' ? '我' : 'AI 营养顾问'}
                </div>
                {msg.role === 'assistant' ? (
                  <MarkdownView content={msg.content} />
                ) : (
                  <div className="chat-text">{msg.content}</div>
                )}
              </div>
            ))}

            {loading && (
              <div className="chat-bubble chat-ai">
                <div className="row-between" style={{ marginBottom: 6 }}>
                  <span className="chat-role" style={{ marginBottom: 0, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Loader2 size={13} className="spin" color="var(--accent)" />
                    {streamingText ? 'AI 正在回答...' : 'AI 正在思考...'}
                  </span>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    style={{ minHeight: 28, padding: '2px 10px', fontSize: 12 }}
                    onClick={handleStop}
                  >
                    <Square size={11} />
                    终止回答
                  </button>
                </div>
                {streamingText ? (
                  <MarkdownView content={streamingText} />
                ) : (
                  <div className="muted-text">正在等待模型响应，可随时点击“终止回答”取消...</div>
                )}
              </div>
            )}
          </div>
        )}

        {errorMsg && <div className="alert alert-error">{errorMsg}</div>}

        <div className="chat-input-row">
          <textarea
            ref={inputRef}
            className="textarea"
            rows={3}
            placeholder="输入营养问题，或点上方「一键填入今日总结」修改后发送..."
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
          />
          {loading ? (
            <button
              type="button"
              className="btn btn-danger"
              style={{ alignSelf: 'stretch', minWidth: 58, padding: '0 10px' }}
              aria-label="终止回答"
              onClick={handleStop}
            >
              <Square size={16} />
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              style={{ alignSelf: 'stretch', minWidth: 58, padding: '0 10px' }}
              disabled={!question.trim()}
              aria-label="发送问题"
              onClick={() => handleSend()}
            >
              <Send size={17} />
            </button>
          )}
        </div>

        <div className="muted-text" style={{ fontSize: 11 }}>
          提示：AI 建议仅供日常营养与健身参考，不替代医生临床诊断。
        </div>
      </section>
    </>
  );
}
