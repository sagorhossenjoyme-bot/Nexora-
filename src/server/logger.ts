import fs from 'node:fs';
import path from 'node:path';

export type LogLevel = 'info' | 'warn' | 'error';

export interface StructuredLogEntry {
  timestamp: string;
  level: LogLevel;
  event: string;
  requestId?: string;
  details?: Record<string, unknown>;
}

const LOG_DIR = path.resolve(process.cwd(), 'nexora-v3', 'logs');

export function logEvent(
  level: LogLevel,
  event: string,
  details?: Record<string, unknown>,
  requestId?: string,
): void {
  const entry: StructuredLogEntry = {
    timestamp: new Date().toISOString(),
    level,
    event,
    ...(requestId ? { requestId } : {}),
    ...(details ? { details } : {}),
  };

  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else {
    console.log(line);
  }

  try {
    fs.mkdirSync(LOG_DIR, { recursive: true });
    fs.appendFileSync(path.join(LOG_DIR, 'nexora-server.log'), `${line}\n`, 'utf8');
  } catch {
    // Non-fatal if filesystem log directory is read-only
  }
}
