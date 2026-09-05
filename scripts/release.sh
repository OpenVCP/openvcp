#!/usr/bin/env bash
# release.sh - Create release artifacts and GitHub release
# Usage: ./scripts/release.sh

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(dirname "$SCRIPT_DIR")"

cd "$REPO_ROOT"

VERSION=$(git describe --tags --always --dirty 2>/dev/null || echo "dev")
echo "📦 Creating release for version: $VERSION"

# Ensure we're on a tag
if [[ ! $VERSION =~ ^v[0-9]+\.[0-9]+\.[0-9]+ ]]; then
    echo "ERROR: Not on a valid version tag (expected vX.Y.Z)"
    exit 1
fi

# Build all components
make build

# Generate SBOM
echo "Generating SBOM..."
trivy fs --format spdx-json --output sbom.json . || true

# Create release metadata
cat > release.json <<EOF
{
  "version": "$VERSION",
  "date": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "commit": "$(git rev-parse HEAD)",
  "components": {
    "manager": "openvcp-manager:$VERSION",
    "frontend": "openvcp-ui:$VERSION",
    "agent": "openvcp-agent:$VERSION",
    "cli": "openvcp-cli:$VERSION",
    "terraform-provider": "terraform-provider-openvcp:$VERSION"
  }
}
EOF

# Create checksums for all artifacts
echo "Generating checksums..."
find . -name "*.jar" -o -name "*.tar.gz" -o -name "openvcp-agent-*" -o -name "openvcp-cli-*" -o -name "terraform-provider-openvcp_*" | \
    xargs sha256sum > SHA256SUMS 2>/dev/null || true

# Create release tarball
echo "Creating release tarball..."
mkdir -p release-artifacts
cp backend/openvcp-manager/openvcp-api-gateway/target/*.jar release-artifacts/ 2>/dev/null || true
cp -r frontend/openvcp-ui/dist release-artifacts/frontend 2>/dev/null || true
cp agent/openvcp-agent/bin/openvcp-agent-linux-amd64 release-artifacts/ 2>/dev/null || true
cp cli/openvcp-cli/bin/openvcp-cli-linux-amd64 release-artifacts/ 2>/dev/null || true
cp terraform/terraform-provider-openvcp/terraform-provider-openvcp_linux_amd64 release-artifacts/ 2>/dev/null || true
cp sbom.json release-artifacts/ 2>/dev/null || true
cp release.json release-artifacts/ 2>/dev/null || true
cp SHA256SUMS release-artifacts/ 2>/dev/null || true

tar -czf "openvcp-$VERSION.tar.gz" release-artifacts/
sha256sum "openvcp-$VERSION.tar.gz" > "openvcp-$VERSION.tar.gz.sha256"

echo ""
echo "✅ Release artifacts created:"
echo "  - openvcp-$VERSION.tar.gz"
echo "  - openvcp-$VERSION.tar.gz.sha256"
echo "  - SHA256SUMS"
echo "  - sbom.json"
echo "  - release.json"
echo ""
echo "To create GitHub release, push the tag:"
echo "  git push origin $VERSION"
echo ""
echo "GitHub Actions will automatically create the release and upload artifacts."