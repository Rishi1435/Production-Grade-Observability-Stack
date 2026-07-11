# Application Architecture & Observability Data Flow

This document details the multi-layered architecture of the application and illustrates the data flow of logs, metrics, and traces through the system's core boundaries and observability infrastructure.

## System Architecture Diagram

The diagram below maps the logical boundary transitions of incoming requests, database mock operations, outbound HTTP requests, async job delegations, and how context (Correlation ID + W3C Trace Context) propagates across each boundary.

```mermaid
graph TD
    Client[API Client] -->|HTTP POST /orders| Router[Controller / Router Layer]
    
    subgraph AppContainer [Application Container]
        Router -->|correlationStore AsyncLocalStorage| Service[Service / Business Layer]
        Service -->|ordersCreatedTotal Counter| Service
        Service -->|setTimeout job dispatch| Worker[Background Worker]
        Service -->|Mock queries| Repository[Repository / Data Layer]
        Repository -->|Inject Traceparent & Correlation ID| Outbound[Outbound HTTP Client]
    end

    Outbound -->|HTTP POST /payments| MockAPI[Mock Payment API Container]
    MockAPI -->|paymentFailuresTotal Counter on 402| Repository

    %% Observability Paths
    Router -.->|Stdout JSON Logs| Logs[Stdout Logs]
    Service -.->|Stdout JSON Logs| Logs
    Repository -.->|Stdout JSON Logs| Logs
    Worker -.->|Stdout JSON Logs| Logs
    MockAPI -.->|Stdout JSON Logs| Logs

    Router -.->|Export Traces OTLP/gRPC| Jaeger[Jaeger Collector]
    Service -.->|Export Traces OTLP/gRPC| Jaeger
    Repository -.->|Export Traces OTLP/gRPC| Jaeger
    Worker -.->|Export Traces OTLP/gRPC| Jaeger

    Prometheus[Prometheus Server] -->|Scrapes GET /metrics| Router
    Grafana[Grafana UI] -->|Query Metrics| Prometheus
    Grafana -->|Query Traces| Jaeger

    style AppContainer fill:#f9f9f9,stroke:#333,stroke-width:2px
```

## Telemetry Data Flow

### 1. Structured Logging Flow
- **Capture**: The custom `logger.js` hooks into the active execution context to extract the active OpenTelemetry Trace ID, Span ID, and the `AsyncLocalStorage`-backed Correlation ID.
- **Emission**: Logs are formatted as key-value JSON structures and sent directly to `stdout`.
- **Fields**: Each entry strictly exposes `timestamp`, `log_level`, `message`, `service_name`, `correlation_id`, `trace_id`, and `span_id`.

### 2. Distributed Tracing Flow
- **Initialization**: `instrumentation.js` sets up the OpenTelemetry Node SDK with a `TraceIdRatioBasedSampler` configured at `0.15` (15% sampling rate) and registers auto-instrumentations for Node.js `http` and `express`.
- **Span Hierarchy**:
  1. **HTTP Incoming Request**: Auto-instrumented by `ExpressInstrumentation`.
  2. **Business Function Execution**: Parent span created inside `order_service.createOrder` linked to the active request context.
  3. **Outbound Payment Call**: Child client span created inside `order_repository.processPayment`.
  4. **Background Worker Execution**: Child internal span created inside `notification_worker.sendNotification`.
- **Export**: Spans are collected and exported asynchronously via OTLP over gRPC (`http://jaeger:4317`) into Jaeger.

### 3. Metric Collection Flow
- **Registry**: All metrics register with a single `prom-client` Registry.
- **Standard Metrics**:
  - `http_requests_total` tracking total requests.
  - `http_request_duration_seconds` tracking latency histogram.
  These contain `method`, `route`, and `status_code` labels for granular service health mapping.
- **Custom Business Metrics**:
  - `orders_created_total` incremented upon successful order creation.
  - `payment_failures_total` incremented when the mock payment client encounters non-200 responses.
- **Scrape**: Prometheus scrapes `GET /metrics` on port 8080 every 5 seconds.
