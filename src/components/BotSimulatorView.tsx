import { useEffect, useRef, useState } from 'react';
import {
  ExternalLink,
  KeyRound,
  Mic,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  BotProjectConfig,
  SimulatedWebApp,
  SimulatorState,
  StudioTab,
} from '../types/studio';
import {
  getActiveSimUser,
  processSimulatedCallback,
  processSimulatedInput,
  simulateVoiceMessage,
} from '../utils/botSimulator';
import { encryptDemoKeyInBrowser } from '../utils/deployHelpers';

interface BotSimulatorViewProps {
  config: BotProjectConfig;
  simState: SimulatorState;
  onUpdateSim: (next: SimulatorState) => void;
  onNavigate: (tab: StudioTab) => void;
}

const QUICK_SCENARIOS = [
  { label: '/start', command: '/start' },
  { label: '/status', command: '/status' },
  { label: '/model', command: '/model' },
  { label: 'ثبت کلید BYOK امن', command: '/setkey sk-or-v1-demo9876543210abcd' },
  { label: 'ساخت بازی دوز (فاز ۲)', command: 'یک بازی دوز تعاملی فارسی بساز' },
  { label: 'ساخت تصویر کویر (فاز ۳)', command: 'یک تصویر کویر در غروب با Flux بکش' },
  { label: 'ذخیره در حافظه (فاز ۴)', command: 'یادت باشه من عاشق Cloudflare Workers هستم' },
  { label: '/myapps', command: '/myapps' },
  { label: '/memories', command: '/memories' },
  { label: '/stats', command: '/stats' },
];

export default function BotSimulatorView({
  config,
  simState,
  onUpdateSim,
  onNavigate,
}: BotSimulatorViewProps) {
  const [input, setInput] = useState('');
  const [launchedApp, setLaunchedApp] = useState<SimulatedWebApp | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const activeUser = getActiveSimUser(simState);
  const isAdmin = simState.role === 'admin';
  const userApps = simState.apps.filter((a) => a.chatId === activeUser.chatId);
  const userMemories = simState.memories.filter((m) => m.chatId === activeUser.chatId);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [simState.messages.length]);

  const sendCommand = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed) return;

    let encryptedPreview: string | undefined;
    if (trimmed.toLowerCase().startsWith('/setkey ')) {
      const candidate = trimmed.slice('/setkey '.length).trim();
      if (candidate.startsWith('sk-or-')) {
        encryptedPreview = await encryptDemoKeyInBrowser(candidate);
      }
    }

    onUpdateSim(processSimulatedInput(simState, trimmed, config, encryptedPreview));
    setInput('');
  };

  const handleVoiceDemo = () => {
    const sampleTranscript = 'سلام! لطفا یک ماشین‌حساب سود بانکی برام بساز';
    onUpdateSim(simulateVoiceMessage(simState, sampleTranscript, config));
  };

  const handleInlineButton = (btn: {
    callbackData?: string;
    webAppUrl?: string;
    webAppId?: string;
  }) => {
    if (btn.webAppUrl === '/panel') {
      onNavigate('miniapp');
      return;
    }
    if (btn.webAppId) {
      const found = simState.apps.find((a) => a.id === btn.webAppId);
      if (found) setLaunchedApp(found);
      return;
    }
    if (btn.callbackData) {
      onUpdateSim(processSimulatedCallback(simState, btn.callbackData, config));
    }
  };

  const quotaUsed = activeUser.dailyCount;
  const quotaLimit = simState.adminSettings.freeDailyLimit;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
            شبیه‌ساز زنده ربات تلگرام (تمام ۵ فاز)
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            دستورات فارسی، حذف امن کلید API با رمزنگاری واقعی AES-GCM مرورگر، ساخت و اجرای زنده وب‌اپ و سهمیه D1 را آزمایش کنید.
          </p>
        </div>

        {/* Role Switcher */}
        <div
          role="group"
          aria-label="تغییر نقش کاربر در شبیه‌ساز"
          className="inline-flex items-center p-1 rounded-lg bg-slate-200/80 dark:bg-slate-800 self-start sm:self-auto"
        >
          <button
            type="button"
            onClick={() => onUpdateSim({ ...simState, role: 'user' })}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              simState.role === 'user'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            کاربر عادی ({activeUser.hasCustomKey && !isAdmin ? 'BYOK' : 'رایگان'})
          </button>
          <button
            type="button"
            onClick={() => onUpdateSim({ ...simState, role: 'admin' })}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              simState.role === 'admin'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            مدیر ربات (Admin)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Telegram Chat Pane */}
        <section className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col overflow-hidden">
          {/* Chat Header */}
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {config.botDisplayName}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono ltr-code inline-block">
                  @{config.workerName.replace(/-/g, '_')}_bot
                </span>{' '}
                · نقش فعلی:{' '}
                {isAdmin ? 'ادمین (نامحدود)' : activeUser.hasCustomKey ? 'BYOK نامحدود' : 'رایگان روزانه'}
              </div>
            </div>
            <button
              type="button"
              onClick={handleVoiceDemo}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Mic className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
              تست ویس Whisper
            </button>
          </div>

          {/* Quick Scenario Bar */}
          <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-950/50 flex items-center gap-2 overflow-x-auto">
            {QUICK_SCENARIOS.map((item) => {
              const isSlashCmd = item.label.startsWith('/');
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => sendCommand(item.command)}
                  className={`px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-orange-400 dark:hover:border-orange-500 hover:text-orange-700 dark:hover:text-orange-300 transition-colors whitespace-nowrap shrink-0 ${
                    isSlashCmd ? 'ltr-code font-mono' : ''
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Message Stream */}
          <div
            data-testid="chat-stream"
            className="h-[460px] overflow-y-auto p-4 space-y-4 bg-slate-50/60 dark:bg-slate-950/40"
          >
            {simState.messages.map((msg) => {
              const isUser = msg.sender === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-start' : 'items-end'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                      msg.deleted
                        ? 'border border-dashed border-amber-400/70 bg-amber-50/70 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 text-xs'
                        : isUser
                          ? 'bg-orange-600 text-white'
                          : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {msg.voiceNote && (
                      <div className="flex items-center gap-2 text-xs opacity-90 mb-1.5 pb-1.5 border-b border-white/20">
                        <Mic className="w-3.5 h-3.5" />
                        <span>پیام صوتی ({msg.voiceNote.durationSec} ثانیه)</span>
                      </div>
                    )}

                    <div className="whitespace-pre-line">{msg.text}</div>

                    {/* Flux Generated Image Card */}
                    {msg.generatedImage && (
                      <div className="mt-3 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-950 text-slate-100">
                        <div className="h-36 p-4 flex flex-col justify-between bg-gradient-to-br from-slate-900 via-orange-950/70 to-slate-900">
                          <div className="flex items-center justify-between text-[11px] text-orange-300 font-mono">
                            <span>@cf/black-forest-labs/flux-1-schnell</span>
                            <span>1024×1024</span>
                          </div>
                          <div>
                            <div className="text-xs font-semibold text-white">
                              {msg.generatedImage.caption}
                            </div>
                            <div className="text-[11px] font-mono ltr-code text-slate-300 mt-1 line-clamp-2">
                              {msg.generatedImage.englishPrompt}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Inline Keyboard */}
                    {msg.inlineKeyboard && msg.inlineKeyboard.length > 0 && (
                      <div className="mt-3 space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                        {msg.inlineKeyboard.map((row, rIdx) => (
                          <div key={rIdx} className="flex flex-wrap gap-1.5">
                            {row.map((btn, bIdx) => (
                              <button
                                key={bIdx}
                                type="button"
                                onClick={() => handleInlineButton(btn)}
                                className="flex-1 min-w-[120px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-orange-100 dark:hover:bg-orange-950/60 text-slate-800 dark:text-slate-100 px-3 py-2 text-xs font-medium transition-colors"
                              >
                                {btn.webAppId || btn.webAppUrl ? (
                                  <ExternalLink className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400 shrink-0" />
                                ) : null}
                                <span className="truncate">{btn.text}</span>
                              </button>
                            ))}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Tool Execution Trace */}
                    {msg.toolTrace && msg.toolTrace.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] font-mono ltr-code text-slate-500 dark:text-slate-400">
                        {msg.toolTrace.join(' → ')}
                      </div>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-400 mt-1 px-1 tabular-nums">
                    {msg.timestamp}
                  </span>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>

          {/* Message Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendCommand(input);
            }}
            className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2"
          >
            <label htmlFor="sim-input" className="sr-only">
              ارسال پیام یا دستور به ربات
            </label>
            <input
              id="sim-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="پیام بنویسید یا دستور بفرستید (مثلاً: یک بازی دوز بساز یا /status)..."
              className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500/40"
            />
            <button
              type="submit"
              aria-label="ارسال پیام"
              className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 text-white px-4 py-2.5 text-sm font-medium hover:bg-orange-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" />
              ارسال
            </button>
          </form>
        </section>

        {/* Live D1 State Inspector */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                وضعیت زنده دیتابیس D1
              </h2>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                ID: {activeUser.chatId}
              </span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500 dark:text-slate-400">حالت حساب</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {isAdmin ? 'ادمین (نامحدود)' : activeUser.hasCustomKey ? 'BYOK نامحدود' : 'رایگان روزانه'}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500 dark:text-slate-400">سهمیه پیام امروز</span>
                <span className="tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                  {isAdmin || activeUser.hasCustomKey
                    ? 'نامحدود'
                    : `${quotaUsed.toLocaleString('fa-IR')} از ${quotaLimit.toLocaleString('fa-IR')}`}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500 dark:text-slate-400">مدل فعال</span>
                <span className="font-mono text-[11px] ltr-code text-slate-900 dark:text-slate-100">
                  {isAdmin || activeUser.hasCustomKey
                    ? activeUser.selectedModel
                    : simState.adminSettings.defaultModel}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500 dark:text-slate-400">حافظه گفتگو</span>
                <span className="tabular-nums text-slate-900 dark:text-slate-100">
                  {simState.conversationMemoryCount.toLocaleString('fa-IR')} از{' '}
                  {config.memoryWindow.toLocaleString('fa-IR')} پیام
                </span>
              </div>
              <div className="py-1.5 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                    <KeyRound className="w-3.5 h-3.5" />
                    کلید رمزنگاری‌شده (AES-GCM)
                  </span>
                  <span className="font-mono text-[11px] ltr-code text-emerald-700 dark:text-emerald-400">
                    {activeUser.maskedKey ?? 'ثبت نشده'}
                  </span>
                </div>
                {activeUser.encryptedKeyPreview && (
                  <div className="font-mono text-[10px] ltr-code text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950 p-2 rounded border border-slate-200 dark:border-slate-800 truncate">
                    {activeUser.encryptedKeyPreview}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Saved Web Apps List */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                وب‌اپ‌های جدول apps ({userApps.length})
              </h3>
              <Sparkles className="w-4 h-4 text-slate-400" />
            </div>
            {userApps.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                هنوز وب‌اپی ساخته نشده است.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {userApps.map((app) => (
                  <li key={app.id} className="py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                        {app.title}
                      </div>
                      <div className="text-[11px] font-mono ltr-code text-slate-400">
                        /app/{app.id}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLaunchedApp(app)}
                      className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-orange-100 dark:hover:bg-orange-950/60 transition-colors whitespace-nowrap shrink-0"
                    >
                      اجرا
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Long-Term Memories */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                حافظه بلندمدت ({userMemories.length})
              </h3>
              <ShieldCheck className="w-4 h-4 text-slate-400" />
            </div>
            {userMemories.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                حافظه‌ای ثبت نشده است.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {userMemories.map((m) => (
                  <li key={m.id} className="py-2 flex items-start justify-between gap-2">
                    <span className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      #{m.id} · {m.content}
                    </span>
                    <button
                      type="button"
                      aria-label={`حذف حافظه شماره ${m.id}`}
                      onClick={() =>
                        onUpdateSim({
                          ...simState,
                          memories: simState.memories.filter((item) => item.id !== m.id),
                        })
                      }
                      className="text-slate-400 hover:text-red-600 dark:hover:text-red-400 p-1 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>

      {/* Live Embedded Telegram WebApp Preview Modal */}
      {launchedApp && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="webapp-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xl">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2
                  id="webapp-modal-title"
                  className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate"
                >
                  {launchedApp.title}
                </h2>
                <div className="text-[11px] font-mono ltr-code text-slate-500 dark:text-slate-400">
                  https://{config.workerName}.workers.dev/app/{launchedApp.id}
                </div>
              </div>
              <button
                type="button"
                aria-label="بستن پیش‌نمایش وب‌اپ"
                onClick={() => setLaunchedApp(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <iframe
              title={launchedApp.title}
              srcDoc={launchedApp.html}
              sandbox="allow-scripts"
              className="w-full h-[480px] border-0 bg-white"
            />
          </div>
        </div>
      )}
    </div>
  );
}
