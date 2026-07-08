const { trace, context, propagation } = require('@opentelemetry/api');
const http = require('http');
const logger = require('../logger');
const { paymentFailuresTotal } = require('../metrics');
const { correlationStore } = require('../context');

const mockDatabase = new Map();

async function saveOrder(order) {
  const tracer = trace.getTracer('order-api');
  const span = tracer.startSpan('order_repository.saveOrder');

  return context.with(trace.setSpan(context.active(), span), async () => {
    logger.info(`Saving order ${order.id} to mock database.`);
    mockDatabase.set(order.id, order);
    span.end();
  });
}

async function updateOrderStatus(orderId, status) {
  const tracer = trace.getTracer('order-api');
  const span = tracer.startSpan('order_repository.updateOrderStatus');

  return context.with(trace.setSpan(context.active(), span), async () => {
    logger.info(`Updating order ${orderId} status to ${status}.`);
    const order = mockDatabase.get(orderId);
    if (order) {
      order.status = status;
      mockDatabase.set(orderId, order);
    }
    span.end();
  });
}

async function processPayment(orderId, amount) {
  const tracer = trace.getTracer('order-api');
  // Start explicit span for outbound HTTP request
  const span = tracer.startSpan('outbound_http_payment_request');

  return context.with(trace.setSpan(context.active(), span), () => {
    return new Promise((resolve, reject) => {
      const paymentServiceUrl = process.env.PAYMENT_SERVICE_URL || 'http://localhost:8081';
      const url = new URL(`${paymentServiceUrl}/payments`);

      const headers = {
        'Content-Type': 'application/json',
        'x-correlation-id': correlationStore.getStore() || '',
      };

      // Inject W3C Trace Context using OpenTelemetry api
      propagation.inject(context.active(), headers);

      const options = {
        hostname: url.hostname,
        port: url.port,
        path: url.pathname,
        method: 'POST',
        headers: headers,
      };

      logger.info(`Constructing outbound HTTP POST to ${url.toString()} for order ${orderId}`);

      const req = http.request(options, (res) => {
        let body = '';
        res.on('data', (chunk) => { body += chunk; });
        res.on('end', () => {
          if (res.statusCode === 200) {
            logger.info(`Outbound API call successful. orderId=${orderId}`);
            span.end();
            resolve({ success: true });
          } else {
            logger.warn(`Outbound API call failed. orderId=${orderId}, status=${res.statusCode}`);
            paymentFailuresTotal.inc();
            span.end();
            resolve({ success: false, reason: `HTTP status ${res.statusCode}` });
          }
        });
      });

      req.on('error', (err) => {
        logger.error(`Outbound API request error. orderId=${orderId}, error=${err.message}`);
        paymentFailuresTotal.inc();
        span.recordException(err);
        span.setStatus({ code: 2, message: err.message });
        span.end();
        resolve({ success: false, reason: err.message });
      });

      req.write(JSON.stringify({ orderId, amount }));
      req.end();
    });
  });
}

module.exports = {
  saveOrder,
  updateOrderStatus,
  processPayment,
};
