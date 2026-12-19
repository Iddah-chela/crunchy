/**
 * API utilities for handling slow backend responses and caching
 */

// Cache for API responses (in-memory)
const apiCache = new Map();
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

/**
 * Fetch with timeout warning and caching
 * @param {string} url - The API endpoint
 * @param {object} options - Fetch options
 * @param {number} warningTimeout - Show warning after this many ms (default 3000)
 * @param {boolean} useCache - Whether to use cached response (default false)
 * @returns {Promise<Response>}
 */
async function fetchWithWarning(url, options = {}, warningTimeout = 3000, useCache = false) {
  // Check cache first
  if (useCache) {
    const cached = apiCache.get(url);
    if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
      return new Response(JSON.stringify(cached.data), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }
  }

  let warningTimer = null;
  let modalShown = false;

  // Show warning if request takes too long
  warningTimer = setTimeout(() => {
    const modal = document.getElementById("appModal");
    const msg = document.getElementById("modalMessage");
    if (modal && msg) {
      msg.textContent = "⏳ Server is waking up, please wait...";
      modal.style.display = "flex";
      modalShown = true;
    }
  }, warningTimeout);

  try {
    const response = await fetch(url, options);
    
    // Clear warning
    if (warningTimer) clearTimeout(warningTimer);
    if (modalShown) {
      document.getElementById("appModal").style.display = "none";
    }

    // Cache successful responses if requested
    if (useCache && response.ok) {
      const clonedResponse = response.clone();
      const data = await clonedResponse.json();
      apiCache.set(url, { data, timestamp: Date.now() });
    }

    return response;
  } catch (error) {
    // Clear warning on error
    if (warningTimer) clearTimeout(warningTimer);
    if (modalShown) {
      document.getElementById("appModal").style.display = "none";
    }
    throw error;
  }
}

/**
 * Clear cache for a specific URL or all cache
 * @param {string} url - Optional URL to clear, if not provided clears all
 */
function clearCache(url = null) {
  if (url) {
    apiCache.delete(url);
  } else {
    apiCache.clear();
  }
}

/**
 * Keep backend alive by pinging periodically
 * @param {string} apiBase - Base API URL
 * @param {number} interval - Ping interval in milliseconds (default 10 minutes)
 */
function keepBackendAlive(apiBase, interval = 10 * 60 * 1000) {
  if (!navigator.onLine) return;
  
  // Initial ping
  fetch(`${apiBase}/heartbeat`, { credentials: 'include' }).catch(() => {});
  
  // Periodic ping
  setInterval(() => {
    if (navigator.onLine) {
      fetch(`${apiBase}/heartbeat`, { credentials: 'include' }).catch(() => {});
    }
  }, interval);
}

// Export for use in other scripts
window.fetchWithWarning = fetchWithWarning;
window.clearApiCache = clearCache;
window.keepBackendAlive = keepBackendAlive;
