const env = require('./env');

const shouldLog = (level) => {
  if (env.isTest && level !== 'error') {
    return false;
  }
  return true;
};

const logger = {
  info: (...args) => {
    if (shouldLog('info')) console.info('[INFO]', ...args);
  },
  warn: (...args) => {
    if (shouldLog('warn')) console.warn('[WARN]', ...args);
  },
  error: (...args) => {
    if (shouldLog('error')) console.error('[ERROR]', ...args);
  },
  debug: (...args) => {
    if (env.nodeEnv === 'development' && shouldLog('debug')) {
      console.debug('[DEBUG]', ...args);
    }
  },
};

module.exports = logger;

