#!/usr/bin/env bash
set -e

# Generic API Testing Script for Prediction Swarm Memory API
API_BASE="https://memory.sension.torus.directory"

# Usage function
usage() {
    echo "Usage: $0 [METHOD] [ENDPOINT] [DATA] [HEADERS]"
    echo ""
    echo "Examples:"
    echo "  $0 GET /"
    echo "  $0 POST /api/auth/challenge"
    echo "  $0 GET /docs/api.json"
    echo "  $0 POST /api/tweets/insert '{\"tweet_id\":\"123\"}' 'Authorization: Bearer token123'"
    echo ""
    echo "Parameters:"
    echo "  METHOD   - HTTP method (GET, POST, PUT, DELETE, etc.)"
    echo "  ENDPOINT - API endpoint path (with leading slash)"
    echo "  DATA     - JSON data for POST/PUT requests (optional)"
    echo "  HEADERS  - Additional headers (optional)"
    echo ""
    echo "Environment variables:"
    echo "  API_BASE - Base URL (default: $API_BASE)"
    exit 1
}

# Check if at least method and endpoint are provided
if [ $# -lt 2 ]; then
    usage
fi

METHOD="$1"
ENDPOINT="$2"
DATA="${3:-}"
HEADERS="${4:-}"

# Construct the full URL
URL="${API_BASE}${ENDPOINT}"

echo "Making API call:"
echo "  Method: $METHOD"
echo "  URL: $URL"
echo "  Data: ${DATA:-"(none)"}"
echo "  Headers: ${HEADERS:-"(none)"}"
echo ""

# Build curl command
CURL_CMD="curl -X $METHOD"

# Add default headers
CURL_CMD="$CURL_CMD -H 'Content-Type: application/json'"

# Add custom headers if provided
if [ -n "$HEADERS" ]; then
    CURL_CMD="$CURL_CMD -H '$HEADERS'"
fi

# Add data if provided
if [ -n "$DATA" ]; then
    CURL_CMD="$CURL_CMD -d '$DATA'"
fi

# Add verbose output and status code
CURL_CMD="$CURL_CMD -w '\\nHTTP Status: %{http_code}\\nTime: %{time_total}s\\n' -v"

# Add URL
CURL_CMD="$CURL_CMD '$URL'"

echo "Executing: $CURL_CMD"
echo ""

# Execute the command
eval "$CURL_CMD"