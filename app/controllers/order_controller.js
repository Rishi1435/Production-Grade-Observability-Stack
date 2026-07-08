const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { correlationStore } = require('../context');
const logger = require('../logger');
const { register } = require('../metrics');
const orderService = require('../services/order_service');

// Middleware for Correlation ID handling
router.use((req, res, next) => {
  const correlationId = req.header('x-correlation-id') || crypto.randomUUID();
  res.setHeader('x-correlation-id', correlationId);
  correlationStore.run(correlationId, () => {
    logger.info(`Received request: ${req.method} ${req.originalUrl}`);
    next();
  });
});

// GET /metrics endpoint
router.get('/metrics', async (req, res) => {
  try {
    res.set('Content-Type', 'text/plain; version=0.0.4');
    const data = await register.metrics();
    res.send(data);
  } catch (err) {
    logger.error(`Failed to collect metrics: ${err.message}`);
    res.status(500).send(err.message);
  }
});

// POST /orders endpoint
router.post('/orders', async (req, res) => {
  const { item, price } = req.body;

  if (!item || typeof price !== 'number' || price <= 0) {
    logger.warn(`Invalid request parameters: item=${item}, price=${price}`);
    return res.status(400).json({
      error: 'Invalid request: item (string) and positive price (number) required.',
    });
  }

  try {
    const result = await orderService.createOrder(item, price);
    res.status(201).json(result);
  } catch (err) {
    logger.error(`Order creation failed: ${err.message}`);
    if (err.message.includes('Payment failed')) {
      res.status(502).json({ error: err.message });
    } else {
      res.status(500).json({ error: 'Internal Server Error' });
    }
  }
});

module.exports = router;
