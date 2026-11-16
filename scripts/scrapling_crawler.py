# -*- coding: utf-8 -*-
"""
Scrapling Crawler Bridge for Sentry DPIA
Provides Python Scrapling integration with anti-bot bypass & adaptive selectors.
"""
import sys
import json
import logging
from urllib.parse import urljoin, urlparse

# Suppress Scrapling internal verbose logs
logging.getLogger("scrapling").setLevel(logging.WARNING)

def extract_signals(text, html):
    keywords = [
        "privacy", "cookie", "gdpr", "consent", "terms", "security",
        "third-party", "analytics", "tracking", "personal data", "retention"
    ]
    found = [k for k in keywords if k in text.lower() or k in html.lower()]
    return ", ".join(found)

def crawl_url(url, stealth=False, timeout=15):
    try:
        response = None
        if stealth:
            try:
                from scrapling.fetchers import StealthyFetcher
                response = StealthyFetcher.fetch(url, timeout=int(timeout * 1000), headless=True)
            except Exception:
                response = None

        if response is None:
            from scrapling.fetchers import Fetcher
            response = Fetcher.get(url, timeout=timeout)
        
        status = getattr(response, "status", 200)
        final_url = getattr(response, "url", url) or url
        
        # Extract title
        title_tag = response.css("title::text").get()
        title = title_tag.strip() if title_tag else urlparse(final_url).hostname or url
        
        # Extract visible text from body
        text_elements = response.css("body *::text").getall()
        # Clean text tokens
        text = " ".join([t.strip() for t in text_elements if t.strip()])[:60000]
        
        # Extract links
        raw_links = response.css("a::attr(href)").getall()
        abs_links = set()
        for link in raw_links:
            if not link or link.startswith(("#", "javascript:", "mailto:", "tel:")):
                continue
            try:
                full = urljoin(final_url, link.strip())
                parsed = urlparse(full)
                if parsed.scheme in ("http", "https"):
                    abs_links.add(full)
            except Exception:
                pass
        
        html_content = getattr(response, "text", "") or ""
        signals = extract_signals(text, html_content)
        
        return {
            "ok": True,
            "url": final_url,
            "status": status,
            "title": title,
            "text": text,
            "signals": signals,
            "links": list(abs_links)[:1000],
            "chars": len(text)
        }
    except Exception as e:
        return {
            "ok": False,
            "url": url,
            "error": str(e)
        }

def main():
    if len(sys.argv) > 1 and sys.argv[1] == "--check":
        try:
            import scrapling
            print("###JSON_OUTPUT_START###" + json.dumps({
                "installed": True,
                "version": getattr(scrapling, "__version__", "0.5"),
            }) + "###JSON_OUTPUT_END###")
        except ImportError:
            print("###JSON_OUTPUT_START###" + json.dumps({
                "installed": False,
                "error": "Scrapling is not installed"
            }) + "###JSON_OUTPUT_END###")
        return

    url = sys.argv[1] if len(sys.argv) > 1 else "https://example.com"
    stealth = "--stealth" in sys.argv
    result = crawl_url(url, stealth=stealth)
    print("###JSON_OUTPUT_START###" + json.dumps(result) + "###JSON_OUTPUT_END###")

if __name__ == "__main__":
    main()
