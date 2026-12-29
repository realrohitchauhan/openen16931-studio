import { useEffect, useMemo, useRef, useState } from 'react';
import { Command, CornerDownLeft, Search, X } from 'lucide-react';

export interface PaletteCommand {
  id: string;
  label: string;
  description: string;
  shortcut?: string;
  group: 'Navigation' | 'Samples' | 'Actions';
  onSelect: () => void;
}

interface CommandPaletteModalProps {
  onClose: () => void;
  commands: readonly PaletteCommand[];
}

export function CommandPaletteModal({
  onClose,
  commands,
}: CommandPaletteModalProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return commands;
    }
    return commands.filter(
      (cmd) =>
        cmd.label.toLowerCase().includes(q) ||
        cmd.description.toLowerCase().includes(q) ||
        cmd.group.toLowerCase().includes(q),
    );
  }, [commands, query]);

  useEffect(() => {
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const clampedIndex =
    filtered.length === 0 ? 0 : Math.min(activeIndex, filtered.length - 1);

  const executeActive = () => {
    const target = filtered[clampedIndex];
    if (!target) {
      return;
    }
    target.onSelect();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#0F172A]/45 px-3 pt-16 sm:pt-24"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="command-palette-title"
        className="w-full max-w-lg bg-white border border-[#E2E8F0] rounded-md overflow-hidden"
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            onClose();
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActiveIndex((prev) =>
              filtered.length === 0 ? 0 : (prev + 1) % filtered.length,
            );
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIndex((prev) =>
              filtered.length === 0
                ? 0
                : (prev - 1 + filtered.length) % filtered.length,
            );
          } else if (e.key === 'Enter') {
            e.preventDefault();
            executeActive();
          }
        }}
      >
        <h2 id="command-palette-title" className="sr-only">
          Quick Command Palette
        </h2>
        <div className="flex items-center gap-2 px-3 py-2.5 border-b border-[#E2E8F0]">
          <Search className="w-4 h-4 text-[#64748B] shrink-0" aria-hidden="true" />
          <label htmlFor="command-palette-input" className="sr-only">
            Filter commands
          </label>
          <input
            ref={inputRef}
            id="command-palette-input"
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Jump to view, load demo invoice, or run export..."
            aria-controls="command-palette-list"
            aria-activedescendant={
              filtered[clampedIndex]
                ? `command-opt-${filtered[clampedIndex].id}`
                : undefined
            }
            className="w-full min-w-0 text-sm text-[#0F172A] placeholder:text-[#94A3B8] bg-transparent focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="p-1 rounded border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC] shrink-0"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <ul
          id="command-palette-list"
          role="listbox"
          aria-label="Available commands"
          className="max-h-72 overflow-y-auto divide-y divide-[#F1F5F9]"
        >
          {filtered.length === 0 ? (
            <li className="px-4 py-6 text-center text-sm text-[#64748B]">
              No matching commands found.
            </li>
          ) : (
            filtered.map((cmd, index) => {
              const isSelected = index === clampedIndex;
              return (
                <li
                  key={cmd.id}
                  id={`command-opt-${cmd.id}`}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => {
                    cmd.onSelect();
                    onClose();
                  }}
                  className={`px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer ${
                    isSelected ? 'bg-[#F0FDFA] text-[#0F766E]' : 'bg-white text-[#0F172A]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{cmd.label}</div>
                    <div className="text-xs text-[#64748B] truncate">{cmd.description}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[11px] font-mono px-1.5 py-0.5 rounded border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                      {cmd.group}
                    </span>
                    {isSelected ? (
                      <CornerDownLeft className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                    ) : null}
                  </div>
                </li>
              );
            })
          )}
        </ul>

        <div className="px-3.5 py-2 bg-[#F8FAFC] border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
          <span className="inline-flex items-center gap-1">
            <Command className="w-3 h-3" aria-hidden="true" />
            <span>Up/Down to navigate, Enter to run</span>
          </span>
          <span className="font-mono">Esc to close</span>
        </div>
      </div>
    </div>
  );
}
