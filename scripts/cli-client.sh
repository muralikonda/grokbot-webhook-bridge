#!/usr/bin/env bash
#
# CLI client for testing grokbot-webhook-bridge from a laptop
# Usage: ./cli-client.sh <command> [options]
#
# Commands:
#   voice <audio_file>  - Upload voice memo (WAV or Opus)
#   text <message>      - Send text message
#   poll <request_id>   - Poll for reply
#   wait <request_id>   - Long-poll for reply (up to 30s)
#
# Environment variables:
#   BRIDGE_URL   - Bridge endpoint URL (default: http://localhost:8787)
#   DEVICE_TOKEN - Device bearer token (required)
#
# Examples:
#   DEVICE_TOKEN=my-token ./cli-client.sh text "Hello, Grok!"
#   DEVICE_TOKEN=my-token ./cli-client.sh voice memo.wav
#   ./cli-client.sh poll req_abc123
#   ./cli-client.sh wait req_abc123

set -euo pipefail

BRIDGE_URL="${BRIDGE_URL:-http://localhost:8787}"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

log_info() { echo -e "${GREEN}[INFO]${NC} $*"; }
log_warn() { echo -e "${YELLOW}[WARN]${NC} $*"; }
log_error() { echo -e "${RED}[ERROR]${NC} $*" >&2; }

check_deps() {
    for cmd in curl jq; do
        if ! command -v "$cmd" &> /dev/null; then
            log_error "$cmd is required but not installed"
            exit 1
        fi
    done
}

check_token() {
    if [[ -z "${DEVICE_TOKEN:-}" ]]; then
        log_error "DEVICE_TOKEN environment variable is required"
        echo "Set it with: export DEVICE_TOKEN=your-token"
        exit 1
    fi
}

cmd_voice() {
    local audio_file="${1:-}"
    
    if [[ -z "$audio_file" ]]; then
        log_error "Audio file path required"
        echo "Usage: $0 voice <audio_file>"
        exit 1
    fi
    
    if [[ ! -f "$audio_file" ]]; then
        log_error "File not found: $audio_file"
        exit 1
    fi
    
    check_token
    
    # Detect content type from extension
    local content_type="audio/wav"
    case "${audio_file,,}" in
        *.opus|*.ogg) content_type="audio/opus" ;;
        *.wav) content_type="audio/wav" ;;
    esac
    
    log_info "Uploading $audio_file to $BRIDGE_URL/v1/voice"
    
    local response
    response=$(curl -s -w "\n%{http_code}" \
        -X POST \
        -H "Authorization: Bearer $DEVICE_TOKEN" \
        -H "Content-Type: $content_type" \
        --data-binary "@$audio_file" \
        "$BRIDGE_URL/v1/voice")
    
    local body http_code
    body=$(echo "$response" | sed '$d')
    http_code=$(echo "$response" | tail -n1)
    
    if [[ "$http_code" -ge 200 && "$http_code" -lt 300 ]]; then
        log_info "Success (HTTP $http_code)"
        echo "$body" | jq .
        
        local request_id
        request_id=$(echo "$body" | jq -r '.data.request_id // empty')
        if [[ -n "$request_id" ]]; then
            echo ""
            log_info "To poll for reply: $0 poll $request_id"
            log_info "To wait for reply: $0 wait $request_id"
        fi
    else
        log_error "Failed (HTTP $http_code)"
        echo "$body" | jq . 2>/dev/null || echo "$body"
        exit 1
    fi
}

cmd_text() {
    local message="${1:-}"
    
    if [[ -z "$message" ]]; then
        log_error "Message text required"
        echo "Usage: $0 text <message>"
        exit 1
    fi
    
    check_token
    
    log_info "Sending text to $BRIDGE_URL/v1/text"
    
    local response
    response=$(curl -s -w "\n%{http_code}" \
        -X POST \
        -H "Authorization: Bearer $DEVICE_TOKEN" \
        -H "Content-Type: application/json" \
        -d "{\"text\": $(echo "$message" | jq -Rs .)}" \
        "$BRIDGE_URL/v1/text")
    
    local body http_code
    body=$(echo "$response" | sed '$d')
    http_code=$(echo "$response" | tail -n1)
    
    if [[ "$http_code" -ge 200 && "$http_code" -lt 300 ]]; then
        log_info "Success (HTTP $http_code)"
        echo "$body" | jq .
        
        local request_id
        request_id=$(echo "$body" | jq -r '.data.request_id // empty')
        if [[ -n "$request_id" ]]; then
            echo ""
            log_info "To poll for reply: $0 poll $request_id"
            log_info "To wait for reply: $0 wait $request_id"
        fi
    else
        log_error "Failed (HTTP $http_code)"
        echo "$body" | jq . 2>/dev/null || echo "$body"
        exit 1
    fi
}

cmd_poll() {
    local request_id="${1:-}"
    
    if [[ -z "$request_id" ]]; then
        log_error "Request ID required"
        echo "Usage: $0 poll <request_id>"
        exit 1
    fi
    
    log_info "Polling for reply: $request_id"
    
    local response
    response=$(curl -s -w "\n%{http_code}" \
        -X GET \
        "$BRIDGE_URL/v1/reply/$request_id")
    
    local body http_code
    body=$(echo "$response" | sed '$d')
    http_code=$(echo "$response" | tail -n1)
    
    if [[ "$http_code" -eq 200 ]]; then
        log_info "Reply received!"
        echo "$body" | jq .
    elif [[ "$http_code" -eq 404 ]]; then
        log_warn "Reply not ready yet"
        echo "$body" | jq . 2>/dev/null || echo "$body"
    else
        log_error "Failed (HTTP $http_code)"
        echo "$body" | jq . 2>/dev/null || echo "$body"
        exit 1
    fi
}

cmd_wait() {
    local request_id="${1:-}"
    
    if [[ -z "$request_id" ]]; then
        log_error "Request ID required"
        echo "Usage: $0 wait <request_id>"
        exit 1
    fi
    
    log_info "Long-polling for reply: $request_id (timeout: 30s)"
    
    local response
    response=$(curl -s -w "\n%{http_code}" \
        -X GET \
        --max-time 35 \
        "$BRIDGE_URL/v1/reply/$request_id?wait=true")
    
    local body http_code
    body=$(echo "$response" | sed '$d')
    http_code=$(echo "$response" | tail -n1)
    
    if [[ "$http_code" -eq 200 ]]; then
        local status
        status=$(echo "$body" | jq -r '.data.status // "received"')
        if [[ "$status" == "pending" ]]; then
            log_warn "Timed out waiting for reply"
        else
            log_info "Reply received!"
        fi
        echo "$body" | jq .
    else
        log_error "Failed (HTTP $http_code)"
        echo "$body" | jq . 2>/dev/null || echo "$body"
        exit 1
    fi
}

cmd_health() {
    log_info "Checking health at $BRIDGE_URL/health"
    
    local response
    response=$(curl -s -w "\n%{http_code}" "$BRIDGE_URL/health")
    
    local body http_code
    body=$(echo "$response" | sed '$d')
    http_code=$(echo "$response" | tail -n1)
    
    if [[ "$http_code" -eq 200 ]]; then
        log_info "Service is healthy"
        echo "$body" | jq .
    else
        log_error "Health check failed (HTTP $http_code)"
        echo "$body" | jq . 2>/dev/null || echo "$body"
        exit 1
    fi
}

usage() {
    echo "GrokBot Webhook Bridge CLI Client"
    echo ""
    echo "Usage: $0 <command> [options]"
    echo ""
    echo "Commands:"
    echo "  voice <audio_file>  Upload voice memo (WAV or Opus)"
    echo "  text <message>      Send text message"
    echo "  poll <request_id>   Poll for reply"
    echo "  wait <request_id>   Long-poll for reply (up to 30s)"
    echo "  health              Check service health"
    echo ""
    echo "Environment variables:"
    echo "  BRIDGE_URL   - Bridge endpoint URL (default: http://localhost:8787)"
    echo "  DEVICE_TOKEN - Device bearer token (required for voice/text)"
    echo ""
    echo "Examples:"
    echo "  export DEVICE_TOKEN=my-token"
    echo "  $0 text \"Hello, Grok!\""
    echo "  $0 voice memo.wav"
    echo "  $0 poll req_abc123"
    echo "  $0 wait req_abc123"
}

main() {
    check_deps
    
    local cmd="${1:-}"
    shift || true
    
    case "$cmd" in
        voice)  cmd_voice "$@" ;;
        text)   cmd_text "$@" ;;
        poll)   cmd_poll "$@" ;;
        wait)   cmd_wait "$@" ;;
        health) cmd_health ;;
        -h|--help|help|"") usage ;;
        *)
            log_error "Unknown command: $cmd"
            usage
            exit 1
            ;;
    esac
}

main "$@"
