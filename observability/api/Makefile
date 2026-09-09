.PHONY: build test run clean

BINARY_NAME=observability-api
BUILD_DIR=./bin
VERSION?=$(shell git describe --tags --always --dirty 2>/dev/null || echo "dev")
BUILD_TIME=$(shell date -u '+%Y-%m-%d_%H:%M:%S')
GIT_COMMIT=$(shell git rev-parse --short HEAD 2>/dev/null || echo "unknown")

LDFLAGS=-ldflags "-X main.version=${VERSION} -X main.buildTime=${BUILD_TIME} -X main.gitCommit=${GIT_COMMIT}"

build:
	mkdir -p $(BUILD_DIR)
	CGO_ENABLED=0 go build $(LDFLAGS) -o $(BUILD_DIR)/$(BINARY_NAME) ./cmd/observability-api

test:
	go test -v ./...

run: build
	$(BUILD_DIR)/$(BINARY_NAME)

clean:
	rm -rf $(BUILD_DIR)

docker-build:
	docker build -t openvcp/observability-api:${VERSION} .

docker-push:
	docker push openvcp/observability-api:${VERSION}

# Install dependencies
deps:
	go mod tidy
	go mod download

# Generate mocks for testing
mocks:
	go install github.com/golang/mock/mockgen@latest
	mockgen -source=internal/victoriametrics/client.go -destination=internal/mocks/victoriametrics.go -package=mocks