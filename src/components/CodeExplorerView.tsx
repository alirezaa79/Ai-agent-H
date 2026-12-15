import { useMemo, useState } from 'react';
import { Check, Copy, FileCode2, Search } from 'lucide-react';
import type { GeneratedFile } from '../types/studio';

interface CodeExplorerViewProps {
  files: GeneratedFile[];
}

export default function CodeExplorerView({ files }: CodeExplorerViewProps) {
  const [selectedPath, setSelectedPath] = useState<string>(files[0]?.path ?? 'wrangler.jsonc');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const filteredFiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return files;
    return files.filter(
      (f) =>
        f.path.toLowerCase().includes(q) ||
        f.summary.toLowerCase().includes(q) ||
        f.phaseTag.toLowerCase().includes(q)
    );
  }, [files, searchQuery]);

  const activeFile =
    files.find((f) => f.path === selectedPath) ?? filteredFiles[0] ?? files[0];

  const handleCopy = async (file: GeneratedFile) => {
    try {
      await navigator.clipboard.writeText(file.content);
      setCopiedPath(file.path);
      setTimeout(() => setCopiedPath(null), 1800);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  const lines = activeFile ? activeFile.content.split('\n') : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
            سورس‌کد کامل پروژه Cloudflare Workers
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            صفر وابستگی اجرایی · بدون کامنت TODO · آماده قرارگیری در گیت‌هاب و اجرای مستقیم{' '}
            <code className="ltr-code font-mono text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
              npx wrangler deploy
            </code>
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            const schema = files.find((f) => f.path === 'schema.sql');
            if (schema) void handleCopy(schema);
          }}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 px-3.5 py-2 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          {copiedPath === 'schema.sql' ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              اسکیما D1 کپی شد
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              کپی سریع schema.sql
            </>
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* File Tree */}
        <aside className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="p-3 border-b border-slate-200 dark:border-slate-800">
            <label htmlFor="file-search" className="sr-only">
              جستجو در فایل‌های پروژه
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="file-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="جستجوی فایل (مثلاً schema، panel، tools)..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pr-9 pl-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500/40"
              />
            </div>
          </div>

          <div className="max-h-[560px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
            {filteredFiles.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                فایلی با این عبارت پیدا نشد.
              </div>
            ) : (
              filteredFiles.map((file) => {
                const isSelected = activeFile?.path === file.path;
                const lineCount = file.content.split('\n').length;
                return (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => setSelectedPath(file.path)}
                    className={`w-full text-right px-4 py-3 transition-colors flex flex-col gap-1 ${
                      isSelected
                        ? 'bg-orange-50/70 dark:bg-orange-950/30 text-slate-900 dark:text-slate-50'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 font-mono text-xs font-semibold ltr-code truncate">
                        <FileCode2
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isSelected ? 'text-orange-600 dark:text-orange-400' : 'text-slate-400'
                          }`}
                        />
                        {file.path}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                        {lineCount}L
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                      {file.phaseTag} · {file.summary}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Code Viewer */}
        <section className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          {activeFile && (
            <>
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-900">
                <div className="min-w-0 text-right">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    <span className="font-mono ltr-code inline-block">{activeFile.path}</span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {activeFile.phaseTag} · {lines.length.toLocaleString('fa-IR')} خط · {activeFile.summary}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(activeFile)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
                >
                  {copiedPath === activeFile.path ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      کپی شد
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      کپی فایل
                    </>
                  )}
                </button>
              </div>

              <div className="ltr-code overflow-auto max-h-[580px] bg-slate-950 text-slate-100 text-xs leading-6 font-mono">
                <table className="w-full border-collapse">
                  <tbody>
                    {lines.map((line, idx) => (
                      <tr key={idx} className="hover:bg-slate-900/70">
                        <td className="select-none text-right pr-4 pl-3 text-slate-600 w-12 align-top tabular-nums border-r border-slate-800/80">
                          {idx + 1}
                        </td>
                        <td className="px-4 whitespace-pre text-slate-200">{line || ' '}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
