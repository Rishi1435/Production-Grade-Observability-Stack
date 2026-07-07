const client = require('prom-client');

const register = new client.Registry();

// Standard default process metrics
client.collectDefaultMetrics({ register });

// http_requests_total counter
const httpRequestsTotal = new client.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests processed by the server',
  labelNames: ['method', 'route', 'status_code'],
});
register.registerMetric(httpRequestsTotal);

// http_request_duration_seconds histogram
const httpRequestDurationSeconds = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
});
register.registerMetric(httpRequestDurationSeconds);

// Custom business metric 1: orders_created_total
const ordersCreatedTotal = new client.Counter({
  name: 'orders_created_total',
  help: 'Total number of successfully created orders',
});
register.registerMetric(ordersCreatedTotal);

// Custom business metric 2: payment_failures_total
const paymentFailuresTotal = new client.Counter({
  name: 'payment_failures_total',
  help: 'Total number of failed payment attempts',
});
register.registerMetric(paymentFailuresTotal);

module.exports = {
  register,
  httpRequestsTotal,
  httpRequestDurationSeconds,
  ordersCreatedTotal,
  paymentFailuresTotal,
};
