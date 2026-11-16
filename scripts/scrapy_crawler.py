# -*- coding: utf-8 -*-
"""
Scrapy Crawler Bridge for Sentry DPIA
Provides Python Scrapy integration with XPath/CSS selectors & link extraction.
"""
import sys
import json
import urllib.request
import urllib.error
from urllib.parse import urljoin, urlparse

def extract_signals(text, html):
    keywords = [
        "privacy", "cookie", "gdpr", "consent", "terms", "security",
        "third-party", "analytics", "tracking", "personal data", "retention"
    ]
    found = [k for k in keywords if k in text.lower() or k in html.lower()]
    return ", ".join(found)

def crawl_url_with_scrapy(url, timeout=15):
    try:
        import scrapy
        from scrapy.http import HtmlResponse

        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 (compatible; Scrapy)",
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "en-US,en;q=0.9",
        }
        req = urllib.request.Request(url, headers=headers)
        
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                content = resp.read()
                final_url = resp.geturl() or url
                status = resp.getcode() or 200
        except urllib.error.HTTPError as he:
            content = he.read()
            final_url = url
            status = he.code
        except Exception as e:
            return {
                "ok": False,
                "url": url,
                "error": f"Scrapy request failed: {str(e)}"
            }

        response = HtmlResponse(url=final_url, body=content, encoding="utf-8")
        
        # Extract title using Scrapy CSS selectors
        title_tag = response.css("title::text").get()
        title = title_tag.strip() if title_tag else (urlparse(final_url).hostname or url)

        # Extract text content
        text_nodes = response.css("body *::text").getall()
        text = " ".join([t.strip() for t in text_nodes if t.strip()])[:60000]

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

        html_text = response.text or ""
        signals = extract_signals(text, html_text)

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
            import scrapy
            print("###JSON_OUTPUT_START###" + json.dumps({
                "installed": True,
                "version": getattr(scrapy, "__version__", "2.19.0"),
            }) + "###JSON_OUTPUT_END###")
        except ImportError:
            print("###JSON_OUTPUT_START###" + json.dumps({
                "installed": False,
                "error": "Scrapy is not installed"
            }) + "###JSON_OUTPUT_END###")
        return

    url = sys.argv[1] if len(sys.argv) > 1 else "https://example.com"
    result = crawl_url_with_scrapy(url)
    print("###JSON_OUTPUT_START###" + json.dumps(result) + "###JSON_OUTPUT_END###")

if __name__ == "__main__":
    main()
