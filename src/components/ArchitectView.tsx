import { ArrowLeft, Check, RotateCcw } from 'lucide-react';
import {
  CURATED_MODELS,
  DEFAULT_PROJECT_CONFIG,
  type BotProjectConfig,
  type PhaseFlags,
  type StudioTab,
} from '../types/studio';

interface ArchitectViewProps {
  config: BotProjectConfig;
  fileCount: number;
  totalLines: number;
  onChange: (next: BotProjectConfig) => void;
  onNavigate: (tab: StudioTab) => void;
}

interface ModuleDescriptor {
  key: keyof Omit<PhaseFlags, 'phase1Core'>;
  phase: string;
  title: string;
  description: string;
  details: string;
  isUpgrade?: boolean;
}

const PHASE_MODULES: ModuleDescriptor[] = [
  {
    key: 'phase2WebApps',
    phase: 'فاز ۲',
    title: 'سازنده وب‌اپ و بازی تعاملی (NovaAgent-style)',
    description: 'ابزار create_web_app کد HTML/CSS/JS کامل را در D1 ذخیره کرده و در مسیر /app/:id سرو می‌کند.',
    details: 'جدول apps · دکمه native web_app تلگرام · دستور /myapps',
  },
  {
    key: 'phase3Multimodal',
    phase: 'فاز ۳',
    title: 'چندرسانه‌ای رایگان با Cloudflare Workers AI',
    description: 'تبدیل ویس فارسی/انگلیسی با Whisper، درک تصویر Vision و تولید تصویر رایگان با Flux-1-Schnell.',
    details: 'اتصال AI binding · سهمیه روزانه تصویر در D1 · ارسال multipart',
  },
  {
    key: 'phase4MemoryWeb',
    phase: 'فاز ۴',
    title: 'حافظه بلندمدت + مطالعه صفحات وب (SSRF-Safe)',
    description: 'ذخیره هوشمند ترجیحات کاربر در جدول memories (ماندگار بعد از /clear) و ابزار fetch_webpage امن.',
    details: 'جدول memories · /memories و /forgetall · مسدودسازی IP محلی',
  },
  {
    key: 'phase5MiniApp',
    phase: 'فاز ۵',
    title: 'مینی‌اپ داخلی تلگرام (/panel) + پنل مدیریت',
    description: 'احراز هویت HMAC-SHA256، مدیریت امن کلید BYOK، انتخاب مدل زنده و تنظیمات ادمین بدون ری‌دیپلوی.',
    details: 'جدول settings · API احراز هویت‌شده · مسدودسازی کاربر',
  },
];

const UPGRADE_MODULES: ModuleDescriptor[] = [
  {
    key: 'enableTavilySearch',
    phase: 'ارتقای جستجو',
    title: 'جستجوی زنده وب با Tavily API (اختیاری)',
    description: 'در صورت تعریف TAVILY_API_KEY در کلادفلر، ابزار web_search به‌صورت خودکار فعال می‌شود.',
    details: 'حذف ایمن بدون خطا در نبود کلید',
    isUpgrade: true,
  },
  {
    key: 'enablePersonas',
    phase: 'ارتقای ایجنت',
    title: 'پرسوناهای قابل تغییر (/persona)',
    description: 'کاربر می‌تواند سبک پاسخ‌گویی ربات (دستیار، برنامه‌نویس، معلم، طراح بازی) را در D1 ذخیره کند.',
    details: 'پرامپت سیستمی پویا برای هر کاربر',
    isUpgrade: true,
  },
  {
    key: 'enableRateLimiter',
    phase: 'ارتقای امنیت',
    title: 'محدودیت نرخ ضد اسپم (Cooldown Guard)',
    description: 'جلوگیری از ارسال پیام‌های رگباری و هدر رفتن سهمیه رایگان با کنترل فاصله زمانی در D1.',
    details: 'معافیت خودکار برای ادمین',
    isUpgrade: true,
  },
  {
    key: 'enableGithubActions',
    phase: 'ارتقای DevOps',
    title: 'استقرار خودکار GitHub Actions',
    description: 'تولید فایل .github/workflows/deploy.yml برای تایپ‌چک و دیپلوی خودکار با هر Push به main.',
    details: 'پشتیبانی کامل از wrangler-action@v3',
    isUpgrade: true,
  },
];

export default function ArchitectView({
  config,
  fileCount,
  totalLines,
  onChange,
  onNavigate,
}: ArchitectViewProps) {
  const toggleFlag = (key: keyof Omit<PhaseFlags, 'phase1Core'>) => {
    onChange({
      ...config,
      phases: {
        ...config.phases,
        [key]: !config.phases[key],
      },
    });
  };

  const activePhasesCount =
    1 +
    Number(config.phases.phase2WebApps) +
    Number(config.phases.phase3Multimodal) +
    Number(config.phases.phase4MemoryWeb) +
    Number(config.phases.phase5MiniApp);

  return (
    <div className="space-y-8">
      {/* Summary Strip */}
      <section className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between border-b border-slate-200 dark:border-slate-800 pb-6">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-medium text-orange-600 dark:text-orange-400">
            معماری یکپارچه بدون وابستگی اجرایی · Cloudflare Workers + D1 + OpenRouter
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 text-balance">
            طراحی و سفارشی‌سازی ربات ایجنت تلگرام
          </h1>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            هر فاز یا ارتقای دلخواه را فعال کنید تا کل کدهای تایپ‌اسکریپت، اسکیما دیتابیس D1 و پیکربندی
            Wrangler به‌صورت آنی و آماده استقرار تولید شوند.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 shrink-0">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">فازهای فعال</div>
            <div className="text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {activePhasesCount.toLocaleString('fa-IR')} از ۵
            </div>
          </div>
          <div className="h-8 w-px bg-slate-200 dark:bg-slate-800" aria-hidden="true" />
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">فایل‌های تولیدشده</div>
            <div className="text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {fileCount.toLocaleString('fa-IR')} فایل
            </div>
          </div>
          <div className="h-8 w-px bg-slate-200 dark:bg-slate-800" aria-hidden="true" />
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">خطوط کد آماده</div>
            <div className="text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {totalLines.toLocaleString('fa-IR')}
            </div>
          </div>
        </div>
      </section>

      {/* Request Pipeline Visual */}
      <section aria-labelledby="pipeline-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 id="pipeline-heading" className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            جریان پردازش بدون وقفه (Zero-Timeout Pipeline)
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            پاسخ آنی 200 OK · پردازش پس‌زمینه با ctx.waitUntil
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          {[
            {
              step: '۰۱',
              title: 'وب‌هوک تلگرام',
              sub: 'بررسی Constant-Time هدر BOT_SECRET',
            },
            {
              step: '۰۲',
              title: 'پاسخ آنی 200 OK',
              sub: 'اجرای اصلی داخل ctx.waitUntil بدون Timeout',
            },
            {
              step: '۰۳',
              title: 'دیتابیس D1 و امنیت',
              sub: 'سهمیه روزانه UTC · رمزگشایی AES-GCM کلید',
            },
            {
              step: '۰۴',
              title: 'هوش مصنوعی و ابزارها',
              sub: 'OpenRouter Tool Loop + Workers AI',
            },
            {
              step: '۰۵',
              title: 'پاسخ فارسی یا مینی‌اپ',
              sub: 'تقسیم خودکار بالای ۴۰۰۰ کاراکتر · /app/:id',
            },
          ].map((node) => (
            <div
              key={node.step}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-2"
            >
              <div className="text-xs font-mono font-semibold text-orange-600 dark:text-orange-400 tabular-nums">
                {node.step}
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {node.title}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  {node.sub}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Main 2-column config + module matrix */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Core Configuration Form */}
        <section
          aria-labelledby="config-heading"
          className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 id="config-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
                پارامترهای اصلی Worker و D1
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                تغییرات مستقیماً در wrangler.jsonc و فایل‌های سورس اعمال می‌شوند.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onChange(DEFAULT_PROJECT_CONFIG)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              بازنشانی
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label
                htmlFor="bot-display-name"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                نام نمایشی ربات (فارسی)
              </label>
              <input
                id="bot-display-name"
                type="text"
                value={config.botDisplayName}
                onChange={(e) => onChange({ ...config, botDisplayName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500/40 focus:border-orange-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="worker-name"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  نام Worker کلادفلر
                </label>
                <input
                  id="worker-name"
                  type="text"
                  value={config.workerName}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      workerName: e.target.value.replace(/[^a-zA-Z0-9-_]/g, '').toLowerCase(),
                    })
                  }
                  className="w-full ltr-code font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500/40 focus:border-orange-500"
                />
              </div>

              <div>
                <label
                  htmlFor="d1-name"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  نام دیتابیس D1
                </label>
                <input
                  id="d1-name"
                  type="text"
                  value={config.d1DatabaseName}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      d1DatabaseName: e.target.value.replace(/[^a-zA-Z0-9-_]/g, '').toLowerCase(),
                    })
                  }
                  className="w-full ltr-code font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500/40 focus:border-orange-500"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="default-model"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                مدل پیش‌فرض رایگان (DEFAULT_MODEL)
              </label>
              <select
                id="default-model"
                value={config.defaultModel}
                onChange={(e) => onChange({ ...config, defaultModel: e.target.value })}
                className="w-full ltr-code font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500/40 focus:border-orange-500"
              >
                {CURATED_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.id} — {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="free-daily-limit"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  سهمیه پیام رایگان
                </label>
                <input
                  id="free-daily-limit"
                  type="number"
                  min={1}
                  max={500}
                  value={config.freeDailyLimit}
                  onChange={(e) =>
                    onChange({ ...config, freeDailyLimit: Math.max(1, Number(e.target.value) || 1) })
                  }
                  className="w-full font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500/40 focus:border-orange-500"
                />
              </div>

              <div>
                <label
                  htmlFor="free-image-limit"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  سقف تصویر Flux
                </label>
                <input
                  id="free-image-limit"
                  type="number"
                  min={1}
                  max={50}
                  value={config.freeDailyImageLimit}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      freeDailyImageLimit: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                  className="w-full font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500/40 focus:border-orange-500"
                />
              </div>

              <div>
                <label
                  htmlFor="memory-window"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  حافظه گفتگو (پیام)
                </label>
                <input
                  id="memory-window"
                  type="number"
                  min={4}
                  max={30}
                  value={config.memoryWindow}
                  onChange={(e) =>
                    onChange({ ...config, memoryWindow: Math.max(4, Number(e.target.value) || 12) })
                  }
                  className="w-full font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500/40 focus:border-orange-500"
                />
              </div>
            </div>

            {config.phases.enablePersonas && (
              <div>
                <label
                  htmlFor="default-persona"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  پرسونای پیش‌فرض ایجنت
                </label>
                <select
                  id="default-persona"
                  value={config.defaultPersona}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      defaultPersona: e.target.value as BotProjectConfig['defaultPersona'],
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500/40 focus:border-orange-500"
                >
                  <option value="assistant">دستیار هوشمند عمومی</option>
                  <option value="developer">برنامه‌نویس ارشد و معمار</option>
                  <option value="tutor">معلم صبور و آموزشی</option>
                  <option value="creator">طراح خلاق و بازی‌ساز</option>
                </select>
              </div>
            )}
          </div>

          <div className="pt-2 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('code')}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 px-4 py-2 text-sm font-medium hover:bg-slate-800 dark:hover:bg-white transition-colors whitespace-nowrap shrink-0"
            >
              مشاهده کد کامل ({fileCount} فایل)
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('simulator')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 px-4 py-2 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              آزمایش در شبیه‌ساز تلگرام
            </button>
          </div>
        </section>

        {/* Modular Phases + Creative Upgrades */}
        <section aria-labelledby="phases-heading" className="xl:col-span-7 space-y-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-200 dark:divide-slate-800">
            <div className="p-5 flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  فاز ۱ · هسته اجباری
                </div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  هسته ربات + سیستم فریمیوم/BYOK + رمزنگاری AES-GCM + حافظه گفتگو
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  احراز هویت وب‌هوک، حذف آنی پیام /setkey، سهمیه روزانه بر اساس UTC، دستورات کامل فارسی و حلقه Tool Calling.
                </p>
              </div>
              <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0 pt-1">
                همیشه فعال
              </span>
            </div>

            {PHASE_MODULES.map((mod) => {
              const checked = config.phases[mod.key];
              return (
                <div key={mod.key} className="p-5 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {mod.phase} · {mod.details}
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {mod.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {mod.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    aria-label={`تغییر وضعیت ${mod.title}`}
                    onClick={() => toggleFlag(mod.key)}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                      checked ? 'bg-orange-600' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                        checked ? '-translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Creative Engineering Upgrades */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                ارتقاهای مهندسی پیشنهادی (فراتر از نقشه راه پایه)
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                اختیاری و ماژولار
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {UPGRADE_MODULES.map((up) => {
                const active = config.phases[up.key];
                return (
                  <button
                    key={up.key}
                    type="button"
                    onClick={() => toggleFlag(up.key)}
                    aria-pressed={active}
                    className={`text-right rounded-xl border p-4 transition-colors ${
                      active
                        ? 'border-orange-500/60 bg-orange-50/40 dark:bg-orange-950/20'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-xs text-slate-500 dark:text-slate-400">{up.phase}</span>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-medium ${
                          active
                            ? 'text-orange-700 dark:text-orange-400'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {active && <Check className="w-3.5 h-3.5" />}
                        {active ? 'فعال' : 'غیرفعال'}
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {up.title}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                      {up.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
