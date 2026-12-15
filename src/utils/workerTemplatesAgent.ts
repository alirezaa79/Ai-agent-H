import type { BotProjectConfig } from '../types/studio';

export function renderOpenRouterTs(config: BotProjectConfig): string {
  const modelsFetcher = config.phases.phase5MiniApp
    ? `
let cachedModels: { expiresAt: number; models: Array<{ id: string; name: string; context_length?: number }> } | null = null;

export async function fetchOpenRouterModels(): Promise<Array<{ id: string; name: string; context_length?: number }>> {
  const now = Date.now();
  if (cachedModels && cachedModels.expiresAt > now) {
    return cachedModels.models;
  }
  const res = await fetch('https://openrouter.ai/api/v1/models');
  if (!res.ok) return [];
  const data = (await res.json()) as {
    data?: Array<{ id: string; name: string; context_length?: number }>;
  };
  const models = (data.data ?? []).slice(0, 120).map((m) => ({
    id: m.id,
    name: m.name,
    context_length: m.context_length,
  }));
  cachedModels = { expiresAt: now + 5 * 60 * 1000, models };
  return models;
}
`
    : '';

  return `import type { OpenRouterMessage, ToolExecutionContext } from './types';
import { executeTool, getToolDefinitions } from './tools/index';

interface OpenRouterResponse {
  choices?: Array<{
    message?: {
      role: 'assistant';
      content: string | null;
      tool_calls?: Array<{
        id: string;
        type: 'function';
        function: { name: string; arguments: string };
      }>;
    };
  }>;
  error?: { message?: string };
}

export async function runAgentConversation(params: {
  apiKey: string;
  model: string;
  messages: OpenRouterMessage[];
  toolContext: ToolExecutionContext;
}): Promise<string> {
  const tools = getToolDefinitions(params.toolContext.env);
  const conversation: OpenRouterMessage[] = [...params.messages];

  for (let step = 0; step < 5; step++) {
    const body: Record<string, unknown> = {
      model: params.model,
      messages: conversation,
      temperature: 0.7,
    };
    if (tools.length > 0) {
      body.tools = tools;
      body.tool_choice = 'auto';
    }

    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: \`Bearer \${params.apiKey}\`,
        'Content-Type': 'application/json',
        'HTTP-Referer': params.toolContext.workerOrigin,
        'X-Title': params.toolContext.env.BOT_NAME || '${config.botDisplayName}',
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errText = await res.text();
      if (res.status === 401 || res.status === 403) {
        return 'خطای احراز هویت در کلید OpenRouter رخ داد. لطفاً کلید خود را با دستور /setkey بررسی یا با /delkey حذف کنید.';
      }
      if (res.status === 429) {
        return 'سرویس هوش مصنوعی موقتاً شلوغ است. لطفاً چند ثانیه بعد دوباره پیام بفرستید.';
      }
      throw new Error(\`OpenRouter API error (\${res.status}): \${errText.slice(0, 200)}\`);
    }

    const data = (await res.json()) as OpenRouterResponse;
    if (data.error?.message) {
      throw new Error(data.error.message);
    }

    const assistantMsg = data.choices?.[0]?.message;
    if (!assistantMsg) {
      return 'پاسخی از مدل دریافت نشد. لطفاً دوباره تلاش کنید.';
    }

    if (assistantMsg.tool_calls && assistantMsg.tool_calls.length > 0) {
      conversation.push({
        role: 'assistant',
        content: assistantMsg.content ?? null,
        tool_calls: assistantMsg.tool_calls,
      });

      for (const call of assistantMsg.tool_calls) {
        let parsedArgs: Record<string, unknown> = {};
        try {
          parsedArgs = JSON.parse(call.function.arguments || '{}') as Record<string, unknown>;
        } catch {
          parsedArgs = {};
        }

        const result = await executeTool(call.function.name, parsedArgs, params.toolContext);
        conversation.push({
          role: 'tool',
          tool_call_id: call.id,
          name: call.function.name,
          content: result,
        });
      }
      continue;
    }

    return assistantMsg.content?.trim() || 'پاسخ خالی دریافت شد.';
  }

  return 'تعداد مراحل اجرای ابزارها به سقف مجاز رسید. لطفاً درخواست خود را دقیق‌تر بفرستید.';
}
${modelsFetcher}`;
}

export function renderToolsIndexTs(config: BotProjectConfig): string {
  const { phases } = config;
  const dbImports: string[] = [];
  if (phases.phase2WebApps) dbImports.push('saveWebApp');
  if (phases.phase3Multimodal) dbImports.push('checkAndIncrementImageQuota', 'getEffectiveSettings');
  if (phases.phase4MemoryWeb) dbImports.push('addMemory', 'deleteMemory');

  const importsBlock = [
    `import type { Env, ToolExecutionContext } from '../types';`,
    phases.phase2WebApps ? `import { generateShortId } from '../crypto';` : '',
    dbImports.length > 0 ? `import { ${dbImports.join(', ')} } from '../db';` : '',
    phases.phase3Multimodal ? `import { sendChatAction, sendPhoto } from '../telegram';` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const ssrfHelper = phases.phase4MemoryWeb
    ? `
function isPrivateOrBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '0.0.0.0' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower === 'metadata.google.internal'
  ) {
    return true;
  }
  if (/^127\\./.test(lower) || /^10\\./.test(lower) || /^192\\.168\\./.test(lower) || /^169\\.254\\./.test(lower)) {
    return true;
  }
  if (/^172\\.(1[6-9]|2\\d|3[0-1])\\./.test(lower)) {
    return true;
  }
  if (lower.startsWith('[') || lower.includes(':')) {
    return true;
  }
  return false;
}

function htmlToPlainText(html: string): string {
  return html
    .replace(/<script[\\s\\S]*?<\\/script>/gi, ' ')
    .replace(/<style[\\s\\S]*?<\\/style>/gi, ' ')
    .replace(/<noscript[\\s\\S]*?<\\/noscript>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\\s+/g, ' ')
    .trim();
}
`
    : '';

  const toolDefs: string[] = [
    `    {
      type: 'function',
      function: {
        name: 'get_current_time',
        description: 'Returns the current date and time in Tehran (Asia/Tehran) and UTC.',
        parameters: { type: 'object', properties: {}, required: [] },
      },
    }`,
  ];

  if (phases.phase2WebApps) {
    toolDefs.push(`    {
      type: 'function',
      function: {
        name: 'create_web_app',
        description: 'Builds and publishes a complete, self-contained, responsive single-file HTML/CSS/JS interactive web app or game hosted on this Cloudflare Worker.',
        parameters: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Short descriptive Persian title for the app or game' },
            html: { type: 'string', description: 'Complete standalone <!doctype html> document with inline CSS and JS, mobile-friendly and RTL Persian when appropriate' },
          },
          required: ['title', 'html'],
        },
      },
    }`);
  }

  if (phases.phase3Multimodal) {
    toolDefs.push(`    {
      type: 'function',
      function: {
        name: 'generate_image',
        description: 'Generates an image using Cloudflare Workers AI Flux-1-Schnell and sends it directly to the user in Telegram. Always translate Persian requests into a detailed English prompt.',
        parameters: {
          type: 'object',
          properties: {
            prompt: { type: 'string', description: 'Rich, detailed English image generation prompt' },
            caption: { type: 'string', description: 'Short friendly Persian caption to show under the image' },
          },
          required: ['prompt'],
        },
      },
    }`);
  }

  if (phases.phase4MemoryWeb) {
    toolDefs.push(`    {
      type: 'function',
      function: {
        name: 'save_memory',
        description: 'Saves an important long-term fact or preference about the user to D1 so it persists across /clear.',
        parameters: {
          type: 'object',
          properties: {
            fact: { type: 'string', description: 'Concise fact to remember in Persian or English' },
          },
          required: ['fact'],
        },
      },
    }`);
    toolDefs.push(`    {
      type: 'function',
      function: {
        name: 'delete_memory',
        description: 'Deletes a previously saved user memory by its numeric ID.',
        parameters: {
          type: 'object',
          properties: {
            id: { type: 'number', description: 'Numeric ID of the memory to delete' },
          },
          required: ['id'],
        },
      },
    }`);
    toolDefs.push(`    {
      type: 'function',
      function: {
        name: 'fetch_webpage',
        description: 'Fetches a public http/https web page and extracts clean readable text for summarization or Q&A.',
        parameters: {
          type: 'object',
          properties: {
            url: { type: 'string', description: 'Public https:// or http:// URL to read' },
          },
          required: ['url'],
        },
      },
    }`);
  }

  const tavilyDef =
    phases.phase4MemoryWeb && phases.enableTavilySearch
      ? `
  if (env.TAVILY_API_KEY) {
    tools.push({
      type: 'function',
      function: {
        name: 'web_search',
        description: 'Searches the live web via Tavily API for recent news, documentation, or factual queries.',
        parameters: {
          type: 'object',
          properties: {
            query: { type: 'string', description: 'Search query' },
          },
          required: ['query'],
        },
      },
    });
  }`
      : '';

  const toolCases: string[] = [
    `    case 'get_current_time': {
      const now = new Date();
      const tehran = new Intl.DateTimeFormat('fa-IR', {
        timeZone: 'Asia/Tehran',
        dateStyle: 'full',
        timeStyle: 'medium',
      }).format(now);
      return JSON.stringify({ tehran, utc: now.toISOString() });
    }`,
  ];

  if (phases.phase2WebApps) {
    toolCases.push(`    case 'create_web_app': {
      const title = String(args.title || 'وب‌اپ تعاملی').trim();
      const html = String(args.html || '').trim();
      if (!html || html.length < 40) {
        return JSON.stringify({ error: 'محتوای HTML معتبر ارسال نشد.' });
      }
      const id = generateShortId(8);
      await saveWebApp(ctx.env.DB, id, ctx.chatId, title, html);
      const appUrl = \`\${ctx.workerOrigin}/app/\${id}\`;
      ctx.pendingButtons.push([
        { text: \`اجرا داخل تلگرام: \${title.slice(0, 26)}\`, web_app: { url: appUrl } },
        { text: 'باز کردن در مرورگر', url: appUrl },
      ]);
      return JSON.stringify({ ok: true, id, title, url: appUrl });
    }`);
  }

  if (phases.phase3Multimodal) {
    toolCases.push(`    case 'generate_image': {
      const prompt = String(args.prompt || '').trim();
      const caption = String(args.caption || 'تصویر شما آماده شد.').trim();
      if (!prompt) return JSON.stringify({ error: 'Prompt is required.' });

      const settings = await getEffectiveSettings(ctx.env);
      const quota = await checkAndIncrementImageQuota(
        ctx.env.DB,
        ctx.chatId,
        settings.freeDailyImageLimit,
        ctx.isAdmin
      );
      if (!quota.allowed) {
        return JSON.stringify({
          error: \`سقف تولید تصویر رایگان امروز (\${settings.freeDailyImageLimit} تصویر) تکمیل شده است. فردا دوباره می‌توانید تصویر بسازید.\`,
        });
      }

      await sendChatAction(ctx.env.BOT_TOKEN, ctx.chatId, 'upload_photo');
      const result = (await ctx.env.AI.run('@cf/black-forest-labs/flux-1-schnell', {
        prompt,
        num_steps: 4,
      })) as { image?: string } | Uint8Array;

      let bytes: Uint8Array;
      if (result instanceof Uint8Array) {
        bytes = result;
      } else if (result && typeof result === 'object' && typeof result.image === 'string') {
        const binary = atob(result.image);
        bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      } else {
        return JSON.stringify({ error: 'خروجی تصویر از Cloudflare AI قابل خواندن نبود.' });
      }

      await sendPhoto(ctx.env.BOT_TOKEN, ctx.chatId, bytes, caption, 'image/jpeg');
      return JSON.stringify({ ok: true, sent_to_telegram: true, remaining_today: quota.remaining });
    }`);
  }

  if (phases.phase4MemoryWeb) {
    toolCases.push(`    case 'save_memory': {
      const fact = String(args.fact || '').trim();
      if (!fact) return JSON.stringify({ error: 'متن حافظه خالی است.' });
      const id = await addMemory(ctx.env.DB, ctx.chatId, fact);
      return JSON.stringify({ ok: true, id, saved: fact });
    }`);
    toolCases.push(`    case 'delete_memory': {
      const id = Number(args.id);
      if (!Number.isInteger(id)) return JSON.stringify({ error: 'شناسه معتبر نیست.' });
      const deleted = await deleteMemory(ctx.env.DB, ctx.chatId, id);
      return JSON.stringify({ ok: deleted, id });
    }`);
    toolCases.push(`    case 'fetch_webpage': {
      const rawUrl = String(args.url || '').trim();
      let parsed: URL;
      try {
        parsed = new URL(rawUrl);
      } catch {
        return JSON.stringify({ error: 'آدرس اینترنتی معتبر نیست.' });
      }
      if (!['http:', 'https:'].includes(parsed.protocol) || isPrivateOrBlockedHost(parsed.hostname)) {
        return JSON.stringify({ error: 'دسترسی به این آدرس به دلایل امنیتی مجاز نیست.' });
      }
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      try {
        const res = await fetch(parsed.toString(), {
          signal: controller.signal,
          headers: { 'User-Agent': 'CloudflareTelegramAgent/1.0' },
        });
        const html = await res.text();
        const text = htmlToPlainText(html).slice(0, 8000);
        return JSON.stringify({ ok: true, url: parsed.toString(), content: text });
      } catch (err) {
        return JSON.stringify({ error: \`خطا در دریافت صفحه: \${String(err)}\` });
      } finally {
        clearTimeout(timeout);
      }
    }`);
  }

  if (phases.phase4MemoryWeb && phases.enableTavilySearch) {
    toolCases.push(`    case 'web_search': {
      if (!ctx.env.TAVILY_API_KEY) {
        return JSON.stringify({ error: 'سرویس جستجوی وب پیکربندی نشده است.' });
      }
      const query = String(args.query || '').trim();
      if (!query) return JSON.stringify({ error: 'عبارت جستجو خالی است.' });
      const res = await fetch('https://api.tavily.com/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_key: ctx.env.TAVILY_API_KEY,
          query,
          max_results: 5,
          include_answer: true,
        }),
      });
      if (!res.ok) {
        return JSON.stringify({ error: \`Tavily error: \${res.status}\` });
      }
      const data = await res.json();
      return JSON.stringify(data).slice(0, 8000);
    }`);
  }

  return `${importsBlock}
${ssrfHelper}
export function getToolDefinitions(env: Env): Array<Record<string, unknown>> {
  const tools: Array<Record<string, unknown>> = [
${toolDefs.join(',\n')}
  ];
${tavilyDef}
  return tools;
}

export async function executeTool(
  name: string,
  args: Record<string, unknown>,
  ctx: ToolExecutionContext
): Promise<string> {
  switch (name) {
${toolCases.join('\n')}
    default:
      return JSON.stringify({ error: \`Unknown tool: \${name}\` });
  }
}
`;
}

export function renderPanelTs(config: BotProjectConfig): string {
  return `export function renderMiniAppHtml(botName = '${config.botDisplayName}'): string {
  return \`<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
  <title>پنل کاربری \${botName}</title>
  <script src="https://telegram.org/js/telegram-web-app.js"></script>
  <style>
    :root {
      --bg: var(--tg-theme-bg-color, #ffffff);
      --surface: var(--tg-theme-secondary-bg-color, #f4f6f8);
      --text: var(--tg-theme-text-color, #0f172a);
      --hint: var(--tg-theme-hint-color, #64748b);
      --btn: var(--tg-theme-button-color, #ea580c);
      --btn-text: var(--tg-theme-button-text-color, #ffffff);
      --border: rgba(148, 163, 184, 0.22);
    }
    * { box-sizing: border-box; font-family: Tahoma, system-ui, -apple-system, sans-serif; }
    body { margin: 0; padding: 16px; background: var(--bg); color: var(--text); }
    .container { max-width: 640px; margin: 0 auto; display: flex; flex-direction: column; gap: 14px; }
    .tabs { display: flex; gap: 6px; border-bottom: 1px solid var(--border); padding-bottom: 10px; overflow-x: auto; }
    .tab { border: 1px solid var(--border); background: transparent; color: var(--hint); padding: 8px 12px; border-radius: 8px; cursor: pointer; font-size: 13px; white-space: nowrap; }
    .tab.active { background: var(--btn); color: var(--btn-text); border-color: transparent; }
    .card { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 14px; }
    h1 { margin: 0 0 4px; font-size: 18px; }
    h2 { margin: 0 0 10px; font-size: 15px; }
    .muted { color: var(--hint); font-size: 13px; }
    .bar { height: 8px; border-radius: 6px; background: rgba(148,163,184,0.2); overflow: hidden; margin-top: 8px; }
    .bar > div { height: 100%; background: var(--btn); transition: width 0.2s ease; }
    input, select { width: 100%; padding: 10px; border-radius: 8px; border: 1px solid var(--border); background: var(--bg); color: var(--text); margin-top: 6px; font-size: 14px; }
    .btn { border: 0; border-radius: 8px; padding: 10px 14px; background: var(--btn); color: var(--btn-text); cursor: pointer; font-size: 13px; font-weight: 600; }
    .btn-outline { background: transparent; color: var(--text); border: 1px solid var(--border); }
    .btn-danger { background: #dc2626; color: #fff; }
    .row { display: flex; gap: 8px; align-items: center; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid var(--border); }
    .row:last-child { border-bottom: 0; }
    .hidden { display: none; }
    .mono { font-family: ui-monospace, monospace; direction: ltr; unicode-bidi: isolate; }
  </style>
</head>
<body>
  <div class="container">
    <div>
      <h1>\${botName}</h1>
      <div id="userMeta" class="muted">در حال احراز هویت تلگرام...</div>
    </div>

    <div class="tabs" id="tabBar">
      <button class="tab active" data-tab="overview">وضعیت و کلید</button>
      <button class="tab" data-tab="models">مدل‌ها</button>
      <button class="tab" data-tab="apps">وب‌اپ‌ها</button>
      <button class="tab" data-tab="memories">حافظه</button>
      <button class="tab hidden" id="adminTabBtn" data-tab="admin">پنل مدیریت</button>
    </div>

    <section id="tab-overview" class="card">
      <h2>سهمیه و حساب کاربری</h2>
      <div id="tierText" class="muted"></div>
      <div class="bar"><div id="quotaBar" style="width:0%"></div></div>
      <hr style="border:0;border-top:1px solid var(--border);margin:14px 0" />
      <h2>کلید OpenRouter (BYOK)</h2>
      <div id="keyStatus" class="muted">بدون کلید اختصاصی</div>
      <input id="keyInput" class="mono" type="password" placeholder="sk-or-v1-..." />
      <div style="display:flex;gap:8px;margin-top:10px">
        <button class="btn" id="saveKeyBtn">ذخیره رمزنگاری‌شده</button>
        <button class="btn btn-outline" id="delKeyBtn">حذف کلید</button>
      </div>
    </section>

    <section id="tab-models" class="card hidden">
      <h2>انتخاب مدل OpenRouter</h2>
      <input id="modelSearch" placeholder="جستجوی مدل (مثلاً gemini، claude، deepseek)..." />
      <div id="modelList" style="margin-top:10px"></div>
    </section>

    <section id="tab-apps" class="card hidden">
      <h2>وب‌اپ‌ها و بازی‌های ساخته‌شده</h2>
      <div id="appsList" class="muted">در حال بارگذاری...</div>
    </section>

    <section id="tab-memories" class="card hidden">
      <h2>حافظه بلندمدت</h2>
      <div id="memoriesList" class="muted">در حال بارگذاری...</div>
    </section>

    <section id="tab-admin" class="card hidden">
      <h2>آمار زنده و تنظیمات سراسری</h2>
      <div id="adminStats" class="muted" style="margin-bottom:12px"></div>
      <label class="muted">سقف پیام روزانه رایگان</label>
      <input id="adminLimitInput" type="number" min="1" max="500" />
      <label class="muted" style="display:block;margin-top:8px">مدل پیش‌فرض رایگان</label>
      <input id="adminModelInput" class="mono" />
      <button class="btn" id="saveAdminBtn" style="margin-top:10px">اعمال تنظیمات بدون ری‌دیپلوی</button>
      <hr style="border:0;border-top:1px solid var(--border);margin:14px 0" />
      <label class="muted">مسدودسازی یا رفع مسدودیت کاربر (Chat ID)</label>
      <input id="banChatId" type="number" placeholder="مثلاً 123456789" />
      <div style="display:flex;gap:8px;margin-top:8px">
        <button class="btn btn-danger" id="banBtn">مسدود کردن</button>
        <button class="btn btn-outline" id="unbanBtn">رفع مسدودیت</button>
      </div>
    </section>
  </div>

  <script>
    const tg = window.Telegram && window.Telegram.WebApp;
    if (tg) { tg.ready(); tg.expand(); }
    const initData = (tg && tg.initData) || '';
    let state = { me: null, models: [] };

    async function api(path, method = 'GET', body) {
      const res = await fetch(path, {
        method,
        headers: { 'Content-Type': 'application/json', 'X-Telegram-Init-Data': initData },
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'خطا در ارتباط با سرور');
      return data;
    }

    document.querySelectorAll('.tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tab').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const target = btn.dataset.tab;
        ['overview', 'models', 'apps', 'memories', 'admin'].forEach((id) => {
          document.getElementById('tab-' + id).classList.toggle('hidden', id !== target);
        });
      });
    });

    async function loadAll() {
      try {
        const me = await api('/api/me');
        state.me = me;
        document.getElementById('userMeta').textContent =
          (me.isAdmin ? 'ادمین' : me.isByok ? 'حساب BYOK نامحدود' : 'حساب رایگان') + ' · مدل: ' + me.activeModel;
        document.getElementById('tierText').textContent = me.isByok || me.isAdmin
          ? 'مصرف نامحدود فعال است.'
          : 'مصرف امروز: ' + me.dailyUsed + ' از ' + me.freeDailyLimit + ' پیام';
        const pct = me.isByok || me.isAdmin ? 100 : Math.min(100, Math.round((me.dailyUsed / me.freeDailyLimit) * 100));
        document.getElementById('quotaBar').style.width = pct + '%';
        document.getElementById('keyStatus').textContent = me.keyMask ? 'کلید فعال: ' + me.keyMask : 'بدون کلید اختصاصی';

        if (me.isAdmin) {
          document.getElementById('adminTabBtn').classList.remove('hidden');
          document.getElementById('adminLimitInput').value = me.freeDailyLimit;
          document.getElementById('adminModelInput').value = me.defaultModel;
          const st = me.adminStats || {};
          document.getElementById('adminStats').textContent =
            'کل کاربران: ' + (st.totalUsers || 0) + ' · فعال امروز: ' + (st.activeToday || 0) + ' · کاربران BYOK: ' + (st.byokUsers || 0) + ' · وب‌اپ‌ها: ' + (st.totalApps || 0);
        }

        const [modelsRes, appsRes] = await Promise.all([api('/api/models'), api('/api/apps')]);
        state.models = modelsRes.models || [];
        renderModels('');
        renderApps(appsRes.apps || []);
        renderMemories(me.memories || []);
      } catch (err) {
        document.getElementById('userMeta').textContent = err.message;
      }
    }

    function renderModels(q) {
      const box = document.getElementById('modelList');
      const filtered = state.models.filter((m) => (m.id + ' ' + m.name).toLowerCase().includes(q.toLowerCase())).slice(0, 30);
      box.innerHTML = filtered.map((m) =>
        '<div class="row"><div><div class="mono" style="font-size:12px">' + m.id + '</div><div class="muted">' + m.name + '</div></div>' +
        '<button class="btn btn-outline" onclick="pickModel(\\'' + m.id.replace(/'/g, '') + '\\')">انتخاب</button></div>'
      ).join('') || '<div class="muted">مدلی یافت نشد.</div>';
    }

    function renderApps(apps) {
      const box = document.getElementById('appsList');
      box.innerHTML = apps.map((a) =>
        '<div class="row"><div><div>' + a.title + '</div><div class="muted mono">' + a.id + '</div></div>' +
        '<div style="display:flex;gap:6px"><a class="btn" href="/app/' + a.id + '" target="_blank">اجرا</a>' +
        '<button class="btn btn-outline" onclick="delApp(\\'' + a.id + '\\')">حذف</button></div></div>'
      ).join('') || '<div class="muted">هنوز وب‌اپی نساخته‌اید.</div>';
    }

    function renderMemories(items) {
      const box = document.getElementById('memoriesList');
      box.innerHTML = items.map((m) =>
        '<div class="row"><div>' + m.content + '</div><button class="btn btn-outline" onclick="delMem(' + m.id + ')">حذف</button></div>'
      ).join('') || '<div class="muted">حافظه بلندمدتی ثبت نشده است.</div>';
    }

    window.pickModel = async (model) => {
      await api('/api/settings', 'POST', { action: 'set_model', model });
      loadAll();
    };
    window.delApp = async (id) => {
      await api('/api/apps?id=' + encodeURIComponent(id), 'DELETE');
      loadAll();
    };
    window.delMem = async (id) => {
      await api('/api/settings', 'POST', { action: 'delete_memory', id });
      loadAll();
    };

    document.getElementById('modelSearch').addEventListener('input', (e) => renderModels(e.target.value));
    document.getElementById('saveKeyBtn').addEventListener('click', async () => {
      const apiKey = document.getElementById('keyInput').value.trim();
      if (!apiKey) return;
      await api('/api/settings', 'POST', { action: 'set_key', apiKey });
      document.getElementById('keyInput').value = '';
      loadAll();
    });
    document.getElementById('delKeyBtn').addEventListener('click', async () => {
      await api('/api/settings', 'POST', { action: 'delete_key' });
      loadAll();
    });
    document.getElementById('saveAdminBtn').addEventListener('click', async () => {
      await api('/api/settings', 'POST', {
        action: 'admin_settings',
        freeDailyLimit: Number(document.getElementById('adminLimitInput').value),
        defaultModel: document.getElementById('adminModelInput').value.trim(),
      });
      loadAll();
    });
    document.getElementById('banBtn').addEventListener('click', async () => {
      await api('/api/settings', 'POST', { action: 'admin_ban', targetChatId: Number(document.getElementById('banChatId').value), banned: true });
      loadAll();
    });
    document.getElementById('unbanBtn').addEventListener('click', async () => {
      await api('/api/settings', 'POST', { action: 'admin_ban', targetChatId: Number(document.getElementById('banChatId').value), banned: false });
      loadAll();
    });

    loadAll();
  </script>
</body>
</html>\`;
}
`;
}

export function renderIndexTs(config: BotProjectConfig): string {
  const { phases } = config;

  const extraCryptoImports = phases.phase5MiniApp ? ', verifyTelegramInitData' : '';
  const extraDbImports = [
    phases.phase2WebApps ? 'deleteUserApp, getWebAppById, listUserApps' : '',
    phases.phase4MemoryWeb ? 'clearAllMemories, deleteMemory, listMemories' : '',
    phases.phase5MiniApp ? 'setUserBanStatus, updateDynamicSetting' : '',
    phases.enablePersonas ? 'setUserPersona' : '',
    phases.enableRateLimiter ? 'checkRateLimit' : '',
  ]
    .filter(Boolean)
    .join(', ');

  const extraTgImports = phases.phase3Multimodal ? ', downloadTelegramFile' : '';
  const extraOrImports = phases.phase5MiniApp ? ', fetchOpenRouterModels' : '';

  return `import type {
  Env,
  InlineKeyboardButton,
  OpenRouterContent,
  OpenRouterMessage,
  PersonaKey,
  TelegramCallbackQuery,
  TelegramMessage,
  TelegramUpdate,
  UserRecord,
} from './types';
import {
  decryptApiKey,
  encryptApiKey,
  maskApiKey,
  timingSafeEqual${extraCryptoImports},
} from './crypto';
import {
  checkAndIncrementDailyQuota,
  clearMessages,
  deleteUserApiKey,
  getAdminStats,
  getEffectiveSettings,
  getRecentMessages,
  getUtcDateKey,
  saveMessage,
  saveUserApiKey,
  setUserModel,
  touchUserActivity,
  upsertUser${extraDbImports ? `, ${extraDbImports}` : ''},
} from './db';
import {
  answerCallbackQuery,
  deleteMessage,
  escapeHtml,
  sendChatAction,
  sendMessage${extraTgImports},
} from './telegram';
import { runAgentConversation${extraOrImports} } from './openrouter';
${phases.phase5MiniApp ? `import { renderMiniAppHtml } from './panel';\n` : ''}
const POPULAR_MODELS = [
  'openrouter/free',
  'google/gemini-2.5-flash',
  'deepseek/deepseek-chat-v3-0324:free',
  'anthropic/claude-3.7-sonnet',
  'openai/gpt-4.1-mini',
];

const PERSONA_PROMPTS: Record<PersonaKey, string> = {
  assistant: 'شما یک دستیار هوشمند، دقیق، صمیمی و فارسی‌زبان هستید. پاسخ‌ها را شفاف، منظم و کاربردی بنویسید.',
  developer: 'شما یک مهندس نرم‌افزار ارشد هستید. کدهای تمیز، امن، بدون پیچیدگی اضافه و با توضیح فارسی دقیق ارائه دهید.',
  tutor: 'شما یک معلم صبور و مسلط هستید. مفاهیم را مرحله‌به‌مرحله با مثال‌های ساده و تمرین کوتاه آموزش دهید.',
  creator: 'شما یک طراح خلاق محصول و بازی هستید. ایده‌های نوآورانه، وب‌اپ‌های زیبا و تعامل‌های جذاب بسازید.',
};

function isAdminUser(env: Env, chatId: number): boolean {
  return Boolean(env.ADMIN_ID) && String(chatId) === String(env.ADMIN_ID).trim();
}

function buildSystemPrompt(user: UserRecord, memories: string[], botName: string): string {
  const personaKey = (user.persona ?? '${config.defaultPersona}') as PersonaKey;
  const base = PERSONA_PROMPTS[personaKey] || PERSONA_PROMPTS.assistant;
  const capabilities: string[] = [
    \`نام شما «\${botName}» است و همیشه به زبان فارسی طبیعی پاسخ می‌دهید (مگر کاربر زبان دیگری بخواهد).\`,
  ];
${
  phases.phase2WebApps
    ? `  capabilities.push('اگر کاربر درخواست ساخت بازی، ابزار تعاملی، داشبورد یا صفحه وب داد، از ابزار create_web_app با HTML/CSS/JS کامل و واکنش‌گرا استفاده کن.');`
    : ''
}${
    phases.phase3Multimodal
      ? `  capabilities.push('برای درخواست‌های ساخت تصویر، پرامپت فارسی کاربر را به یک پرامپت انگلیسی دقیق و غنی ترجمه کن و ابزار generate_image را صدا بزن.');`
      : ''
  }${
    phases.phase4MemoryWeb
      ? `  capabilities.push('وقتی کاربر نکته مهمی درباره خودش یا ترجیحاتش گفت، به‌صورت هوشمند با ابزار save_memory ذخیره کن.');`
      : ''
  }
  const memoryBlock =
    memories.length > 0
      ? \`\\n\\nحافظه بلندمدت کاربر (همیشه در نظر بگیر):\\n\${memories.join('\\n')}\`
      : '';

  return \`\${base}\\n\${capabilities.join('\\n')}\${memoryBlock}\`;
}

async function handleCommand(
  env: Env,
  msg: TelegramMessage,
  user: UserRecord,
  workerOrigin: string
): Promise<boolean> {
  const raw = (msg.text || '').trim();
  if (!raw.startsWith('/')) return false;

  const [cmdToken, ...restParts] = raw.split(/\\s+/);
  const cmd = cmdToken.split('@')[0].toLowerCase();
  const arg = restParts.join(' ').trim();
  const chatId = msg.chat.id;
  const admin = isAdminUser(env, chatId);
  const byok = Boolean(user.encrypted_api_key);
  const settings = await getEffectiveSettings(env);
  const botName = env.BOT_NAME || '${config.botDisplayName}';

  switch (cmd) {
    case '/start': {
      const keyboard: InlineKeyboardButton[][] = [];
${
  phases.phase5MiniApp
    ? `      keyboard.push([{ text: 'باز کردن پنل هوشمند (Mini App)', web_app: { url: \`\${workerOrigin}/panel\` } }]);`
    : ''
}
      keyboard.push([{ text: 'انتخاب مدل', callback_data: 'open_models' }]);
      await sendMessage(
        env.BOT_TOKEN,
        chatId,
        \`سلام! به <b>\${escapeHtml(botName)}</b> خوش آمدید.\\n\\n\` +
          \`• سهمیه رایگان روزانه شما: <b>\${settings.freeDailyLimit} پیام در روز</b>\\n\` +
          \`• برای استفاده نامحدود و دسترسی به همه مدل‌ها، می‌توانید کلید OpenRouter خود را با <code>/setkey</code> ثبت کنید.\\n\\n\` +
          \`دستور <code>/help</code> را برای راهنمای کامل بفرستید.\`,
        { parseMode: 'HTML', inlineKeyboard: keyboard }
      );
      return true;
    }

    case '/status': {
      const today = getUtcDateKey();
      const used = user.last_usage_date === today ? user.daily_count : 0;
      const remaining = Math.max(0, settings.freeDailyLimit - used);
      const modeLabel = admin ? 'ادمین (نامحدود)' : byok ? 'BYOK اختصاصی (نامحدود)' : 'رایگان روزانه';
      const activeModel = byok || admin ? user.selected_model || settings.defaultModel : settings.defaultModel;
      await sendMessage(
        env.BOT_TOKEN,
        chatId,
        \`<b>وضعیت حساب شما</b>\\n\\n\` +
          \`• حالت: <b>\${modeLabel}</b>\\n\` +
          \`• مدل فعال: <code>\${escapeHtml(activeModel)}</code>\\n\` +
          (byok || admin
            ? \`• سهمیه امروز: نامحدود\\n\`
            : \`• سهمیه باقی‌مانده امروز: <b>\${remaining} از \${settings.freeDailyLimit}</b> پیام\\n\`) +
          (user.key_mask ? \`• کلید ثبت‌شده: <code>\${escapeHtml(user.key_mask)}</code>\` : ''),
        { parseMode: 'HTML' }
      );
      return true;
    }

    case '/setkey': {
      // Immediately delete user's message containing their secret API key
      await deleteMessage(env.BOT_TOKEN, chatId, msg.message_id).catch(() => undefined);
      if (!arg || !arg.startsWith('sk-or-')) {
        await sendMessage(
          env.BOT_TOKEN,
          chatId,
          'فرمت کلید معتبر نیست. لطفاً به این شکل ارسال کنید:\\n<code>/setkey sk-or-v1-...</code>\\n(پیام شما برای امنیت فوراً حذف شد.)',
          { parseMode: 'HTML' }
        );
        return true;
      }
      const encrypted = await encryptApiKey(arg, env.ENCRYPTION_SECRET);
      const mask = maskApiKey(arg);
      await saveUserApiKey(env.DB, chatId, encrypted, mask);
      await sendMessage(
        env.BOT_TOKEN,
        chatId,
        \`کلید شما با رمزنگاری AES-GCM ذخیره شد (<code>\${escapeHtml(mask)}</code>) و پیام اصلی برای امنیت حذف گردید.\\n\\nاز الان دسترسی <b>نامحدود</b> دارید و می‌توانید با <code>/model</code> هر مدلی را انتخاب کنید.\`,
        { parseMode: 'HTML' }
      );
      return true;
    }

    case '/delkey': {
      await deleteUserApiKey(env.DB, chatId);
      await sendMessage(
        env.BOT_TOKEN,
        chatId,
        'کلید اختصاصی شما با موفقیت حذف شد و حسابتان به حالت رایگان روزانه بازگشت.'
      );
      return true;
    }

    case '/model': {
      if (arg) {
        if (!byok && !admin) {
          await sendMessage(
            env.BOT_TOKEN,
            chatId,
            'تغییر مدل فقط برای کاربران BYOK فعال است. برای فعال‌سازی، کلید OpenRouter خود را با <code>/setkey</code> ثبت کنید.',
            { parseMode: 'HTML' }
          );
          return true;
        }
        await setUserModel(env.DB, chatId, arg);
        await sendMessage(
          env.BOT_TOKEN,
          chatId,
          \`مدل فعال شما به <code>\${escapeHtml(arg)}</code> تغییر یافت.\`,
          { parseMode: 'HTML' }
        );
        return true;
      }

      if (!byok && !admin) {
        await sendMessage(
          env.BOT_TOKEN,
          chatId,
          \`مدل پیش‌فرض حساب رایگان شما: <code>\${escapeHtml(settings.defaultModel)}</code>\\n\\n\` +
            'برای باز کردن قفل تمام مدل‌های OpenRouter (مانند Claude، Gemini و GPT)، کلید خود را با دستور <code>/setkey</code> ثبت کنید.',
          { parseMode: 'HTML' }
        );
        return true;
      }

      const buttons: InlineKeyboardButton[][] = POPULAR_MODELS.map((m) => [
        { text: m === (user.selected_model || settings.defaultModel) ? \`✓ \${m}\` : m, callback_data: \`model:\${m}\` },
      ]);
      await sendMessage(
        env.BOT_TOKEN,
        chatId,
        'یکی از مدل‌های زیر را انتخاب کنید یا هر مدل دلخواه OpenRouter را با دستور <code>/model provider/model-id</code> تنظیم کنید:',
        { parseMode: 'HTML', inlineKeyboard: buttons }
      );
      return true;
    }

    case '/clear': {
      await clearMessages(env.DB, chatId);
      await sendMessage(env.BOT_TOKEN, chatId, 'تاریخچه گفتگوی اخیر پاک شد. می‌توانید گفتگوی تازه‌ای شروع کنید.');
      return true;
    }

    case '/stats': {
      if (!admin) {
        await sendMessage(env.BOT_TOKEN, chatId, 'این دستور فقط برای مدیر ربات در دسترس است.');
        return true;
      }
      const stats = await getAdminStats(env.DB);
      await sendMessage(
        env.BOT_TOKEN,
        chatId,
        \`<b>آمار زنده ربات</b>\\n\\n\` +
          \`• کل کاربران: <b>\${stats.totalUsers}</b>\\n\` +
          \`• کاربران فعال امروز (UTC): <b>\${stats.activeToday}</b>\\n\` +
          \`• کاربران BYOK: <b>\${stats.byokUsers}</b>\\n\` +
          \`• کل وب‌اپ‌های ساخته‌شده: <b>\${stats.totalApps}</b>\`,
        { parseMode: 'HTML' }
      );
      return true;
    }
${
  phases.phase2WebApps
    ? `
    case '/myapps': {
      const apps = await listUserApps(env.DB, chatId, 10);
      if (apps.length === 0) {
        await sendMessage(env.BOT_TOKEN, chatId, 'هنوز وب‌اپ یا بازی‌ای نساخته‌اید. کافی است از من بخواهید مثلاً یک بازی یا ماشین‌حساب تعاملی برایتان بسازم!');
        return true;
      }
      const rows: InlineKeyboardButton[][] = apps.map((a) => [
        { text: a.title.slice(0, 28), web_app: { url: \`\${workerOrigin}/app/\${a.id}\` } },
        { text: 'حذف', callback_data: \`delapp:\${a.id}\` },
      ]);
      await sendMessage(env.BOT_TOKEN, chatId, 'آخرین وب‌اپ‌ها و بازی‌های ساخته‌شده شما:', {
        inlineKeyboard: rows,
      });
      return true;
    }`
    : ''
}${
    phases.phase4MemoryWeb
      ? `
    case '/memories': {
      const items = await listMemories(env.DB, chatId, ${config.maxLongTermMemories});
      if (items.length === 0) {
        await sendMessage(env.BOT_TOKEN, chatId, 'هنوز موردی در حافظه بلندمدت شما ثبت نشده است.');
        return true;
      }
      const text = items.map((m) => \`#\${m.id} — \${escapeHtml(m.content)}\`).join('\\n');
      const rows: InlineKeyboardButton[][] = items.slice(0, 8).map((m) => [
        { text: \`حذف #\${m.id}\`, callback_data: \`delmem:\${m.id}\` },
      ]);
      await sendMessage(env.BOT_TOKEN, chatId, \`<b>حافظه بلندمدت شما:</b>\\n\\n\${text}\`, {
        parseMode: 'HTML',
        inlineKeyboard: rows,
      });
      return true;
    }

    case '/forgetall': {
      await clearAllMemories(env.DB, chatId);
      await sendMessage(env.BOT_TOKEN, chatId, 'تمام حافظه بلندمدت شما با موفقیت پاک شد.');
      return true;
    }`
      : ''
  }${
    phases.enablePersonas
      ? `
    case '/persona': {
      const buttons: InlineKeyboardButton[][] = [
        [
          { text: 'دستیار عمومی', callback_data: 'persona:assistant' },
          { text: 'برنامه‌نویس ارشد', callback_data: 'persona:developer' },
        ],
        [
          { text: 'معلم صبور', callback_data: 'persona:tutor' },
          { text: 'طراح خلاق و بازی‌ساز', callback_data: 'persona:creator' },
        ],
      ];
      await sendMessage(env.BOT_TOKEN, chatId, 'سبک پاسخ‌گویی (پرسونا) دلخواه خود را انتخاب کنید:', {
        inlineKeyboard: buttons,
      });
      return true;
    }`
      : ''
  }${
    phases.phase5MiniApp
      ? `
    case '/panel': {
      await sendMessage(env.BOT_TOKEN, chatId, 'برای مدیریت کلید API، مدل‌ها، وب‌اپ‌ها و حافظه، پنل زیر را باز کنید:', {
        inlineKeyboard: [[{ text: 'ورود به پنل هوشمند', web_app: { url: \`\${workerOrigin}/panel\` } }]],
      });
      return true;
    }`
      : ''
  }
    case '/help': {
      await sendMessage(
        env.BOT_TOKEN,
        chatId,
        \`<b>راهنمای دستورات \${escapeHtml(botName)}</b>\\n\\n\` +
          \`/start — شروع و معرفی ربات\\n\` +
          \`/status — مشاهده سهمیه روزانه و مدل فعال\\n\` +
          \`/model — انتخاب یا تغییر مدل هوش مصنوعی\\n\` +
          \`/setkey &lt;key&gt; — ثبت امن کلید OpenRouter برای استفاده نامحدود\\n\` +
          \`/delkey — حذف کلید اختصاصی\\n\` +
          \`/clear — پاک کردن حافظه گفتگوی فعلی\\n\` +
          ${phases.phase2WebApps ? `\`/myapps — مدیریت وب‌اپ‌ها و بازی‌های ساخته‌شده\\n\` +` : ''}
          ${phases.phase4MemoryWeb ? `\`/memories — مدیریت حافظه بلندمدت\\n/forgetall — پاک‌سازی کل حافظه بلندمدت\\n\` +` : ''}
          ${phases.enablePersonas ? `\`/persona — تغییر سبک پاسخ‌گویی ایجنت\\n\` +` : ''}
          ${phases.phase5MiniApp ? `\`/panel — باز کردن مینی‌اپ تنظیمات و پنل\\n\` +` : ''}
          \`\\n<b>چطور کلید رایگان یا اختصاصی OpenRouter بگیریم؟</b>\\n\` +
          \`۱. وارد سایت openrouter.ai شوید و ثبت‌نام کنید.\\n\` +
          \`۲. در بخش Keys یک کلید جدید بسازید (با sk-or- شروع می‌شود).\\n\` +
          \`۳. دستور <code>/setkey کلید_شما</code> را بفرستید (پیام شما بلافاصله حذف و با AES-GCM رمزنگاری می‌شود).\`,
        { parseMode: 'HTML' }
      );
      return true;
    }

    default:
      await sendMessage(env.BOT_TOKEN, chatId, 'دستور ناشناخته است. برای دیدن لیست دستورات <code>/help</code> را بفرستید.', {
        parseMode: 'HTML',
      });
      return true;
  }
}

async function handleCallback(env: Env, cb: TelegramCallbackQuery, workerOrigin: string): Promise<void> {
  const chatId = cb.message?.chat.id ?? cb.from.id;
  const data = cb.data || '';
  const user = await upsertUser(env.DB, chatId, cb.from.username, cb.from.first_name);
  const admin = isAdminUser(env, chatId);
  const byok = Boolean(user.encrypted_api_key);

  if (data === 'open_models') {
    await answerCallbackQuery(env.BOT_TOKEN, cb.id);
    await handleCommand(
      env,
      { message_id: 0, chat: { id: chatId, type: 'private' }, from: cb.from, text: '/model' },
      user,
      workerOrigin
    );
    return;
  }

  if (data.startsWith('model:')) {
    if (!byok && !admin) {
      await answerCallbackQuery(env.BOT_TOKEN, cb.id, 'تغییر مدل مخصوص کاربران BYOK است.', true);
      return;
    }
    const model = data.slice('model:'.length);
    await setUserModel(env.DB, chatId, model);
    await answerCallbackQuery(env.BOT_TOKEN, cb.id, \`مدل روی \${model} تنظیم شد.\`);
    await sendMessage(env.BOT_TOKEN, chatId, \`مدل فعال شما به <code>\${escapeHtml(model)}</code> تغییر کرد.\`, {
      parseMode: 'HTML',
    });
    return;
  }
${
  phases.phase2WebApps
    ? `
  if (data.startsWith('delapp:')) {
    const appId = data.slice('delapp:'.length);
    const ok = await deleteUserApp(env.DB, chatId, appId);
    await answerCallbackQuery(env.BOT_TOKEN, cb.id, ok ? 'وب‌اپ حذف شد.' : 'وب‌اپ یافت نشد.');
    return;
  }`
    : ''
}${
    phases.phase4MemoryWeb
      ? `
  if (data.startsWith('delmem:')) {
    const id = Number(data.slice('delmem:'.length));
    const ok = await deleteMemory(env.DB, chatId, id);
    await answerCallbackQuery(env.BOT_TOKEN, cb.id, ok ? 'حافظه حذف شد.' : 'موردی یافت نشد.');
    return;
  }`
      : ''
  }${
    phases.enablePersonas
      ? `
  if (data.startsWith('persona:')) {
    const persona = data.slice('persona:'.length) as PersonaKey;
    await setUserPersona(env.DB, chatId, persona);
    await answerCallbackQuery(env.BOT_TOKEN, cb.id, 'پرسونا به‌روزرسانی شد.');
    await sendMessage(env.BOT_TOKEN, chatId, 'سبک پاسخ‌گویی ربات با موفقیت تغییر کرد.');
    return;
  }`
      : ''
  }
  await answerCallbackQuery(env.BOT_TOKEN, cb.id);
}

async function processUpdate(env: Env, update: TelegramUpdate, workerOrigin: string): Promise<void> {
  if (update.callback_query) {
    await handleCallback(env, update.callback_query, workerOrigin);
    return;
  }

  const msg = update.message;
  if (!msg || !msg.chat) return;

  const chatId = msg.chat.id;
  const user = await upsertUser(env.DB, chatId, msg.from?.username, msg.from?.first_name);
  const admin = isAdminUser(env, chatId);

  if (user.is_banned && !admin) {
    await sendMessage(env.BOT_TOKEN, chatId, 'دسترسی شما به این ربات توسط مدیر محدود شده است.');
    return;
  }

  if (msg.text && msg.text.trim().startsWith('/')) {
    const handled = await handleCommand(env, msg, user, workerOrigin);
    if (handled) return;
  }
${
  phases.enableRateLimiter
    ? `
  if (!admin) {
    const rl = await checkRateLimit(env.DB, user, ${config.rateLimitSeconds * 1000});
    if (!rl.allowed) {
      await sendMessage(env.BOT_TOKEN, chatId, \`لطفاً \${rl.retryAfterSec} ثانیه صبر کنید و سپس پیام بعدی را بفرستید.\`);
      return;
    }
  }`
    : ''
}
  const settings = await getEffectiveSettings(env);
  const byok = Boolean(user.encrypted_api_key);

  if (!byok && !admin) {
    const quota = await checkAndIncrementDailyQuota(env.DB, user, settings.freeDailyLimit);
    if (!quota.allowed) {
      await sendMessage(
        env.BOT_TOKEN,
        chatId,
        \`سهمیه رایگان امروز شما (<b>\${settings.freeDailyLimit} پیام</b>) به پایان رسید و فردا (به وقت UTC) دوباره شارژ می‌شود.\\n\\n\` +
          \`برای چت <b>نامحدود</b> و استفاده از تمام مدل‌ها، کلید OpenRouter خود را از openrouter.ai دریافت کرده و با دستور <code>/setkey کلید_شما</code> ثبت کنید.\`,
        { parseMode: 'HTML' }
      );
      return;
    }
  } else {
    await touchUserActivity(env.DB, chatId);
  }

  await sendChatAction(env.BOT_TOKEN, chatId, 'typing');

  let userText = (msg.text || msg.caption || '').trim();
  let userContent: OpenRouterContent = userText;
${
  phases.phase3Multimodal
    ? `
  // Voice / Audio transcription via Cloudflare Workers AI Whisper
  const voiceFile = msg.voice || msg.audio;
  if (voiceFile) {
    try {
      const { bytes } = await downloadTelegramFile(env.BOT_TOKEN, voiceFile.file_id);
      const transcription = (await env.AI.run('@cf/openai/whisper', {
        audio: Array.from(bytes),
      })) as { text?: string };
      const heard = (transcription.text || '').trim();
      if (!heard) {
        await sendMessage(env.BOT_TOKEN, chatId, 'متأسفانه صدایی در پیام صوتی تشخیص داده نشد. لطفاً دوباره امتحان کنید.');
        return;
      }
      userText = heard;
      userContent = heard;
      await sendMessage(env.BOT_TOKEN, chatId, \`متن شنیده‌شده: <i>\${escapeHtml(heard)}</i>\`, { parseMode: 'HTML' });
    } catch {
      await sendMessage(env.BOT_TOKEN, chatId, 'خطا در تبدیل ویس به متن رخ داد. لطفاً پیام صوتی کوتاه‌تری ارسال کنید.');
      return;
    }
  }

  // Photo Vision understanding via base64 data URL
  if (msg.photo && msg.photo.length > 0) {
    try {
      const sorted = [...msg.photo].sort((a, b) => (b.file_size ?? 0) - (a.file_size ?? 0));
      const chosen = sorted.find((p) => (p.file_size ?? 0) < 4 * 1024 * 1024) || msg.photo[msg.photo.length - 1];
      const { bytes } = await downloadTelegramFile(env.BOT_TOKEN, chosen.file_id);
      let binary = '';
      for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
      const dataUrl = \`data:image/jpeg;base64,\${btoa(binary)}\`;
      const prompt = userText || 'این تصویر را با دقت تحلیل کن و به فارسی توضیح بده.';
      userText = \`[تصویر ارسال‌شده] \${prompt}\`;
      userContent = [
        { type: 'text', text: prompt },
        { type: 'image_url', image_url: { url: dataUrl } },
      ];
    } catch {
      await sendMessage(env.BOT_TOKEN, chatId, 'حجم تصویر زیاد است یا قابل دریافت نبود. لطفاً تصویر کم‌حجم‌تری بفرستید.');
      return;
    }
  }`
    : ''
}
  if (!userText) {
    await sendMessage(env.BOT_TOKEN, chatId, 'لطفاً پیام متنی${phases.phase3Multimodal ? '، ویس یا تصویر' : ''} ارسال کنید.');
    return;
  }

  let apiKey = env.DEFAULT_OPENROUTER_KEY;
  if (byok && user.encrypted_api_key) {
    try {
      apiKey = await decryptApiKey(user.encrypted_api_key, env.ENCRYPTION_SECRET);
    } catch {
      await sendMessage(env.BOT_TOKEN, chatId, 'خطا در رمزگشایی کلید ذخیره شده. لطفاً با /setkey مجدد ثبت کنید.');
      return;
    }
  }

  const activeModel = byok || admin ? user.selected_model || settings.defaultModel : settings.defaultModel;
  const history = await getRecentMessages(env.DB, chatId, ${config.memoryWindow});
  const longMemories = ${
    phases.phase4MemoryWeb
      ? `(await listMemories(env.DB, chatId, ${config.maxLongTermMemories})).map((m) => \`[#\${m.id}] \${m.content}\`)`
      : '[] as string[]'
  };

  const botName = env.BOT_NAME || '${config.botDisplayName}';
  const messages: OpenRouterMessage[] = [
    { role: 'system', content: buildSystemPrompt(user, longMemories, botName) },
    ...history.map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: userContent },
  ];

  const pendingButtons: InlineKeyboardButton[][] = [];
  try {
    const reply = await runAgentConversation({
      apiKey,
      model: activeModel,
      messages,
      toolContext: { env, chatId, workerOrigin, isAdmin: admin, isByok: byok, pendingButtons },
    });

    await saveMessage(env.DB, chatId, 'user', userText);
    await saveMessage(env.DB, chatId, 'assistant', reply);
    await sendMessage(env.BOT_TOKEN, chatId, reply, { inlineKeyboard: pendingButtons });
  } catch (err) {
    console.error('Agent processing error:', err);
    await sendMessage(
      env.BOT_TOKEN,
      chatId,
      'متأسفانه هنگام پردازش پیام خطایی رخ داد. لطفاً چند لحظه بعد دوباره تلاش کنید.'
    );
  }
}
${
  phases.phase5MiniApp
    ? `
async function handlePanelApi(request: Request, env: Env, url: URL): Promise<Response> {
  const initData = request.headers.get('X-Telegram-Init-Data') || '';
  const tgUser = await verifyTelegramInitData(initData, env.BOT_TOKEN);
  if (!tgUser) {
    return Response.json({ error: 'احراز هویت مینی‌اپ تلگرام نامعتبر است.' }, { status: 401 });
  }

  const user = await upsertUser(env.DB, tgUser.id, tgUser.username, tgUser.first_name);
  const admin = isAdminUser(env, tgUser.id);
  const byok = Boolean(user.encrypted_api_key);
  const settings = await getEffectiveSettings(env);

  if (url.pathname === '/api/me' && request.method === 'GET') {
    const today = getUtcDateKey();
    const dailyUsed = user.last_usage_date === today ? user.daily_count : 0;
    const memories = ${phases.phase4MemoryWeb ? `await listMemories(env.DB, tgUser.id, ${config.maxLongTermMemories})` : '[]'};
    const adminStats = admin ? await getAdminStats(env.DB) : undefined;
    return Response.json({
      chatId: tgUser.id,
      isAdmin: admin,
      isByok: byok,
      keyMask: user.key_mask,
      activeModel: byok || admin ? user.selected_model || settings.defaultModel : settings.defaultModel,
      defaultModel: settings.defaultModel,
      freeDailyLimit: settings.freeDailyLimit,
      dailyUsed,
      memories,
      adminStats,
    });
  }

  if (url.pathname === '/api/models' && request.method === 'GET') {
    const models = await fetchOpenRouterModels();
    return Response.json({ models });
  }

  if (url.pathname === '/api/apps') {
    if (request.method === 'GET') {
      const apps = ${phases.phase2WebApps ? 'await listUserApps(env.DB, tgUser.id, 20)' : '[]'};
      return Response.json({ apps });
    }
    if (request.method === 'DELETE') {
      const appId = url.searchParams.get('id') || '';
      const ok = ${phases.phase2WebApps ? 'await deleteUserApp(env.DB, tgUser.id, appId)' : 'false'};
      return Response.json({ ok });
    }
  }

  if (url.pathname === '/api/settings' && request.method === 'POST') {
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action || '');

    if (action === 'set_key') {
      const rawKey = String(body.apiKey || '').trim();
      if (!rawKey.startsWith('sk-or-')) {
        return Response.json({ error: 'فرمت کلید OpenRouter معتبر نیست.' }, { status: 400 });
      }
      const enc = await encryptApiKey(rawKey, env.ENCRYPTION_SECRET);
      await saveUserApiKey(env.DB, tgUser.id, enc, maskApiKey(rawKey));
      return Response.json({ ok: true });
    }
    if (action === 'delete_key') {
      await deleteUserApiKey(env.DB, tgUser.id);
      return Response.json({ ok: true });
    }
    if (action === 'set_model') {
      if (!byok && !admin) {
        return Response.json({ error: 'انتخاب مدل نیاز به ثبت کلید BYOK دارد.' }, { status: 403 });
      }
      await setUserModel(env.DB, tgUser.id, String(body.model || settings.defaultModel));
      return Response.json({ ok: true });
    }${
      phases.phase4MemoryWeb
        ? `
    if (action === 'delete_memory') {
      await deleteMemory(env.DB, tgUser.id, Number(body.id));
      return Response.json({ ok: true });
    }`
        : ''
    }
    if (action === 'admin_settings' && admin) {
      if (Number(body.freeDailyLimit) > 0) {
        await updateDynamicSetting(env.DB, 'FREE_DAILY_LIMIT', String(Number(body.freeDailyLimit)));
      }
      if (typeof body.defaultModel === 'string' && body.defaultModel.trim()) {
        await updateDynamicSetting(env.DB, 'DEFAULT_MODEL', body.defaultModel.trim());
      }
      return Response.json({ ok: true });
    }
    if (action === 'admin_ban' && admin) {
      const targetId = Number(body.targetChatId);
      if (!Number.isInteger(targetId)) {
        return Response.json({ error: 'Chat ID نامعتبر است.' }, { status: 400 });
      }
      const ok = await setUserBanStatus(env.DB, targetId, Boolean(body.banned));
      return Response.json({ ok });
    }
  }

  return Response.json({ error: 'Not Found' }, { status: 404 });
}
`
    : ''
}
export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === 'GET' && url.pathname === '/health') {
      return Response.json({
        status: 'ok',
        bot: env.BOT_NAME || '${config.botDisplayName}',
        timestamp: new Date().toISOString(),
      });
    }
${
  phases.phase2WebApps
    ? `
    if (request.method === 'GET' && url.pathname.startsWith('/app/')) {
      const appId = url.pathname.slice('/app/'.length).replace(/[^a-zA-Z0-9_-]/g, '');
      const app = appId ? await getWebAppById(env.DB, appId) : null;
      if (!app) {
        return new Response(
          '<!doctype html><html lang="fa" dir="rtl"><body style="font-family:Tahoma,sans-serif;text-align:center;padding:48px;background:#0f172a;color:#f8fafc"><h1>وب‌اپ مورد نظر پیدا نشد</h1><p>ممکن است این وب‌اپ توسط سازنده حذف شده باشد.</p></body></html>',
          { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
      }
      return new Response(app.html, {
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }`
    : ''
}${
    phases.phase5MiniApp
      ? `
    if (request.method === 'GET' && url.pathname === '/panel') {
      return new Response(renderMiniAppHtml(env.BOT_NAME || '${config.botDisplayName}'), {
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    }

    if (url.pathname.startsWith('/api/')) {
      return handlePanelApi(request, env, url);
    }`
      : ''
  }
    if (request.method === 'POST' && (url.pathname === '/' || url.pathname === '/webhook')) {
      const secretHeader = request.headers.get('X-Telegram-Bot-Api-Secret-Token') || '';
      if (!env.BOT_SECRET || !timingSafeEqual(secretHeader, env.BOT_SECRET)) {
        return new Response('Unauthorized', { status: 401 });
      }

      const update = (await request.json()) as TelegramUpdate;
      // Return 200 OK immediately so Telegram never times out or retries duplicates
      ctx.waitUntil(processUpdate(env, update, url.origin));
      return new Response('OK', { status: 200 });
    }

    return new Response('${config.botDisplayName} Worker is running.', { status: 200 });
  },
};
`;
}

export function renderGithubWorkflow(config: BotProjectConfig): string {
  return `name: Deploy ${config.workerName} to Cloudflare Workers

on:
  push:
    branches:
      - main

jobs:
  deploy:
    runs-on: ubuntu-latest
    name: Deploy Worker
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - name: Install devDependencies & Typecheck
        run: npm ci && npm run typecheck
      - name: Deploy via Wrangler
        uses: cloudflare/wrangler-action@v3
        with:
          apiToken: \${{ secrets.CLOUDFLARE_API_TOKEN }}
          accountId: \${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
`;
}

export function renderReadmeMd(config: BotProjectConfig): string {
  return `# ${config.botDisplayName} (${config.workerName})

ربات ایجنت تلگرام تمام‌سرورلس با **صفر وابستگی اجرایی (Zero Runtime Dependencies)** روی Cloudflare Workers + Cloudflare D1 + OpenRouter (Freemium + BYOK).

## راه‌اندازی سریع

\`\`\`bash
# 1. ساخت دیتابیس D1
npx wrangler d1 create ${config.d1DatabaseName}

# 2. قرار دادن database_id در فایل wrangler.jsonc و اجرای اسکیما
npx wrangler d1 execute ${config.d1DatabaseName} --remote --file=./schema.sql

# 3. تنظیم کلیدهای محرمانه (Secrets)
npx wrangler secret put BOT_TOKEN
npx wrangler secret put BOT_SECRET
npx wrangler secret put DEFAULT_OPENROUTER_KEY
npx wrangler secret put ENCRYPTION_SECRET
npx wrangler secret put ADMIN_ID
${config.phases.phase4MemoryWeb && config.phases.enableTavilySearch ? 'npx wrangler secret put TAVILY_API_KEY\n' : ''}
# 4. استقرار نهایی روی کلادفلر
npx wrangler deploy
\`\`\`

## ثبت وب‌هوک تلگرام

پس از استقرار، این آدرس را یک‌بار در مرورگر باز کنید:

\`\`\`text
https://api.telegram.org/bot<BOT_TOKEN>/setWebhook?url=https://${config.workerName}.<YOUR_SUBDOMAIN>.workers.dev&secret_token=<BOT_SECRET>
\`\`\`
`;
}
