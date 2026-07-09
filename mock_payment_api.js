const express = require('express');
const app = express();
const PORT = process.env.PORT || 8081;

app.use(express.json());

// Log function formatting output to structured JSON matching the application logs
function log(level, message, headers) {
  const correlationId = headers['x-correlation-id'] || '';
  const traceparent = headers['traceparent'] || '';

  let traceId = '00000000000000000000000000000000';
  let spanId = '0000000000000000';

  if (traceparent) {
    const parts = traceparent.split('-');
    if (parts.length >= 3) {
      traceId = parts[1];
      spanId = parts[2];
    }
  }

  const logEntry = {
    timestamp: new Date().toISOString(),
    log_level: level,
    message: message,
    service_name: 'mock-payment-service',
    correlation_id: correlationId,
    trace_id: traceId,
    span_id: spanId,
  };
  console.log(JSON.stringify(logEntry));
}

app.post('/payments', (req, res) => {
  const { orderId, amount } = req.body;
  const headers = req.headers;

  log('INFO', `Received payment process request. orderId=${orderId}, amount=${amount}`, headers);

  // If amount is 99.99, simulate payment failure to test error metric tracking
  if (amount === 99.99) {
    log('WARN', `Declining transaction for orderId=${orderId} due to simulated failure limit`, headers);
    return res.status(402).json({
      success: false,
      reason: 'Insufficient funds (Simulated failure)',
    });
  }

  log('INFO', `Successfully charged account. orderId=${orderId}, amount=${amount}`, headers);
  res.status(200).json({ success: true });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      log_level: 'INFO',
      message: `Mock Payment API listening on 0.0.0.0:${PORT}`,
      service_name: 'mock-payment-service',
      correlation_id: '',
      trace_id: '00000000000000000000000000000000',
      span_id: '0000000000000000',
    })
  );
});
