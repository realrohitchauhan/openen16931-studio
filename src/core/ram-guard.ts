export interface RamGuardConfig {
  warnBytes: number;
  hardLimitBytes: number;
}

export const DEFAULT_RAM_GUARD_CONFIG: RamGuardConfig = {
  warnBytes: 2 * 1024 * 1024, // 2 MiB
  hardLimitBytes: 15 * 1024 * 1024, // 15 MiB
};

export type RamGuardAction = 'allow' | 'warn' | 'block';

export interface RamGuardEvaluation {
  action: RamGuardAction;
  byteSize: number;
  formattedSize: string;
  warnBytes: number;
  hardLimitBytes: number;
  title: string;
  reason: string;
}

export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return '0 B';
  }
  if (bytes < 1024) {
    return `${Math.round(bytes)} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function evaluateFileMemoryGuard(
  byteSize: number,
  partialConfig?: Partial<RamGuardConfig>,
): RamGuardEvaluation {
  const config: RamGuardConfig = {
    ...DEFAULT_RAM_GUARD_CONFIG,
    ...partialConfig,
  };
  const formattedSize = formatByteSize(byteSize);

  if (byteSize > config.hardLimitBytes) {
    return {
      action: 'block',
      byteSize,
      formattedSize,
      warnBytes: config.warnBytes,
      hardLimitBytes: config.hardLimitBytes,
      title: `File exceeds ${formatByteSize(config.hardLimitBytes)} browser memory limit`,
      reason: `Selected file is ${formattedSize}. To keep your browser tab responsive and prevent out-of-memory crashes, OpenEN16931 Studio blocks files larger than ${formatByteSize(config.hardLimitBytes)} before decoding into memory. Oversized invoices typically embed large Base64 attachments.`,
    };
  }

  if (byteSize >= config.warnBytes) {
    return {
      action: 'warn',
      byteSize,
      formattedSize,
      warnBytes: config.warnBytes,
      hardLimitBytes: config.hardLimitBytes,
      title: `Large XML file (${formattedSize})`,
      reason: `Files at or above ${formatByteSize(config.warnBytes)} may take several seconds to parse and render line-by-line in browser memory. Continue loading locally?`,
    };
  }

  return {
    action: 'allow',
    byteSize,
    formattedSize,
    warnBytes: config.warnBytes,
    hardLimitBytes: config.hardLimitBytes,
    title: 'Within local memory budget',
    reason: `File size (${formattedSize}) is safe to parse locally.`,
  };
}

export type ReadFileGuardOutcome =
  | { status: 'loaded'; text: string; evaluation: RamGuardEvaluation }
  | { status: 'confirm-needed'; evaluation: RamGuardEvaluation }
  | { status: 'blocked'; evaluation: RamGuardEvaluation };

export async function readFileWithRamGuard(
  file: Pick<File, 'size' | 'text'>,
  options?: {
    allowWarned?: boolean;
    config?: Partial<RamGuardConfig>;
  },
): Promise<ReadFileGuardOutcome> {
  const evaluation = evaluateFileMemoryGuard(file.size, options?.config);
  if (evaluation.action === 'block') {
    return { status: 'blocked', evaluation };
  }
  if (evaluation.action === 'warn' && !options?.allowWarned) {
    return { status: 'confirm-needed', evaluation };
  }
  const text = await file.text();
  return { status: 'loaded', text, evaluation };
}
