import { useEffect, useMemo, useState } from 'react';
import {
  Code2,
  Download,
  Layers,
  Menu,
  MessageSquare,
  Moon,
  Rocket,
  Smartphone,
  Sun,
  X,
} from 'lucide-react';
import {
  DEFAULT_PROJECT_CONFIG,
  type BotProjectConfig,
  type SimulatorState,
  type StudioTab,
} from './types/studio';
import { generateWorkerProject, getProjectMetrics } from './utils/workerGenerator';
import { createInitialSimulatorState } from './utils/botSimulator';
import { triggerZipDownload } from './utils/zipBuilder';
import ArchitectView from './components/ArchitectView';
import CodeExplorerView from './components/CodeExplorerView';
import BotSimulatorView from './components/BotSimulatorView';
import MiniAppPreviewView from './components/MiniAppPreviewView';
import DeployCenterView from './components/DeployCenterView';

const CONFIG_STORAGE_KEY = 'cf_tg_agent_studio_config_v1';
const THEME_STORAGE_KEY = 'cf_tg_agent_studio_theme_v1';

const NAV_ITEMS: Array<{
  id: StudioTab;
  label: string;
  breadcrumb: string;
  icon: typeof Layers;
}> = [
  { id: 'architect', label: 'معماری و پیکربندی', breadcrumb: 'معماری و فازها', icon: Layers },
  { id: 'code', label: 'سورس‌کد کامل', breadcrumb: 'کد Cloudflare Workers', icon: Code2 },
  { id: 'simulator', label: 'شبیه‌ساز تلگرام', breadcrumb: 'آزمایش زنده ربات', icon: MessageSquare },
  { id: 'miniapp', label: 'مینی‌اپ داخلی', breadcrumb: 'پیش‌نمایش GET /panel', icon: Smartphone },
  { id: 'deploy', label: 'استقرار و وب‌هوک', breadcrumb: 'مرکز دیپلوی کلادفلر', icon: Rocket },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<StudioTab>('architect');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  const [config, setConfig] = useState<BotProjectConfig>(() => {
    try {
      const saved = localStorage.getItem(CONFIG_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as BotProjectConfig;
        return {
          ...DEFAULT_PROJECT_CONFIG,
          ...parsed,
          phases: { ...DEFAULT_PROJECT_CONFIG.phases, ...parsed.phases, phase1Core: true },
        };
      }
    } catch {
      // fallback to defaults
    }
    return DEFAULT_PROJECT_CONFIG;
  });

  const [simState, setSimState] = useState<SimulatorState>(() =>
    createInitialSimulatorState(config)
  );

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
    } catch {
      // ignore
    }
    setSimState((prev) => ({
      ...prev,
      adminSettings: {
        ...prev.adminSettings,
        freeDailyLimit: config.freeDailyLimit,
        freeDailyImageLimit: config.freeDailyImageLimit,
        defaultModel: config.defaultModel,
      },
    }));
  }, [config]);

  const generatedFiles = useMemo(() => generateWorkerProject(config), [config]);
  const metrics = useMemo(() => getProjectMetrics(generatedFiles), [generatedFiles]);

  const handleDownloadZip = () => {
    const safeName = config.workerName || 'telegram-edge-agent';
    triggerZipDownload(
      `${safeName}.zip`,
      generatedFiles.map((f) => ({ path: f.path, content: f.content }))
    );
  };

  const activeNav = NAV_ITEMS.find((item) => item.id === activeTab) ?? NAV_ITEMS[0];

  const handleSelectTab = (tab: StudioTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar (256px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 sticky top-0 h-screen">
        <div className="h-16 px-5 border-b border-slate-200 dark:border-slate-800 flex items-center">
          <span className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap">
            استودیو ایجنت تلگرام
          </span>
        </div>

        <nav aria-label="ناوبری اصلی استودیو" className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1.5">
            <div className="flex justify-between">
              <span>خروجی پروژه</span>
              <span className="tabular-nums font-medium text-slate-800 dark:text-slate-200">
                {metrics.fileCount.toLocaleString('fa-IR')} فایل
              </span>
            </div>
            <div className="flex justify-between">
              <span>وابستگی اجرایی</span>
              <span className="tabular-nums font-medium text-emerald-700 dark:text-emerald-400">
                ۰ پکیج
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDarkMode((d) => !d)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            {darkMode ? 'تغییر به حالت روشن' : 'تغییر به حالت تیره'}
          </button>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="منوی ناوبری"
          className="fixed inset-0 z-50 lg:hidden flex"
        >
          <div className="w-72 max-w-[82vw] bg-white dark:bg-slate-900 h-full border-l border-slate-200 dark:border-slate-800 flex flex-col">
            <div className="h-14 px-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900 dark:text-slate-50">
                استودیو ایجنت تلگرام
              </span>
              <button
                type="button"
                aria-label="بستن منو"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTab(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium ${
                      active
                        ? 'bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setDarkMode((d) => !d)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                {darkMode ? 'حالت روشن' : 'حالت تیره'}
              </button>
            </div>
          </div>
          <button
            type="button"
            aria-label="بستن پس‌زمینه منو"
            onClick={() => setMobileMenuOpen(false)}
            className="flex-1 bg-slate-950/50"
          />
        </div>
      )}

      {/* Main Workspace Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean SaaS Top Bar: Breadcrumb + Single Primary CTA */}
        <header className="h-14 lg:h-16 px-4 sm:px-6 lg:px-8 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="باز کردن منوی ناوبری"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -mr-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400 hidden sm:inline ltr-code">
                {config.workerName}
              </span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {activeNav.breadcrumb}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDownloadZip}
            className="inline-flex items-center gap-2 rounded-lg bg-orange-600 text-white px-4 py-2 text-xs sm:text-sm font-medium hover:bg-orange-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            دانلود پروژه ZIP
          </button>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          {activeTab === 'architect' && (
            <ArchitectView
              config={config}
              fileCount={metrics.fileCount}
              totalLines={metrics.totalLines}
              onChange={setConfig}
              onNavigate={handleSelectTab}
            />
          )}
          {activeTab === 'code' && <CodeExplorerView files={generatedFiles} />}
          {activeTab === 'simulator' && (
            <BotSimulatorView
              config={config}
              simState={simState}
              onUpdateSim={setSimState}
              onNavigate={handleSelectTab}
            />
          )}
          {activeTab === 'miniapp' && (
            <MiniAppPreviewView
              config={config}
              simState={simState}
              onUpdateSim={setSimState}
            />
          )}
          {activeTab === 'deploy' && <DeployCenterView config={config} />}
        </main>
      </div>
    </div>
  );
}
