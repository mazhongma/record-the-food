import { useMemo, useState } from 'react';
import {
  Bot,
  ClipboardCheck,
  Database,
  Loader2,
  Send,
  Sparkles,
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
  buildConsultContext
} from '../services/aiConsult';

interface AIConsultTabProps {
  selectedDate: string;
  profile: UserProfile;
  dailyExercises: Record<string, DailyExercise>;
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
  const [errorMsg, setErrorMsg] = useState('');

  const contextSnapshot = useMemo(
    () =>
      buildConsultContext({
        selectedDate,
        profile,
        dailyExercises,
        logs,
        allFoods
      }),
    [selectedDate, profile, dailyExercises, logs, allFoods]
  );

  const handleSend = async (rawPrompt?: string, forceAttachData = false) => {
    const text = (rawPrompt ?? question).trim();
    if (!text || loading) return;

    setErrorMsg('');
    const userMsg: ConsultMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      content: text,
      createdAt: Date.now()
    };
    const nextHistory = [...messages, userMsg];
    onUpdateMessages(nextHistory);
    if (!rawPrompt) setQuestion('');

    setLoading(true);
    try {
      const replyText = await askAIConsultant({
        history: messages,
        question: text,
        includeUserData: forceAttachData || includeUserData,
        contextSnapshot,
        settings: aiSettings
      });
      const assistantMsg: ConsultMessage = {
        id: `msg-a-${Date.now()}`,
        role: 'assistant',
        content: replyText,
        createdAt: Date.now()
      };
      onUpdateMessages([...nextHistory, assistantMsg]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'AI 问诊请求出错');
    } finally {
      setLoading(false);
    }
  };

  const handleSummarizeToday = () => {
    if (!includeUserData) setIncludeUserData(true);
    const prompt = `请全面总结我今天（${selectedDate}）的摄食情况：1）评估热量、蛋白质、碳水、脂肪及纤维/钠/微营养素达标情况；2）点评今天已吃食物的搭配优缺点；3）结合我今天的运动情况和食物库现有食材，给出今天剩余时间或明天的具体改进建议（精确到食物与克数）。`;
    void handleSend(prompt, true);
  };

  return (
    <>
      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="card-header" style={{ marginBottom: 0 }}>
          <h2 className="card-title">
            <Bot size={17} color="#16191d" />
            AI 营养问诊
          </h2>
          {messages.length > 0 && (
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
          使用当前模型（<strong>{aiSettings.model || '未配置'}</strong>），可直接读取你的饮食记录、近
          7 天趋势与手头食物库来给建议，也可以随便问营养与健身问题。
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

        <button
          type="button"
          className="btn btn-primary btn-block"
          disabled={loading}
          onClick={handleSummarizeToday}
        >
          {loading ? <Loader2 size={17} className="spin" /> : <ClipboardCheck size={17} />}
          {loading ? 'AI 正在分析今日摄食...' : `一键总结今日（${selectedDate.slice(5)}）摄食并提建议`}
        </button>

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
        {messages.length === 0 ? (
          <div className="muted-text" style={{ textAlign: 'center', padding: '24px 10px' }}>
            点击上方快捷问题，或在下方输入你的问题（例如：“今天蛋白质还差多少？吃多少克鸡胸肉补齐？”）。
          </div>
        ) : (
          <div className="chat-list">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`chat-bubble ${msg.role === 'user' ? 'chat-user' : 'chat-ai'}`}
              >
                <div className="chat-role">
                  {msg.role === 'user' ? '我' : 'AI 营养顾问'}
                </div>
                <div className="chat-text">{msg.content}</div>
              </div>
            ))}
            {loading && (
              <div className="chat-bubble chat-ai">
                <div className="chat-role">AI 营养顾问</div>
                <div className="chat-text" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Loader2 size={16} className="spin" color="var(--accent)" />
                  <span>正在结合你的饮食数据思考分析，请稍候...</span>
                </div>
              </div>
            )}
          </div>
        )}

        {errorMsg && <div className="alert alert-error">{errorMsg}</div>}

        <div className="chat-input-row">
          <textarea
            className="textarea"
            rows={2}
            placeholder="输入营养问题或让 AI 评估你的饮食..."
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
          />
          <button
            type="button"
            className="btn btn-primary"
            style={{ alignSelf: 'stretch', minWidth: 52, padding: '0 12px' }}
            disabled={loading || !question.trim()}
            aria-label="发送问题"
            onClick={() => handleSend()}
          >
            {loading ? <Loader2 size={17} className="spin" /> : <Send size={17} />}
          </button>
        </div>

        <div className="muted-text" style={{ fontSize: 11 }}>
          提示：AI 建议仅供日常营养与健身参考，不替代医生临床诊断。
        </div>
      </section>
    </>
  );
}
