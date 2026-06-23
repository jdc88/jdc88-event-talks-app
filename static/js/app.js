// Application State
let allUpdates = [];
let selectedUpdateIds = new Set();
let currentFilter = 'ALL';
let searchQuery = '';
let simulatedTweets = JSON.parse(localStorage.getItem('bq_simulated_tweets') || '[]');

// DOM Elements
const refreshBtn = document.getElementById('refresh-btn');
const refreshIcon = document.getElementById('refresh-icon');
const syncStatus = document.getElementById('sync-status');
const lastSyncTime = document.getElementById('last-sync-time');
const searchInput = document.getElementById('search-input');
const typeFilter = document.getElementById('type-filter');

const feedLoading = document.getElementById('feed-loading');
const feedError = document.getElementById('feed-error');
const errorMessage = document.getElementById('error-message');
const retryBtn = document.getElementById('retry-btn');
const releaseNotesGrid = document.getElementById('release-notes-grid');
const filteredCount = document.getElementById('filtered-count');

const statTotal = document.getElementById('stat-total');
const statFeatures = document.getElementById('stat-features');
const statAnnouncements = document.getElementById('stat-announcements');
const statIssues = document.getElementById('stat-issues');
const statCards = document.querySelectorAll('.stat-card');

const selectionBar = document.getElementById('selection-bar');
const selectedText = document.getElementById('selected-text');
const tweetSelectionBtn = document.getElementById('tweet-selection-btn');
const clearSelectionBtn = document.getElementById('clear-selection-btn');

// Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const modalTitle = document.getElementById('modal-title');
const sourceBadge = document.getElementById('source-badge');
const sourceDate = document.getElementById('source-date');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCounter = document.getElementById('char-counter');
const progressRingBar = document.getElementById('progress-ring-bar');
const btnShorten = document.getElementById('btn-shorten');
const btnResetTweet = document.getElementById('btn-reset-tweet');
const modalCancelBtn = document.getElementById('modal-cancel-btn');
const modalCloseX = document.getElementById('modal-close-x');
const simulateTweetBtn = document.getElementById('simulate-tweet-btn');
const openTwitterBtn = document.getElementById('open-twitter-btn');

// Timeline Elements
const emptyTimeline = document.getElementById('empty-timeline');
const simulatedTweetsList = document.getElementById('simulated-tweets-list');
const tweetCountBadge = document.getElementById('tweet-count');

// Modal close handler callback for light-dismiss fallback
let originalTweetText = '';
let activeTweetData = null;

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
    fetchReleaseNotes(false);
    renderSimulatedTweets();
    setupEventListeners();
    setupDialogFallback();
});

// Fetch release notes from API
async function fetchReleaseNotes(bypassCache = false) {
    showLoadingState();
    setSyncingStatus(true);
    
    try {
        const url = `/api/release-notes${bypassCache ? '?bypass_cache=true' : ''}`;
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const result = await response.json();
        
        if (result.success) {
            allUpdates = result.updates;
            lastSyncTime.textContent = result.last_fetched;
            setSyncingStatus(false);
            
            // Render view
            updateStats();
            filterAndRenderGrid();
            showDataState();
        } else {
            throw new Error(result.error || 'Failed to fetch release notes.');
        }
    } catch (error) {
        console.error('Error fetching release notes:', error);
        showErrorState(error.message);
        setSyncingStatus(false);
    }
}

// UI State Toggles
function showLoadingState() {
    feedLoading.classList.remove('hidden');
    feedError.classList.add('hidden');
    releaseNotesGrid.classList.add('hidden');
}

function showErrorState(message) {
    feedLoading.classList.add('hidden');
    feedError.classList.remove('hidden');
    releaseNotesGrid.classList.add('hidden');
    errorMessage.textContent = message;
}

function showDataState() {
    feedLoading.classList.add('hidden');
    feedError.classList.add('hidden');
    releaseNotesGrid.classList.remove('hidden');
}

function setSyncingStatus(isSyncing) {
    if (isSyncing) {
        refreshBtn.disabled = true;
        refreshIcon.classList.add('spinning');
        syncStatus.textContent = 'Syncing...';
        syncStatus.parentElement.querySelector('.status-dot').className = 'status-dot syncing';
    } else {
        refreshBtn.disabled = false;
        refreshIcon.classList.remove('spinning');
        syncStatus.textContent = 'Connected';
        syncStatus.parentElement.querySelector('.status-dot').className = 'status-dot online';
    }
}

// Stats counter
function updateStats() {
    const total = allUpdates.length;
    const features = allUpdates.filter(u => u.type.toLowerCase() === 'feature').length;
    const announcements = allUpdates.filter(u => u.type.toLowerCase() === 'announcement').length;
    // Issue represents Issue, Changed, Resolved, Deprecated
    const issues = allUpdates.filter(u => {
        const t = u.type.toLowerCase();
        return t === 'issue' || t === 'deprecated' || t === 'changed' || t === 'resolved';
    }).length;
    
    statTotal.textContent = total;
    statFeatures.textContent = features;
    statAnnouncements.textContent = announcements;
    statIssues.textContent = issues;
}

// Filter and render notes cards
function filterAndRenderGrid() {
    // 1. Filter by category
    let filtered = allUpdates;
    
    if (currentFilter !== 'ALL') {
        if (currentFilter === 'Issue') {
            // Group critical notices
            filtered = filtered.filter(u => {
                const t = u.type.toLowerCase();
                return t === 'issue' || t === 'deprecated' || t === 'changed' || t === 'resolved';
            });
        } else if (currentFilter === 'Deprecated') {
            filtered = filtered.filter(u => {
                const t = u.type.toLowerCase();
                return t === 'deprecated' || t === 'changed';
            });
        } else {
            filtered = filtered.filter(u => u.type.toLowerCase() === currentFilter.toLowerCase());
        }
    }
    
    // 2. Filter by search query
    if (searchQuery.trim() !== '') {
        const query = searchQuery.toLowerCase().trim();
        filtered = filtered.filter(u => 
            u.content_text.toLowerCase().includes(query) || 
            u.type.toLowerCase().includes(query) || 
            u.date.toLowerCase().includes(query)
        );
    }
    
    // Render cards
    releaseNotesGrid.innerHTML = '';
    
    if (filtered.length === 0) {
        releaseNotesGrid.innerHTML = `
            <div class="empty-state" style="grid-column: 1/-1; padding: 60px 20px;">
                <svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10"></circle>
                    <line x1="8" y1="12" x2="16" y2="12"></line>
                </svg>
                <p>No release notes match your filters or search criteria.</p>
            </div>
        `;
        filteredCount.textContent = 'Showing 0 updates';
        return;
    }
    
    filteredCount.textContent = `Showing ${filtered.length} of ${allUpdates.length} updates`;
    
    filtered.forEach(note => {
        const card = createCardElement(note);
        releaseNotesGrid.appendChild(card);
    });
}

// Create Card DOM Element
function createCardElement(note) {
    const card = document.createElement('article');
    const isSelected = selectedUpdateIds.has(note.id);
    
    const catClass = note.type.toLowerCase();
    card.className = `note-card category-${catClass} ${isSelected ? 'selected' : ''}`;
    card.setAttribute('data-id', note.id);
    
    // Badge bg class
    let badgeBg = 'bg-default';
    if (catClass === 'feature') badgeBg = 'bg-feature';
    else if (catClass === 'announcement') badgeBg = 'bg-announcement';
    else if (catClass === 'issue') badgeBg = 'bg-issue';
    else if (catClass === 'deprecated' || catClass === 'changed') badgeBg = 'bg-deprecated';
    
    card.innerHTML = `
        <div class="note-card-header">
            <div class="note-meta">
                <span class="badge ${badgeBg}">${note.type}</span>
                <span class="note-date">${note.date}</span>
            </div>
            <div class="note-actions">
                <button class="btn btn-secondary btn-sm tweet-card-btn" title="Tweet this update">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"></path>
                    </svg>
                    <span>Tweet</span>
                </button>
                <label class="checkbox-container">
                    <input type="checkbox" class="card-select-checkbox" ${isSelected ? 'checked' : ''}>
                    <span class="checkmark"></span>
                </label>
            </div>
        </div>
        <div class="note-body">
            ${note.content_html}
        </div>
    `;
    
    // Event listener: direct Tweet composer click
    card.querySelector('.tweet-card-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        openTweetComposer(note);
    });
    
    // Event listener: checkbox select toggle
    const checkbox = card.querySelector('.card-select-checkbox');
    checkbox.addEventListener('change', (e) => {
        toggleCardSelection(note.id, e.target.checked);
    });
    
    // Event listener: click card body to select (toggles checkbox)
    card.addEventListener('click', (e) => {
        // Prevent click if clicking anchors or buttons
        if (e.target.tagName === 'A' || e.target.closest('a') || e.target.closest('button') || e.target.closest('.checkbox-container')) {
            return;
        }
        const newChecked = !checkbox.checked;
        checkbox.checked = newChecked;
        toggleCardSelection(note.id, newChecked);
    });
    
    return card;
}

// Manage multi-selection state
function toggleCardSelection(id, isChecked) {
    const card = document.querySelector(`.note-card[data-id="${id}"]`);
    
    if (isChecked) {
        selectedUpdateIds.add(id);
        if (card) card.classList.add('selected');
    } else {
        selectedUpdateIds.delete(id);
        if (card) card.classList.remove('selected');
    }
    
    updateSelectionBar();
}

function updateSelectionBar() {
    const count = selectedUpdateIds.size;
    if (count > 0) {
        selectionBar.classList.remove('hidden');
        selectedText.textContent = `${count} ${count === 1 ? 'update' : 'updates'} selected`;
    } else {
        selectionBar.classList.add('hidden');
    }
}

function clearSelection() {
    selectedUpdateIds.clear();
    document.querySelectorAll('.card-select-checkbox').forEach(cb => cb.checked = false);
    document.querySelectorAll('.note-card.selected').forEach(c => c.classList.remove('selected'));
    updateSelectionBar();
}

// Open Tweet Composer modal and generate draft
function openTweetComposer(data) {
    activeTweetData = data;
    
    // Setup modal badges
    sourceDate.textContent = data.date;
    sourceBadge.textContent = data.type;
    
    // Color code badge in composer
    sourceBadge.className = 'badge';
    const cat = data.type.toLowerCase();
    if (cat === 'feature') sourceBadge.classList.add('bg-feature');
    else if (cat === 'announcement') sourceBadge.classList.add('bg-announcement');
    else if (cat === 'issue') sourceBadge.classList.add('bg-issue');
    else if (cat === 'deprecated' || cat === 'changed') sourceBadge.classList.add('bg-deprecated');
    else sourceBadge.classList.add('bg-default');
    
    // Draft tweet text
    originalTweetText = generateDefaultTweet(data);
    tweetTextarea.value = originalTweetText;
    
    updateCharCount();
    
    // Open Dialog
    tweetModal.showModal();
}

// Generate the initial template draft
function generateDefaultTweet(data) {
    let emoji = '📢';
    const type = data.type.toLowerCase();
    if (type === 'feature') emoji = '🚀';
    else if (type === 'issue') emoji = '⚠️';
    else if (type === 'deprecated' || type === 'changed') emoji = '🛑';
    
    const intro = `${emoji} BigQuery ${data.type} [${data.date}]:`;
    const details = data.content_text;
    const url = data.url || 'https://cloud.google.com/bigquery/docs/release-notes';
    
    return `${intro}\n"${details}"\n\nRead details: ${url} #GCP #BigQuery`;
}

// Update char count and progress ring indicator
function updateCharCount() {
    const text = tweetTextarea.value;
    const len = text.length;
    
    charCounter.textContent = `${len} / 280`;
    
    // Adjust colors and warnings if limit is exceeded
    if (len > 280) {
        charCounter.classList.add('error');
    } else {
        charCounter.classList.remove('error');
    }
    
    // Calculate progress ring
    // Perimeter = 2 * pi * r (r=9) = ~56.54
    const perimeter = 2 * Math.PI * 9;
    const percent = Math.min(len / 280, 1);
    const offset = perimeter - (percent * perimeter);
    progressRingBar.style.strokeDashoffset = offset;
    
    if (len > 280) {
        progressRingBar.style.stroke = 'var(--color-issue)';
    } else if (len > 250) {
        progressRingBar.style.stroke = 'var(--color-deprecated)';
    } else {
        progressRingBar.style.stroke = 'var(--accent-color)';
    }
}

// Truncate tweet content automatically to fit inside the limit
function autoShortenTweet() {
    if (!activeTweetData) return;
    
    const emoji = activeTweetData.type.toLowerCase() === 'feature' ? '🚀' : 
                  activeTweetData.type.toLowerCase() === 'issue' ? '⚠️' : 
                  (activeTweetData.type.toLowerCase() === 'deprecated' || activeTweetData.type.toLowerCase() === 'changed') ? '🛑' : '📢';
                  
    const intro = `${emoji} BigQuery ${activeTweetData.type} [${activeTweetData.date}]:\n"`;
    const hashtags = `"\n\nRead details: ${activeTweetData.url || 'https://cloud.google.com/bigquery/docs/release-notes'} #GCP #BigQuery`;
    
    // Twitter URLs count as 23 characters
    const urlLength = 23;
    const plainUrl = activeTweetData.url || 'https://cloud.google.com/bigquery/docs/release-notes';
    // Calculate text budget
    // fixed characters: intro length + closing quote/newlines + static hashtag length + 23 for url
    const fixedLength = intro.length + 3 + 14 + 14 + urlLength; // 3 for `"\n\n`, 14 for `Read details: `, 14 for ` #GCP #BigQuery`
    const budget = 280 - fixedLength;
    
    let text = activeTweetData.content_text;
    if (text.length > budget) {
        // truncate at word boundary
        text = text.substring(0, budget - 3);
        const lastSpace = text.lastIndexOf(' ');
        if (lastSpace > 0) {
            text = text.substring(0, lastSpace);
        }
        text += '...';
    }
    
    tweetTextarea.value = `${intro}${text}${hashtags}`;
    updateCharCount();
}

// Post simulated tweet in app's timeline sidebar
function postSimulatedTweet() {
    const text = tweetTextarea.value.trim();
    if (!text) return;
    
    const newTweet = {
        id: 'sim_' + Date.now(),
        date: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' - ' + new Date().toLocaleDateString(),
        text: text,
        type: activeTweetData ? activeTweetData.type : 'Update'
    };
    
    simulatedTweets.unshift(newTweet);
    localStorage.setItem('bq_simulated_tweets', JSON.stringify(simulatedTweets));
    
    renderSimulatedTweets();
    tweetModal.close();
    
    // Visual success indicator on sidebar
    const timeline = document.querySelector('.timeline-container');
    timeline.scrollTo({ top: 0, behavior: 'smooth' });
}

// Render local simulated tweets
function renderSimulatedTweets() {
    tweetCountBadge.textContent = simulatedTweets.length;
    
    if (simulatedTweets.length === 0) {
        emptyTimeline.classList.remove('hidden');
        simulatedTweetsList.classList.add('hidden');
        return;
    }
    
    emptyTimeline.classList.add('hidden');
    simulatedTweetsList.classList.remove('hidden');
    
    simulatedTweetsList.innerHTML = '';
    simulatedTweets.forEach(tw => {
        const card = document.createElement('div');
        card.className = 'tweet-card';
        card.innerHTML = `
            <div class="tweet-card-header">
                <span>BigQuery Monitor Bot</span>
                <span>${tw.date}</span>
            </div>
            <div class="tweet-card-body">${escapeHtml(tw.text).replace(/\n/g, '<br>')}</div>
        `;
        simulatedTweetsList.appendChild(card);
    });
}

function escapeHtml(unsafe) {
    return unsafe
         .replace(/&/g, "&amp;")
         .replace(/</g, "&lt;")
         .replace(/>/g, "&gt;")
         .replace(/"/g, "&quot;")
         .replace(/'/g, "&#039;");
}

// Setup Event Listeners
function setupEventListeners() {
    // Refresh button
    refreshBtn.addEventListener('click', () => {
        fetchReleaseNotes(true);
    });
    
    // Retry button in error display
    retryBtn.addEventListener('click', () => {
        fetchReleaseNotes(true);
    });
    
    // Live Search
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        filterAndRenderGrid();
    });
    
    // Dropdown filter
    typeFilter.addEventListener('change', (e) => {
        currentFilter = e.target.value;
        // Sync active class with stat cards
        updateActiveStatCard(currentFilter);
        filterAndRenderGrid();
    });
    
    // Stats cards filter click handlers
    statCards.forEach(card => {
        card.addEventListener('click', () => {
            const filterValue = card.getAttribute('data-filter');
            currentFilter = filterValue;
            typeFilter.value = filterValue;
            updateActiveStatCard(filterValue);
            filterAndRenderGrid();
        });
    });
    
    // Clear selection
    clearSelectionBtn.addEventListener('click', clearSelection);
    
    // Tweet Selection action (combines multiple selections)
    tweetSelectionBtn.addEventListener('click', () => {
        if (selectedUpdateIds.size === 0) return;
        
        // Find all selected updates
        const selectedUpdates = allUpdates.filter(u => selectedUpdateIds.has(u.id));
        
        // Compose combined summary
        const dates = [...new Set(selectedUpdates.map(u => u.date))].join(', ');
        const count = selectedUpdates.length;
        const types = [...new Set(selectedUpdates.map(u => u.type))].join('/');
        
        // Summarized text body
        let summaryText = `Multiple updates (${count}) on ${dates}:`;
        selectedUpdates.forEach((u, i) => {
            summaryText += `\n- [${u.type}] ${u.content_text.substring(0, 50)}...`;
        });
        
        const combinedData = {
            id: 'combined_' + Date.now(),
            date: dates,
            type: `${count} Updates`,
            content_text: summaryText,
            url: 'https://cloud.google.com/bigquery/docs/release-notes'
        };
        
        openTweetComposer(combinedData);
    });
    
    // Modal Textarea Input
    tweetTextarea.addEventListener('input', updateCharCount);
    
    // Modal shorten
    btnShorten.addEventListener('click', autoShortenTweet);
    
    // Modal reset
    btnResetTweet.addEventListener('click', () => {
        tweetTextarea.value = originalTweetText;
        updateCharCount();
    });
    
    // Modal buttons
    modalCancelBtn.addEventListener('click', () => tweetModal.close());
    modalCloseX.addEventListener('click', () => tweetModal.close());
    
    // Post local
    simulateTweetBtn.addEventListener('click', postSimulatedTweet);
    
    // Post to Twitter/X (Opens share intent)
    openTwitterBtn.addEventListener('click', () => {
        const text = tweetTextarea.value.trim();
        if (!text) return;
        
        const twitterUrl = `https://x.com/intent/tweet?text=${encodeURIComponent(text)}`;
        window.open(twitterUrl, '_blank', 'noopener,noreferrer');
        
        // If shared, also log it locally
        postSimulatedTweet();
    });
}

// Sync visual styling of active stat cards
function updateActiveStatCard(filter) {
    statCards.forEach(card => {
        if (card.getAttribute('data-filter') === filter) {
            card.classList.add('active');
        } else {
            card.classList.remove('active');
        }
    });
}

// Modal light-dismiss fallback implementation for Safari & older browsers
function setupDialogFallback() {
    if (!('closedBy' in HTMLDialogElement.prototype)) {
        tweetModal.addEventListener('click', (event) => {
            if (event.target !== tweetModal) return;
            
            const rect = tweetModal.getBoundingClientRect();
            const isInside = (
                rect.top <= event.clientY &&
                event.clientY <= rect.top + rect.height &&
                rect.left <= event.clientX &&
                event.clientX <= rect.left + rect.width
            );
            
            if (!isInside) {
                tweetModal.close();
            }
        });
    }
}
