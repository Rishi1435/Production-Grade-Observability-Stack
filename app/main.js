const express = require('express');
const { httpRequestsTotal, httpRequestDurationSeconds } = require('./metrics');
const logger = require('./logger');

const app = express();
const PORT = process.env.PORT || 8080;

app.use(express.json());

// Global Request-Response Metrics Middleware
app.use((req, res, next) => {
  if (req.path === '/metrics') {
    return next();
  }

  const start = process.hrtime();

  res.on('finish', () => {
    const diff = process.hrtime(start);
    const durationInSeconds = diff[0] + diff[1] / 1e9;

    // Use route path if resolved by express router, otherwise fallback to path
    const route = req.route ? req.route.path : req.path;
    const status = res.statusCode;

    httpRequestsTotal.inc({
      method: req.method,
      route: route,
      status_code: status,
    });

    httpRequestDurationSeconds.observe(
      {
        method: req.method,
        route: route,
        status_code: status,
      },
      durationInSeconds
    );
  });

  next();
});

// Import and use routes
const orderController = require('./controllers/order_controller');
app.use(orderController);

const server = app.listen(PORT, '0.0.0.0', () => {
  logger.info(`REST API server listening on 0.0.0.0:${PORT}`);
});

process.on('SIGTERM', () => {
  logger.info('SIGTERM received. Cleaning up HTTP server...');
  server.close(() => {
    logger.info('HTTP server closed.');
  });
});
