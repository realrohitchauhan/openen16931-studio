import { AlertTriangle, ShieldAlert, X } from 'lucide-react';
import type { RamGuardEvaluation } from '../core';

interface RamGuardDialogProps {
  filename: string;
  evaluation: RamGuardEvaluation;
  onCancel: () => void;
  onProceed?: () => void;
}

export function RamGuardDialog({
  filename,
  evaluation,
  onCancel,
  onProceed,
}: RamGuardDialogProps) {
  const isBlocked = evaluation.action === 'block';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 px-3"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onCancel();
        }
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="ram-guard-title"
        aria-describedby="ram-guard-desc"
        className="w-full max-w-md bg-white border border-[#E2E8F0] rounded-md p-5 flex flex-col gap-3"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-8 h-8 rounded border flex items-center justify-center shrink-0 ${
                isBlocked
                  ? 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
                  : 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
              }`}
              aria-hidden="true"
            >
              {isBlocked ? (
                <ShieldAlert className="w-4 h-4" />
              ) : (
                <AlertTriangle className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <h2 id="ram-guard-title" className="text-sm font-semibold text-[#0F172A]">
                {evaluation.title}
              </h2>
              <p className="text-xs font-mono text-[#64748B] truncate">{filename}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="Close memory guard dialog"
            className="p-1 rounded border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A]"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <p id="ram-guard-desc" className="text-xs sm:text-sm text-[#475569] leading-relaxed">
          {evaluation.reason}
        </p>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#F1F5F9]">
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1.5 text-xs font-medium rounded border border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#F8FAFC]"
          >
            {isBlocked ? 'Dismiss' : 'Cancel'}
          </button>
          {!isBlocked && onProceed ? (
            <button
              type="button"
              onClick={onProceed}
              className="px-3 py-1.5 text-xs font-medium rounded border border-[#0F766E] bg-[#0F766E] text-white hover:bg-[#0D5E57]"
            >
              Load Locally Anyway
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
