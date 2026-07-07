const { trace, context } = require('@opentelemetry/api');
const { correlationStore } = require('./context');

function getContextTelemetry() {
  try {
    const currentSpan = trace.getSpan(context.active());
    let traceId = '00000000000000000000000000000000';
    let spanId = '0000000000000000';
    if (currentSpan) {
      const spanContext = currentSpan.spanContext();
      if (spanContext) {
        if (spanContext.traceId) traceId = spanContext.traceId;
        if (spanContext.spanId) spanId = spanContext.spanId;
      }
    }
    return { traceId, spanId };
  } catch (err) {
    return {
      traceId: '00000000000000000000000000000000',
      spanId: '0000000000000000',
    };
  }
}

function log(level, message) {
  const { traceId, spanId } = getContextTelemetry();
  const logEntry = {
    timestamp: new Date().toISOString(),
    log_level: level,
    message: String(message),
    service_name: 'order-api',
    correlation_id: correlationStore.getStore() || '',
    trace_id: traceId,
    span_id: spanId,
  };
  console.log(JSON.stringify(logEntry));
}

const logger = {
  info: (msg) => log('INFO', msg),
  warn: (msg) => log('WARN', msg),
  error: (msg) => log('ERROR', msg),
  debug: (msg) => log('DEBUG', msg),
};

module.exports = logger;
