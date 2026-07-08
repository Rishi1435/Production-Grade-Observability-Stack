const { trace, context } = require('@opentelemetry/api');
const logger = require('../logger');
const { correlationStore } = require('../context');

function dispatchNotificationJob(orderId, correlationId, parentContext) {
  logger.info(`Enqueuing background job notification worker for orderId=${orderId}`);

  // setTimeout is used to execute decoupled background work
  setTimeout(() => {
    // Restore the parent correlation ID
    correlationStore.run(correlationId, () => {
      // Restore the parent OpenTelemetry context
      context.with(parentContext, () => {
        const tracer = trace.getTracer('order-api');
        const workerSpan = tracer.startSpan('notification_worker.sendNotification');

        context.with(trace.setSpan(context.active(), workerSpan), () => {
          try {
            logger.info(`Background worker started: dispatching email alert for orderId=${orderId}`);
            // Perform simulated work
            logger.info(`Background worker completed: successfully sent notification for orderId=${orderId}`);
          } catch (err) {
            logger.error(`Background worker execution error: ${err.message}`);
            workerSpan.recordException(err);
            workerSpan.setStatus({ code: 2, message: err.message });
          } finally {
            workerSpan.end();
          }
        });
      });
    });
  }, 100);
}

module.exports = {
  dispatchNotificationJob,
};
