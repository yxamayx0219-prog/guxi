/**
 * 股析 - 主应用控制器
 * 管理 UI 交互、页面导航、数据流程
 */
const App = (() => {
  // === 状态管理 ===
  const state = {
    currentPage: 'home',      // 'home' | 'analysis' | 'favorites'
    currentStock: null,        // 当前查看的股票数据
    searchResults: [],         // 搜索结果
    searchTimer: null,         // 防抖定时器
    isAnalyzing: false,        // 是否正在分析
    analysisResult: '',        // 分析结果
    showSuggestion: false,     // 是否显示联想列表
    favorites: [],             // 自选列表
    history: [],               // 搜索历史
    selectedIndex: -1,         // 键盘选择的联想项索引
  };

  // === DOM 缓存 ===
  let dom = {};

  function cacheDOM() {
    dom = {
      // 搜索
      searchInput: document.getElementById('searchInput'),
      searchClear: document.getElementById('searchClear'),
      suggestionList: document.getElementById('suggestionList'),

      // 行情展示
      stockSection: document.getElementById('stockSection'),
      stockName: document.getElementById('stockName'),
      stockCode: document.getElementById('stockCode'),
      stockMarket: document.getElementById('stockMarket'),
      stockPrice: document.getElementById('stockPrice'),
      stockPriceWrapper: document.getElementById('stockPriceWrapper'),
      stockChange: document.getElementById('stockChange'),
      statHigh: document.getElementById('statHigh'),
      statLow: document.getElementById('statLow'),
      statPrevClose: document.getElementById('statPrevClose'),
      statOpen: document.getElementById('statOpen'),
      currentDatetime: document.getElementById('currentDatetime'),

      // 指标网格
      metricGrid: document.getElementById('metricGrid'),

      // 均线
      maSection: document.getElementById('maSection'),
      ma5: document.getElementById('ma5'),
      ma10: document.getElementById('ma10'),
      ma30: document.getElementById('ma30'),
      ma60: document.getElementById('ma60'),

      // AI 分析
      analysisBtn: document.getElementById('analysisBtn'),
      loadingOverlay: document.getElementById('loadingOverlay'),
      loadingText: document.getElementById('loadingText'),
      loadingSubtext: document.getElementById('loadingSubtext'),

      // 分析结果页
      analysisPage: document.getElementById('analysisPage'),
      analysisContent: document.getElementById('analysisContent'),
      analysisTitle: document.getElementById('analysisTitle'),
      closeAnalysisBtn: document.getElementById('closeAnalysisBtn'),
      refreshAnalysisBtn: document.getElementById('refreshAnalysisBtn'),
      copyAnalysisBtn: document.getElementById('copyAnalysisBtn'),

      // 自选页
      favoritesPage: document.getElementById('favoritesPage'),
      favoritesList: document.getElementById('favoritesList'),
      favoritesCount: document.getElementById('favoritesCount'),
      closeFavoritesBtn: document.getElementById('closeFavoritesBtn'),

      // 历史
      historySection: document.getElementById('historySection'),
      historyList: document.getElementById('historyList'),

      // 标签
      tagTech: document.getElementById('tagTech'),
      tagFund: document.getElementById('tagFund'),
      tagPredict: document.getElementById('tagPredict'),
      tagRisk: document.getElementById('tagRisk'),
      tagOp: document.getElementById('tagOp'),
      analysisTags: document.getElementById('analysisTags'),

      // 按钮
      favoritesBtn: document.getElementById('favoritesBtn'),
      favStar: document.getElementById('favStar'),
      clearHistoryBtn: document.getElementById('clearHistoryBtn'),
      settingsBtn: document.getElementById('settingsBtn'),

      // 设置
      settingsModal: document.getElementById('settingsModal'),
      settingsOverlay: document.getElementById('settingsOverlay'),
      apiKeyInput: document.getElementById('apiKeyInput'),
      saveSettingsBtn: document.getElementById('saveSettingsBtn'),
      closeSettingsBtn: document.getElementById('closeSettingsBtn'),

      // 状态
      emptyState: document.getElementById('emptyState'),
      errorState: document.getElementById('errorState'),
      errorMessage: document.getElementById('errorMessage'),
      retryBtn: document.getElementById('retryBtn'),

      // Toast
      toast: document.getElementById('toast'),
    };
  }

  // === 初始化 ===
  function init() {
    cacheDOM();

    // 初始化存储
    AppStorage.init();

    // 加载收藏和历史
    state.favorites = AppStorage.getFavorites();
    state.history = AppStorage.getHistory();

    // 绑定事件
    bindEvents();

    // 更新时钟
    updateDateTime();
    setInterval(updateDateTime, 30000);

    // 加载上次查看的股票
    const lastStock = AppStorage.getLastStock();
    if (lastStock) {
      dom.searchInput.value = lastStock.code;
      loadStock(lastStock.market, lastStock.code);
    }
  }

  // === 事件绑定 ===
  function bindEvents() {
    // 搜索输入
    dom.searchInput.addEventListener('input', onSearchInput);
    dom.searchInput.addEventListener('focus', onSearchFocus);
    dom.searchInput.addEventListener('keydown', onSearchKeydown);

    // 清除搜索
    dom.searchClear.addEventListener('click', clearSearch);

    // 点击页面其他地方关闭联想
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.search-section') && !e.target.closest('#suggestionList')) {
        hideSuggestions();
      }
    });

    // AI 分析按钮
    dom.analysisBtn.addEventListener('click', startAnalysis);

    // 分析结果页操作
    dom.closeAnalysisBtn.addEventListener('click', closeAnalysis);
    dom.refreshAnalysisBtn.addEventListener('click', refreshAnalysis);
    dom.copyAnalysisBtn.addEventListener('click', copyAnalysis);

    // 自选页
    dom.favoritesBtn.addEventListener('click', openFavorites);
    dom.closeFavoritesBtn.addEventListener('click', closeFavorites);

    // 收藏星标
    dom.favStar.addEventListener('click', toggleFavStar);

    // 历史
    dom.clearHistoryBtn.addEventListener('click', () => {
      AppStorage.clearHistory();
      state.history = [];
      renderHistory();
    });

    // 设置
    dom.settingsBtn.addEventListener('click', openSettings);
    dom.closeSettingsBtn.addEventListener('click', closeSettings);
    dom.settingsOverlay.addEventListener('click', closeSettings);
    dom.saveSettingsBtn.addEventListener('click', saveSettings);

    // 重试
    dom.retryBtn.addEventListener('click', () => {
      if (state.currentStock) {
        loadStock(state.currentStock.market, state.currentStock.code);
      }
    });
  }

  // === 搜索功能 ===
  function onSearchInput(e) {
    const keyword = e.target.value.trim();

    // 显示/隐藏清除按钮
    dom.searchClear.style.display = keyword ? 'flex' : 'none';

    // 清除之前的防抖
    if (state.searchTimer) clearTimeout(state.searchTimer);

    if (!keyword) {
      hideSuggestions();
      // 显示历史和收藏
      showHistoryAndFavorites();
      return;
    }

    // 防抖搜索
    state.searchTimer = setTimeout(async () => {
      // 如果输入的是纯数字代码，直接尝试加载
      const codeMatch = keyword.match(/^(sh|sz|bj)?(\d{6})$/i);
      if (codeMatch) {
        try {
          const raw = keyword.toLowerCase();
          let market, code;
          if (raw.length === 8) {
            market = raw.slice(0, 2);
            code = raw.slice(2);
          } else {
            const parsed = StockAPI.parseCode(raw);
            market = parsed.market;
            code = parsed.code;
          }
          hideSuggestions();
          await loadStock(market, code);
          return;
        } catch (err) {
          // 解析失败，继续搜索
        }
      }

      // 搜索联想
      const results = await StockAPI.search(keyword);
      state.searchResults = results;
      state.selectedIndex = -1;
      if (results.length > 0) {
        showSuggestions(results);
      } else {
        showSuggestions([], keyword);
      }
    }, CONFIG.stockAPI.searchDebounce);
  }

  function onSearchFocus() {
    const keyword = dom.searchInput.value.trim();
    if (!keyword && (state.history.length > 0 || state.favorites.length > 0)) {
      showHistoryAndFavorites();
    }
  }

  function onSearchKeydown(e) {
    const items = dom.suggestionList.querySelectorAll('.suggestion-item');
    if (!items.length) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      state.selectedIndex = Math.min(state.selectedIndex + 1, items.length - 1);
      updateSuggestionHighlight();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      state.selectedIndex = Math.max(state.selectedIndex - 1, 0);
      updateSuggestionHighlight();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (state.selectedIndex >= 0 && state.selectedIndex < items.length) {
        items[state.selectedIndex].click();
      }
    } else if (e.key === 'Escape') {
      hideSuggestions();
    }
  }

  function updateSuggestionHighlight() {
    const items = dom.suggestionList.querySelectorAll('.suggestion-item');
    items.forEach((item, i) => {
      item.classList.toggle('highlighted', i === state.selectedIndex);
    });
  }

  function showSuggestions(results, keyword = '') {
    state.showSuggestion = true;
    dom.suggestionList.style.display = 'block';

    if (results.length === 0) {
      dom.suggestionList.innerHTML = `
        <div class="suggestion-empty">
          <span>未找到 "${keyword}" 相关股票</span>
          <span class="hint">请尝试输入股票代码或完整名称</span>
        </div>`;
      return;
    }

    dom.suggestionList.innerHTML = results.map((item, i) => {
      const mktName = item.market === '1' ? '上证' : item.market === '0' ? '深证' : '';
      return `
        <div class="suggestion-item" data-index="${i}" data-code="${item.code}" data-market="${item.market === '1' ? 'sh' : 'sz'}" data-name="${item.name}">
          <div class="suggestion-name">
            <span class="suggestion-code">${item.code}</span>
            <span class="suggestion-fullname">${item.name}</span>
          </div>
          <span class="suggestion-market">${mktName} · ${item.type || 'A股'}</span>
        </div>`;
    }).join('');

    // 绑定点击事件
    dom.suggestionList.querySelectorAll('.suggestion-item').forEach(item => {
      item.addEventListener('click', () => {
        const code = item.dataset.code;
        const market = item.dataset.market;
        const name = item.dataset.name;
        dom.searchInput.value = code;
        hideSuggestions();
        loadStock(market, code);
      });
    });
  }

  function hideSuggestions() {
    state.showSuggestion = false;
    dom.suggestionList.style.display = 'none';
    dom.historySection.style.display = 'none';
  }

  function showHistoryAndFavorites() {
    // 搜索历史
    if (state.history.length > 0) {
      dom.historySection.style.display = 'block';
      renderHistoryInline();
    } else {
      dom.historySection.style.display = 'none';
    }
  }

  function renderHistoryInline() {
    const list = dom.historySection.querySelector('.history-inline-list');
    if (!list) return;

    list.innerHTML = state.history.slice(0, 8).map(item => `
      <div class="history-inline-item" data-code="${item.code}" data-market="${item.market}" data-name="${item.name}">
        <span class="history-icon">🕐</span>
        <span class="history-code">${item.code}</span>
        <span class="history-name">${item.name}</span>
      </div>
    `).join('');

    list.querySelectorAll('.history-inline-item').forEach(item => {
      item.addEventListener('click', () => {
        dom.searchInput.value = item.dataset.code;
        hideSuggestions();
        dom.historySection.style.display = 'none';
        loadStock(item.dataset.market, item.dataset.code);
      });
    });
  }

  function clearSearch() {
    dom.searchInput.value = '';
    dom.searchClear.style.display = 'none';
    hideSuggestions();
    showHistoryAndFavorites();
  }

  // === 股票数据加载 ===
  async function loadStock(market, code) {
    // 显示加载状态
    showStockLoading();

    try {
      const data = await StockAPI.getFullData(market, code);

      // 保存状态
      state.currentStock = data;

      // 添加到搜索历史
      state.history = AppStorage.addHistory({ code: data.code, name: data.name, market });
      AppStorage.setLastStock({ code: data.code, name: data.name, market });

      // 渲染数据
      renderStockData(data);

      // 隐藏空状态和错误状态
      dom.emptyState.style.display = 'none';
      dom.errorState.style.display = 'none';
      dom.stockSection.style.display = 'block';

      // 更新收藏星标
      updateFavStar();

    } catch (err) {
      console.error('加载股票数据失败:', err);
      showError(err.message || '加载数据失败');
    }
  }

  function showStockLoading() {
    dom.stockSection.style.display = 'none';
    dom.emptyState.style.display = 'none';
    dom.errorState.style.display = 'none';
  }

  function showError(message) {
    dom.errorState.style.display = 'flex';
    dom.errorMessage.textContent = message;
    dom.stockSection.style.display = 'none';
    dom.emptyState.style.display = 'none';
  }

  // === 渲染股票数据 ===
  function renderStockData(data) {
    const upClass = data.isUp ? 'up' : 'down';
    const sign = data.isUp ? '+' : '';

    // 名称和代码
    dom.stockName.textContent = data.name;
    dom.stockCode.textContent = data.code + ' · ' + data.marketName;

    // 价格
    dom.stockPrice.textContent = data.price ? data.price.toFixed(2) : '--';
    dom.stockPriceWrapper.className = `price ${upClass}`;

    // 涨跌
    dom.stockChange.textContent = `${sign}${data.change?.toFixed(2) || '0.00'} (${sign}${data.changePercent?.toFixed(2) || '0.00'}%)`;
    dom.stockChange.className = `change ${upClass}`;

    // 快速统计
    dom.statHigh.textContent = data.high ? data.high.toFixed(2) : '--';
    dom.statHigh.className = `value ${upClass}`;
    dom.statLow.textContent = data.low ? data.low.toFixed(2) : '--';
    dom.statLow.className = `value ${data.low >= data.prevClose ? 'up' : 'down'}`;
    dom.statPrevClose.textContent = data.prevClose ? data.prevClose.toFixed(2) : '--';
    dom.statOpen.textContent = data.open ? data.open.toFixed(2) : '--';

    // 指标网格
    renderMetricGrid(data);

    // 均线
    renderMASection(data);

    // 更新时间
    updateDateTime();
  }

  function renderMetricGrid(data) {
    const metrics = [
      { label: '总市值', value: StockAPI.formatAmount(data.totalMarketCap) },
      { label: '流通市值', value: StockAPI.formatAmount(data.circulatingMarketCap) },
      { label: '成交额', value: StockAPI.formatAmount(data.amount) },
      { label: '成交量', value: StockAPI.formatVolume(data.volume) },
      { label: '换手率', value: data.turnoverRate ? data.turnoverRate.toFixed(2) + '%' : '--' },
      { label: '量比', value: data.volumeRatio ? data.volumeRatio.toFixed(2) : '--' },
      { label: '振幅', value: data.amplitude ? data.amplitude.toFixed(2) + '%' : '--' },
      { label: '市盈率', value: data.pe ? data.pe.toFixed(2) : '--', sub: '动态' },
      { label: '市净率', value: data.pb ? data.pb.toFixed(2) : '--' },
      { label: '总股本', value: StockAPI.formatShares(data.totalShares) },
      { label: '市盈率(TTM)', value: data.peTTM ? data.peTTM.toFixed(2) : '--' },
      { label: '流通股本', value: StockAPI.formatShares(data.circulatingShares) },
    ];

    dom.metricGrid.innerHTML = metrics.map(m => `
      <div class="metric-item">
        <span class="label">${m.label}${m.sub ? `<span class="sub">${m.sub}</span>` : ''}</span>
        <span class="value">${m.value}</span>
      </div>
    `).join('');
  }

  function renderMASection(data) {
    const mas = [
      { label: 'MA5', value: data.ma5, el: dom.ma5 },
      { label: 'MA10', value: data.ma10, el: dom.ma10 },
      { label: 'MA30', value: data.ma30, el: dom.ma30 },
      { label: 'MA60', value: data.ma60, el: dom.ma60 },
    ];

    dom.maSection.style.display = 'block';

    mas.forEach(ma => {
      if (ma.value !== null && ma.value !== undefined) {
        const val = ma.value.toFixed(2);
        const isAbove = data.price >= ma.value;
        const cls = isAbove ? 'up' : 'down';
        ma.el.textContent = val;
        ma.el.className = `val ${cls}`;
      } else {
        ma.el.textContent = '--';
        ma.el.className = 'val';
      }
    });
  }

  // === AI 分析流程 ===
  async function startAnalysis() {
    if (!state.currentStock) {
      showToast('请先搜索并选择一只股票', 'warn');
      return;
    }

    if (state.isAnalyzing) return;

    // 检查 API Key
    const hasApiKey = CONFIG.deepseek.apiKey && CONFIG.deepseek.apiKey.trim().length > 0;

    if (!hasApiKey) {
      // 无 API Key，使用演示分析
      await runDemoAnalysis();
      return;
    }

    // 检查每日使用次数
    if (!AppStorage.canAnalyze()) {
      showToast(`今日免费分析次数已用完（${CONFIG.analysis.dailyFreeLimit}次/天），请明天再来`, 'warn');
      return;
    }

    // 使用真实 AI 分析
    await runAIAnalysis();
  }

  async function runAIAnalysis() {
    state.isAnalyzing = true;

    // 显示加载
    dom.loadingOverlay.classList.add('show');
    dom.loadingText.textContent = 'DeepSeek 正在分析...';
    dom.loadingSubtext.textContent = '基于实时行情数据进行多维度研判';

    try {
      // 带流式输出的 AI 分析
      let lastUpdate = 0;
      const result = await AIAnalysis.analyze(state.currentStock, (fullText) => {
        // 节流更新，避免过于频繁的DOM操作
        const now = Date.now();
        if (now - lastUpdate < 100) return;
        lastUpdate = now;

        // 更新分析页面的内容（在后台渲染）
        dom.analysisContent.innerHTML = renderMarkdown(fullText);
      });

      // 隐藏加载
      dom.loadingOverlay.classList.remove('show');

      // 最终渲染
      dom.analysisContent.innerHTML = renderMarkdown(result);

      // 记录使用
      AppStorage.incrementDailyUsage();

      // 显示分析页
      dom.analysisPage.classList.add('show');
      dom.analysisPage.scrollTop = 0;

    } catch (err) {
      dom.loadingOverlay.classList.remove('show');

      if (err.message === 'NO_API_KEY') {
        showToast('未配置 API Key，切换到演示模式', 'info');
        await runDemoAnalysis();
      } else {
        showToast(err.message || '分析失败，请重试', 'error');
      }
    } finally {
      state.isAnalyzing = false;
    }
  }

  async function runDemoAnalysis() {
    // 模拟加载延迟
    dom.loadingOverlay.classList.add('show');
    dom.loadingText.textContent = 'AI 正在分析...';
    dom.loadingSubtext.textContent = '演示模式 · 配置 DeepSeek Key 可获更精准分析';

    await new Promise(resolve => setTimeout(resolve, 1500 + Math.random() * 1000));

    const result = AIAnalysis.generateDemoAnalysis(state.currentStock);

    dom.loadingOverlay.classList.remove('show');
    dom.analysisContent.innerHTML = renderMarkdown(result);
    dom.analysisPage.classList.add('show');
    dom.analysisPage.scrollTop = 0;
    state.isAnalyzing = false;
  }

  function closeAnalysis() {
    dom.analysisPage.classList.remove('show');
  }

  function refreshAnalysis() {
    closeAnalysis();
    setTimeout(() => startAnalysis(), 300);
  }

  async function copyAnalysis() {
    const text = dom.analysisContent.innerText;
    try {
      await navigator.clipboard.writeText(text);
      showToast('分析报告已复制到剪贴板');
    } catch {
      showToast('复制失败，请手动选择文本', 'error');
    }
  }

  // === Markdown 渲染 ===
  function renderMarkdown(text) {
    if (!text) return '<p class="empty">暂无分析内容</p>';

    let html = text;

    // 处理 HTML 卡片（操作建议）
    html = html.replace(/<div class="op-card (\w+)">([\s\S]*?)<\/div>/g, (_, type, content) => {
      return `<div class="op-card ${type}">${content.trim()}</div>`;
    });

    // 标题 ### → h3
    html = html.replace(/^### (.+)$/gm, '<h3>$1</h3>');

    // 标题 ## → h2
    html = html.replace(/^## (.+)$/gm, '<h2>$1</h2>');

    // 粗体 **text**
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

    // 斜体 *text*
    html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');

    // 引用块 > text
    html = html.replace(/^&gt; (.+)$/gm, '<div class="highlight-box"><p>$1</p></div>');

    // 分割线 ---
    html = html.replace(/^---$/gm, '<div class="divider"></div>');

    // 无序列表 - item 或 * item
    html = html.replace(/^[-*] (.+)$/gm, '<li>$1</li>');
    html = html.replace(/((?:<li>.*<\/li>\n?)+)/g, '<ul>$1</ul>');

    // 有序列表 1. item
    html = html.replace(/^\d+\. (.+)$/gm, '<li>$1</li>');

    // 换行
    html = html.replace(/\n\n/g, '</p><p>');
    html = html.replace(/\n/g, '<br>');

    // 包裹段落
    if (!html.startsWith('<')) {
      html = '<p>' + html + '</p>';
    }

    return html;
  }

  // === 自选收藏 ===
  function openFavorites() {
    state.favorites = AppStorage.getFavorites();
    dom.favoritesCount.textContent = state.favorites.length;
    renderFavoritesList();
    dom.favoritesPage.classList.add('show');
  }

  function closeFavorites() {
    dom.favoritesPage.classList.remove('show');
  }

  function renderFavoritesList() {
    if (state.favorites.length === 0) {
      dom.favoritesList.innerHTML = `
        <div class="favorites-empty">
          <span class="icon">⭐</span>
          <span>还没有收藏股票</span>
          <span class="sub">在股票页面点击星标即可收藏</span>
        </div>`;
      return;
    }

    dom.favoritesList.innerHTML = state.favorites.map(f => `
      <div class="favorites-item" data-code="${f.code}" data-market="${f.market}">
        <div class="fav-left">
          <span class="fav-name">${f.name}</span>
          <span class="fav-code">${f.code}</span>
        </div>
        <div class="fav-right">
          <span class="fav-remove" data-code="${f.code}" data-market="${f.market}">✕</span>
        </div>
      </div>
    `).join('');

    // 绑定点击
    dom.favoritesList.querySelectorAll('.favorites-item').forEach(item => {
      item.addEventListener('click', (e) => {
        if (e.target.classList.contains('fav-remove')) return;
        closeFavorites();
        dom.searchInput.value = item.dataset.code;
        loadStock(item.dataset.market, item.dataset.code);
      });
    });

    // 绑定删除
    dom.favoritesList.querySelectorAll('.fav-remove').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const { code, market } = btn.dataset;
        state.favorites = AppStorage.removeFavorite(code, market);
        dom.favoritesCount.textContent = state.favorites.length;
        renderFavoritesList();
        updateFavStar();
        showToast('已取消收藏');
      });
    });
  }

  function toggleFavStar() {
    if (!state.currentStock) {
      showToast('请先搜索并选择一只股票', 'warn');
      return;
    }
    const isFav = AppStorage.toggleFavorite(state.currentStock);
    state.favorites = AppStorage.getFavorites();
    updateFavStar();
    showToast(isFav ? '已添加收藏 ⭐' : '已取消收藏');
  }

  function updateFavStar() {
    if (!state.currentStock) {
      dom.favStar.textContent = '☆';
      dom.favStar.classList.remove('active');
      return;
    }
    const isFav = AppStorage.isFavorite(state.currentStock.code, state.currentStock.market);
    dom.favStar.textContent = isFav ? '⭐' : '☆';
    if (isFav) {
      dom.favStar.classList.add('active');
    } else {
      dom.favStar.classList.remove('active');
    }
  }

  // === 搜索历史 ===
  function renderHistory() {
    if (state.history.length === 0) {
      dom.historyList.innerHTML = '<div class="history-empty">暂无搜索历史</div>';
      return;
    }

    dom.historyList.innerHTML = state.history.slice(0, 10).map(h => `
      <div class="history-item" data-code="${h.code}" data-market="${h.market}">
        <span class="history-code">${h.code}</span>
        <span class="history-name">${h.name}</span>
        <span class="history-remove" data-code="${h.code}" data-market="${h.market}">✕</span>
      </div>
    `).join('');

    // 绑定点击
    dom.historyList.querySelectorAll('.history-item').forEach(item => {
      item.addEventListener('click', (e) => {
        if (e.target.classList.contains('history-remove')) return;
        dom.searchInput.value = item.dataset.code;
        hideSuggestions();
        dom.historySection.style.display = 'none';
        loadStock(item.dataset.market, item.dataset.code);
      });
    });
  }

  // === 设置 ===
  function openSettings() {
    dom.apiKeyInput.value = AppStorage.getApiKey();
    dom.settingsModal.style.display = 'flex';
  }

  function closeSettings() {
    dom.settingsModal.style.display = 'none';
  }

  function saveSettings() {
    const key = dom.apiKeyInput.value.trim();
    AppStorage.setApiKey(key);
    closeSettings();

    if (key) {
      showToast('API Key 已保存，AI 分析已激活 ✅');
    } else {
      showToast('设置已保存（使用演示模式）');
    }
  }

  // === 工具方法 ===
  function updateDateTime() {
    const now = new Date();
    const pad = n => String(n).padStart(2, '0');
    const str = `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
    dom.currentDatetime.textContent = str;
  }

  function showToast(message, type = '') {
    dom.toast.textContent = message;
    dom.toast.className = 'toast show ' + type;

    clearTimeout(dom.toast._timeout);
    dom.toast._timeout = setTimeout(() => {
      dom.toast.classList.remove('show');
    }, 2500);
  }

  // === 公开接口 ===
  return { init };
})();

// === 启动 ===
document.addEventListener('DOMContentLoaded', () => {
  App.init();
});
