#!/usr/bin/env python3
"""
Capture OpenVCP UI screenshots for README documentation.
Run this when the frontend is running at https://10.105.0.205
"""

import asyncio
import os
from playwright.async_api import async_playwright

IMAGES_DIR = "/opt/openvcp/docs/images"
os.makedirs(IMAGES_DIR, exist_ok=True)

SCREENSHOTS = [
    ("ui-overview.png", "/overview", "Overview Dashboard"),
    ("ui-infrastructure-hosts.png", "/infrastructure/hosts", "Infrastructure - Hosts"),
    ("ui-infrastructure-storage.png", "/infrastructure/storage", "Infrastructure - Storage"),
    ("ui-infrastructure-networks.png", "/infrastructure/networks", "Infrastructure - Networks"),
    ("ui-workloads-containers.png", "/workloads/containers", "Workloads - Containers"),
    ("ui-workloads-vms.png", "/workloads/vms", "Workloads - Virtual Machines"),
    ("ui-workloads-console.png", "/workloads/containers", "Workloads - Console"),
    ("ui-resources-vdcs.png", "/resources/vdcs", "Resources - VDCs"),
    ("ui-operations-tasks.png", "/operations/tasks", "Operations - Tasks"),
    ("ui-operations-statistics.png", "/operations/tasks", "Operations - Statistics"),
    ("ui-observability-overview.png", "/observability/overview", "Observability - Overview"),
    ("ui-observability-metrics.png", "/observability/metrics", "Observability - Metrics"),
    ("ui-observability-logs.png", "/observability/logs", "Observability - Logs"),
    ("ui-observability-events.png", "/observability/events", "Observability - Events"),
    ("ui-observability-alerts.png", "/observability/alerts", "Observability - Alerts"),
    ("ui-observability-health.png", "/observability/health", "Observability - Health"),
    ("ui-observability-capacity.png", "/observability/capacity", "Observability - Capacity"),
    ("ui-administration-users.png", "/administration/users", "Administration - Users"),
    ("ui-administration-roles.png", "/administration/roles", "Administration - RBAC"),
    ("ui-settings.png", "/administration/settings", "Settings"),
]

BASE_URL = "https://10.105.0.205"
VIEWPORT = {"width": 1920, "height": 1080}

async def capture_screenshots():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True, args=['--no-sandbox', '--disable-setuid-sandbox'])
        context = await browser.new_context(
            viewport=VIEWPORT,
            ignore_https_errors=True,
            user_agent="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36"
        )
        page = await context.new_page()

        # Login first
        print("Navigating to login page...")
        await page.goto(f"{BASE_URL}/login", wait_until="networkidle", timeout=30000)
        
        # Fill login form (adjust selectors as needed)
        try:
            await page.fill('input[type="email"]', 'admin@openvcp.local')
            await page.fill('input[type="password"]', 'admin')
            await page.click('button[type="submit"]')
            await page.wait_for_url(f"{BASE_URL}/**", timeout=10000)
            print("Logged in successfully")
        except Exception as e:
            print(f"Login failed or not needed: {e}")

        # Capture each screenshot
        for filename, path, title in SCREENSHOTS:
            try:
                url = f"{BASE_URL}{path}"
                print(f"Capturing {title} ({url})...")
                await page.goto(url, wait_until="networkidle", timeout=30000)
                await page.wait_for_timeout(2000)  # Wait for charts/data to load
                
                # For tabs that require interaction, handle them
                if "statistics" in path:
                    await page.click('text=Statistics')
                    await page.wait_for_timeout(1000)
                if "observability" in path and "overview" not in path:
                    pass  # Already on correct tab

                screenshot_path = os.path.join(IMAGES_DIR, filename)
                await page.screenshot(path=screenshot_path, full_page=True)
                print(f"  Saved: {filename}")
            except Exception as e:
                print(f"  Failed to capture {filename}: {e}")

        await browser.close()
        print("\nAll screenshots captured!")

if __name__ == "__main__":
    asyncio.run(capture_screenshots())