import type { BotProjectConfig, GeneratedFile } from '../types/studio';
import {
  renderCryptoTs,
  renderDbTs,
  renderIncrementalMigrations,
  renderSchemaSql,
  renderTelegramTs,
  renderTypesTs,
  renderWorkerPackageJson,
  renderWorkerTsconfig,
  renderWranglerJsonc,
} from './workerTemplatesCore';
import {
  renderGithubWorkflow,
  renderIndexTs,
  renderOpenRouterTs,
  renderPanelTs,
  renderReadmeMd,
  renderToolsIndexTs,
} from './workerTemplatesAgent';

export function generateWorkerProject(config: BotProjectConfig): GeneratedFile[] {
  const files: GeneratedFile[] = [
    {
      path: 'wrangler.jsonc',
      language: 'json',
      phaseTag: 'فاز ۱ تا ۵',
      summary: 'پیکربندی Cloudflare Worker، اتصال دیتابیس D1، Workers AI و متغیرها',
      content: renderWranglerJsonc(config),
    },
    {
      path: 'schema.sql',
      language: 'sql',
      phaseTag: 'دیتابیس D1',
      summary: 'اسکیما کامل جداول users، messages، apps، memories و settings با ایندکس‌ها',
      content: renderSchemaSql(config),
    },
    {
      path: 'migrations/incremental_phases.sql',
      language: 'sql',
      phaseTag: 'مهاجرت فازی',
      summary: 'کوئری‌های ارتقای تدریجی برای پایگاه‌داده‌ای که از فاز ۱ شروع شده است',
      content: renderIncrementalMigrations(config),
    },
    {
      path: 'package.json',
      language: 'json',
      phaseTag: 'صفر وابستگی',
      summary: 'اسکریپت‌های توسعه و استقرار بدون هیچ پکیج اجرایی (Zero Runtime Deps)',
      content: renderWorkerPackageJson(config),
    },
    {
      path: 'tsconfig.json',
      language: 'json',
      phaseTag: 'تایپ‌اسکریپت',
      summary: 'تنظیمات کامپایلر تایپ‌اسکریپت سازگار با Cloudflare Workers Types',
      content: renderWorkerTsconfig(),
    },
    {
      path: 'src/types.ts',
      language: 'typescript',
      phaseTag: 'فاز ۱ تا ۵',
      summary: 'تعریف کامل Env، جداول D1، آپدیت‌های تلگرام و پیام‌های OpenRouter',
      content: renderTypesTs(config),
    },
    {
      path: 'src/crypto.ts',
      language: 'typescript',
      phaseTag: 'امنیت',
      summary: 'رمزنگاری AES-GCM، مقایسه زمان‌ثابت و اعتبارسنجی HMAC-SHA256 مینی‌اپ',
      content: renderCryptoTs(config),
    },
    {
      path: 'src/db.ts',
      language: 'typescript',
      phaseTag: 'دیتابیس D1',
      summary: 'لایه دسترسی امن و پارامتری به D1 برای سهمیه، حافظه، وب‌اپ و تنظیمات ادمین',
      content: renderDbTs(config),
    },
    {
      path: 'src/telegram.ts',
      language: 'typescript',
      phaseTag: 'تلگرام API',
      summary: 'ارسال و تقسیم پیام بالای ۴۰۰۰ کاراکتر، حذف امن کلید، ویس و ارسال تصویر',
      content: renderTelegramTs(config),
    },
    {
      path: 'src/openrouter.ts',
      language: 'typescript',
      phaseTag: 'هسته ایجنت',
      summary: 'حلقه چندمرحله‌ای فراخوانی ابزارها (Tool Calling) و کش لیست مدل‌های OpenRouter',
      content: renderOpenRouterTs(config),
    },
    {
      path: 'src/tools/index.ts',
      language: 'typescript',
      phaseTag: 'ابزارهای ماژولار',
      summary: 'رجیستری ابزارها: زمان، ساخت وب‌اپ، تصویر Flux، حافظه بلندمدت، خواندن وب و جستجو',
      content: renderToolsIndexTs(config),
    },
  ];

  if (config.phases.phase5MiniApp) {
    files.push({
      path: 'src/panel.ts',
      language: 'typescript',
      phaseTag: 'فاز ۵',
      summary: 'رابط کاربری تک‌فایل راست‌به‌چپ مینی‌اپ داخلی (/panel) برای کاربر و ادمین',
      content: renderPanelTs(config),
    });
  }

  files.push({
    path: 'src/index.ts',
    language: 'typescript',
    phaseTag: 'نقطه ورود',
    summary: 'مسیریابی وب‌هوک با ctx.waitUntil، دستورات فارسی، /app/:id و API مینی‌اپ',
    content: renderIndexTs(config),
  });

  if (config.phases.enableGithubActions) {
    files.push({
      path: '.github/workflows/deploy.yml',
      language: 'yaml',
      phaseTag: 'CI/CD',
      summary: 'استقرار خودکار روی کلادفلر با هر Push به شاخه main در گیت‌هاب',
      content: renderGithubWorkflow(config),
    });
  }

  files.push({
    path: 'README.md',
    language: 'markdown',
    phaseTag: 'مستندات',
    summary: 'راهنمای کامل راه‌اندازی D1، تنظیم Secrets و فعال‌سازی وب‌هوک',
    content: renderReadmeMd(config),
  });

  return files;
}

export function getProjectMetrics(files: GeneratedFile[]): {
  fileCount: number;
  totalLines: number;
  runtimeDependencies: number;
} {
  const totalLines = files.reduce(
    (sum, file) => sum + file.content.split('\n').length,
    0
  );
  return {
    fileCount: files.length,
    totalLines,
    runtimeDependencies: 0,
  };
}
