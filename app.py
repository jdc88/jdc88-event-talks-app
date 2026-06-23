import os
import time
import requests
import xml.etree.ElementTree as ET
from datetime import datetime
from flask import Flask, jsonify, render_template, request
from bs4 import BeautifulSoup
import re

app = Flask(__name__)

# Feed URL
FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

# In-memory cache
cache = {
    "data": None,
    "last_fetched": None
}

def clean_text(html_content):
    if not html_content:
        return ""
    soup = BeautifulSoup(html_content, "html.parser")
    # Replace links with text + href in parenthesis (optional, but good for plain text)
    for a in soup.find_all("a"):
        href = a.get("href", "")
        if href and not href.startswith("#"):
            a.replace_with(f"{a.get_text()} ({href})")
            
    text = soup.get_text(separator=" ")
    text = re.sub(r'\s+', ' ', text).strip()
    return text

def parse_xml_feed(xml_content):
    root = ET.fromstring(xml_content)
    ns = {"atom": "http://www.w3.org/2005/Atom"}
    
    entries = root.findall("atom:entry", ns)
    updates = []
    
    for entry in entries:
        date_str = entry.find("atom:title", ns).text.strip()
        updated_str = entry.find("atom:updated", ns).text.strip()
        content_html = entry.find("atom:content", ns).text
        
        link_el = entry.find("atom:link", ns)
        link_url = link_el.attrib.get("href", "") if link_el is not None else ""
        
        # Parse the update ID to use as a unique key
        id_el = entry.find("atom:id", ns)
        entry_id = id_el.text.strip() if id_el is not None else date_str
        
        if not content_html:
            continue
            
        soup = BeautifulSoup(content_html, "html.parser")
        headers = soup.find_all("h3")
        
        if not headers:
            text_content = clean_text(content_html)
            # Create a unique item ID
            item_id = f"{entry_id}_0"
            updates.append({
                "id": item_id,
                "date": date_str,
                "updated": updated_str,
                "type": "Update",
                "content_html": content_html,
                "content_text": text_content,
                "url": link_url
            })
            continue
            
        for i, header in enumerate(headers):
            update_type = header.get_text().strip()
            
            sibling_content = []
            for sibling in header.next_siblings:
                if sibling.name == "h3":
                    break
                sibling_content.append(str(sibling))
                
            item_html = "".join(sibling_content).strip()
            text_content = clean_text(item_html)
            item_id = f"{entry_id}_{i}"
            
            updates.append({
                "id": item_id,
                "date": date_str,
                "updated": updated_str,
                "type": update_type,
                "content_html": item_html,
                "content_text": text_content,
                "url": link_url
            })
            
    return updates

def fetch_and_parse(bypass_cache=False):
    global cache
    
    # If cache exists and bypass is False, and cache is fresh (e.g., within 5 minutes)
    current_time = time.time()
    if not bypass_cache and cache["data"] is not None and cache["last_fetched"] is not None:
        if current_time - cache["last_fetched"] < 300: # 5 minutes
            return cache["data"], cache["last_fetched"], "cache"
            
    try:
        response = requests.get(FEED_URL, timeout=10)
        response.raise_for_status()
        
        updates = parse_xml_feed(response.content)
        
        cache["data"] = updates
        cache["last_fetched"] = current_time
        return updates, current_time, "live"
    except Exception as e:
        # If live fetch fails, return cached data if available
        if cache["data"] is not None:
            return cache["data"], cache["last_fetched"], "fallback"
        raise e

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/release-notes")
def get_release_notes():
    bypass_cache = request.args.get("bypass_cache", "false").lower() == "true"
    try:
        updates, fetched_time, source = fetch_and_parse(bypass_cache)
        
        # Format the fetched_time as human-readable string
        dt_object = datetime.fromtimestamp(fetched_time)
        formatted_time = dt_object.strftime("%Y-%m-%d %H:%M:%S")
        
        return jsonify({
            "success": True,
            "updates": updates,
            "last_fetched": formatted_time,
            "source": source
        })
    except Exception as e:
        return jsonify({
            "success": False,
            "error": str(e)
        }), 500

if __name__ == "__main__":
    app.run(debug=True, host="127.0.0.1", port=5000)
