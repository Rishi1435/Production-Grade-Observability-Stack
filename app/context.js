const { AsyncLocalStorage } = require('async_hooks');

const correlationStore = new AsyncLocalStorage();

module.exports = {
  correlationStore,
};
