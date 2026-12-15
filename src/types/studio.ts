export type StudioTab =
  | 'architect'
  | 'code'
  | 'simulator'
  | 'miniapp'
  | 'deploy';

export interface PhaseFlags {
  phase1Core: true; // Always enabled
  phase2WebApps: boolean;
  phase3Multimodal: boolean;
  phase4MemoryWeb: boolean;
  phase5MiniApp: boolean;
  // Creative architectural upgrades
  enableTavilySearch: boolean;
  enablePersonas: boolean;
  enableRateLimiter: boolean;
  enableGithubActions: boolean;
}

export interface BotProjectConfig {
  botDisplayName: string;
  workerName: string;
  d1DatabaseName: string;
  defaultModel: string;
  freeDailyLimit: number;
  freeDailyImageLimit: number;
  memoryWindow: number;
  maxLongTermMemories: number;
  rateLimitSeconds: number;
  defaultPersona: 'assistant' | 'developer' | 'tutor' | 'creator';
  phases: PhaseFlags;
}

export interface GeneratedFile {
  path: string;
  language: 'typescript' | 'sql' | 'json' | 'yaml' | 'markdown';
  phaseTag: string;
  summary: string;
  content: string;
}

export interface OpenRouterModelInfo {
  id: string;
  name: string;
  provider: string;
  contextLength: string;
  tier: 'free' | 'standard' | 'flagship';
  supportsVision: boolean;
  supportsTools: boolean;
}

export interface SimulatedWebApp {
  id: string;
  chatId: number;
  title: string;
  html: string;
  createdAt: string;
}

export interface SimulatedMemory {
  id: number;
  chatId: number;
  content: string;
  createdAt: string;
}

export interface SimulatedUser {
  chatId: number;
  username: string;
  fullName: string;
  hasCustomKey: boolean;
  maskedKey: string | null;
  encryptedKeyPreview: string | null;
  selectedModel: string;
  persona: 'assistant' | 'developer' | 'tutor' | 'creator';
  dailyCount: number;
  dailyImageCount: number;
  isBanned: boolean;
  lastActiveAt: string;
}

export interface InlineKeyboardButton {
  text: string;
  callbackData?: string;
  webAppUrl?: string;
  webAppId?: string;
  externalUrl?: string;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'bot' | 'system';
  text: string;
  timestamp: string;
  deleted?: boolean;
  toolTrace?: string[];
  inlineKeyboard?: InlineKeyboardButton[][];
  generatedImage?: {
    englishPrompt: string;
    caption: string;
    accentColor: string;
    sceneType: 'landscape' | 'cyber' | 'minimal' | 'portrait';
  };
  voiceNote?: {
    durationSec: number;
    transcript: string;
  };
}

export interface AdminDynamicSettings {
  freeDailyLimit: number;
  freeDailyImageLimit: number;
  defaultModel: string;
}

export interface SimulatorState {
  role: 'user' | 'admin';
  activeChatId: number;
  users: Record<number, SimulatedUser>;
  messages: ChatMessage[];
  conversationMemoryCount: number;
  apps: SimulatedWebApp[];
  memories: SimulatedMemory[];
  nextMemoryId: number;
  adminSettings: AdminDynamicSettings;
}

export const CURATED_MODELS: OpenRouterModelInfo[] = [
  {
    id: 'openrouter/free',
    name: 'OpenRouter Free Router',
    provider: 'OpenRouter',
    contextLength: '128K',
    tier: 'free',
    supportsVision: true,
    supportsTools: true,
  },
  {
    id: 'google/gemini-2.5-flash',
    name: 'Gemini 2.5 Flash',
    provider: 'Google',
    contextLength: '1M',
    tier: 'standard',
    supportsVision: true,
    supportsTools: true,
  },
  {
    id: 'deepseek/deepseek-chat-v3-0324:free',
    name: 'DeepSeek V3 (Free)',
    provider: 'DeepSeek',
    contextLength: '128K',
    tier: 'free',
    supportsVision: false,
    supportsTools: true,
  },
  {
    id: 'anthropic/claude-3.7-sonnet',
    name: 'Claude 3.7 Sonnet',
    provider: 'Anthropic',
    contextLength: '200K',
    tier: 'flagship',
    supportsVision: true,
    supportsTools: true,
  },
  {
    id: 'openai/gpt-4.1-mini',
    name: 'GPT-4.1 Mini',
    provider: 'OpenAI',
    contextLength: '1M',
    tier: 'standard',
    supportsVision: true,
    supportsTools: true,
  },
  {
    id: 'meta-llama/llama-4-scout:free',
    name: 'Llama 4 Scout (Free)',
    provider: 'Meta',
    contextLength: '512K',
    tier: 'free',
    supportsVision: true,
    supportsTools: true,
  },
  {
    id: 'qwen/qwen-2.5-coder-32b-instruct',
    name: 'Qwen 2.5 Coder 32B',
    provider: 'Qwen',
    contextLength: '128K',
    tier: 'standard',
    supportsVision: false,
    supportsTools: true,
  },
];

export const DEFAULT_PROJECT_CONFIG: BotProjectConfig = {
  botDisplayName: 'هوش‌یار کلادفلر',
  workerName: 'telegram-edge-agent',
  d1DatabaseName: 'telegram-agent-db',
  defaultModel: 'openrouter/free',
  freeDailyLimit: 15,
  freeDailyImageLimit: 3,
  memoryWindow: 12,
  maxLongTermMemories: 20,
  rateLimitSeconds: 3,
  defaultPersona: 'assistant',
  phases: {
    phase1Core: true,
    phase2WebApps: true,
    phase3Multimodal: true,
    phase4MemoryWeb: true,
    phase5MiniApp: true,
    enableTavilySearch: true,
    enablePersonas: true,
    enableRateLimiter: true,
    enableGithubActions: true,
  },
};
