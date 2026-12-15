import {
  CURATED_MODELS,
  type BotProjectConfig,
  type ChatMessage,
  type SimulatorState,
  type SimulatedUser,
} from '../types/studio';
import { buildLoanCalculatorHtml, buildPersianTicTacToeHtml } from './sampleWebApps';

const DEMO_USER_CHAT_ID = 10482910;
const DEMO_ADMIN_CHAT_ID = 77001122;

function nowTimeLabel(): string {
  return new Intl.DateTimeFormat('fa-IR', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());
}

function makeId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export function maskApiKey(key: string): string {
  if (key.length <= 12) return 'sk-or-...****';
  return `${key.slice(0, 8)}...${key.slice(-4)}`;
}

export function createInitialSimulatorState(config: BotProjectConfig): SimulatorState {
  const userAccount: SimulatedUser = {
    chatId: DEMO_USER_CHAT_ID,
    username: 'sara_dev',
    fullName: 'سارا محمدی',
    hasCustomKey: false,
    maskedKey: null,
    encryptedKeyPreview: null,
    selectedModel: config.defaultModel,
    persona: config.defaultPersona,
    dailyCount: 3,
    dailyImageCount: 1,
    isBanned: false,
    lastActiveAt: 'امروز',
  };

  const adminAccount: SimulatedUser = {
    chatId: DEMO_ADMIN_CHAT_ID,
    username: 'admin_architect',
    fullName: 'مدیر سیستم',
    hasCustomKey: true,
    maskedKey: 'sk-or-v1...9f2a',
    encryptedKeyPreview: 'AES-GCM:mK9xQ2...==.8vP3zA...==',
    selectedModel: 'google/gemini-2.5-flash',
    persona: 'developer',
    dailyCount: 9,
    dailyImageCount: 0,
    isBanned: false,
    lastActiveAt: 'امروز',
  };

  const otherUser: SimulatedUser = {
    chatId: 55109821,
    username: 'reza_ai',
    fullName: 'رضا کریمی',
    hasCustomKey: true,
    maskedKey: 'sk-or-v1...4d11',
    encryptedKeyPreview: 'AES-GCM:tR2aB8...==.3nQ9kL...==',
    selectedModel: 'anthropic/claude-3.7-sonnet',
    persona: 'assistant',
    dailyCount: 14,
    dailyImageCount: 2,
    isBanned: false,
    lastActiveAt: 'امروز',
  };

  return {
    role: 'user',
    activeChatId: DEMO_USER_CHAT_ID,
    users: {
      [DEMO_USER_CHAT_ID]: userAccount,
      [DEMO_ADMIN_CHAT_ID]: adminAccount,
      [55109821]: otherUser,
    },
    messages: [
      {
        id: 'welcome_1',
        sender: 'bot',
        timestamp: nowTimeLabel(),
        text: `سلام! به ${config.botDisplayName} خوش آمدید.\nسهمیه رایگان روزانه شما ${config.freeDailyLimit} پیام است. برای تست کامل تمام ۵ فاز، می‌توانید پیام بنویسید یا از دکمه‌های سریع زیر استفاده کنید.`,
        inlineKeyboard: [
          [{ text: 'باز کردن پنل هوشمند (Mini App)', webAppUrl: '/panel' }],
          [{ text: 'انتخاب مدل', callbackData: 'open_models' }],
        ],
      },
    ],
    conversationMemoryCount: 2,
    apps: [
      {
        id: 'loan9k2a',
        chatId: DEMO_USER_CHAT_ID,
        title: 'ماشین‌حساب قسط و سود بانکی',
        html: buildLoanCalculatorHtml(),
        createdAt: 'امروز ۱۴:۱۰',
      },
    ],
    memories: [
      {
        id: 1,
        chatId: DEMO_USER_CHAT_ID,
        content: 'توسعه‌دهنده فرانت‌اند با TypeScript و React است.',
        createdAt: 'دیروز',
      },
      {
        id: 2,
        chatId: DEMO_USER_CHAT_ID,
        content: 'پاسخ‌های کوتاه، عملی و با مثال کد ترجیح می‌دهد.',
        createdAt: 'امروز',
      },
    ],
    nextMemoryId: 3,
    adminSettings: {
      freeDailyLimit: config.freeDailyLimit,
      freeDailyImageLimit: config.freeDailyImageLimit,
      defaultModel: config.defaultModel,
    },
  };
}

export function getActiveSimUser(state: SimulatorState): SimulatedUser {
  const id = state.role === 'admin' ? DEMO_ADMIN_CHAT_ID : DEMO_USER_CHAT_ID;
  return state.users[id];
}

export function getSimulatedStats(state: SimulatorState): {
  totalUsers: number;
  activeToday: number;
  byokUsers: number;
  totalApps: number;
} {
  const allUsers = Object.values(state.users);
  return {
    totalUsers: allUsers.length,
    activeToday: allUsers.filter((u) => u.dailyCount > 0).length,
    byokUsers: allUsers.filter((u) => u.hasCustomKey).length,
    totalApps: state.apps.length,
  };
}

export function processSimulatedInput(
  state: SimulatorState,
  rawInput: string,
  config: BotProjectConfig,
  encryptedPayloadPreview?: string
): SimulatorState {
  const text = rawInput.trim();
  if (!text) return state;

  const isAdmin = state.role === 'admin';
  const activeId = isAdmin ? DEMO_ADMIN_CHAT_ID : DEMO_USER_CHAT_ID;
  const currentUser = { ...state.users[activeId] };
  const time = nowTimeLabel();

  const nextMessages: ChatMessage[] = [...state.messages];
  let nextApps = [...state.apps];
  let nextMemories = [...state.memories];
  let nextMemoryId = state.nextMemoryId;
  let nextConvCount = state.conversationMemoryCount;

  if (currentUser.isBanned && !isAdmin) {
    nextMessages.push(
      { id: makeId('u'), sender: 'user', text, timestamp: time },
      {
        id: makeId('b'),
        sender: 'bot',
        text: 'دسترسی شما به این ربات توسط مدیر محدود شده است.',
        timestamp: time,
      }
    );
    return { ...state, messages: nextMessages };
  }

  // Handle /setkey specially to simulate Telegram deleteMessage security flow
  if (text.toLowerCase().startsWith('/setkey')) {
    const keyArg = text.slice('/setkey'.length).trim();
    nextMessages.push({
      id: makeId('u'),
      sender: 'user',
      text: 'پیام حاوی کلید API برای امنیت بلافاصله با deleteMessage حذف شد.',
      timestamp: time,
      deleted: true,
    });

    if (!keyArg || !keyArg.startsWith('sk-or-')) {
      nextMessages.push({
        id: makeId('b'),
        sender: 'bot',
        timestamp: time,
        toolTrace: ['Telegram deleteMessage(msg_id)'],
        text: 'فرمت کلید معتبر نیست. کلید OpenRouter باید با sk-or- شروع شود.\nمثال: /setkey sk-or-v1-demo9876543210abcd',
      });
    } else {
      const mask = maskApiKey(keyArg);
      currentUser.hasCustomKey = true;
      currentUser.maskedKey = mask;
      currentUser.encryptedKeyPreview =
        encryptedPayloadPreview || `AES-GCM:${btoa(keyArg.slice(0, 12)).slice(0, 14)}...`;
      nextMessages.push({
        id: makeId('b'),
        sender: 'bot',
        timestamp: time,
        toolTrace: ['deleteMessage()', 'WebCrypto AES-GCM encrypt()', 'D1 UPDATE users'],
        text: `کلید شما با الگوریتم AES-GCM رمزنگاری و در D1 ذخیره شد (${mask}).\nاز الان سهمیه شما نامحدود است و قفل تمام مدل‌های OpenRouter در دستور /model باز شد.`,
      });
    }

    return {
      ...state,
      users: { ...state.users, [activeId]: currentUser },
      messages: nextMessages,
    };
  }

  // Standard user message push
  nextMessages.push({ id: makeId('u'), sender: 'user', text, timestamp: time });

  if (text.startsWith('/')) {
    const [cmdRaw, ...rest] = text.split(/\s+/);
    const cmd = cmdRaw.toLowerCase();
    const arg = rest.join(' ').trim();
    const effectiveModel =
      currentUser.hasCustomKey || isAdmin
        ? currentUser.selectedModel || state.adminSettings.defaultModel
        : state.adminSettings.defaultModel;

    switch (cmd) {
      case '/start':
        nextMessages.push({
          id: makeId('b'),
          sender: 'bot',
          timestamp: time,
          text: `سلام ${currentUser.fullName}! به ${config.botDisplayName} خوش آمدید.\n• سهمیه رایگان روزانه: ${state.adminSettings.freeDailyLimit} پیام\n• حالت BYOK: با ثبت کلید OpenRouter از طریق /setkey، چت نامحدود و تمام مدل‌ها آزاد می‌شود.`,
          inlineKeyboard: [
            ...(config.phases.phase5MiniApp
              ? [[{ text: 'باز کردن پنل هوشمند (Mini App)', webAppUrl: '/panel' }]]
              : []),
            [{ text: 'انتخاب مدل', callbackData: 'open_models' }],
          ],
        });
        break;

      case '/status': {
        const remaining = Math.max(0, state.adminSettings.freeDailyLimit - currentUser.dailyCount);
        const mode = isAdmin
          ? 'ادمین (نامحدود)'
          : currentUser.hasCustomKey
            ? 'BYOK اختصاصی (نامحدود)'
            : 'رایگان روزانه';
        nextMessages.push({
          id: makeId('b'),
          sender: 'bot',
          timestamp: time,
          toolTrace: ['D1 SELECT users + settings'],
          text:
            `وضعیت حساب شما:\n` +
            `• حالت: ${mode}\n` +
            `• مدل فعال: ${effectiveModel}\n` +
            (isAdmin || currentUser.hasCustomKey
              ? `• سهمیه امروز: نامحدود\n`
              : `• سهمیه باقی‌مانده امروز: ${remaining} از ${state.adminSettings.freeDailyLimit} پیام\n`) +
            (currentUser.maskedKey ? `• کلید رمزنگاری‌شده: ${currentUser.maskedKey}` : '• کلید اختصاصی: ثبت نشده'),
        });
        break;
      }

      case '/delkey':
        currentUser.hasCustomKey = false;
        currentUser.maskedKey = null;
        currentUser.encryptedKeyPreview = null;
        currentUser.selectedModel = state.adminSettings.defaultModel;
        nextMessages.push({
          id: makeId('b'),
          sender: 'bot',
          timestamp: time,
          toolTrace: ['D1 UPDATE users SET encrypted_api_key = NULL'],
          text: 'کلید اختصاصی شما حذف شد و حساب شما به حالت رایگان روزانه بازگشت.',
        });
        break;

      case '/model':
        if (arg) {
          if (!currentUser.hasCustomKey && !isAdmin) {
            nextMessages.push({
              id: makeId('b'),
              sender: 'bot',
              timestamp: time,
              text: 'تغییر مدل مخصوص کاربران BYOK است. برای باز شدن قفل همه مدل‌ها، ابتدا کلید خود را با /setkey ثبت کنید.',
            });
          } else {
            currentUser.selectedModel = arg;
            nextMessages.push({
              id: makeId('b'),
              sender: 'bot',
              timestamp: time,
              toolTrace: ['D1 UPDATE users.selected_model'],
              text: `مدل فعال شما به ${arg} تغییر یافت.`,
            });
          }
        } else if (!currentUser.hasCustomKey && !isAdmin) {
          nextMessages.push({
            id: makeId('b'),
            sender: 'bot',
            timestamp: time,
            text: `مدل پیش‌فرض رایگان شما: ${state.adminSettings.defaultModel}\nبرای دسترسی به تمام مدل‌های OpenRouter (مانند Claude، Gemini و DeepSeek)، کلید خود را با دستور /setkey ثبت کنید.`,
          });
        } else {
          nextMessages.push({
            id: makeId('b'),
            sender: 'bot',
            timestamp: time,
            text: 'یک مدل از لیست زیر انتخاب کنید یا مدل دلخواه را با دستور /model provider/model-id بفرستید:',
            inlineKeyboard: CURATED_MODELS.slice(0, 5).map((m) => [
              {
                text: m.id === effectiveModel ? `✓ ${m.name} (${m.id})` : `${m.name} (${m.id})`,
                callbackData: `model:${m.id}`,
              },
            ]),
          });
        }
        break;

      case '/clear':
        nextConvCount = 0;
        nextMessages.push({
          id: makeId('b'),
          sender: 'bot',
          timestamp: time,
          toolTrace: ['D1 DELETE FROM messages'],
          text: 'تاریخچه گفتگوی اخیر (۱۲ پیام) پاک شد. حافظه بلندمدت شما همچنان حفظ شده است.',
        });
        break;

      case '/stats':
        if (!isAdmin) {
          nextMessages.push({
            id: makeId('b'),
            sender: 'bot',
            timestamp: time,
            text: 'این دستور فقط برای مدیر ربات (ADMIN_ID) قابل اجراست. برای تست آن، نقش شبیه‌ساز را به «ادمین» تغییر دهید.',
          });
        } else {
          const stats = getSimulatedStats(state);
          nextMessages.push({
            id: makeId('b'),
            sender: 'bot',
            timestamp: time,
            toolTrace: ['D1 Aggregate Stats Query'],
            text: `آمار زنده دیتابیس D1:\n• کل کاربران: ${stats.totalUsers}\n• فعال امروز (UTC): ${stats.activeToday}\n• کاربران BYOK: ${stats.byokUsers}\n• کل وب‌اپ‌های ساخته‌شده: ${stats.totalApps}`,
          });
        }
        break;

      case '/myapps': {
        const userApps = nextApps.filter((a) => a.chatId === activeId);
        if (userApps.length === 0) {
          nextMessages.push({
            id: makeId('b'),
            sender: 'bot',
            timestamp: time,
            text: 'هنوز وب‌اپی نساخته‌اید. از من بخواهید مثلاً «یک بازی دوز بساز»!',
          });
        } else {
          nextMessages.push({
            id: makeId('b'),
            sender: 'bot',
            timestamp: time,
            toolTrace: ['D1 SELECT FROM apps LIMIT 10'],
            text: 'آخرین وب‌اپ‌ها و بازی‌های ساخته‌شده شما:',
            inlineKeyboard: userApps.map((a) => [
              { text: `اجرا: ${a.title}`, webAppId: a.id },
              { text: 'حذف', callbackData: `delapp:${a.id}` },
            ]),
          });
        }
        break;
      }

      case '/memories': {
        const userMems = nextMemories.filter((m) => m.chatId === activeId);
        if (userMems.length === 0) {
          nextMessages.push({
            id: makeId('b'),
            sender: 'bot',
            timestamp: time,
            text: 'حافظه بلندمدت شما خالی است. نکته‌ای درباره خودتان بگویید تا ذخیره شود.',
          });
        } else {
          nextMessages.push({
            id: makeId('b'),
            sender: 'bot',
            timestamp: time,
            toolTrace: ['D1 SELECT FROM memories'],
            text: `حافظه بلندمدت شما:\n${userMems.map((m) => `#${m.id} — ${m.content}`).join('\n')}`,
            inlineKeyboard: userMems.map((m) => [
              { text: `حذف حافظه #${m.id}`, callbackData: `delmem:${m.id}` },
            ]),
          });
        }
        break;
      }

      case '/forgetall':
        nextMemories = nextMemories.filter((m) => m.chatId !== activeId);
        nextMessages.push({
          id: makeId('b'),
          sender: 'bot',
          timestamp: time,
          toolTrace: ['D1 DELETE FROM memories'],
          text: 'تمام حافظه بلندمدت شما پاک شد.',
        });
        break;

      case '/persona':
        nextMessages.push({
          id: makeId('b'),
          sender: 'bot',
          timestamp: time,
          text: 'سبک پاسخ‌گویی (پرسونا) دلخواه را انتخاب کنید:',
          inlineKeyboard: [
            [
              { text: 'دستیار عمومی', callbackData: 'persona:assistant' },
              { text: 'برنامه‌نویس ارشد', callbackData: 'persona:developer' },
            ],
            [
              { text: 'معلم صبور', callbackData: 'persona:tutor' },
              { text: 'طراح خلاق و بازی‌ساز', callbackData: 'persona:creator' },
            ],
          ],
        });
        break;

      case '/panel':
        nextMessages.push({
          id: makeId('b'),
          sender: 'bot',
          timestamp: time,
          text: 'برای مدیریت کلید API، جستجوی مدل‌های زنده OpenRouter، وب‌اپ‌ها و حافظه بلندمدت، مینی‌اپ را باز کنید:',
          inlineKeyboard: [[{ text: 'باز کردن پنل کاربری (/panel)', webAppUrl: '/panel' }]],
        });
        break;

      case '/help':
        nextMessages.push({
          id: makeId('b'),
          sender: 'bot',
          timestamp: time,
          text:
            `راهنمای دستورات ${config.botDisplayName}:\n` +
            `/start — شروع و معرفی\n/status — سهمیه و مدل فعال\n/model — انتخاب مدل\n/setkey — ثبت امن کلید OpenRouter\n/delkey — حذف کلید\n/clear — پاک‌سازی گفتگوی فعلی\n/myapps — وب‌اپ‌های ساخته‌شده\n/memories — حافظه بلندمدت\n/persona — تغییر سبک پاسخ‌گویی\n/panel — مینی‌اپ تنظیمات`,
        });
        break;

      default:
        nextMessages.push({
          id: makeId('b'),
          sender: 'bot',
          timestamp: time,
          text: 'دستور ناشناخته است. دستور /help را برای مشاهده فهرست کامل بفرستید.',
        });
    }

    return {
      ...state,
      users: { ...state.users, [activeId]: currentUser },
      messages: nextMessages,
      apps: nextApps,
      memories: nextMemories,
      conversationMemoryCount: nextConvCount,
    };
  }

  // Non-command message: Enforce Free daily quota
  if (!isAdmin && !currentUser.hasCustomKey) {
    if (currentUser.dailyCount >= state.adminSettings.freeDailyLimit) {
      nextMessages.push({
        id: makeId('b'),
        sender: 'bot',
        timestamp: time,
        toolTrace: ['D1 Quota Guard: LIMIT_REACHED'],
        text:
          `سهمیه رایگان امروز شما (${state.adminSettings.freeDailyLimit} پیام) تکمیل شده است و فردا ساعت ۰۰:۰۰ به وقت UTC دوباره شارژ می‌شود.\n\n` +
          `برای دسترسی نامحدود و باز کردن تمام مدل‌ها، کلید خود را از openrouter.ai دریافت کنید و بفرستید:\n/setkey sk-or-v1-...`,
      });
      return { ...state, messages: nextMessages };
    }
    currentUser.dailyCount += 1;
  }

  nextConvCount = Math.min(config.memoryWindow, nextConvCount + 2);
  const lower = text.toLowerCase();

  // Detect Phase 2 Web App / Game Builder intent
  if (
    config.phases.phase2WebApps &&
    (lower.includes('بازی') ||
      lower.includes('دوز') ||
      lower.includes('وب‌اپ') ||
      lower.includes('وب اپ') ||
      lower.includes('ماشین') ||
      lower.includes('app') ||
      lower.includes('game'))
  ) {
    const isCalc = lower.includes('ماشین') || lower.includes('سود') || lower.includes('وام');
    const appId = makeId('app').slice(4, 12);
    const title = isCalc ? 'ماشین‌حساب قسط و سود بانکی' : 'بازی دوز هوشمند';
    const html = isCalc ? buildLoanCalculatorHtml() : buildPersianTicTacToeHtml();

    nextApps = [
      { id: appId, chatId: activeId, title, html, createdAt: `امروز ${time}` },
      ...nextApps,
    ];

    nextMessages.push({
      id: makeId('b'),
      sender: 'bot',
      timestamp: time,
      toolTrace: ['ctx.waitUntil()', 'Tool: create_web_app()', `D1 INSERT apps (${appId})`],
      text: `وب‌اپ «${title}» ساخته شد و روی Cloudflare Worker شما با شناسه ${appId} منتشر گردید.\nمی‌توانید همین الان داخل تلگرام اجرا کنید:`,
      inlineKeyboard: [
        [{ text: `اجرا داخل تلگرام: ${title}`, webAppId: appId }],
      ],
    });
  } else if (
    config.phases.phase3Multimodal &&
    (lower.includes('تصویر') || lower.includes('عکس') || lower.includes('بکش') || lower.includes('flux'))
  ) {
    if (!isAdmin && currentUser.dailyImageCount >= state.adminSettings.freeDailyImageLimit) {
      nextMessages.push({
        id: makeId('b'),
        sender: 'bot',
        timestamp: time,
        toolTrace: ['Tool: generate_image()', 'Image Quota Reached'],
        text: `سقف تولید تصویر رایگان امروز شما (${state.adminSettings.freeDailyImageLimit} تصویر) پر شده است. فردا دوباره می‌توانید با Flux-1-Schnell تصویر بسازید.`,
      });
    } else {
      if (!isAdmin) currentUser.dailyImageCount += 1;
      const englishPrompt = lower.includes('کویر') || lower.includes('غروب')
        ? 'Cinematic golden hour over Persian desert dunes, architectural windcatcher silhouette, warm light, ultra sharp photography'
        : 'Minimalist isometric architectural workspace bathed in soft morning light, clean geometric lines, high resolution studio render';
      nextMessages.push({
        id: makeId('b'),
        sender: 'bot',
        timestamp: time,
        toolTrace: [
          'Tool: generate_image()',
          'Workers AI @cf/black-forest-labs/flux-1-schnell',
          'Telegram sendPhoto(FormData)',
        ],
        text: 'درخواست فارسی شما به پرامپت دقیق انگلیسی ترجمه شد و تصویر توسط Cloudflare Workers AI ساخته و ارسال گردید.',
        generatedImage: {
          englishPrompt,
          caption: 'ساخته‌شده با مدل رایگان Flux-1-Schnell روی لبه کلادفلر',
          accentColor: '#ea580c',
          sceneType: lower.includes('کویر') ? 'landscape' : 'minimal',
        },
      });
    }
  } else if (
    config.phases.phase4MemoryWeb &&
    (lower.includes('یادت باشه') || lower.includes('به خاطر بسپار') || lower.includes('حافظه') || lower.includes('من '))
  ) {
    const fact = text.replace(/^(یادت باشه|به خاطر بسپار|لطفا یادت باشه)\s*/i, '').trim();
    const memId = nextMemoryId;
    nextMemoryId += 1;
    nextMemories = [
      { id: memId, chatId: activeId, content: fact, createdAt: `امروز ${time}` },
      ...nextMemories,
    ];
    nextMessages.push({
      id: makeId('b'),
      sender: 'bot',
      timestamp: time,
      toolTrace: ['Tool: save_memory()', `D1 INSERT memories (#${memId})`],
      text: `در حافظه بلندمدت ثبت شد (#${memId}): «${fact}»\nحتی اگر دستور /clear را بزنید، در گفتگوهای بعدی این نکته را به یاد خواهم داشت.`,
    });
  } else if (config.phases.phase4MemoryWeb && /https?:\/\/\S+/.test(text)) {
    const matchedUrl = text.match(/https?:\/\/\S+/)?.[0] || '';
    const isBlocked = /localhost|127\.|192\.168\.|10\./i.test(matchedUrl);
    nextMessages.push({
      id: makeId('b'),
      sender: 'bot',
      timestamp: time,
      toolTrace: [
        'Tool: fetch_webpage()',
        isBlocked ? 'SSRF Guard: BLOCKED' : 'HTML Strip + 8000-char Truncate',
      ],
      text: isBlocked
        ? 'دسترسی به آدرس‌های محلی و خصوصی (localhost / IP داخلی) توسط محافظ SSRF مسدود شد.'
        : `صفحه ${matchedUrl} با موفقیت خوانده و خلاصه‌سازی شد:\n• متن HTML تمیزسازی و تگ‌های script/style حذف شدند.\n• نکات کلیدی صفحه آماده پاسخ‌گویی به پرسش‌های بعدی شماست.`,
    });
  } else if (lower.includes('ساعت') || lower.includes('زمان') || lower.includes('تاریخ')) {
    const tehran = new Intl.DateTimeFormat('fa-IR', {
      timeZone: 'Asia/Tehran',
      dateStyle: 'full',
      timeStyle: 'short',
    }).format(new Date());
    nextMessages.push({
      id: makeId('b'),
      sender: 'bot',
      timestamp: time,
      toolTrace: ['Tool: get_current_time()'],
      text: `زمان فعلی به وقت تهران:\n${tehran}`,
    });
  } else {
    const activeModel =
      currentUser.hasCustomKey || isAdmin
        ? currentUser.selectedModel || state.adminSettings.defaultModel
        : state.adminSettings.defaultModel;
    nextMessages.push({
      id: makeId('b'),
      sender: 'bot',
      timestamp: time,
      toolTrace: [
        '200 OK → ctx.waitUntil()',
        `OpenRouter (${activeModel})`,
        `Memory Window: ${nextConvCount}/${config.memoryWindow}`,
      ],
      text: `پیام شما دریافت شد و با مدل ${activeModel} پردازش گردید.\nبرای آزمایش قابلیت‌های اختصاصی، می‌توانید بنویسید: «یک بازی دوز بساز»، «یک تصویر کویر در غروب بکش»، یا «یادت باشه من عاشق کلادفلر هستم».`,
    });
  }

  return {
    ...state,
    users: { ...state.users, [activeId]: currentUser },
    messages: nextMessages,
    apps: nextApps,
    memories: nextMemories,
    nextMemoryId,
    conversationMemoryCount: nextConvCount,
  };
}

export function processSimulatedCallback(
  state: SimulatorState,
  callbackData: string,
  config: BotProjectConfig
): SimulatorState {
  const isAdmin = state.role === 'admin';
  const activeId = isAdmin ? DEMO_ADMIN_CHAT_ID : DEMO_USER_CHAT_ID;
  const currentUser = { ...state.users[activeId] };
  const time = nowTimeLabel();

  if (callbackData === 'open_models') {
    return processSimulatedInput(state, '/model', config);
  }

  if (callbackData.startsWith('model:')) {
    const model = callbackData.slice('model:'.length);
    currentUser.selectedModel = model;
    return {
      ...state,
      users: { ...state.users, [activeId]: currentUser },
      messages: [
        ...state.messages,
        {
          id: makeId('b'),
          sender: 'bot',
          timestamp: time,
          toolTrace: ['answerCallbackQuery()', 'D1 UPDATE selected_model'],
          text: `مدل فعال شما به ${model} تغییر یافت.`,
        },
      ],
    };
  }

  if (callbackData.startsWith('delapp:')) {
    const appId = callbackData.slice('delapp:'.length);
    return {
      ...state,
      apps: state.apps.filter((a) => a.id !== appId),
      messages: [
        ...state.messages,
        {
          id: makeId('b'),
          sender: 'bot',
          timestamp: time,
          toolTrace: ['D1 DELETE FROM apps'],
          text: `وب‌اپ با شناسه ${appId} با موفقیت حذف شد.`,
        },
      ],
    };
  }

  if (callbackData.startsWith('delmem:')) {
    const id = Number(callbackData.slice('delmem:'.length));
    return {
      ...state,
      memories: state.memories.filter((m) => m.id !== id),
      messages: [
        ...state.messages,
        {
          id: makeId('b'),
          sender: 'bot',
          timestamp: time,
          toolTrace: ['D1 DELETE FROM memories'],
          text: `حافظه #${id} حذف شد.`,
        },
      ],
    };
  }

  if (callbackData.startsWith('persona:')) {
    const persona = callbackData.slice('persona:'.length) as SimulatedUser['persona'];
    currentUser.persona = persona;
    const labels: Record<SimulatedUser['persona'], string> = {
      assistant: 'دستیار عمومی',
      developer: 'برنامه‌نویس ارشد',
      tutor: 'معلم صبور',
      creator: 'طراح خلاق و بازی‌ساز',
    };
    return {
      ...state,
      users: { ...state.users, [activeId]: currentUser },
      messages: [
        ...state.messages,
        {
          id: makeId('b'),
          sender: 'bot',
          timestamp: time,
          toolTrace: ['D1 UPDATE users.persona'],
          text: `پرسونای ایجنت به «${labels[persona]}» تغییر یافت.`,
        },
      ],
    };
  }

  return state;
}

export function simulateVoiceMessage(
  state: SimulatorState,
  transcript: string,
  config: BotProjectConfig
): SimulatorState {
  const time = nowTimeLabel();
  const withVoice: SimulatorState = {
    ...state,
    messages: [
      ...state.messages,
      {
        id: makeId('v'),
        sender: 'user',
        text: transcript,
        timestamp: time,
        voiceNote: {
          durationSec: 4,
          transcript,
        },
      },
      {
        id: makeId('t'),
        sender: 'bot',
        timestamp: time,
        toolTrace: ['Telegram getFile()', 'Workers AI @cf/openai/whisper'],
        text: `متن شنیده‌شده از پیام صوتی: «${transcript}»`,
      },
    ],
  };

  // Run normal text pipeline without duplicating user bubble
  const afterPipeline = processSimulatedInput(withVoice, transcript, config);
  const lastBotMessages = afterPipeline.messages.slice(withVoice.messages.length + 1);
  return {
    ...afterPipeline,
    messages: [...withVoice.messages, ...lastBotMessages],
  };
}
