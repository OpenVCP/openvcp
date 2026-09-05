#!/usr/bin/env bash
# dev-environment.sh - Setup and manage development environment
# Usage: ./scripts/dev-environment.sh [start|stop|restart|status|logs]

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(dirname "$SCRIPT_DIR")"

ACTION="${1:-start}"

case $ACTION in
    start)
        echo "🚀 Starting OpenVCP development environment..."
        
        # Start infrastructure
        echo "Starting PostgreSQL..."
        sudo systemctl start postgresql 2>/dev/null || docker run -d --name openvcp-postgres \
            -e POSTGRES_USER=openvcp -e POSTGRES_PASSWORD=openvcp -e POSTGRES_DB=openvcp \
            -p 5432:5432 postgres:16-alpine || true
        
        echo "Starting Redis..."
        sudo systemctl start redis 2>/dev/null || docker run -d --name openvcp-redis \
            -p 6379:6379 redis:7-alpine || true
        
        echo "Starting Incus..."
        sudo systemctl start incus 2>/dev/null || echo "Incus must be installed on host"
        
        # Wait for services
        echo "Waiting for services..."
        sleep 5
        
        # Start Manager
        echo "Starting Manager..."
        cd "$REPO_ROOT/backend/openvcp-manager"
        ./mvnw spring-boot:run -pl openvcp-api-gateway -am > /tmp/openvcp-manager.log 2>&1 &
        MANAGER_PID=$!
        echo $MANAGER_PID > /tmp/openvcp-manager.pid
        
        # Wait for Manager to be ready
        echo "Waiting for Manager API..."
        for i in {1..30}; do
            if curl -k -s https://localhost:8443/actuator/health >/dev/null 2>&1; then
                echo "Manager is ready!"
                break
            fi
            sleep 2
        done
        
        # Start Agent
        echo "Starting Agent..."
        cd "$REPO_ROOT/agent/openvcp-agent"
        if [[ -f bin/openvcp-agent-linux-amd64 ]]; then
            sudo ./bin/openvcp-agent-linux-amd64 > /tmp/openvcp-agent.log 2>&1 &
            AGENT_PID=$!
            echo $AGENT_PID > /tmp/openvcp-agent.pid
        else
            echo "Agent binary not found. Run 'make build-agent' first."
        fi
        
        # Start Frontend
        echo "Starting Frontend..."
        cd "$REPO_ROOT/frontend/openvcp-ui"
        pnpm dev > /tmp/openvcp-frontend.log 2>&1 &
        FRONTEND_PID=$!
        echo $FRONTEND_PID > /tmp/openvcp-frontend.pid
        
        echo ""
        echo "✅ Development environment started!"
        echo "  Manager API: https://localhost:8443"
        echo "  Manager Health: https://localhost:8443/actuator/health"
        echo "  Frontend: http://localhost:3000"
        echo "  Agent gRPC: localhost:9091"
        echo ""
        echo "Logs:"
        echo "  Manager: tail -f /tmp/openvcp-manager.log"
        echo "  Agent: tail -f /tmp/openvcp-agent.log"
        echo "  Frontend: tail -f /tmp/openvcp-frontend.log"
        ;;
    
    stop)
        echo "🛑 Stopping OpenVCP development environment..."
        
        for pid_file in /tmp/openvcp-*.pid; do
            if [[ -f $pid_file ]]; then
                pid=$(cat "$pid_file")
                if kill -0 "$pid" 2>/dev/null; then
                    echo "Stopping process $pid..."
                    kill "$pid"
                fi
                rm -f "$pid_file"
            fi
        done
        
        echo "Stopped all processes."
        ;;
    
    restart)
        $0 stop
        sleep 2
        $0 start
        ;;
    
    status)
        echo "📊 OpenVCP Development Environment Status"
        echo ""
        
        for service in postgres redis incus; do
            if systemctl is-active --quiet "$service" 2>/dev/null; then
                echo "  $service: ✅ running"
            else
                echo "  $service: ❌ not running"
            fi
        done
        
        for pid_file in /tmp/openvcp-*.pid; do
            if [[ -f $pid_file ]]; then
                pid=$(cat "$pid_file")
                if kill -0 "$pid" 2>/dev/null; then
                    name=$(basename "$pid_file" .pid | sed 's/openvcp-//')
                    echo "  $name (pid $pid): ✅ running"
                else
                    name=$(basename "$pid_file" .pid | sed 's/openvcp-//')
                    echo "  $name: ❌ not running (stale pid file)"
                fi
            fi
        done
        ;;
    
    logs)
        SERVICE="${2:-manager}"
        case $SERVICE in
            manager)
                tail -f /tmp/openvcp-manager.log
                ;;
            agent)
                tail -f /tmp/openvcp-agent.log
                ;;
            frontend)
                tail -f /tmp/openvcp-frontend.log
                ;;
            *)
                echo "Usage: $0 logs [manager|agent|frontend]"
                ;;
        esac
        ;;
    
    *)
        echo "Usage: $0 [start|stop|restart|status|logs [manager|agent|frontend]]"
        exit 1
        ;;
esac