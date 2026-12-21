#!/bin/sh
set -eu

tracked=$(git ls-files -- '*.java' 'pom.xml' 'mvnw' 'mvnw.cmd' '.mvn/*')
if test -n "$tracked"; then
    echo "legacy Java or Maven files are tracked:" >&2
    printf '%s\n' "$tracked" >&2
    exit 1
fi

spring=$(git grep -l -E 'org\.springframework|spring-boot|maven-surefire|flyway-maven' -- ':!*.md' ':!docs/**' ':!scripts/check-no-java.sh' 2>/dev/null || true)
if test -n "$spring"; then
    echo "legacy Spring or Maven references remain in tracked runtime files:" >&2
    printf '%s\n' "$spring" >&2
    exit 1
fi

echo "No tracked Java, Maven, or Spring runtime artifacts found."
