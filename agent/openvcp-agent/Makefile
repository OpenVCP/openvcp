.PHONY: build build-all test vet fmt lint install clean container rpm deb

VERSION := $(shell git describe --tags --always --dirty 2>/dev/null || echo "dev")
BUILD_TIME := $(shell date -u +%Y-%m-%dT%H:%M:%SZ)
GIT_COMMIT := $(shell git rev-parse --short HEAD 2>/dev/null || echo "unknown")
LDFLAGS := -s -w -X main.version=$(VERSION) -X main.buildTime=$(BUILD_TIME) -X main.gitCommit=$(GIT_COMMIT)

BINARY_NAME := openvcp-agent
BUILD_DIR := bin

build:
	@mkdir -p $(BUILD_DIR)
	CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -ldflags="$(LDFLAGS)" -o $(BUILD_DIR)/$(BINARY_NAME)-linux-amd64 ./cmd/agent

build-all:
	@mkdir -p $(BUILD_DIR)
	CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -ldflags="$(LDFLAGS)" -o $(BUILD_DIR)/$(BINARY_NAME)-linux-amd64 ./cmd/agent
	CGO_ENABLED=0 GOOS=linux GOARCH=arm64 go build -ldflags="$(LDFLAGS)" -o $(BUILD_DIR)/$(BINARY_NAME)-linux-arm64 ./cmd/agent

test:
	go test -v -race -coverprofile=coverage.out ./...

vet:
	go vet ./...

fmt:
	gofmt -w .

lint: vet
	@if [ -n "$$(gofmt -l .)" ]; then \
		echo "Code is not formatted:"; \
		gofmt -d .; \
		exit 1; \
	fi

install: build
	sudo install -m 755 $(BUILD_DIR)/$(BINARY_NAME)-linux-amd64 /usr/local/bin/$(BINARY_NAME)
	sudo install -m 644 scripts/openvcp-agent.service /etc/systemd/system/
	sudo install -m 644 scripts/logrotate /etc/logrotate.d/openvcp-agent
	sudo mkdir -p /etc/openvcp
	[ -f /etc/openvcp/agent.yaml ] || sudo install -m 600 scripts/agent.yaml.example /etc/openvcp/agent.yaml
	sudo systemctl daemon-reload

container:
	docker build -t openvcp-agent:$(VERSION) -f Dockerfile .
	docker tag openvcp-agent:$(VERSION) openvcp-agent:latest

rpm: build
	@echo "Building RPM package..."
	# Requires rpmbuild setup

deb: build
	@echo "Building DEB package..."
	# Requires dpkg-deb setup

clean:
	rm -rf $(BUILD_DIR) coverage.out

generate:
	@echo "Generating protobuf/gRPC code..."
	# protoc --go_out=. --go-grpc_out=. pkg/proto/agent.proto