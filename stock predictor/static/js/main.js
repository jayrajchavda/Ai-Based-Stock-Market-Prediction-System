/* ═══════════════════════════════════════════════════════════════════════════
   StockAI Futuristic UI Redesign — main.js
   ═══════════════════════════════════════════════════════════════════════════ */

// ─── Global State Variables ───
let mainChartInstance = null;
let compareChartInstance = null;
let activeTab = 'predictor';
let watchlist = [];
let currentSymbol = 'AAPL';
let lastAnalysisData = {
  history: null,
  prediction: null,
  indicators: null
};

// ─── Startup Initialization ───
document.addEventListener('DOMContentLoaded', () => {
  // Load saved configuration from localStorage
  initSavedSettings();

  // Populate dynamic scrolling ticker
  initStockTicker();

  // Fetch initial watchlist and search history
  syncWatchlist();
  syncSearchHistory();

  // Initialize Groww-style Live Market Overview
  initMarketOverview();

  // Initialize Groww-style autocomplete search list
  initSearchAutocomplete();

  // Run default prediction on AAPL to populate the dashboard on first visit
  runAnalysis();

  // Enter key support for main search input
  const mainInput = document.getElementById('symbolInput');
  if (mainInput) {
    mainInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); runAnalysis(); }
    });
    mainInput.addEventListener('focus', () => mainInput.select());
  }

  // Enter key support for chat input
  const chatInput = document.getElementById('chatInputField');
  if (chatInput) {
    chatInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); sendChatMessage(); }
    });
  }
});

// ─── Settings & Customizable Themes ───
function initSavedSettings() {
  // Load saved mode ('dark' or 'light'), defaulting to 'dark'
  const savedMode = localStorage.getItem('stockai_mode') || 'dark';
  setMode(savedMode);

  // Load saved Gemini API Key into the settings modal textbox
  const savedKey = localStorage.getItem('stockai_gemini_key') || '';
  const keyField = document.getElementById('settingsApiKey');
  if (keyField) keyField.value = savedKey;

  updateAiConnectionStatus();
}

function setMode(modeName) {
  document.body.className = `theme-${modeName}`;
  localStorage.setItem('stockai_mode', modeName);

  // Update theme toggle icon and text in sidebar
  const toggleIcon = document.getElementById('themeToggleIcon');
  const toggleText = document.getElementById('themeToggleText');
  
  if (toggleIcon && toggleText) {
    if (modeName === 'light') {
      toggleIcon.setAttribute('data-lucide', 'moon');
      toggleText.textContent = 'Dark Mode';
    } else {
      toggleIcon.setAttribute('data-lucide', 'sun');
      toggleText.textContent = 'Light Mode';
    }
    // Recreate Lucide icons to draw the new sun/moon icon dynamically
    if (window.lucide) window.lucide.createIcons();
  }
}

function toggleLightDarkMode() {
  const currentMode = localStorage.getItem('stockai_mode') || 'dark';
  const newMode = currentMode === 'dark' ? 'light' : 'dark';
  setMode(newMode);
  showFlashAlert(`Switched to ${newMode.toUpperCase()} mode`, 'success');
}

function openProfileSettings(event) {
  // If the user clicked the logout button or its icon, don't trigger the modal
  if (event.target.closest('.btn-logout')) {
    return;
  }
  const modal = document.getElementById('settingsModal');
  if (modal) {
    modal.classList.remove('d-none');
    // Clear password fields on open for security
    const currPass = document.getElementById('profileCurrentPassword');
    const newPass = document.getElementById('profileNewPassword');
    if (currPass) currPass.value = '';
    if (newPass) newPass.value = '';
  }
}

function closeSettingsModal() {
  const modal = document.getElementById('settingsModal');
  if (modal) modal.classList.add('d-none');
}

async function updateProfile() {
  const usernameInput = document.getElementById('profileUsername');
  const emailInput = document.getElementById('profileEmail');
  const apiKeyInput = document.getElementById('settingsApiKey');
  const currentPasswordInput = document.getElementById('profileCurrentPassword');
  const newPasswordInput = document.getElementById('profileNewPassword');

  const username = usernameInput ? usernameInput.value.trim() : '';
  const email = emailInput ? emailInput.value.trim() : '';
  const apiKey = apiKeyInput ? apiKeyInput.value.trim() : '';
  const currentPassword = currentPasswordInput ? currentPasswordInput.value : '';
  const newPassword = newPasswordInput ? newPasswordInput.value : '';

  if (!username) {
    showFlashAlert('Username is required', 'error');
    return;
  }
  if (!currentPassword) {
    showFlashAlert('Current password is required to verify changes', 'error');
    return;
  }
  if (newPassword && newPassword.length < 6) {
    showFlashAlert('New password must be at least 6 characters', 'error');
    return;
  }

  try {
    const res = await fetch('/api/profile/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: username,
        email: email,
        current_password: currentPassword,
        new_password: newPassword
      })
    });

    const data = await res.json();
    if (res.status !== 200 || data.error) {
      showFlashAlert(data.error || 'Failed to update profile', 'error');
      return;
    }

    // Securely cache custom Gemini API key if edited
    localStorage.setItem('stockai_gemini_key', apiKey);
    updateAiConnectionStatus();

    // Success! Show dynamic flash message
    showFlashAlert('Profile updated successfully!', 'success');

    // Dynamically update the sidebar HUD card elements in real-time
    const avatarEl = document.querySelector('.user-hud-avatar');
    const nameEl = document.querySelector('.user-hud-name');
    if (avatarEl) {
      avatarEl.textContent = username[0].toUpperCase();
    }
    if (nameEl) {
      nameEl.textContent = username;
    }

    // Keep inputs updated
    if (usernameInput) usernameInput.value = username;
    if (emailInput) emailInput.value = email;

    // Clear password inputs
    if (currentPasswordInput) currentPasswordInput.value = '';
    if (newPasswordInput) newPasswordInput.value = '';

    // Close the settings modal
    closeSettingsModal();

  } catch (err) {
    showFlashAlert('Failed to connect to the server: ' + err.message, 'error');
  }
}

function updateAiConnectionStatus() {
  const hasKey = (localStorage.getItem('stockai_gemini_key') || '').trim().length > 0;
  const chatDot = document.getElementById('chatStatusDot');
  const chatText = document.getElementById('chatStatusText');
  
  if (chatDot && chatText) {
    if (hasKey) {
      chatDot.className = 'ai-status-dot';
      chatText.textContent = 'Connected (Custom API Key)';
    } else {
      // Fallback to server env variable
      chatDot.className = 'ai-status-dot';
      chatText.textContent = 'Connected (Server Key)';
    }
  }
}

// ─── Tab-Switching Router ───
function switchTab(tabId) {
  activeTab = tabId;

  // Auto-scroll to the top of the page smoothly when switching views
  window.scrollTo({ top: 0, behavior: 'smooth' });

  // Toggle active class on sidebar menu items
  const menuItems = document.querySelectorAll('.sidebar-menu .menu-item');
  menuItems.forEach(item => {
    if (item.getAttribute('data-tab') === tabId) {
      item.classList.add('active');
    } else {
      item.classList.remove('active');
    }
  });

  // Toggle display of corresponding tab panels
  const panels = document.querySelectorAll('.tab-panel');
  panels.forEach(panel => {
    if (panel.id === `${tabId}Tab`) {
      panel.classList.remove('d-none');
    } else {
      panel.classList.add('d-none');
    }
  });

  // Handle specific tab transitions
  if (tabId === 'watchlist') {
    syncWatchlist();
  } else if (tabId === 'predictor') {
    syncSearchHistory();
  } else if (tabId === 'ipo') {
    initIpoDashboard();
  }

  // Auto-render icons on state transitions
  if (window.lucide) window.lucide.createIcons();
}

// ─── Live Dynamic Stock Ticker ───
function initStockTicker() {
  // Preset highly recognized market tickers with baseline values
  const stockList = [
    { symbol: 'AAPL', price: 189.84, change: 1.24 },
    { symbol: 'TSLA', price: 176.55, change: -2.31 },
    { symbol: 'MSFT', price: 421.90, change: 0.84 },
    { symbol: 'GOOGL', price: 173.96, change: 1.45 },
    { symbol: 'INFY.NS', price: 1435.20, change: -0.62 },
    { symbol: 'TCS.NS', price: 3855.40, change: 0.15 },
    { symbol: 'RELIANCE.NS', price: 2932.10, change: 1.12 },
    { symbol: 'BTC-USD', price: 68420.00, change: 4.86 }
  ];

  const container = document.getElementById('tickerContainer');
  if (!container) return;

  function renderTicker() {
    // Generate twin duplicates inside ticker inner to enable seamless looping animations
    let html = '';
    const repeated = [...stockList, ...stockList];
    repeated.forEach(stock => {
      const isUp = stock.change >= 0;
      const sign = isUp ? '+' : '';
      const arrow = isUp ? '▲' : '▼';
      const changeClass = isUp ? 'up' : 'down';
      
      html += `
        <div class="ticker-item">
          <span class="ticker-symbol">${stock.symbol}</span>
          <span class="ticker-price">${formatPrice(stock.price, stock.symbol)}</span>
          <span class="ticker-change ${changeClass}">${arrow} ${sign}${stock.change.toFixed(2)}%</span>
        </div>
      `;
    });
    container.innerHTML = html;
  }

  // Render first iteration
  renderTicker();

  // Simulate slight, realistic ticker fluctuations every 4 seconds to make the interface pulse with life
  setInterval(() => {
    stockList.forEach(stock => {
      const delta = (Math.random() - 0.5) * (stock.price * 0.003);
      stock.price = Math.max(0.5, stock.price + delta);
      stock.change += (Math.random() - 0.5) * 0.15;
    });
    renderTicker();
  }, 4000);
}

// ─── Primary Prediction Analysis Orchestrator ───
async function runAnalysis() {
  const symbolInput = document.getElementById('symbolInput');
  const symbol = symbolInput ? symbolInput.value.trim().toUpperCase() : 'AAPL';
  if (!symbol) return;
  if (symbolInput) symbolInput.value = symbol;

  // Auto-scroll the viewport smoothly back to the top of the dashboard page
  window.scrollTo({ top: 0, behavior: 'smooth' });

  clearError();
  showLoadingHUD();

  const resultsSection = document.getElementById('resultsSection');
  if (resultsSection) resultsSection.classList.add('d-none');

  try {
    const [histData, predData, indData] = await Promise.all([
      fetchAPI(`/api/history?symbol=${encodeURIComponent(symbol)}`),
      fetchAPI('/api/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          symbol: symbol,
          model: document.getElementById('modelSelect')?.value || 'rf',
          days: parseInt(document.getElementById('daysSelect')?.value || '5')
        })
      }),
      fetchAPI(`/api/indicators?symbol=${encodeURIComponent(symbol)}`)
    ]);

    // Store globally for AI context summaries
    currentSymbol = symbol;
    lastAnalysisData.history = histData;
    lastAnalysisData.prediction = predData;
    lastAnalysisData.indicators = indData;

    hideLoadingHUD();
    
    // Render all elements
    renderSummaryCards(histData, predData);
    renderMainChart(histData, predData);
    renderIndicatorsPanel(indData);
    renderRSIMomentumGauge(indData.RSI);
    renderForecastTable(predData);
    
    // Display result sections
    if (resultsSection) resultsSection.classList.remove('d-none');
    
    // Sync UI elements
    updateWatchlistButtonState();
    syncSearchHistory();

  } catch (err) {
    hideLoadingHUD();
    showErrorHUD(err.message || 'Slight system delay. Verify stock symbol spelling or server connection.');
  }
}

// ─── Generic Core API Fetcher ───
async function fetchAPI(url, options = {}) {
  const res = await fetch(url, options);
  if (res.status === 401 || res.redirected) {
    window.location.href = '/login';
    return;
  }
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return data;
}

// ─── Render HUD Stats Cards ───
function renderSummaryCards(hist, pred) {
  const cardName = document.getElementById('cardName');
  const cardSymbol = document.getElementById('cardSymbol');
  if (cardName) cardName.textContent = hist.name || hist.symbol;
  if (cardSymbol) cardSymbol.textContent = hist.symbol;

  const cardCurrent = document.getElementById('cardCurrent');
  if (cardCurrent) cardCurrent.textContent = formatPrice(pred.current_price);

  const lastForecast = pred.predicted_prices[pred.predicted_prices.length - 1];
  const cardPred = document.getElementById('cardPredicted');
  const cardPredLabel = document.getElementById('cardPredLabel');
  const days = pred.predicted_prices.length;
  if (cardPred) {
    cardPred.textContent = formatPrice(lastForecast);
    cardPred.className = `hud-val ${pred.trend === 'UP' ? 'trend-up' : 'trend-down'}`;
  }
  if (cardPredLabel) cardPredLabel.textContent = `Forecast (Day ${days})`;

  const cardPredAccent = document.getElementById('cardPredAccent');
  if (cardPredAccent) {
    cardPredAccent.className = `hud-card-accent ${pred.trend === 'UP' ? 'up' : 'down'}`;
  }

  const cardChange = document.getElementById('cardChange');
  if (cardChange) {
    const sign = pred.change_pct >= 0 ? '+' : '';
    const arrow = pred.trend === 'UP' ? '▲' : '▼';
    cardChange.innerHTML = `<span class="${pred.trend === 'UP' ? 'trend-up' : 'trend-down'}">${arrow} ${sign}${pred.change_pct.toFixed(2)}%</span>`;
  }

  const cardTrend = document.getElementById('cardTrend');
  const cardModel = document.getElementById('cardModel');
  if (cardTrend) {
    const arrow = pred.trend === 'UP' ? '▲' : '▼';
    cardTrend.innerHTML = `
      <span class="${pred.trend === 'UP' ? 'trend-up' : 'trend-down'}">${arrow} ${pred.trend}</span>
      <span style="font-size:0.75rem; color:var(--text-secondary); margin-left:6px; font-weight:600">(${pred.confidence}%)</span>
    `;
  }
  if (cardModel) {
    const names = { linear: 'Linear Trend', rf: 'Random Forest Reg.', lstm: 'LSTM Deep Net' };
    cardModel.textContent = names[pred.model_used] || pred.model_used;
  }
  
  const cardTrendAccent = document.getElementById('cardTrendAccent');
  if (cardTrendAccent) {
    cardTrendAccent.className = `hud-card-accent ${pred.trend === 'UP' ? 'up' : 'down'}`;
  }
}

// ─── Render Dashboard Price Chart ───
function renderMainChart(hist, pred) {
  const canvas = document.getElementById('mainChart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  
  if (mainChartInstance) mainChartInstance.destroy();

  const allDates = [...hist.dates, ...pred.future_dates];
  const allActual = [...hist.prices, ...Array(pred.future_dates.length).fill(null)];
  
  // Bridge forecast beginning with last historical close
  const bridgedPred = Array(hist.dates.length).fill(null);
  bridgedPred[bridgedPred.length - 1] = hist.prices[hist.prices.length - 1];
  const allPred = [...bridgedPred, ...pred.predicted_prices];

  // Theme-based colors from stylesheet values
  const accentColor = getComputedStyle(document.body).getPropertyValue('--accent').trim() || '#3b82f6';
  const accentGlow = getComputedStyle(document.body).getPropertyValue('--accent-glow').trim() || 'rgba(59, 130, 246, 0.2)';
  const textSecColor = getComputedStyle(document.body).getPropertyValue('--text-secondary').trim() || '#94a3b8';
  
  const forecastBorder = pred.trend === 'UP' ? '#10b981' : '#ef4444';
  const forecastPoint = pred.trend === 'UP' ? '#10b981' : '#ef4444';

  const gradActual = ctx.createLinearGradient(0, 0, 0, 320);
  gradActual.addColorStop(0, accentGlow);
  gradActual.addColorStop(1, 'rgba(0, 0, 0, 0)');

  const forecastGlowColor = pred.trend === 'UP' ? 'rgba(16, 185, 129, ' : 'rgba(239, 68, 68, ';
  const gradPred = ctx.createLinearGradient(0, 0, 0, 320);
  gradPred.addColorStop(0, forecastGlowColor + '0.15)');
  gradPred.addColorStop(1, 'rgba(0, 0, 0, 0)');

  mainChartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels: allDates,
      datasets: [
        {
          label: 'Historical Close',
          data: allActual,
          borderColor: accentColor,
          backgroundColor: gradActual,
          borderWidth: 2,
          pointRadius: 0,
          pointHoverRadius: 5,
          pointHoverBackgroundColor: accentColor,
          tension: 0.3,
          fill: true
        },
        {
          label: 'Predicted Projections',
          data: allPred,
          borderColor: forecastBorder,
          backgroundColor: gradPred,
          borderWidth: 2.5,
          borderDash: [6, 4],
          pointRadius: (context) => context.dataIndex >= hist.dates.length - 1 ? 4.5 : 0,
          pointBackgroundColor: forecastPoint,
          pointBorderColor: '#fff',
          pointBorderWidth: 1,
          pointHoverRadius: 6.5,
          tension: 0.3,
          fill: true
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          labels: {
            color: textSecColor,
            font: { family: 'Inter', size: 11, weight: 500 },
            usePointStyle: true,
            pointStyle: 'circle'
          }
        },
        tooltip: {
          backgroundColor: 'var(--bg-card-solid)',
          titleColor: '#fff',
          bodyColor: 'var(--text-secondary)',
          borderColor: 'var(--border-subtle)',
          borderWidth: 1,
          titleFont: { family: 'Inter', weight: 600 },
          bodyFont: { family: 'JetBrains Mono' },
          padding: 12,
          cornerRadius: 8,
          callbacks: {
            label: context => context.parsed.y !== null
              ? `${context.dataset.label}: $${context.parsed.y.toFixed(2)}`
              : null
          }
        }
      },
      scales: {
        x: {
          ticks: {
            color: 'var(--text-muted)',
            maxTicksLimit: 8,
            font: { family: 'JetBrains Mono', size: 9 }
          },
          grid: { color: 'rgba(255,255,255,0.02)', drawBorder: false }
        },
        y: {
          ticks: {
            color: 'var(--text-muted)',
            callback: value => '$' + value.toLocaleString('en-US', { maximumFractionDigits: 0 }),
            font: { family: 'JetBrains Mono', size: 9 }
          },
          grid: { color: 'rgba(255,255,255,0.02)', drawBorder: false }
        }
      }
    }
  });
}

// ─── Render Technical Indicators List ───
function renderIndicatorsPanel(ind) {
  const panel = document.getElementById('indicatorsPanel');
  if (!panel) return;

  const rsi = ind.RSI;
  const rsiStatus = rsi > 70 ? 'Overbought' : rsi < 30 ? 'Oversold' : 'Neutral';
  const rsiTag = rsi > 70 ? 'tag-overbought' : rsi < 30 ? 'tag-oversold' : 'tag-neutral';
  const rsiColor = rsi > 70 ? 'var(--down)' : rsi < 30 ? 'var(--up)' : 'var(--warn)';

  const isBullish = ind.MA7 > ind.MA21;
  const maSignal = isBullish ? 'Bullish' : 'Bearish';
  const maTag = isBullish ? 'tag-bullish' : 'tag-bearish';
  const maColor = isBullish ? 'var(--up)' : 'var(--down)';

  const bbWidth = ind.BB_upper - ind.BB_lower;
  const bbPos = bbWidth > 0 ? ((ind.Close - ind.BB_lower) / bbWidth * 100).toFixed(0) : 50;
  const bbLabel = bbPos > 80 ? 'Upper Band' : bbPos < 20 ? 'Lower Band' : 'Mid Band';
  const bbTag = bbPos > 80 ? 'tag-bearish' : bbPos < 20 ? 'tag-bullish' : 'tag-neutral';

  panel.innerHTML = `
    <div class="indicator-row animate-fade-in" style="animation-delay: 0.05s">
      <div class="indicator-left">
        <div class="indicator-dot" style="background:${rsiColor}"></div>
        <span class="indicator-name">Relative Strength Index (RSI)</span>
      </div>
      <div>
        <span class="indicator-val" style="color:${rsiColor}">${rsi.toFixed(1)}</span>
        <span class="indicator-badge ${rsiTag}">${rsiStatus}</span>
      </div>
    </div>
    
    <div class="indicator-row animate-fade-in" style="animation-delay: 0.1s">
      <div class="indicator-left">
        <div class="indicator-dot" style="background:${maColor}"></div>
        <span class="indicator-name">7-Day / 21-Day Crossover</span>
      </div>
      <div>
        <span class="indicator-val" style="color:${maColor}">${isBullish ? '▲' : '▼'}</span>
        <span class="indicator-badge ${maTag}">${maSignal}</span>
      </div>
    </div>
    
    <div class="indicator-row animate-fade-in" style="animation-delay: 0.15s">
      <div class="indicator-left">
        <div class="indicator-dot" style="background:var(--accent)"></div>
        <span class="indicator-name">7-Day Moving Average</span>
      </div>
      <span class="indicator-val">${formatPrice(ind.MA7)}</span>
    </div>
    
    <div class="indicator-row animate-fade-in" style="animation-delay: 0.2s">
      <div class="indicator-left">
        <div class="indicator-dot" style="background:var(--accent-secondary)"></div>
        <span class="indicator-name">21-Day Moving Average</span>
      </div>
      <span class="indicator-val">${formatPrice(ind.MA21)}</span>
    </div>
    
    <div class="indicator-row animate-fade-in" style="animation-delay: 0.25s">
      <div class="indicator-left">
        <div class="indicator-dot" style="background:var(--down)"></div>
        <span class="indicator-name">Bollinger Upper Range</span>
      </div>
      <span class="indicator-val" style="color:var(--down)">${formatPrice(ind.BB_upper)}</span>
    </div>
    
    <div class="indicator-row animate-fade-in" style="animation-delay: 0.3s">
      <div class="indicator-left">
        <div class="indicator-dot" style="background:var(--up)"></div>
        <span class="indicator-name">Bollinger Lower Range</span>
      </div>
      <span class="indicator-val" style="color:var(--up)">${formatPrice(ind.BB_lower)}</span>
    </div>
    
    <div class="indicator-row animate-fade-in" style="animation-delay: 0.35s">
      <div class="indicator-left">
        <div class="indicator-dot" style="background:var(--gold)"></div>
        <span class="indicator-name">BB Bandwidth Position</span>
      </div>
      <div>
        <span class="indicator-val">${bbPos}%</span>
        <span class="indicator-badge ${bbTag}">${bbLabel}</span>
      </div>
    </div>
  `;
}

// ─── Render RSI Momentum Gauge Arc ───
function renderRSIMomentumGauge(rsi) {
  const arc = document.getElementById('rsiArc');
  const text = document.getElementById('rsiText');
  const label = document.getElementById('rsiLabel');
  if (!arc || !text) return;

  const totalLength = 251.3;
  const offset = totalLength - (rsi / 100) * totalLength;

  arc.style.transition = 'stroke-dashoffset 1s cubic-bezier(0.4, 0, 0.2, 1)';
  arc.setAttribute('stroke-dashoffset', offset);
  text.textContent = rsi.toFixed(1);

  const rsiStatus = rsi > 70 ? 'Overbought' : rsi < 30 ? 'Oversold' : 'Neutral';
  if (label) label.textContent = rsiStatus;

  const rsiColor = rsi > 70 ? 'var(--down)' : rsi < 30 ? 'var(--up)' : 'var(--gold)';
  text.setAttribute('fill', rsiColor);
}

// ─── Render Forecast List Table ───
function renderForecastTable(pred) {
  const tbody = document.getElementById('predictionTableBody');
  const daysBadge = document.getElementById('tableForecastDays');
  if (!tbody) return;

  const days = pred.predicted_prices.length;
  if (daysBadge) daysBadge.textContent = `${days}-day forecast`;

  let html = '';
  for (let i = 0; i < days; i++) {
    const price = pred.predicted_prices[i];
    const changeValue = price - pred.current_price;
    const changePct = (changeValue / pred.current_price * 100).toFixed(2);
    const isUp = changeValue >= 0;
    const sign = isUp ? '+' : '';
    const arrow = isUp ? '▲' : '▼';
    
    const isFlat = Math.abs(changePct) < 0.15;
    const signalClass = isFlat ? 'hold' : (isUp ? 'buy' : 'sell');
    const signalLabel = isFlat ? 'HOLD' : (isUp ? 'BUY' : 'SELL');
    const signalArrow = isFlat ? '✦' : (isUp ? '▲' : '▼');
    
    html += `
      <tr class="animate-fade-in" style="animation-delay: ${i * 0.05}s">
        <td class="day-cell">Step Forecast +${i + 1}</td>
        <td style="color:var(--text-secondary)">${pred.future_dates[i]}</td>
        <td class="val-cell ${isUp ? 'up' : 'down'}">${formatPrice(price)}</td>
        <td class="val-cell ${isUp ? 'up' : 'down'}">${sign}${formatPrice(Math.abs(changeValue))} (${sign}${changePct}%)</td>
        <td>
          <span class="signal-pill ${signalClass}">
            ${signalArrow} ${signalLabel}
          </span>
        </td>
      </tr>
    `;
  }
  tbody.innerHTML = html;
}

// ─── Sidebar Tab Navigation Helpers ───
function showLoadingHUD() {
  const overlay = document.getElementById('loadingOverlay');
  if (overlay) {
    overlay.classList.remove('d-none');
    const select = document.getElementById('modelSelect');
    const textEl = document.getElementById('loaderModelName');
    if (select && textEl) {
      const names = { linear: 'Linear Trend Model', rf: 'Random Forest Model', lstm: 'LSTM Deep Learning' };
      textEl.textContent = `Executing ${names[select.value] || 'AI'} projection matrices and data synthesis algorithms...`;
    }
  }
}

function hideLoadingHUD() {
  const overlay = document.getElementById('loadingOverlay');
  if (overlay) overlay.classList.add('d-none');
}

function showErrorHUD(msg) {
  const alert = document.getElementById('errorAlert');
  const textEl = document.getElementById('errorMessage');
  if (alert && textEl) {
    textEl.textContent = msg;
    alert.classList.remove('d-none');
    alert.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

function clearError() {
  const alert = document.getElementById('errorAlert');
  if (alert) alert.classList.add('d-none');
}

function formatPrice(val, symbol = '') {
  if (val == null) return '—';
  const symToCheck = (symbol || currentSymbol || '').toUpperCase();
  const isIndian = symToCheck.endsWith('.NS') || symToCheck.endsWith('.BO') || symToCheck.includes('SENSEX') || symToCheck.includes('NIFTY');
  const currencySign = isIndian ? '₹' : '$';
  return currencySign + Number(val).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// ─── SQLite Watchlist Synchronization ───
async function syncWatchlist() {
  try {
    const list = await fetchAPI('/api/watchlist');
    watchlist = list || [];
    
    // If active view is watchlist tab, re-render panel
    if (activeTab === 'watchlist') {
      renderWatchlistPanel();
    }
    updateWatchlistButtonState();
  } catch (err) {
    console.error('Failed to sync watchlist: ', err);
  }
}

function updateWatchlistButtonState() {
  const btn = document.getElementById('watchlistToggleBtn');
  const textEl = document.getElementById('watchlistToggleText');
  if (!btn || !textEl) return;

  const isWatched = watchlist.includes(currentSymbol);
  if (isWatched) {
    btn.style.borderColor = 'var(--up)';
    btn.style.color = 'var(--up)';
    textEl.textContent = 'Watched';
    btn.querySelector('i')?.setAttribute('data-lucide', 'bookmark-check');
  } else {
    btn.style.borderColor = '';
    btn.style.color = '';
    textEl.textContent = 'Add Watchlist';
    btn.querySelector('i')?.setAttribute('data-lucide', 'bookmark');
  }
  if (window.lucide) window.lucide.createIcons();
}

async function toggleCurrentWatchlist() {
  const isWatched = watchlist.includes(currentSymbol);
  const endpoint = isWatched ? '/api/watchlist/remove' : '/api/watchlist/add';
  
  try {
    await fetchAPI(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ symbol: currentSymbol })
    });
    
    showFlashAlert(
      isWatched ? `Removed ${currentSymbol} from Watchlist` : `Added ${currentSymbol} to Watchlist`, 
      'success'
    );
    syncWatchlist();
  } catch (err) {
    showFlashAlert(err.message || 'Action failed', 'error');
  }
}

async function renderWatchlistPanel() {
  const container = document.getElementById('watchlistContainer');
  if (!container) return;

  if (watchlist.length === 0) {
    container.innerHTML = `
      <div class="empty-state animate-fade-in" style="grid-column: 1/-1">
        <i data-lucide="bookmark-minus"></i>
        <span class="empty-state-title">Watchlist is currently empty</span>
        <span class="empty-state-desc">Go to the main dashboard, search for your favorite stock symbols, and click "Add Watchlist" at the top right to book them here.</span>
      </div>
    `;
    if (window.lucide) window.lucide.createIcons();
    return;
  }

  container.innerHTML = watchlist.map((sym, index) => `
    <div class="watchlist-card animate-fade-in" style="animation-delay: ${index * 0.05}s" onclick="quickLoadStock('${sym}')">
      <div class="watchlist-card-top">
        <div class="watchlist-card-identity">
          <span class="watchlist-card-symbol">${sym}</span>
          <span class="watchlist-card-name" id="wl_name_${sym}">Monitoring...</span>
        </div>
        <div class="watchlist-delete-btn" title="Remove Symbol" onclick="removeWatchlistSymbol(event, '${sym}')">
          <i data-lucide="trash-2"></i>
        </div>
      </div>
      <div class="watchlist-card-bottom">
        <span class="watchlist-card-price" id="wl_price_${sym}">$--</span>
        <span class="watchlist-card-change" id="wl_change_${sym}">0.00%</span>
      </div>
    </div>
  `).join('');

  if (window.lucide) window.lucide.createIcons();

  // Async load values for cards to prevent panel load blocking
  watchlist.forEach(async (sym) => {
    try {
      const info = await fetchAPI(`/api/indicators?symbol=${sym}`);
      const hist = await fetchAPI(`/api/history?symbol=${sym}`);
      
      const nameEl = document.getElementById(`wl_name_${sym}`);
      const priceEl = document.getElementById(`wl_price_${sym}`);
      const changeEl = document.getElementById(`wl_change_${sym}`);
      
      if (nameEl) nameEl.textContent = hist.name || sym;
      if (priceEl) priceEl.textContent = formatPrice(info.Close, sym);
      
      if (changeEl && hist.prices.length >= 2) {
        const prev = hist.prices[hist.prices.length - 2];
        const pct = ((info.Close - prev) / prev * 100);
        const isUp = pct >= 0;
        changeEl.textContent = `${isUp ? '▲' : '▼'} ${isUp ? '+' : ''}${pct.toFixed(2)}%`;
        changeEl.className = `watchlist-card-change ${isUp ? 'up' : 'down'}`;
      }
    } catch (e) {
      console.warn(`Failed to resolve watchlist data for ${sym}: `, e);
    }
  });
}

function quickLoadStock(sym) {
  const mainInput = document.getElementById('symbolInput');
  if (mainInput) mainInput.value = sym;
  switchTab('predictor');
  runAnalysis();
}

async function removeWatchlistSymbol(event, sym) {
  event.stopPropagation(); // prevent card quickLoad click trigger
  try {
    await fetchAPI('/api/watchlist/remove', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ symbol: sym })
    });
    showFlashAlert(`Removed ${sym} from Watchlist`, 'success');
    syncWatchlist();
  } catch (err) {
    showFlashAlert(err.message || 'Action failed', 'error');
  }
}

function openWatchlistSuggestions() {
  const modal = document.getElementById('watchlistModal');
  const searchInput = document.getElementById('watchlistSearchInput');
  if (searchInput) searchInput.value = ''; // clear search input on open
  if (modal) {
    modal.classList.remove('d-none');
    renderWatchlistSuggestions();
  }
}

function closeWatchlistModal() {
  const modal = document.getElementById('watchlistModal');
  if (modal) modal.classList.add('d-none');
}

function renderWatchlistSuggestions() {
  const container = document.getElementById('watchlistSuggestionsList');
  const searchInput = document.getElementById('watchlistSearchInput');
  if (!container) return;

  const query = searchInput ? searchInput.value.trim().toLowerCase() : '';

  // Filter the stockDatabase based on active query
  const filtered = stockDatabase.filter(stock => 
    stock.symbol.toLowerCase().includes(query) || 
    stock.name.toLowerCase().includes(query)
  );

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="padding: 20px;">
        <span class="empty-state-title" style="font-size:0.8rem;">No matching stocks found</span>
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.map(stock => {
    const isWatched = watchlist.includes(stock.symbol);
    const btnText = isWatched ? 'Remove' : 'Add to Watchlist';
    const btnStyle = isWatched 
      ? 'background: rgba(239, 68, 68, 0.15); border: 1px solid var(--down); color: var(--down); padding: 5px 12px; font-size: 0.72rem; border-radius: 6px; cursor: pointer; font-weight:700;' 
      : 'background: var(--accent-glow); border: 1px solid var(--border-card); color: #fff; padding: 5px 12px; font-size: 0.72rem; border-radius: 6px; cursor: pointer; font-weight:700;';
    const icon = isWatched ? 'bookmark-check' : 'bookmark';
    const iconColor = isWatched ? 'var(--up)' : 'var(--text-muted)';

    return `
      <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px 12px; background: rgba(255,255,255,0.01); border: 1px solid rgba(255,255,255,0.03); border-radius: 8px;">
        <div style="display: flex; flex-direction: column; gap: 2px;">
          <span style="font-weight: 700; color: #fff; font-size: 0.85rem; display: flex; align-items: center; gap: 6px;">
            <i data-lucide="${icon}" style="width: 14px; height: 14px; color: ${iconColor};"></i>
            ${stock.symbol}
          </span>
          <span style="font-size: 0.7rem; color: var(--text-secondary);">${stock.name}</span>
        </div>
        <button onclick="toggleWatchlistSymbol('${stock.symbol}')" style="${btnStyle}">
          ${btnText}
        </button>
      </div>
    `;
  }).join('');

  if (window.lucide) window.lucide.createIcons();
}

async function toggleWatchlistSymbol(sym) {
  const isWatched = watchlist.includes(sym);
  const endpoint = isWatched ? '/api/watchlist/remove' : '/api/watchlist/add';
  
  try {
    await fetchAPI(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ symbol: sym })
    });
    
    showFlashAlert(
      isWatched ? `Removed ${sym} from Watchlist` : `Added ${sym} to Watchlist`, 
      'success'
    );
    
    // Sync local state
    await syncWatchlist();
    
    // Re-render the suggestions list inside the modal to update check/plus icons dynamically
    renderWatchlistSuggestions();
    
  } catch (err) {
    showFlashAlert(err.message || 'Action failed', 'error');
  }
}

// ─── Search History Synchronization ───
async function syncSearchHistory() {
  try {
    const historyList = await fetchAPI('/api/search_history');
    const container = document.getElementById('quickPicks');
    if (!container) return;

    if (!historyList || historyList.length === 0) {
      // Load standard defaults
      const defaults = ['AAPL', 'TSLA', 'GOOGL', 'BTC-USD'];
      container.innerHTML = `
        <span style="font-size: 0.72rem; color: var(--text-muted); font-weight: 700; text-transform: uppercase;">Popular:</span>
        ${defaults.map(sym => `<span class="quick-sym-tag" onclick="quickLoadStock('${sym}')">${sym}</span>`).join('')}
      `;
      return;
    }

    container.innerHTML = `
      <span style="font-size: 0.72rem; color: var(--text-muted); font-weight: 700; text-transform: uppercase;">Recent:</span>
      ${historyList.map(sym => `<span class="quick-sym-tag" onclick="quickLoadStock('${sym}')">${sym}</span>`).join('')}
    `;
  } catch (err) {
    console.error('Failed to sync search history: ', err);
  }
}

// ─── Initial Public Offerings (IPO) Dashboard ───
let ipoList = [];
let ipoFilter = 'all'; // 'all', 'open', or 'upcoming'

async function initIpoDashboard() {
  try {
    const data = await fetchAPI('/api/ipo');
    ipoList = data || [];
    renderIpoDashboard();
  } catch (err) {
    console.error("Failed to load IPO data: ", err);
  }
}

function renderIpoDashboard() {
  // Filter by status
  const openIpos = ipoList.filter(ipo => ipo.status === 'Open');
  const upcomingIpos = ipoList.filter(ipo => ipo.status === 'Upcoming');
  const listedIpos = ipoList.filter(ipo => ipo.status === 'Listed');

  // Update Overview Summary Cards
  const openCard = document.getElementById('cardOpenIpos');
  const upcomingCard = document.getElementById('cardUpcomingIpos');
  if (openCard) openCard.textContent = openIpos.length;
  if (upcomingCard) upcomingCard.textContent = upcomingIpos.length;

  // Render Active & Upcoming Grid
  const activeContainer = document.getElementById('activeIpoContainer');
  if (activeContainer) {
    let activeList = [...openIpos, ...upcomingIpos];
    
    // Apply interactive filter selection
    if (ipoFilter === 'open') {
      activeList = openIpos;
    } else if (ipoFilter === 'upcoming') {
      activeList = upcomingIpos;
    }

    if (activeList.length === 0) {
      activeContainer.innerHTML = `
        <div class="empty-state" style="padding: 20px;">
          <span class="empty-state-title" style="font-size:0.9rem;">No matching IPOs</span>
          <span class="empty-state-desc" style="font-size:0.72rem;">Reset filter by clicking the active summary card again.</span>
        </div>
      `;
    } else {
      activeContainer.innerHTML = activeList.map(ipo => {
        const isOpen = ipo.status === 'Open';
        const badgeClass = isOpen ? 'tag-oversold' : 'tag-neutral'; // green vs yellow
        const demandText = isOpen ? `Subscription: ${ipo.subscription}` : 'Upcoming';
        
        return `
          <div class="indicator-row animate-fade-in" style="flex-direction: column; align-items: flex-start; gap: 8px; padding: 12px 14px; background: rgba(255,255,255,0.02); border: 1px solid var(--border-subtle); border-radius: 8px;">
            <div style="width: 100%; display: flex; justify-content: space-between; align-items: center;">
              <span style="font-weight: 700; color: #fff; font-size: 0.9rem;">${ipo.name}</span>
              <span class="indicator-badge ${badgeClass}" style="margin-left: 0;">${ipo.status.toUpperCase()}</span>
            </div>
            <div style="width: 100%; display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; font-size: 0.72rem; color: var(--text-secondary); margin-top: 4px;">
              <div>
                <div style="color:var(--text-muted); font-size:0.6rem; text-transform:uppercase;">Price Band</div>
                <div style="font-weight: 700; color: #fff; margin-top: 2px;">${ipo.price_band}</div>
              </div>
              <div>
                <div style="color:var(--text-muted); font-size:0.6rem; text-transform:uppercase;">Min Lot Investment</div>
                <div style="font-weight: 700; color: #fff; margin-top: 2px;">${ipo.min_investment}</div>
              </div>
              <div>
                <div style="color:var(--text-muted); font-size:0.6rem; text-transform:uppercase;">GMP Premium</div>
                <div style="font-weight: 700; color: var(--up); margin-top: 2px;">+${ipo.gmp}</div>
              </div>
            </div>
            <div style="width: 100%; border-top: 1px solid rgba(255,255,255,0.03); padding-top: 8px; margin-top: 4px; display: flex; justify-content: space-between; align-items: center; font-size: 0.72rem;">
              <span style="color: var(--text-muted); font-weight: 600;">${demandText}</span>
              <button class="quick-sym-tag" onclick="quickFillIpoPredictor(${ipo.lot_size}, '${ipo.price_band}', '${ipo.gmp}', '${ipo.subscription}')" style="padding: 3px 10px; border-radius: 4px; font-size: 0.65rem; background: var(--accent-glow); border-color: var(--border-glow); color: #fff;">
                Analyze IPO
              </button>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  // Render Recently Listed IPOs Table
  const completedTableBody = document.getElementById('completedIpoTableBody');
  if (completedTableBody) {
    if (listedIpos.length === 0) {
      completedTableBody.innerHTML = `
        <tr>
          <td colspan="6" style="text-align:center; color:var(--text-muted);">No listing history available</td>
        </tr>
      `;
    } else {
      completedTableBody.innerHTML = listedIpos.map((ipo, idx) => {
        const isUp = !ipo.listing_gain.includes('-');
        
        return `
          <tr class="animate-fade-in" style="animation-delay: ${idx * 0.05}s">
            <td style="font-weight: 700; color: #fff;">${ipo.name}</td>
            <td style="font-family: var(--font-mono); color: var(--text-secondary);">${ipo.symbol}</td>
            <td style="font-family: var(--font-mono);">${ipo.price_band}</td>
            <td style="font-family: var(--font-mono); color: var(--up); font-weight: 700;">+${ipo.gmp}</td>
            <td style="color: var(--text-secondary);">${ipo.listing_date}</td>
            <td>
              <span class="signal-pill ${isUp ? 'buy' : 'sell'}" style="font-size:0.75rem; font-weight:800; padding:2px 8px;">
                ${isUp ? '▲' : '▼'} ${ipo.listing_gain} Listing Gain
              </span>
            </td>
          </tr>
        `;
      }).join('');
    }
  }

  if (window.lucide) window.lucide.createIcons();
}

function toggleIpoFilter(status) {
  if (ipoFilter === status) {
    ipoFilter = 'all';
    showFlashAlert("IPO filter cleared - showing all offerings", "success");
  } else {
    ipoFilter = status;
    showFlashAlert(`Filtering by ${status.toUpperCase()} IPOs`, "success");
  }
  
  // Update visual selection outlines on summary cards
  const openCardEl = document.getElementById('cardOpenIpos')?.closest('.hud-card');
  const upcomingCardEl = document.getElementById('cardUpcomingIpos')?.closest('.hud-card');
  
  if (openCardEl) {
    if (ipoFilter === 'open') {
      openCardEl.style.boxShadow = '0 0 15px var(--accent-glow)';
      openCardEl.style.borderColor = 'var(--accent)';
    } else {
      openCardEl.style.boxShadow = '';
      openCardEl.style.borderColor = '';
    }
  }
  
  if (upcomingCardEl) {
    if (ipoFilter === 'upcoming') {
      upcomingCardEl.style.boxShadow = '0 0 15px var(--up-glow)';
      upcomingCardEl.style.borderColor = 'var(--up)';
    } else {
      upcomingCardEl.style.boxShadow = '';
      upcomingCardEl.style.borderColor = '';
    }
  }
  
  renderIpoDashboard();
}

function quickFillIpoPredictor(lotSize, priceBand, gmpVal, subscriptionVal) {
  const cleanPrice = parseInt(priceBand.split('-')[1]?.replace(/[^0-9]/g, '') || priceBand.replace(/[^0-9]/g, '')) || 100;
  const cleanGmp = parseInt(gmpVal.replace(/[^0-9\-]/g, '')) || 0;
  
  const offerField = document.getElementById('ipoOfferPrice');
  const gmpField = document.getElementById('ipoGmp');
  const subField = document.getElementById('ipoSubscription');

  if (offerField) offerField.value = cleanPrice;
  if (gmpField) gmpField.value = cleanGmp;
  if (subField) subField.value = subscriptionVal.toLowerCase() === 'upcoming' ? '1.0' : subscriptionVal;

  runIpoPrediction();
  document.getElementById('ipoOfferPrice')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

async function runIpoPrediction() {
  const offerPrice = parseFloat(document.getElementById('ipoOfferPrice')?.value || '100');
  const gmp = parseFloat(document.getElementById('ipoGmp')?.value || '0');
  const subscription = document.getElementById('ipoSubscription')?.value || '1.0';

  clearError();
  const resultsDiv = document.getElementById('ipoPredictorResults');
  if (resultsDiv) resultsDiv.classList.add('d-none');

  try {
    const res = await fetch('/api/ipo/predict', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        offer_price: offerPrice,
        gmp: gmp,
        subscription: subscription
      })
    });

    const data = await res.json();
    if (data.error) throw new Error(data.error);

    const resultPrice = document.getElementById('ipoResultPrice');
    const resultGain = document.getElementById('ipoResultGain');
    const resultRec = document.getElementById('ipoResultRec');

    if (resultPrice) resultPrice.textContent = `₹${data.predicted_listing_price.toFixed(2)}`;
    
    if (resultGain) {
      const isUp = data.listing_gain_pct >= 0;
      const sign = isUp ? '+' : '';
      const arrow = isUp ? '▲' : '▼';
      resultGain.textContent = `${arrow} ${sign}₹${data.listing_gain_value.toFixed(2)} (${sign}${data.listing_gain_pct.toFixed(2)}%)`;
      resultGain.style.color = isUp ? 'var(--up)' : 'var(--down)';
    }

    if (resultRec) {
      resultRec.textContent = data.recommendation;
      resultRec.className = `indicator-badge tag-${data.rec_class === 'buy' ? 'bullish' : (data.rec_class === 'sell' ? 'bearish' : 'neutral')}`;
    }

    if (resultsDiv) resultsDiv.classList.remove('d-none');
    if (window.lucide) window.lucide.createIcons();

  } catch (err) {
    showFlashAlert(err.message || 'Listing simulation failed', 'error');
  }
}

// ─── Interactive Gemini AI Chatbox assistant ───
async function sendChatMessage() {
  const field = document.getElementById('chatInputField');
  const prompt = field ? field.value.trim() : '';
  if (!prompt) return;

  // Clear input
  field.value = '';

  // Append user bubble
  appendChatBubble(prompt, 'user');
  
  // Append temporary typing indicator bubble
  const loaderId = appendChatBubble('', 'bot', true);

  try {
    const key = (localStorage.getItem('stockai_gemini_key') || '').trim();
    const chatResponse = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: prompt, api_key: key })
    });
    
    // Remove typing bubble loader
    removeChatBubble(loaderId);

    const data = await chatResponse.json();
    if (data.error) {
      appendChatBubble(`⚠️ ${data.error}`, 'bot');
    } else {
      appendChatBubble(data.reply, 'bot');
    }

  } catch (err) {
    removeChatBubble(loaderId);
    appendChatBubble('⚠️ Connection timeout or backend offline. Verify Flask execution.', 'bot');
  }
}

function sendSuggestedPrompt(text) {
  const field = document.getElementById('chatInputField');
  if (field) {
    field.value = text;
    sendChatMessage();
  }
}

function handleChatKeydown(event) {
  if (event.key === 'Enter') {
    event.preventDefault();
    sendChatMessage();
  }
}

function appendChatBubble(text, sender, isLoader = false) {
  const log = document.getElementById('chatMessageLog');
  if (!log) return null;

  const bubbleId = 'bubble_' + Math.random().toString(36).substr(2, 9);
  const msgDiv = document.createElement('div');
  msgDiv.id = bubbleId;
  msgDiv.className = `chat-msg ${sender} animate-fade-in`;

  const avatar = sender === 'bot' ? 'AI' : 'ME';

  let bubbleContent = '';
  if (isLoader) {
    bubbleContent = `
      <div class="typing-dots">
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
      </div>
    `;
  } else {
    bubbleContent = compileMarkdown(text);
  }

  msgDiv.innerHTML = `
    <div class="chat-msg-avatar">${avatar}</div>
    <div class="chat-msg-bubble">${bubbleContent}</div>
  `;

  log.appendChild(msgDiv);
  log.scrollTop = log.scrollHeight;

  // Reactivate Lucide icons inside logs if needed
  if (window.lucide) window.lucide.createIcons();

  return bubbleId;
}

function removeChatBubble(id) {
  const el = document.getElementById(id);
  if (el) el.remove();
}

function clearChatLog() {
  const log = document.getElementById('chatMessageLog');
  if (log) {
    log.innerHTML = `
      <div class="chat-msg bot">
        <div class="chat-msg-avatar">AI</div>
        <div class="chat-msg-bubble">
          <p>Welcome! I've cleared our chat log. What investment, indicators, or predictions can we map out next?</p>
        </div>
      </div>
    `;
  }
}

// ─── Custom Conversational Markdown Parser ───
function compileMarkdown(md) {
  if (!md) return '';
  
  // Escape HTML characters to prevent XSS
  let html = md
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  // Code blocks: ```js ... ```
  html = html.replace(/```([\s\S]+?)```/g, (match, code) => {
    return `<pre><code>${code.trim()}</code></pre>`;
  });

  // Inline code: `code`
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

  // Bold text: **bold** or __bold__
  html = html.replace(/\*\*([^\*]+)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/__([^_]+)__/g, '<strong>$1</strong>');

  // Bullet items: * item or - item
  html = html.split('\n').map(line => {
    const trimmed = line.trim();
    if (trimmed.startsWith('* ') || trimmed.startsWith('- ')) {
      return `<li>${trimmed.substr(2)}</li>`;
    }
    return line;
  }).join('\n');

  // Group lists together
  html = html.replace(/(<li>[\s\S]+?<\/li>)/g, '<ul>$1</ul>');
  // Remove nested duplicate list containers
  html = html.replace(/<\/ul>\n<ul>/g, '\n');

  // Paragraphs
  html = html.split('\n\n').map(p => {
    const trimmed = p.trim();
    if (!trimmed) return '';
    if (trimmed.startsWith('<pre>') || trimmed.startsWith('<ul>') || trimmed.startsWith('<li>')) return trimmed;
    return `<p>${trimmed.replace(/\n/g, '<br/>')}</p>`;
  }).join('');

  return html;
}

// ─── AI Stock Report Prompt Injector ───
function askAiToAnalyze() {
  if (!lastAnalysisData.prediction || !lastAnalysisData.indicators) {
    showFlashAlert('Please run predictor on a stock symbol before generating a report.', 'error');
    return;
  }

  const pred = lastAnalysisData.prediction;
  const ind = lastAnalysisData.indicators;
  const days = pred.predicted_prices.length;
  const direction = pred.trend === 'UP' ? 'INCREASE' : 'DECREASE';
  
  const rsi = ind.RSI;
  const rsiStatus = rsi > 70 ? 'OVERBOUGHT' : rsi < 30 ? 'OVERSOLD' : 'NEUTRAL';
  const maSignal = ind.MA7 > ind.MA21 ? 'BULLISH GOLDEN CROSSOVER' : 'BEARISH CROSSOVER';
  const width = ind.BB_upper - ind.BB_lower;
  const bbPos = width > 0 ? ((ind.Close - ind.BB_lower) / width * 100).toFixed(0) : 50;

  // Build the detailed prompt template
  const prompt = `Synthesize a professional, comprehensive investment research report for **${currentSymbol}** based on the following technical indicators and predictions:
  
- **Market Price Context**: The current stock price is **$${ind.Close.toFixed(2)}**.
- **Neural Model Forecasts**: The **${pred.model_used.toUpperCase()}** forecasting model projected a **${pred.trend}** trend over the next **${days} days**. The target price is estimated at **$${pred.predicted_prices[days - 1].toFixed(2)}**, matching a projected **${direction} of ${pred.change_pct.toFixed(2)}%** with a model confidence score of **${pred.confidence}%**.
- **Relative Strength Index (RSI)**: Current 14-day momentum is **${rsi.toFixed(1)}**, mapping an **${rsiStatus}** signal.
- **Moving Average Convergence**: The 7-day Simple Moving Average is $${ind.MA7.toFixed(2)} and the 21-day Simple Moving Average is $${ind.MA21.toFixed(2)}, signaling a **${maSignal}**.
- **Volatility Envelope**: Price stands at the **${bbPos}% position** of the Bollinger Band envelope (Upper: $${ind.BB_upper.toFixed(2)}, Lower: $${ind.BB_lower.toFixed(2)}).

Provide your research report divided into 4 brief sections:
1. **Executive Valuation Summary** (Analyze the price vs the neural forecast).
2. **Technical Indicators Audit** (Review the convergence of RSI, Bollinger position, and MA crossovers).
3. **Model Risk Rating & Confidence Analysis** (Critique the model confidence rating, risks, and forecasts).
4. **Strategic Decision Playbook** (Draft actionable buy/sell/hold ideas with risk metrics and standard educational warnings).`;

  // Route to Chat Panel Tab and submit
  switchTab('chat');
  
  // Empty input field, copy prompt, and fire
  const field = document.getElementById('chatInputField');
  if (field) {
    field.value = prompt;
    sendChatMessage();
  }
}

// ─── Custom Floating Flash Alert ───
function showFlashAlert(msg, type = 'success') {
  // Create dynamic alert container if not exists
  let wrap = document.getElementById('hudFlashWrap');
  if (!wrap) {
    wrap = document.createElement('div');
    wrap.id = 'hudFlashWrap';
    wrap.style.cssText = 'position:fixed; bottom:24px; right:24px; display:flex; flex-direction:column; gap:10px; z-index:9999;';
    document.body.appendChild(wrap);
  }

  const alert = document.createElement('div');
  const border = type === 'success' ? 'var(--up)' : 'var(--down)';
  const glow = type === 'success' ? 'var(--up-glow)' : 'var(--down-glow)';
  
  alert.style.cssText = `
    padding: 12px 20px;
    background: var(--bg-card-solid);
    border: 1px solid ${border};
    box-shadow: 0 4px 15px ${glow};
    border-radius: 8px;
    color: #fff;
    font-size: 0.88rem;
    font-weight: 600;
    display: flex;
    align-items: center;
    gap: 8px;
    animation: slide-in-alert 0.3s cubic-bezier(0.16, 1, 0.3, 1) both;
  `;

  // Style keyframe slide-in dynamically
  if (!document.getElementById('alertStyleInject')) {
    const style = document.createElement('style');
    style.id = 'alertStyleInject';
    style.textContent = `
      @keyframes slide-in-alert {
        0% { transform: translateX(50px); opacity: 0; }
        100% { transform: translateX(0); opacity: 1; }
      }
      @keyframes fade-out-alert {
        0% { opacity: 1; transform: translateY(0); }
        100% { opacity: 0; transform: translateY(15px); }
      }
    `;
    document.head.appendChild(style);
  }

  const iconName = type === 'success' ? 'check-circle' : 'alert-triangle';
  alert.innerHTML = `<i data-lucide="${iconName}" style="width:16px; height:16px; color:${border}"></i> <span>${msg}</span>`;
  
  wrap.appendChild(alert);
  if (window.lucide) window.lucide.createIcons();

  // Self destroy after 4 seconds
  setTimeout(() => {
    alert.style.animation = 'fade-out-alert 0.4s cubic-bezier(0.16, 1, 0.3, 1) both';
    setTimeout(() => alert.remove(), 450);
  }, 4000);
}


// ═══════════════════════════════════════════════════════════════════════════════
//  GROWW-STYLE LIVE FEED SIMULATION LOGIC
// ═══════════════════════════════════════════════════════════════════════════════

const liveIndices = [
  { name: 'NIFTY 50', price: 24150.30, change: 1.25, lastPrice: 24150.30 },
  { name: 'SENSEX', price: 79480.10, change: 1.10, lastPrice: 79480.10 },
  { name: 'NASDAQ 100', price: 18820.45, change: -0.45, lastPrice: 18820.45 },
  { name: 'S&P 500', price: 5430.20, change: 0.30, lastPrice: 5430.20 }
];

const liveGainers = [
  { symbol: 'RELIANCE.NS', name: 'Reliance Industries', price: 2932.10, change: 2.14, lastPrice: 2932.10, sparkline: [2870, 2890, 2885, 2910, 2905, 2932.10] },
  { symbol: 'TCS.NS', name: 'Tata Consultancy', price: 3855.40, change: 1.85, lastPrice: 3855.40, sparkline: [3780, 3810, 3800, 3840, 3830, 3855.40] },
  { symbol: 'INFY.NS', name: 'Infosys Limited', price: 1435.20, change: 1.62, lastPrice: 1435.20, sparkline: [1410, 1420, 1415, 1430, 1425, 1435.20] },
  { symbol: 'TSLA', name: 'Tesla Inc.', price: 176.55, change: 1.28, lastPrice: 176.55, sparkline: [173, 175, 174, 176, 175.50, 176.55] }
];

const liveLosers = [
  { symbol: 'TATAMOTORS.NS', name: 'Tata Motors Ltd', price: 910.40, change: -2.85, lastPrice: 910.40, sparkline: [938, 930, 925, 915, 920, 910.40] },
  { symbol: 'HDFCBANK.NS', name: 'HDFC Bank Ltd', price: 1530.15, change: -1.92, lastPrice: 1530.15, sparkline: [1560, 1550, 1555, 1540, 1545, 1530.15] },
  { symbol: 'AAPL', name: 'Apple Inc.', price: 189.84, change: -1.05, lastPrice: 189.84, sparkline: [192, 191, 191.50, 190, 190.20, 189.84] },
  { symbol: 'MSFT', name: 'Microsoft Corp.', price: 421.90, change: -0.68, lastPrice: 421.90, sparkline: [425, 424, 424.50, 422, 423, 421.90] }
];

function initMarketOverview() {
  renderLiveIndices();
  renderLiveMovers();

  // Run live feed simulation loop every 3 seconds
  setInterval(simulateLiveFeed, 3000);
}

function renderLiveIndices() {
  const grid = document.getElementById('indicesGrid');
  if (!grid) return;

  grid.innerHTML = liveIndices.map(item => {
    const isUp = item.change >= 0;
    const sign = isUp ? '+' : '';
    const arrow = isUp ? '▲' : '▼';
    const changeClass = isUp ? 'up' : 'down';
    const idxKey = item.name.replace(' ', '_');
    
    return `
      <div class="index-card animate-fade-in" onclick="quickLoadStock('${item.name === 'NASDAQ 100' ? 'QQQ' : (item.name === 'S&P 500' ? 'SPY' : (item.name === 'NIFTY 50' ? 'NIFTYBEES.NS' : 'SENSEXBEES.NS'))}')">
        <span class="index-name">${item.name}</span>
        <div class="index-price-row">
          <span class="index-price ${isUp ? 'trend-up' : 'trend-down'}" id="idx_price_${idxKey}">${item.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          <span class="index-change ${changeClass}" id="idx_change_${idxKey}">${arrow} ${sign}${item.change.toFixed(2)}%</span>
        </div>
      </div>
    `;
  }).join('');
}

function generateSparklineSVG(points, isUp) {
  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;
  const width = 70;
  const height = 25;
  const strokeColor = isUp ? 'var(--up)' : 'var(--down)';
  
  const coords = points.map((p, i) => {
    const x = (i / (points.length - 1)) * width;
    const y = height - ((p - min) / range) * (height - 4) - 2;
    return `${x},${y}`;
  }).join(' ');
  
  return `
    <svg class="mover-sparkline">
      <polyline fill="none" stroke="${strokeColor}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" points="${coords}" />
    </svg>
  `;
}

function renderLiveMovers() {
  const gainersList = document.getElementById('topGainersList');
  const losersList = document.getElementById('topLosersList');
  
  if (gainersList) {
    gainersList.innerHTML = liveGainers.map((item, idx) => {
      const isUp = item.change >= 0;
      const sign = isUp ? '+' : '';
      const arrow = isUp ? '▲' : '▼';
      const key = item.symbol.replace('.', '_');
      
      return `
        <div class="mover-item animate-fade-in" style="animation-delay: ${idx * 0.05}s" onclick="quickLoadStock('${item.symbol}')">
          <div class="mover-info">
            <span class="mover-sym">${item.symbol}</span>
            <span class="mover-name">${item.name}</span>
          </div>
          <div id="mover_spark_${key}">
            ${generateSparklineSVG(item.sparkline, isUp)}
          </div>
          <div class="mover-pricing">
            <span class="mover-price trend-up" id="mover_price_${key}">${formatPrice(item.price)}</span>
            <span class="mover-change up" id="mover_change_${key}">${arrow} ${sign}${item.change.toFixed(2)}%</span>
          </div>
        </div>
      `;
    }).join('');
  }

  if (losersList) {
    losersList.innerHTML = liveLosers.map((item, idx) => {
      const isUp = item.change >= 0;
      const sign = isUp ? '+' : '';
      const arrow = isUp ? '▲' : '▼';
      const key = item.symbol.replace('.', '_');
      
      return `
        <div class="mover-item animate-fade-in" style="animation-delay: ${idx * 0.05}s" onclick="quickLoadStock('${item.symbol}')">
          <div class="mover-info">
            <span class="mover-sym">${item.symbol}</span>
            <span class="mover-name">${item.name}</span>
          </div>
          <div id="mover_spark_${key}">
            ${generateSparklineSVG(item.sparkline, isUp)}
          </div>
          <div class="mover-pricing">
            <span class="mover-price trend-down" id="mover_price_${key}">${formatPrice(item.price)}</span>
            <span class="mover-change down" id="mover_change_${key}">${arrow} ${sign}${item.change.toFixed(2)}%</span>
          </div>
        </div>
      `;
    }).join('');
  }
}

function simulateLiveFeed() {
  // 1. Fluctuate Indices
  liveIndices.forEach(item => {
    item.lastPrice = item.price;
    const delta = (Math.random() - 0.5) * (item.price * 0.0008);
    item.price += delta;
    item.change += (Math.random() - 0.5) * 0.04;
    
    const idxKey = item.name.replace(' ', '_');
    const priceEl = document.getElementById(`idx_price_${idxKey}`);
    const changeEl = document.getElementById(`idx_change_${idxKey}`);
    
    if (priceEl) {
      priceEl.textContent = item.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      triggerPricePulse(priceEl, item.price >= item.lastPrice);
    }
    if (changeEl) {
      const isUp = item.change >= 0;
      const sign = isUp ? '+' : '';
      const arrow = isUp ? '▲' : '▼';
      changeEl.textContent = `${arrow} ${sign}${item.change.toFixed(2)}%`;
      changeEl.className = `index-change ${isUp ? 'up' : 'down'}`;
    }
  });

  // 2. Fluctuate Movers
  const movers = [...liveGainers, ...liveLosers];
  movers.forEach(item => {
    item.lastPrice = item.price;
    const delta = (Math.random() - 0.5) * (item.price * 0.0012);
    item.price += delta;
    item.change += (Math.random() - 0.5) * 0.06;
    
    item.sparkline.shift();
    item.sparkline.push(item.price);
    
    const key = item.symbol.replace('.', '_');
    const priceEl = document.getElementById(`mover_price_${key}`);
    const changeEl = document.getElementById(`mover_change_${key}`);
    const sparkEl = document.getElementById(`mover_spark_${key}`);
    
    if (priceEl) {
      priceEl.textContent = formatPrice(item.price);
      triggerPricePulse(priceEl, item.price >= item.lastPrice);
    }
    if (changeEl) {
      const isUp = item.change >= 0;
      const sign = isUp ? '+' : '';
      const arrow = isUp ? '▲' : '▼';
      changeEl.textContent = `${arrow} ${sign}${item.change.toFixed(2)}%`;
      changeEl.className = `mover-change ${isUp ? 'up' : 'down'}`;
    }
    if (sparkEl) {
      sparkEl.innerHTML = generateSparklineSVG(item.sparkline, item.change >= 0);
    }
  });
}

function triggerPricePulse(element, isUp) {
  const pulseClass = isUp ? 'pulse-up' : 'pulse-down';
  element.classList.remove('pulse-up', 'pulse-down');
  element.offsetHeight; // trigger reflow
  element.classList.add(pulseClass);
}


// ─── Groww-style Autocomplete Search Database ───
const stockDatabase = [
  // --- Indian Stocks (NSE) ---
  { symbol: 'RELIANCE.NS', name: 'Reliance Industries Ltd' },
  { symbol: 'TCS.NS', name: 'Tata Consultancy Services Ltd' },
  { symbol: 'HDFCBANK.NS', name: 'HDFC Bank Ltd' },
  { symbol: 'ICICIBANK.NS', name: 'ICICI Bank Ltd' },
  { symbol: 'INFY.NS', name: 'Infosys Ltd' },
  { symbol: 'SBIN.NS', name: 'State Bank of India' },
  { symbol: 'BHARTARTL.NS', name: 'Bharti Airtel Ltd' },
  { symbol: 'ITC.NS', name: 'ITC Ltd' },
  { symbol: 'LICI.NS', name: 'Life Insurance Corporation of India' },
  { symbol: 'LT.NS', name: 'Larsen & Toubro Ltd' },
  { symbol: 'HINDUNILVR.NS', name: 'Hindustan Unilever Ltd' },
  { symbol: 'TATAMOTORS.NS', name: 'Tata Motors Ltd' },
  { symbol: 'TATASTEEL.NS', name: 'Tata Steel Ltd' },
  { symbol: 'TATAPOWER.NS', name: 'Tata Power Company Ltd' },
  { symbol: 'M&M.NS', name: 'Mahindra & Mahindra Ltd' },
  { symbol: 'AXISBANK.NS', name: 'Axis Bank Ltd' },
  { symbol: 'KOTAKBANK.NS', name: 'Kotak Mahindra Bank Ltd' },
  { symbol: 'ADANIENT.NS', name: 'Adani Enterprises Ltd' },
  { symbol: 'ADANIPORTS.NS', name: 'Adani Ports & SEZ Ltd' },
  { symbol: 'BAJFINANCE.NS', name: 'Bajaj Finance Ltd' },
  { symbol: 'BAJAJFINSV.NS', name: 'Bajaj Finserv Ltd' },
  { symbol: 'MARUTI.NS', name: 'Maruti Suzuki India Ltd' },
  { symbol: 'SUNPHARMA.NS', name: 'Sun Pharmaceutical Industries Ltd' },
  { symbol: 'NTPC.NS', name: 'NTPC Ltd' },
  { symbol: 'ONGC.NS', name: 'Oil & Natural Gas Corporation Ltd' },
  { symbol: 'POWERGRID.NS', name: 'Power Grid Corporation of India Ltd' },
  { symbol: 'COALINDIA.NS', name: 'Coal India Ltd' },
  { symbol: 'WIPRO.NS', name: 'Wipro Ltd' },
  { symbol: 'JSWSTEEL.NS', name: 'JSW Steel Ltd' },
  { symbol: 'ULTRACEMCO.NS', name: 'UltraTech Cement Ltd' },
  
  // --- US / Global Stocks ---
  { symbol: 'AAPL', name: 'Apple Inc.' },
  { symbol: 'MSFT', name: 'Microsoft Corporation' },
  { symbol: 'GOOGL', name: 'Alphabet Inc. (Google)' },
  { symbol: 'AMZN', name: 'Amazon.com Inc.' },
  { symbol: 'NVDA', name: 'NVIDIA Corporation' },
  { symbol: 'META', name: 'Meta Platforms Inc. (Facebook)' },
  { symbol: 'TSLA', name: 'Tesla, Inc.' },
  { symbol: 'BRK-B', name: 'Berkshire Hathaway Inc.' },
  { symbol: 'LLY', name: 'Eli Lilly and Company' },
  { symbol: 'JPM', name: 'JPMorgan Chase & Co.' },
  { symbol: 'UNH', name: 'UnitedHealth Group Inc.' },
  { symbol: 'V', name: 'Visa Inc.' },
  { symbol: 'WMT', name: 'Walmart Inc.' },
  { symbol: 'MA', name: 'Mastercard Incorporated' }
];

function initSearchAutocomplete() {
  const input = document.getElementById('symbolInput');
  const suggestionsBox = document.getElementById('searchSuggestions');
  if (!input || !suggestionsBox) return;

  // Listen to keyboard typings
  input.addEventListener('input', () => {
    const query = input.value.trim().toLowerCase();
    
    if (query.length === 0) {
      suggestionsBox.classList.add('d-none');
      return;
    }

    // Filter database for matches in either name or symbol
    const matches = stockDatabase.filter(stock => 
      stock.symbol.toLowerCase().includes(query) || 
      stock.name.toLowerCase().includes(query)
    ).slice(0, 6); // Limit suggestions to top 6

    if (matches.length === 0) {
      suggestionsBox.classList.add('d-none');
      return;
    }

    // Render suggestion items
    suggestionsBox.innerHTML = matches.map(stock => `
      <div class="suggestion-item" onclick="selectSuggestion('${stock.symbol}')">
        <span class="suggest-name">${stock.name}</span>
        <span class="suggest-sym">${stock.symbol}</span>
      </div>
    `).join('');

    suggestionsBox.classList.remove('d-none');
  });

  // Hide dropdown when clicking anywhere outside of search card
  document.addEventListener('click', (e) => {
    if (!input.contains(e.target) && !suggestionsBox.contains(e.target)) {
      suggestionsBox.classList.add('d-none');
    }
  });

  // Re-open suggestions if input gains focus and has value
  input.addEventListener('focus', () => {
    if (input.value.trim().length > 0) {
      input.dispatchEvent(new Event('input'));
    }
  });
}

function selectSuggestion(symbol) {
  const input = document.getElementById('symbolInput');
  const suggestionsBox = document.getElementById('searchSuggestions');
  if (input) {
    input.value = symbol;
  }
  if (suggestionsBox) {
    suggestionsBox.classList.add('d-none');
  }
  // Run analysis immediately
  runAnalysis();
}
