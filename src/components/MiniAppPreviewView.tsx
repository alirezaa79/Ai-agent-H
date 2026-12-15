import { useMemo, useState } from 'react';
import {
  Check,
  ExternalLink,
  KeyRound,
  Lock,
  Moon,
  Search,
  Shield,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import {
  CURATED_MODELS,
  type BotProjectConfig,
  type SimulatedWebApp,
  type SimulatorState,
} from '../types/studio';
import {
  getActiveSimUser,
  getSimulatedStats,
  maskApiKey,
} from '../utils/botSimulator';
import { encryptDemoKeyInBrowser } from '../utils/deployHelpers';

interface MiniAppPreviewViewProps {
  config: BotProjectConfig;
  simState: SimulatorState;
  onUpdateSim: (next: SimulatorState) => void;
}

type PanelSubTab = 'overview' | 'models' | 'apps' | 'memories' | 'admin';

export default function MiniAppPreviewView({
  config,
  simState,
  onUpdateSim,
}: MiniAppPreviewViewProps) {
  const [tgTheme, setTgTheme] = useState<'light' | 'dark'>('light');
  const [subTab, setSubTab] = useState<PanelSubTab>('overview');
  const [keyInput, setKeyInput] = useState('');
  const [keyError, setKeyError] = useState('');
  const [keySavedNotice, setKeySavedNotice] = useState('');
  const [modelSearch, setModelSearch] = useState('');
  const [adminLimitDraft, setAdminLimitDraft] = useState(
    String(simState.adminSettings.freeDailyLimit)
  );
  const [adminModelDraft, setAdminModelDraft] = useState(
    simState.adminSettings.defaultModel
  );
  const [adminNotice, setAdminNotice] = useState('');
  const [launchedApp, setLaunchedApp] = useState<SimulatedWebApp | null>(null);

  const activeUser = getActiveSimUser(simState);
  const isAdmin = simState.role === 'admin';
  const isByok = activeUser.hasCustomKey;
  const stats = getSimulatedStats(simState);

  const filteredModels = useMemo(() => {
    const q = modelSearch.trim().toLowerCase();
    if (!q) return CURATED_MODELS;
    return CURATED_MODELS.filter(
      (m) =>
        m.id.toLowerCase().includes(q) ||
        m.name.toLowerCase().includes(q) ||
        m.provider.toLowerCase().includes(q)
    );
  }, [modelSearch]);

  const userApps = simState.apps.filter((a) => a.chatId === activeUser.chatId);
  const userMemories = simState.memories.filter((m) => m.chatId === activeUser.chatId);
  const allUsers = Object.values(simState.users);

  const activeModel =
    isByok || isAdmin
      ? activeUser.selectedModel || simState.adminSettings.defaultModel
      : simState.adminSettings.defaultModel;

  const quotaPct =
    isByok || isAdmin
      ? 100
      : Math.min(
          100,
          Math.round((activeUser.dailyCount / Math.max(1, simState.adminSettings.freeDailyLimit)) * 100)
        );

  const handleSaveKey = async () => {
    const trimmed = keyInput.trim();
    if (!trimmed.startsWith('sk-or-')) {
      setKeyError('فرمت کلید معتبر نیست. کلید OpenRouter باید با sk-or- شروع شود.');
      setKeySavedNotice('');
      return;
    }
    setKeyError('');
    const encrypted = await encryptDemoKeyInBrowser(trimmed);
    const updatedUser = {
      ...activeUser,
      hasCustomKey: true,
      maskedKey: maskApiKey(trimmed),
      encryptedKeyPreview: encrypted,
    };
    onUpdateSim({
      ...simState,
      users: { ...simState.users, [activeUser.chatId]: updatedUser },
    });
    setKeyInput('');
    setKeySavedNotice('کلید با AES-GCM رمزنگاری و ذخیره شد.');
    setTimeout(() => setKeySavedNotice(''), 2500);
  };

  const handleDeleteKey = () => {
    const updatedUser = {
      ...activeUser,
      hasCustomKey: false,
      maskedKey: null,
      encryptedKeyPreview: null,
      selectedModel: simState.adminSettings.defaultModel,
    };
    onUpdateSim({
      ...simState,
      users: { ...simState.users, [activeUser.chatId]: updatedUser },
    });
    setKeySavedNotice('کلید حذف شد و حساب به حالت رایگان برگشت.');
    setTimeout(() => setKeySavedNotice(''), 2500);
  };

  const handleSelectModel = (modelId: string) => {
    if (!isByok && !isAdmin) return;
    onUpdateSim({
      ...simState,
      users: {
        ...simState.users,
        [activeUser.chatId]: { ...activeUser, selectedModel: modelId },
      },
    });
  };

  const handleApplyAdminSettings = () => {
    const parsedLimit = Math.max(1, Math.min(500, Number(adminLimitDraft) || 15));
    const trimmedModel = adminModelDraft.trim() || config.defaultModel;
    onUpdateSim({
      ...simState,
      adminSettings: {
        ...simState.adminSettings,
        freeDailyLimit: parsedLimit,
        defaultModel: trimmedModel,
      },
    });
    setAdminNotice('تنظیمات سراسری در جدول settings ذخیره شد (بدون نیاز به ری‌دیپلوی).');
    setTimeout(() => setAdminNotice(''), 2500);
  };

  const toggleBanUser = (chatId: number) => {
    const target = simState.users[chatId];
    if (!target) return;
    onUpdateSim({
      ...simState,
      users: {
        ...simState.users,
        [chatId]: { ...target, isBanned: !target.isBanned },
      },
    });
  };

  const tgSurface =
    tgTheme === 'dark'
      ? 'bg-slate-900 text-slate-100 border-slate-800'
      : 'bg-white text-slate-900 border-slate-200';
  const tgCard =
    tgTheme === 'dark'
      ? 'bg-slate-950/70 border-slate-800'
      : 'bg-slate-50 border-slate-200';
  const tgMuted = tgTheme === 'dark' ? 'text-slate-400' : 'text-slate-500';
  const tgInput =
    tgTheme === 'dark'
      ? 'bg-slate-900 border-slate-700 text-slate-100'
      : 'bg-white border-slate-300 text-slate-900';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
            پیش‌نمایش زنده مینی‌اپ داخلی تلگرام (GET /panel)
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            این پیش‌نمایش مستقیماً با وضعیت شبیه‌ساز همگام است؛ تنظیمات کلید، مدل و سقف روزانه ادمین بلافاصله روی ربات اثر می‌گذارد.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Role Switch */}
          <div className="inline-flex items-center p-1 rounded-lg bg-slate-200/80 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => {
                onUpdateSim({ ...simState, role: 'user' });
                if (subTab === 'admin') setSubTab('overview');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                !isAdmin
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              نمای کاربر
            </button>
            <button
              type="button"
              onClick={() => onUpdateSim({ ...simState, role: 'admin' })}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                isAdmin
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              نمای ادمین
            </button>
          </div>

          {/* Telegram Theme Params Switch */}
          <button
            type="button"
            onClick={() => setTgTheme((t) => (t === 'light' ? 'dark' : 'light'))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
          >
            {tgTheme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            تم تلگرام: {tgTheme === 'dark' ? 'تیره' : 'روشن'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Live Mini App Frame */}
        <section className="xl:col-span-7">
          <div className={`rounded-2xl border overflow-hidden shadow-sm transition-colors ${tgSurface}`}>
            {/* Telegram WebApp Top Bar */}
            <div
              className={`px-5 py-3.5 border-b flex items-center justify-between ${
                tgTheme === 'dark' ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50/70'
              }`}
            >
              <div>
                <div className="text-sm font-bold">{config.botDisplayName}</div>
                <div className={`text-xs ${tgMuted}`}>
                  {isAdmin ? 'حساب مدیر (Admin)' : isByok ? 'حساب BYOK نامحدود' : 'حساب رایگان'} ·{' '}
                  <span className="font-mono ltr-code">{activeModel}</span>
                </div>
              </div>
              <span className="text-[11px] font-mono ltr-code text-emerald-600 dark:text-emerald-400">
                HMAC-SHA256 Verified
              </span>
            </div>

            {/* Panel Tabs */}
            <div
              role="tablist"
              aria-label="بخش‌های مینی‌اپ"
              className={`px-4 py-2.5 border-b flex items-center gap-1.5 overflow-x-auto ${
                tgTheme === 'dark' ? 'border-slate-800' : 'border-slate-200'
              }`}
            >
              {(
                [
                  { id: 'overview', label: 'وضعیت و کلید' },
                  { id: 'models', label: 'مدل‌ها' },
                  { id: 'apps', label: `وب‌اپ‌ها (${userApps.length})` },
                  { id: 'memories', label: `حافظه (${userMemories.length})` },
                  ...(isAdmin ? [{ id: 'admin' as const, label: 'پنل مدیریت' }] : []),
                ] as Array<{ id: PanelSubTab; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={subTab === tab.id}
                  onClick={() => setSubTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    subTab === tab.id
                      ? 'bg-orange-600 text-white'
                      : `${tgMuted} hover:bg-slate-200/50 dark:hover:bg-slate-800`
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Active Panel Content */}
            <div className="p-5 space-y-5 min-h-[420px]">
              {subTab === 'overview' && (
                <div className="space-y-5">
                  <div className={`rounded-xl border p-4 space-y-3 ${tgCard}`}>
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-semibold">سهمیه روزانه پیام</h2>
                      <span className="text-xs font-mono tabular-nums">
                        {isByok || isAdmin
                          ? 'نامحدود'
                          : `${activeUser.dailyCount} از ${simState.adminSettings.freeDailyLimit}`}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-orange-600 transition-all duration-200"
                        style={{ width: `${quotaPct}%` }}
                      />
                    </div>
                    <p className={`text-xs ${tgMuted}`}>
                      {isByok || isAdmin
                        ? 'دسترسی نامحدود و انتخاب تمام مدل‌های OpenRouter برای شما فعال است.'
                        : 'سهمیه رایگان هر شب ساعت ۰۰:۰۰ به وقت UTC به‌صورت خودکار ریست می‌شود.'}
                    </p>
                  </div>

                  <div className={`rounded-xl border p-4 space-y-3 ${tgCard}`}>
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-sm font-semibold inline-flex items-center gap-1.5">
                        <KeyRound className="w-4 h-4 text-orange-600" />
                        خزانه امن کلید OpenRouter (BYOK)
                      </h2>
                      <span className="text-xs font-mono ltr-code text-emerald-600 dark:text-emerald-400">
                        {activeUser.maskedKey ?? 'ثبت نشده'}
                      </span>
                    </div>
                    <p className={`text-xs leading-relaxed ${tgMuted}`}>
                      کلید خام هرگز به مرورگر برگردانده نمی‌شود؛ تنها وضعیت ماسک‌شده نمایش داده شده و مقدار اصلی با AES-GCM در D1 نگهداری می‌شود.
                    </p>
                    <div>
                      <label htmlFor="miniapp-key-input" className="sr-only">
                        کلید OpenRouter
                      </label>
                      <input
                        id="miniapp-key-input"
                        type="password"
                        value={keyInput}
                        onChange={(e) => setKeyInput(e.target.value)}
                        placeholder="sk-or-v1-..."
                        className={`w-full ltr-code font-mono rounded-lg border px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500/40 ${tgInput}`}
                      />
                    </div>
                    {keyError && (
                      <p className="text-xs text-red-600 dark:text-red-400">{keyError}</p>
                    )}
                    {keySavedNotice && (
                      <p className="text-xs text-emerald-600 dark:text-emerald-400">{keySavedNotice}</p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void handleSaveKey()}
                        className="rounded-lg bg-orange-600 text-white px-4 py-2 text-xs font-medium hover:bg-orange-700 transition-colors"
                      >
                        ذخیره رمزنگاری‌شده
                      </button>
                      {activeUser.hasCustomKey && (
                        <button
                          type="button"
                          onClick={handleDeleteKey}
                          className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium hover:bg-slate-200/40 dark:hover:bg-slate-800 transition-colors"
                        >
                          حذف کلید و بازگشت به رایگان
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {subTab === 'models' && (
                <div className="space-y-4">
                  {!isByok && !isAdmin && (
                    <div className="rounded-lg border border-amber-300/70 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
                      <Lock className="w-4 h-4 shrink-0" />
                      <span>
                        برای انتخاب مدل‌های دلخواه OpenRouter، ابتدا کلید خود را در تب «وضعیت و کلید» ثبت کنید.
                      </span>
                    </div>
                  )}

                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={modelSearch}
                      onChange={(e) => setModelSearch(e.target.value)}
                      placeholder="جستجوی مدل (مثلاً gemini، claude، deepseek)..."
                      aria-label="جستجوی مدل OpenRouter"
                      className={`w-full rounded-lg border pr-9 pl-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500/40 ${tgInput}`}
                    />
                  </div>

                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {filteredModels.map((m) => {
                      const selected = activeModel === m.id;
                      return (
                        <div key={m.id} className="py-3 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold">{m.name}</div>
                            <div className={`text-[11px] font-mono ltr-code ${tgMuted}`}>
                              {m.id} · {m.contextLength}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={!isByok && !isAdmin}
                            onClick={() => handleSelectModel(m.id)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                              selected
                                ? 'bg-emerald-600 text-white'
                                : !isByok && !isAdmin
                                  ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                                  : 'border border-slate-300 dark:border-slate-700 hover:border-orange-500'
                            }`}
                          >
                            {selected ? (
                              <span className="inline-flex items-center gap-1">
                                <Check className="w-3.5 h-3.5" /> فعال
                              </span>
                            ) : (
                              'انتخاب'
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {subTab === 'apps' && (
                <div className="space-y-3">
                  {userApps.length === 0 ? (
                    <p className={`text-xs py-8 text-center ${tgMuted}`}>
                      هنوز وب‌اپی ساخته نشده است. در تب شبیه‌ساز از ربات بخواهید یک بازی یا ابزار بسازد.
                    </p>
                  ) : (
                    userApps.map((app) => (
                      <div
                        key={app.id}
                        className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 ${tgCard}`}
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">{app.title}</div>
                          <div className={`text-xs font-mono ltr-code ${tgMuted}`}>
                            /app/{app.id} · {app.createdAt}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setLaunchedApp(app)}
                            className="inline-flex items-center gap-1 rounded-lg bg-orange-600 text-white px-3 py-1.5 text-xs font-medium hover:bg-orange-700"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            اجرا
                          </button>
                          <button
                            type="button"
                            aria-label={`حذف وب‌اپ ${app.title}`}
                            onClick={() =>
                              onUpdateSim({
                                ...simState,
                                apps: simState.apps.filter((a) => a.id !== app.id),
                              })
                            }
                            className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-500 hover:text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {subTab === 'memories' && (
                <div className="space-y-3">
                  {userMemories.length === 0 ? (
                    <p className={`text-xs py-8 text-center ${tgMuted}`}>
                      حافظه بلندمدت خالی است.
                    </p>
                  ) : (
                    userMemories.map((mem) => (
                      <div
                        key={mem.id}
                        className={`rounded-xl border p-3.5 flex items-start justify-between gap-3 ${tgCard}`}
                      >
                        <div>
                          <div className="text-xs font-medium leading-relaxed">{mem.content}</div>
                          <div className={`text-[11px] mt-1 ${tgMuted}`}>
                            شناسه #{mem.id} · {mem.createdAt}
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label={`حذف حافظه ${mem.id}`}
                          onClick={() =>
                            onUpdateSim({
                              ...simState,
                              memories: simState.memories.filter((m) => m.id !== mem.id),
                            })
                          }
                          className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-500 hover:text-red-600 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              )}

              {subTab === 'admin' && isAdmin && (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      { label: 'کل کاربران', value: stats.totalUsers },
                      { label: 'فعال امروز', value: stats.activeToday },
                      { label: 'کاربران BYOK', value: stats.byokUsers },
                      { label: 'وب‌اپ‌ها', value: stats.totalApps },
                    ].map((metric) => (
                      <div key={metric.label} className={`rounded-lg border p-3 ${tgCard}`}>
                        <div className={`text-[11px] ${tgMuted}`}>{metric.label}</div>
                        <div className="text-lg font-bold tabular-nums mt-0.5">{metric.value}</div>
                      </div>
                    ))}
                  </div>

                  <div className={`rounded-xl border p-4 space-y-3 ${tgCard}`}>
                    <h3 className="text-sm font-semibold inline-flex items-center gap-1.5">
                      <Shield className="w-4 h-4 text-orange-600" />
                      تنظیمات پویا بدون ری‌دیپلوی (جدول settings در D1)
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="admin-limit-input" className={`block text-xs mb-1 ${tgMuted}`}>
                          سقف پیام روزانه رایگان
                        </label>
                        <input
                          id="admin-limit-input"
                          type="number"
                          min={1}
                          max={500}
                          value={adminLimitDraft}
                          onChange={(e) => setAdminLimitDraft(e.target.value)}
                          className={`w-full font-mono tabular-nums rounded-lg border px-3 py-2 text-xs ${tgInput}`}
                        />
                      </div>
                      <div>
                        <label htmlFor="admin-model-input" className={`block text-xs mb-1 ${tgMuted}`}>
                          مدل پیش‌فرض رایگان
                        </label>
                        <input
                          id="admin-model-input"
                          type="text"
                          value={adminModelDraft}
                          onChange={(e) => setAdminModelDraft(e.target.value)}
                          className={`w-full ltr-code font-mono rounded-lg border px-3 py-2 text-xs ${tgInput}`}
                        />
                      </div>
                    </div>
                    {adminNotice && (
                      <p className="text-xs text-emerald-600 dark:text-emerald-400">{adminNotice}</p>
                    )}
                    <button
                      type="button"
                      onClick={handleApplyAdminSettings}
                      className="rounded-lg bg-orange-600 text-white px-4 py-2 text-xs font-medium hover:bg-orange-700 transition-colors"
                    >
                      ذخیره در D1
                    </button>
                  </div>

                  <div className={`rounded-xl border p-4 space-y-2 ${tgCard}`}>
                    <h3 className="text-sm font-semibold">مدیریت کاربران (Ban / Unban)</h3>
                    <div className="divide-y divide-slate-200 dark:divide-slate-800">
                      {allUsers.map((u) => (
                        <div key={u.chatId} className="py-2.5 flex items-center justify-between gap-3">
                          <div>
                            <div className="text-xs font-semibold flex items-center gap-1.5">
                              <span>{u.fullName}</span>
                              <span className={`font-mono ltr-code font-normal ${tgMuted}`}>
                                @{u.username}
                              </span>
                            </div>
                            <div className={`text-[11px] mt-0.5 flex items-center gap-1.5 ${tgMuted}`}>
                              <span className="font-mono ltr-code tabular-nums">
                                ID: {u.chatId}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{u.isBanned ? 'مسدود' : 'فعال'}</span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleBanUser(u.chatId)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                              u.isBanned
                                ? 'border border-emerald-600 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30'
                                : 'border border-red-600 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30'
                            }`}
                          >
                            {u.isBanned ? 'رفع مسدودیت' : 'مسدود کردن'}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Architecture & Security Notes for Phase 5 */}
        <aside className="xl:col-span-5 space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              معماری امنیتی احراز هویت مینی‌اپ (initData)
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              در فایل <code className="font-mono ltr-code">src/crypto.ts</code>، هدر{' '}
              <code className="font-mono ltr-code">X-Telegram-Init-Data</code> با استفاده از کلید مشتق‌شده
              از <code className="font-mono ltr-code">HMAC-SHA256("WebAppData", BOT_TOKEN)</code> و
              مقایسه زمان‌ثابت (Constant-Time) اعتبارسنجی می‌شود و تاریخ{' '}
              <code className="font-mono ltr-code">auth_date</code> حداکثر تا ۲۴ ساعت معتبر است.
            </p>
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">مسیر صفحه مینی‌اپ</span>
                <span className="font-mono ltr-code text-slate-900 dark:text-slate-100">GET /panel</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">پروفایل و آمار ادمین</span>
                <span className="font-mono ltr-code text-slate-900 dark:text-slate-100">GET /api/me</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">لیست کش‌شده مدل‌ها</span>
                <span className="font-mono ltr-code text-slate-900 dark:text-slate-100">GET /api/models</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">تغییر تنظیمات امن</span>
                <span className="font-mono ltr-code text-slate-900 dark:text-slate-100">POST /api/settings</span>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Live WebApp Runner Modal */}
      {launchedApp && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="miniapp-runner-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xl">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <h2 id="miniapp-runner-title" className="text-sm font-semibold truncate">
                {launchedApp.title}
              </h2>
              <button
                type="button"
                aria-label="بستن پیش‌نمایش"
                onClick={() => setLaunchedApp(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <iframe
              title={launchedApp.title}
              srcDoc={launchedApp.html}
              sandbox="allow-scripts"
              className="w-full h-[460px] border-0 bg-white"
            />
          </div>
        </div>
      )}
    </div>
  );
}
