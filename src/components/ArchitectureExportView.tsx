import {Check, Copy, Download, FileCode2, FolderTree} from 'lucide-react';
import {useState} from 'react';
import {ANGULAR_JAVA_FILES, BlueprintFile} from '../data/angularJavaBlueprint';

interface ArchitectureExportViewProps {
  bindControl: (
    id: string,
    label: string,
    onActivate: () => void,
    opts?: {role?: string; hint?: string},
  ) => Record<string, unknown>;
}

export function ArchitectureExportView({bindControl}: ArchitectureExportViewProps) {
  const [selectedFile, setSelectedFile] = useState<BlueprintFile>(ANGULAR_JAVA_FILES[0]);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(selectedFile.content);
      setCopiedPath(selectedFile.path);
      window.setTimeout(() => setCopiedPath(null), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleDownloadFile = () => {
    const filename = selectedFile.path.split('/').pop() || 'file.txt';
    const blob = new Blob([selectedFile.content], {type: 'text/plain;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const layers = [
    'Guide',
    'Backend (Java 21 · Spring Boot)',
    'Frontend (Angular 19)',
  ] as const;

  return (
    <section aria-labelledby="blueprint-heading" className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            id="blueprint-heading"
            className="font-display text-3xl font-semibold tracking-tight text-slate-900 text-balance dark:text-white"
          >
            Angular 19 & Java 21 Project Files
          </h1>
          <p className="mt-1.5 max-w-3xl text-sm text-slate-600 dark:text-slate-400">
            This live preview runs on Node.js because the hosted sandbox does not include a JVM or Angular CLI. The complete Angular 19 + Java 21 Spring Boot project has also been created in the workspace under{' '}
            <code className="rounded bg-slate-200/70 px-1.5 py-0.5 text-xs text-slate-800 dark:bg-slate-800 dark:text-slate-200">
              /boli-guru-angular-java
            </code>{' '}
            and can be inspected or downloaded below.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* File Tree Navigation */}
        <aside className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <FolderTree className="h-4 w-4 text-slate-500" aria-hidden="true" />
            <span>Workspace Project Structure</span>
          </div>

          <div className="space-y-5">
            {layers.map((layer) => {
              const group = ANGULAR_JAVA_FILES.filter((f) => f.layer === layer);
              return (
                <div key={layer}>
                  <h2 className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {layer}
                  </h2>
                  <ul className="space-y-1">
                    {group.map((file) => {
                      const active = file.path === selectedFile.path;
                      const shortName = file.path.replace('boli-guru-angular-java/', '');
                      return (
                        <li key={file.path}>
                          <button
                            type="button"
                            className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left font-mono text-xs transition-colors cursor-pointer ${
                              active
                                ? 'bg-blue-50 font-semibold text-blue-800 dark:bg-blue-950/70 dark:text-blue-300'
                                : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
                            }`}
                            {...bindControl(
                              `file-${file.path}`,
                              `Open ${shortName}`,
                              () => setSelectedFile(file),
                              {role: 'File item', hint: file.summary},
                            )}
                          >
                            <FileCode2 className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden="true" />
                            <span className="truncate">{shortName}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
        </aside>

        {/* Source Viewer */}
        <div className="rounded-xl border border-slate-200 bg-white lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <div className="min-w-0">
              <div className="truncate font-mono text-xs font-semibold text-slate-900 dark:text-white">
                {selectedFile.path}
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {selectedFile.summary}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                {...bindControl('copy-blueprint-file', 'Copy file source', handleCopy, {
                  role: 'Button',
                  hint: 'Copies the currently displayed source code',
                })}
              >
                {copiedPath === selectedFile.path ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{copiedPath === selectedFile.path ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
                {...bindControl(
                  'download-blueprint-file',
                  'Download source file',
                  handleDownloadFile,
                  {role: 'Button', hint: 'Downloads this source file to your computer'},
                )}
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Download</span>
              </button>
            </div>
          </div>

          <pre className="max-h-[600px] overflow-auto bg-slate-950 p-5 font-mono text-xs leading-relaxed text-slate-100 rounded-b-xl">
            <code>{selectedFile.content}</code>
          </pre>
        </div>
      </div>
    </section>
  );
}
