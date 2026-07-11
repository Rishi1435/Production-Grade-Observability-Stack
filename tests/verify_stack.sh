#!/bin/bash

# Warmup request to ensure metrics are initialized
echo "Sending warmup request to initialize metrics..."
curl -s -X POST http://localhost:8080/orders \
  -H "Content-Type: application/json" \
  -d '{"item":"warmup","price":10.0}' > /dev/null

# Fetch metrics
echo "Fetching metrics from http://localhost:8080/metrics..."
METRICS=$(curl -s -f http://localhost:8080/metrics)

if [ $? -ne 0 ]; then
  echo "Error: Failed to reach /metrics endpoint"
  exit 1
fi

echo "Verifying presence of required metrics..."

# Check http_requests_total
if echo "$METRICS" | grep -q "http_requests_total"; then
  echo "✓ http_requests_total metric is present."
else
  echo "✗ Error: http_requests_total metric is missing."
  exit 1
fi

# Check orders_created_total
if echo "$METRICS" | grep -q "orders_created_total"; then
  echo "✓ orders_created_total metric is present."
else
  echo "✗ Error: orders_created_total metric is missing."
  exit 1
fi

# Check payment_failures_total
if echo "$METRICS" | grep -q "payment_failures_total"; then
  echo "✓ payment_failures_total metric is present."
else
  echo "✗ Error: payment_failures_total metric is missing."
  exit 1
fi

echo "All checks passed successfully!"
exit 0
