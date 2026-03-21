// Production-safe logging utility
const isDevelopment = import.meta.env.MODE === 'development';

class Logger {
  log(...args) {
    if (isDevelopment) {
      console.log('[LOG]', ...args);
    }
  }

  info(...args) {
    if (isDevelopment) {
      console.info('[INFO]', ...args);
    }
  }

  warn(...args) {
    if (isDevelopment) {
      console.warn('[WARN]', ...args);
    } else {
      // In production, send to error tracking service
      this.sendToErrorTracking('warn', args);
    }
  }

  error(...args) {
    if (isDevelopment) {
      console.error('[ERROR]', ...args);
    } else {
      // In production, send to error tracking service
      this.sendToErrorTracking('error', args);
    }
  }

  sendToErrorTracking(level, args) {
    // TODO: Integrate with error tracking service (Sentry, LogRocket, etc.)
    // For now, just log to console in production for critical errors
    if (level === 'error') {
      console.error('[ERROR]', ...args);
    }
  }
}

export const logger = new Logger();
