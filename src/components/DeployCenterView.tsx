import { useEffect, useState } from 'react';
import { Check, Copy, KeyRound, RefreshCw, Terminal } from 'lucide-react';
import type { BotProjectConfig } from '../types/studio';
import { buildWebhookUrls, generateSecureSecret } from '../utils/deployHelpers';

interface DeployCenterViewProps {
  config: BotProjectConfig;
}

const CHECKLIST_STORAGE_KEY = 'cf_tg_agent_deploy_checklist_v1';

const DEPLOY_STEPS = [
  {
    id: 'botfather',
    title: 'ساخت ربات در BotFather و دریافت BOT_TOKEN',
    detail: 'در تلگرام به @BotFather پیام /newbot بدهید و توکن دریافتی را یادداشت کنید.',
  },
  {
    id: 'github',
    title: 'آپلود فایل‌های ZIP روی یک مخزن GitHub',
    detail: 'فایل ZIP دانلودشده از همین استودیو را در ریپوزیتوری خود Commit و Push کنید.',
  },
  {
    id: 'd1',
    title: 'ساخت دیتابیس Cloudflare D1 و اجرای schema.sql',
    detail: 'شناسه database_id خروجی را داخل wrangler.jsonc قرار دهید و اسکیما را اعمال کنید.',
  },
  {
    id: 'secrets',
    title: 'تنظیم کلیدهای محرمانه (Secrets) در کلادفلر',
    detail: 'مقادیر BOT_TOKEN، BOT_SECRET، ENCRYPTION_SECRET، DEFAULT_OPENROUTER_KEY و ADMIN_ID را اضافه کنید.',
  },
  {
    id: 'deploy',
    title: 'استقرار Worker روی کلادفلر',
    detail: 'از طریق اتصال GitHub در Cloudflare Workers Builds یا دستور npx wrangler deploy.',
  },
  {
    id: 'webhook',
    title: 'باز کردن لینک setWebhook در مرورگر (فقط یک‌بار)',
    detail: 'پس از مشاهده {"ok":true}، ربات آماده پاسخ‌گویی به /start در تلگرام است.',
  },
];

export default function DeployCenterView({ config }: DeployCenterViewProps) {
  const [botSecret, setBotSecret] = useState(() => generateSecureSecret(28));
  const [encryptionSecret, setEncryptionSecret] = useState(() => generateSecureSecret(32));
  const [workerUrl, setWorkerUrl] = useState(
    `https://${config.workerName}.your-subdomain.workers.dev`
  );
  const [botToken, setBotToken] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [completedSteps, setCompletedSteps] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(CHECKLIST_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(completedSteps));
    } catch {
      // ignore storage errors
    }
  }, [completedSteps]);

  const webhookUrls = buildWebhookUrls({ botToken, workerUrl, botSecret });

  const copyText = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // clipboard fallback ignored
    }
  };

  const wranglerCommands = [
    `npx wrangler d1 create ${config.d1DatabaseName}`,
    `npx wrangler d1 execute ${config.d1DatabaseName} --remote --file=./schema.sql`,
    'npx wrangler secret put BOT_TOKEN',
    'npx wrangler secret put BOT_SECRET',
    'npx wrangler secret put DEFAULT_OPENROUTER_KEY',
    'npx wrangler secret put ENCRYPTION_SECRET',
    'npx wrangler secret put ADMIN_ID',
    ...(config.phases.phase4MemoryWeb && config.phases.enableTavilySearch
      ? ['npx wrangler secret put TAVILY_API_KEY']
      : []),
    'npx wrangler deploy',
  ].join('\n');

  const doneCount = Object.values(completedSteps).filter(Boolean).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
            مرکز استقرار کلادفلر و تنظیم وب‌هوک
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            کلیدهای رمزنگاری استاندارد تولید کنید، لینک دقیق وب‌هوک را بسازید و مراحل استقرار را قدم‌به‌قدم تیک بزنید. تمام محاسبات کاملاً داخل مرورگر انجام می‌شود.
          </p>
        </div>
        <div className="text-xs font-medium text-slate-600 dark:text-slate-400 tabular-nums shrink-0">
          پیشرفت استقرار: {doneCount} از {DEPLOY_STEPS.length} مرحله
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Left Column: Secret Generator + Webhook Builder */}
        <div className="xl:col-span-7 space-y-6">
          {/* Cryptographic Secret Generator */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-orange-600" />
                  تولیدکننده کلیدهای امنیتی (Web Crypto)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  تولیدشده با crypto.getRandomValues برای Settings → Variables and Secrets در کلادفلر.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setBotSecret(generateSecureSecret(28));
                  setEncryptionSecret(generateSecureSecret(32));
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                تولید مجدد
              </button>
            </div>

            <div className="space-y-3">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    ENCRYPTION_SECRET (۳۲ کاراکتر برای رمزنگاری کلید کاربران در D1)
                  </div>
                  <div
                    data-testid="generated-encryption-secret"
                    className="font-mono text-xs ltr-code text-slate-900 dark:text-slate-100 mt-1 break-all"
                  >
                    {encryptionSecret}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void copyText('enc', encryptionSecret)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium shrink-0"
                >
                  {copiedId === 'enc' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedId === 'enc' ? 'کپی شد' : 'کپی'}
                </button>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    BOT_SECRET (توکن امنیتی هدر وب‌هوک تلگرام)
                  </div>
                  <div
                    data-testid="generated-bot-secret"
                    className="font-mono text-xs ltr-code text-slate-900 dark:text-slate-100 mt-1 break-all"
                  >
                    {botSecret}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void copyText('botsec', botSecret)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium shrink-0"
                >
                  {copiedId === 'botsec' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedId === 'botsec' ? 'کپی شد' : 'کپی'}
                </button>
              </div>
            </div>
          </section>

          {/* Interactive Webhook URL Builder */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                سازنده لینک ثبت وب‌هوک تلگرام (محلی در مرورگر)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                هیچ توکنی به سرور ارسال نمی‌شود؛ فقط برای ساخت دقیق آدرس مرورگر شما استفاده می‌شود.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="deploy-worker-url" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  آدرس Worker کلادفلر
                </label>
                <input
                  id="deploy-worker-url"
                  type="url"
                  value={workerUrl}
                  onChange={(e) => setWorkerUrl(e.target.value)}
                  className="w-full ltr-code font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500/40"
                />
              </div>

              <div>
                <label htmlFor="deploy-bot-token" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  توکن ربات (اختیاری برای جایگذاری خودکار)
                </label>
                <input
                  id="deploy-bot-token"
                  type="password"
                  value={botToken}
                  onChange={(e) => setBotToken(e.target.value)}
                  placeholder="123456789:AAH..."
                  className="w-full ltr-code font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500/40"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  لینک setWebhook (یک‌بار در مرورگر باز کنید)
                </span>
                <button
                  type="button"
                  onClick={() => void copyText('webhook', webhookUrls.setWebhookUrl)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-orange-600 dark:text-orange-400 hover:underline"
                >
                  {copiedId === 'webhook' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedId === 'webhook' ? 'کپی شد' : 'کپی لینک'}
                </button>
              </div>
              <pre
                data-testid="webhook-url-preview"
                className="ltr-code font-mono text-xs bg-slate-950 text-slate-200 p-3.5 rounded-lg overflow-x-auto"
              >
                {webhookUrls.setWebhookUrl}
              </pre>
            </div>
          </section>

          {/* Wrangler CLI Commands */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
                <Terminal className="w-4 h-4 text-orange-600" />
                دستورات آماده Wrangler CLI
              </h2>
              <button
                type="button"
                onClick={() => void copyText('cli', wranglerCommands)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                {copiedId === 'cli' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedId === 'cli' ? 'کپی شد' : 'کپی همه دستورات'}
              </button>
            </div>
            <pre className="ltr-code font-mono text-xs leading-6 bg-slate-950 text-slate-200 p-4 rounded-lg overflow-x-auto">
              {wranglerCommands}
            </pre>
          </section>
        </div>

        {/* Right Column: Interactive Checklist + Env Matrix */}
        <aside className="xl:col-span-5 space-y-6">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              چک‌لیست گام‌به‌گام استقرار
            </h2>
            <div className="space-y-3">
              {DEPLOY_STEPS.map((step, index) => {
                const checked = Boolean(completedSteps[step.id]);
                return (
                  <label
                    key={step.id}
                    className="flex items-start gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setCompletedSteps((prev) => ({
                          ...prev,
                          [step.id]: !prev[step.id],
                        }))
                      }
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-orange-600 focus:ring-orange-500"
                    />
                    <div className="space-y-0.5">
                      <div
                        className={`text-xs font-semibold ${
                          checked
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {index + 1}. {step.title}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        {step.detail}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              جدول متغیرها و Secrets کلادفلر
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-right">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="py-2 font-medium">نام متغیر</th>
                    <th className="py-2 font-medium">نوع</th>
                    <th className="py-2 font-medium">کاربرد</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {[
                    { name: 'BOT_TOKEN', kind: 'Secret', desc: 'توکن @BotFather' },
                    { name: 'BOT_SECRET', kind: 'Secret', desc: 'احراز وب‌هوک' },
                    { name: 'DEFAULT_OPENROUTER_KEY', kind: 'Secret', desc: 'سهمیه رایگان' },
                    { name: 'ENCRYPTION_SECRET', kind: 'Secret', desc: 'رمزنگاری AES-GCM' },
                    { name: 'ADMIN_ID', kind: 'Secret', desc: 'آیدی عددی مدیر' },
                    { name: 'TAVILY_API_KEY', kind: 'اختیاری', desc: 'جستجوی زنده وب' },
                    { name: 'DEFAULT_MODEL', kind: 'Var', desc: config.defaultModel },
                    { name: 'FREE_DAILY_LIMIT', kind: 'Var', desc: `${config.freeDailyLimit} پیام/روز` },
                  ].map((row) => (
                    <tr key={row.name}>
                      <td className="py-2 font-mono text-[11px] ltr-code text-slate-900 dark:text-slate-100">
                        {row.name}
                      </td>
                      <td className="py-2 text-slate-600 dark:text-slate-400">{row.kind}</td>
                      <td className="py-2 text-slate-600 dark:text-slate-400">{row.desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
