# Production-Grade Observability Stack

A production-grade microservice architecture built in Node.js (Express), demonstrating end-to-end distributed tracing (OpenTelemetry), structured JSON logging with Correlation IDs, metric collection (Prometheus), and interactive dashboards (Grafana).

## Architecture Overview

The system is split into two primary backend services containerized and orchestrated via Docker Compose:
1. **REST API Application (`order-api`)**: Serves user order creation requests on port `8080`. Comprises Controller, Service, and Repository layers, alongside an asynchronous background notification worker.
2. **Mock Payment Service (`mock-payment-service`)**: Simulates external payment processing on port `8081`.

Both services communicate over a private Docker network and export telemetry data (Traces and Metrics) to our observability backends (Jaeger, Prometheus, Grafana).

## Telemetry & Context Propagation Strategy

### 1. Correlation ID Propagation
- **Generation**: A custom middleware on the HTTP API boundary checks for an existing `X-Correlation-ID` request header. If missing, it generates a fresh UUIDv4.
- **Context Handling**: The ID is stored in Node's native `AsyncLocalStorage`. This ensures that downstream layers (Service and Repository) can fetch the correlation ID implicitly from the context storage without passing it via function arguments.
- **Asynchronous Hand-off**: When dispatching background notifications using `setTimeout`, the parent context's correlation ID is captured and re-injected inside the callback wrapper using `correlationStore.run()`. This aligns the background worker's logs with the parent request log lifecycle.
- **External Outbound Calls**: The correlation ID is added to the outgoing header payload (`x-correlation-id`) before making outbound calls.

### 2. Distributed Tracing (W3C Trace Context)
- We initialize the OpenTelemetry SDK before booting Express.
- Outgoing request headers are injected with W3C `traceparent` headers using `propagation.inject()`.
- The background task context is passed and activated inside the background worker via `context.with()`, allowing the worker to spin up child spans linked directly to the primary HTTP execution trace.

---

## Setup & Execution

### Prerequisites
- Docker & Docker Compose
- Node.js v18+ (if running/testing locally)

### Running the Stack
1. Clone the repository and navigate to the directory.
2. Spin up the containers using Docker Compose:
   ```bash
   docker-compose up -d --build
   ```
3. Verify that all 5 containers (`order-api`, `mock-payment-service`, `prometheus`, `jaeger`, `grafana`) are running:
   ```bash
   docker ps
   ```

### Ports and User Interfaces
- **REST API (App)**: `http://localhost:8080`
- **Prometheus UI**: `http://localhost:9090`
- **Jaeger Tracing UI**: `http://localhost:16686`
- **Grafana Dashboards**: `http://localhost:3000` (Default Credentials: `admin` / `admin`)

---

## Interactive Walkthrough & Testing

### 1. Execute API Requests
- **Successful Request (Creates order and triggers async notification worker)**:
  ```bash
  curl -X POST http://localhost:8080/orders \
    -H "Content-Type: application/json" \
    -d '{"item": "High Performance Server", "price": 1500.00}'
  ```
  *Response Code: 201 Created*

- **Failed Request (Simulates a payment decline in Mock API to trigger failure metrics)**:
  ```bash
  curl -X POST http://localhost:8080/orders \
    -H "Content-Type: application/json" \
    -d '{"item": "Standard Course", "price": 99.99}'
  ```
  *Response Code: 502 Bad Gateway*

- **Invalid Request (Triggers HTTP Golden Signals error code path)**:
  ```bash
  curl -X POST http://localhost:8080/orders \
    -H "Content-Type: application/json" \
    -d '{"item": "", "price": -50.00}'
  ```
  *Response Code: 400 Bad Request*

### 2. Check Metrics Endpoint
Fetch the Prometheus metrics:
```bash
curl http://localhost:8080/metrics
```

### 3. Verify Log JSON Format
Stdout logs are formatted as valid JSON containing:
- `timestamp`, `log_level`, `message`, `service_name`, `correlation_id`, `trace_id`, and `span_id`.

---

## Automated Verification
To run the automated validation script:
```bash
bash tests/verify_stack.sh
```

---

## Demonstration Video
Watch this [Demonstration Video](https://youtu.be/aW9gw1CMWm4) (2-5 minutes) showcasing:
1. Tracing an API request end-to-end from the Gateway router to the mock payment endpoint.
2. Observing correlation IDs matching across stdout JSON log outputs.
3. Reviewing pre-provisioned Grafana dashboards.
