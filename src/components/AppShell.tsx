import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Command, FileCode2, Info, ShieldCheck } from 'lucide-react';
import { CommandPaletteModal, type PaletteCommand } from './CommandPaletteModal';

export type StudioTab = 'diagnostics' | 'preview' | 'export';

export interface StudioMetric {
  label: string;
  value: string;
  detail?: string;
  tone?: 'neutral' | 'pass' | 'warn' | 'fail';
}

interface AppShellProps {
  activeTab: StudioTab;
  onTabChange: (tab: StudioTab) => void;
  metrics: readonly StudioMetric[];
  extraCommands?: readonly PaletteCommand[];
  onEscape?: () => void;
  children: ReactNode;
}

const TABS: readonly { id: StudioTab; label: string }[] = [
  { id: 'diagnostics', label: 'Validate & Diagnostics' },
  { id: 'preview', label: 'Invoice & XML' },
  { id: 'export', label: 'Export' },
];

export function AppShell({
  activeTab,
  onTabChange,
  metrics,
  extraCommands = [],
  onEscape,
  children,
}: AppShellProps) {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const tabRefs = useRef<Partial<Record<StudioTab, HTMLButtonElement | null>>>({});

  const commands = useMemo<PaletteCommand[]>(() => {
    const navCommands: PaletteCommand[] = [
      {
        id: 'nav-diagnostics',
        label: 'Go to Validate & Diagnostics',
        description: 'Open file dropzone, sample selector, and EN 16931 rule diagnostics',
        group: 'Navigation',
        onSelect: () => onTabChange('diagnostics'),
      },
      {
        id: 'nav-preview',
        label: 'Go to Invoice & XML',
        description: 'Inspect structured invoice summary and line-numbered XML source',
        group: 'Navigation',
        onSelect: () => onTabChange('preview'),
      },
      {
        id: 'nav-export',
        label: 'Go to Export',
        description: 'Open printable HTML/PDF, normalized JSON, and XML download tools',
        group: 'Navigation',
        onSelect: () => onTabChange('export'),
      },
    ];
    return [...navCommands, ...extraCommands];
  }, [extraCommands, onTabChange]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen((prev) => !prev);
        return;
      }
      if (event.key === 'Escape') {
        if (paletteOpen) {
          event.preventDefault();
          setPaletteOpen(false);
          triggerRef.current?.focus();
        } else {
          onEscape?.();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onEscape, paletteOpen]);

  const handleTabKeyDown = (index: number, key: string) => {
    let target: (typeof TABS)[number] | undefined;
    if (key === 'ArrowRight') {
      target = TABS[(index + 1) % TABS.length];
    } else if (key === 'ArrowLeft') {
      target = TABS[(index - 1 + TABS.length) % TABS.length];
    } else if (key === 'Home') {
      target = TABS[0];
    } else if (key === 'End') {
      target = TABS[TABS.length - 1];
    }
    if (target) {
      onTabChange(target.id);
      tabRefs.current[target.id]?.focus();
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col overflow-x-hidden">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-1.5 focus:bg-[#0F766E] focus:text-white focus:rounded focus:text-xs focus:font-medium"
      >
        Skip to main content
      </a>

      <header role="banner" className="bg-white border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-3 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-8 h-8 rounded border border-[#0F766E] bg-[#0F766E] text-white flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                <FileCode2 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base font-semibold tracking-tight text-[#0F172A] truncate">
                  OpenEN16931 Studio
                </h1>
                <p className="text-xs text-[#475569] truncate">
                  UBL 2.1 &amp; UN/CEFACT CII Validator
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <button
                ref={triggerRef}
                type="button"
                onClick={() => setPaletteOpen(true)}
                aria-haspopup="dialog"
                aria-expanded={paletteOpen}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:border-[#0F766E] hover:text-[#0F766E] transition-colors"
              >
                <Command className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Commands</span>
                <kbd className="hidden sm:inline font-mono text-[10px] px-1 py-0.5 rounded border border-[#E2E8F0] bg-white text-[#64748B]">
                  Ctrl+K
                </kbd>
              </button>

              <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border border-[#0F766E]/30 bg-[#F0FDFA] text-[#0F766E]">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Browser-Local Only</span>
              </span>
            </div>
          </div>

          <nav aria-label="Workspace sections" className="min-w-0">
            <div
              role="tablist"
              aria-label="Studio views"
              className="flex items-center gap-1 overflow-x-auto border-t border-[#F1F5F9] pt-2.5"
            >
              {TABS.map((tab, index) => {
                const selected = tab.id === activeTab;
                return (
                  <button
                    key={tab.id}
                    ref={(el) => {
                      tabRefs.current[tab.id] = el;
                    }}
                    id={`tab-${tab.id}`}
                    role="tab"
                    type="button"
                    aria-selected={selected}
                    aria-controls={`panel-${tab.id}`}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => onTabChange(tab.id)}
                    onKeyDown={(e) => handleTabKeyDown(index, e.key)}
                    className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded border whitespace-nowrap transition-colors ${
                      selected
                        ? 'bg-[#0F766E] text-white border-[#0F766E]'
                        : 'bg-white text-[#475569] border-[#E2E8F0] hover:text-[#0F172A] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </nav>
        </div>
      </header>

      <main
        id="main-content"
        role="main"
        className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 flex flex-col gap-4 min-w-0"
      >
        <section aria-label="Validation summary metrics" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {metrics.map((metric) => {
            const toneClass =
              metric.tone === 'pass'
                ? 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]'
                : metric.tone === 'warn'
                  ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
                  : metric.tone === 'fail'
                    ? 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
                    : 'border-[#E2E8F0] bg-white text-[#0F172A]';
            return (
              <div
                key={metric.label}
                className={`border rounded-md px-3.5 py-2.5 min-w-0 ${toneClass}`}
              >
                <div className="text-[11px] uppercase tracking-wider font-semibold opacity-75 truncate">
                  {metric.label}
                </div>
                <div className="mt-1 text-base sm:text-lg font-semibold tabular-nums truncate">
                  {metric.value}
                </div>
                {metric.detail ? (
                  <div className="mt-0.5 text-xs opacity-80 tabular-nums truncate">
                    {metric.detail}
                  </div>
                ) : null}
              </div>
            );
          })}
        </section>

        <div
          id={`panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`tab-${activeTab}`}
          className="min-w-0 flex-1 flex flex-col gap-4"
        >
          {children}
        </div>
      </main>

      <footer role="contentinfo" className="bg-white border-t border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
          <div className="flex items-center gap-1.5 min-w-0">
            <Info className="w-3.5 h-3.5 shrink-0 text-[#0F766E]" aria-hidden="true" />
            <span>
              Client-side beta pre-check utility. Not formal tax, legal, or regulatory
              certification.
            </span>
          </div>
          <div className="flex items-center gap-3 font-mono tabular-nums text-[11px] text-[#64748B]">
            <span>Ctrl+K Commands</span>
            <span>Esc Close</span>
            <span>Zero network calls</span>
          </div>
        </div>
      </footer>

      {paletteOpen ? (
        <CommandPaletteModal
          onClose={() => {
            setPaletteOpen(false);
            triggerRef.current?.focus();
          }}
          commands={commands}
        />
      ) : null}
    </div>
  );
}
