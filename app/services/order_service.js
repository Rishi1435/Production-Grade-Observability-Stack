const { trace, context } = require('@opentelemetry/api');
const crypto = require('crypto');
const logger = require('../logger');
const { ordersCreatedTotal } = require('../metrics');
const orderRepository = require('../repositories/order_repository');
const notificationWorker = require('../workers/notification_worker');
const { correlationStore } = require('../context');

async function createOrder(item, price) {
  const tracer = trace.getTracer('order-api');
  const serviceSpan = tracer.startSpan('order_service.createOrder');

  return context.with(trace.setSpan(context.active(), serviceSpan), async () => {
    try {
      const orderId = crypto.randomUUID();
      logger.info(`Starting business flow for order creation. orderId=${orderId}`);

      // Save order in mock DB
      await orderRepository.saveOrder({ id: orderId, item, price, status: 'PENDING' });

      // Call payment integration (Repository Layer)
      const paymentResult = await orderRepository.processPayment(orderId, price);

      if (!paymentResult.success) {
        await orderRepository.updateOrderStatus(orderId, 'FAILED');
        throw new Error(`Payment failed: ${paymentResult.reason}`);
      }

      await orderRepository.updateOrderStatus(orderId, 'COMPLETED');

      // Increment business metric counter for successful orders
      ordersCreatedTotal.inc();

      // Dispatch async background job decoupled from HTTP response
      const parentCorrelationId = correlationStore.getStore();
      const parentContext = context.active();

      notificationWorker.dispatchNotificationJob(orderId, parentCorrelationId, parentContext);

      logger.info(`Finished business flow successfully. orderId=${orderId}`);
      return {
        orderId,
        status: 'COMPLETED',
        message: 'Order created and processed successfully',
      };
    } catch (err) {
      serviceSpan.recordException(err);
      serviceSpan.setStatus({ code: 2, message: err.message });
      throw err;
    } finally {
      serviceSpan.end();
    }
  });
}

module.exports = {
  createOrder,
};
