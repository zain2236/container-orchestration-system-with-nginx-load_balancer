#!/bin/bash
# Simple script to start NGINX load balancer

echo "Starting NGINX load balancer..."

# Create network if it doesn't exist
docker network create mini-k8s-network 2>/dev/null || true

# Start NGINX
docker run -d \
  --name mini-k8s-nginx \
  --network mini-k8s-network \
  -p 8080:80 \
  -v $(pwd)/nginx.conf:/etc/nginx/nginx.conf:ro \
  nginx:alpine

echo "✓ NGINX started on http://localhost:8080"
echo "Make sure the orchestrator is running first!"

