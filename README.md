# BigQuery Release Monitor

A sleek, modern, dark-themed dashboard application that monitors Google Cloud BigQuery release notes in real-time. Built with **Flask** and **Vanilla JavaScript**, it enables users to search, filter, and easily share key updates directly to social media (X/Twitter) or a simulated local feed.

---

## 🚀 Key Features

- 🔄 **Real-Time XML Feed Parsing**: Fetches the official Google Cloud BigQuery release notes feed directly and parses it into structured updates.
- ⚡ **Smart Caching & Fallback**: Stores fetched release notes in an in-memory cache with a 5-minute TTL to reduce outbound network requests and speed up response times. Includes a fallback mechanism to return cached data if a live fetch fails.
- 📊 **Interactive Statistics Dashboard**: Displays live counts for features, announcements, and issues, which also double as interactive filters.
- 🔍 **Advanced Search & Filtering**: Instant, client-side searching across titles and descriptions, combined with category dropdown filtering.
- 🐦 **Social Sharing & Tweet Composer**:
  - **Auto-Shorten**: Intelligently summarizes release note text to fit within the standard 280-character limit.
  - **Dynamic Progress Ring**: Visual character counter displaying the remaining limits.
  - **Dual Posting**: Post directly to X (via Twitter Web Intent) or publish to a **Simulated Local Timeline** persisted via browser `localStorage`.

---

## 🛠️ Technology Stack

- **Backend**:
  - [Python 3](https://www.python.org/)
  - [Flask](https://flask.palletsprojects.com/) (Web framework)
  - [Beautiful Soup 4](https://www.crummy.com/software/BeautifulSoup/) (HTML content cleaning and parser)
  - `xml.etree.ElementTree` (Standard library XML parser)
- **Frontend**:
  - Semantic **HTML5** & Modern **CSS3** (Custom properties, CSS Grid/Flexbox, glassmorphism design, and responsiveness)
  - **Vanilla JavaScript** (ES6+, DOM event-driven state management)

---

## 📂 Project Structure

```text
├── app.py                  # Main Flask application, cache, and feed parsing logic
├── static/
│   ├── css/
│   │   └── style.css       # Dark-themed styling, layout, components, and animations
│   └── js/
│       └── app.js          # App state management, filtering, dialog modal, and sharing
├── templates/
│   └── index.html          # Core dashboard layout and modal containers
├── .gitignore              # Python and project-specific files to ignore in Git
└── README.md               # Project documentation
```

---

## ⚙️ Installation & Local Setup

### Prerequisites
Make sure you have **Python 3.8+** and `pip` installed.

### 1. Clone & Set Up Environment
First, open your terminal in the project directory:

```bash
# Create a virtual environment
python3 -m venv .venv

# Activate the virtual environment
# On macOS/Linux:
source .venv/bin/activate
# On Windows (cmd):
# .venv\Scripts\activate.bat
```

### 2. Install Dependencies
Install the required packages:

```bash
pip install flask requests beautifulsoup4
```

### 3. Run the Application
Start the Flask local development server:

```bash
python app.py
```

By default, the server will start at `http://127.0.0.1:5000/`.

---

## 📖 API Documentation

### Get Release Notes
Fetches the release notes from the cache or directly from Google's feed.

- **URL**: `/api/release-notes`
- **Method**: `GET`
- **Query Parameters**:
  - `bypass_cache` (optional, boolean): If `true`, ignores the cache and performs a fresh pull from the XML feed.
- **Success Response example**:
  ```json
  {
    "success": true,
    "updates": [
      {
        "id": "entry_id_0",
        "date": "June 22, 2026",
        "updated": "2026-06-22T19:10:00Z",
        "type": "Feature",
        "content_html": "<p>BigQuery now supports...</p>",
        "content_text": "BigQuery now supports...",
        "url": "https://cloud.google.com/bigquery/docs/release-notes"
      }
    ],
    "last_fetched": "2026-06-22 19:10:59",
    "source": "live"
  }
  ```

---

## 🔮 Future Enhancements

- 🔔 **Subscribers List / Email Alerts**: Enable email notifications or webhooks (Slack/Discord) for specific categories.
- 🎛️ **Multi-Feed Support**: Support monitoring other GCP products (e.g., Cloud Spanner, Cloud Run).
- 💾 **Database Integration**: Persist updates in a database (like SQLite or Firestore) for historical record keeping beyond feed limits.