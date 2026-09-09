#!/usr/bin/env python3
"""
OpenVCP UI Screenshot Capture Script

Captures screenshots of all UI pages for documentation.
Requires: Playwright with Chromium installed.

Usage:
    python3 capture-screenshots.py [--base-url URL] [--output-dir DIR]
"""

import argparse
import asyncio
import os
import sys
from pathlib import Path

try:
    from playwright.async_api import async_playwright
except ImportError:
    print("Playwright not installed. Run: pip install playwright && playwright install chromium")
    sys.exit(1)

PAGES = [
    ("overview", "/overview", "Overview Dashboard"),
    ("infrastructure-hosts", "/infrastructure/hosts", "Infrastructure - Hosts"),
    ("infrastructure-storage", "/infrastructure/storage", "Infrastructure - Storage"),
    ("infrastructure-networks", "/infrastructure/networks", "Infrastructure - Networks"),
    ("workloads-containers", "/workloads/containers", "Workloads - Containers"),
    ("workloads-vms", "/workloads/vms", "Workloads - Virtual Machines"),
    ("workloads-console", "/workloads/containers?console=test", "Workloads - Console"),
    ("resources-vdcs", "/resources/vdcs", "Resources - VDCs"),
    ("operations-tasks", "/operations/tasks", "Operations - Tasks"),
    ("operations-statistics", "/operations/tasks?tab=statistics", "Operations - Statistics"),
    ("observability-overview", "/observability/overview", "Observability Overview"),
    ("observability-metrics", "/observability/metrics", "Observability - Metrics"),
    ("observability-logs", "/observability/logs", "Observability - Logs"),
    ("observability-events", "/observability/events", "Observability - Events"),
    ("observability-alerts", "/observability/alerts", "Observability - Alerts"),
    ("observability-health", "/observability/health", "Observability - Health"),
    ("observability-capacity", "/observability/capacity", "Observability - Capacity"),
    ("administration-users", "/administration/users", "Administration - Users"),
    ("administration-roles", "/administration/roles", "Administration - Roles"),
    ("settings", "/administration/settings", "Settings"),
]

async def capture_screenshots(base_url: str, output_dir: Path, auth_token: str = None):
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(
            viewport={"width": 1920, "height": 1080},
            device_scale_factor=2,
        )
        
        if auth_token:
            # Set auth token in localStorage
            await context.add_init_script(f"""
                localStorage.setItem('openvcp-auth', JSON.stringify({{
                    state: {{ token: '{auth_token}' }}
                }}));
            """)
        
        for slug, path, title in PAGES:
            url = f"{base_url.rstrip('/')}{path}"
            print(f"Capturing: {title} ({url})")
            
            page = await context.new_page()
            try:
                await page.goto(url, wait_until="networkidle", timeout=30000)
                await page.wait_for_timeout(2000)  # Allow charts to render
                
                # Take screenshot
                output_path = output_dir / f"ui-{slug}.png"
                await page.screenshot(path=str(output_path), full_page=True)
                print(f"  ✓ Saved: {output_path}")
                
            except Exception as e:
                print(f"  ✗ Failed: {e}")
            finally:
                await page.close()
        
        await browser.close()

def main():
    parser = argparse.ArgumentParser(description="Capture OpenVCP UI screenshots")
    parser.add_argument("--base-url", default="https://10.105.0.205", help="Base URL of OpenVCP UI")
    parser.add_argument("--output-dir", default="docs/images", help="Output directory for screenshots")
    parser.add_argument("--auth-token", help="JWT token for authentication")
    parser.add_argument("--list-pages", action="store_true", help="List all pages that will be captured")
    
    args = parser.parse_args()
    
    if args.list_pages:
        print("Pages to capture:")
        for slug, path, title in PAGES:
            print(f"  {slug}: {title} ({path})")
        return
    
    output_dir = Path(args.output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)
    
    asyncio.run(capture_screenshots(args.base_url, output_dir, args.auth_token))
    print(f"\nScreenshots saved to: {output_dir.absolute()}")

if __name__ == "__main__":
    main()