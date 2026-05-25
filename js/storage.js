/**
 * 股析 - 本地存储模块
 * 管理搜索历史、自选股收藏、API Key、使用统计
 */
const AppStorage = (() => {
  const KEYS = {
    FAVORITES: 'guxi_favorites',
    HISTORY: 'guxi_history',
    API_KEY: 'guxi_api_key',
    DAILY_USAGE: 'guxi_daily_usage',
    LAST_STOCK: 'guxi_last_stock',
  };

  // === 基础方法 ===

  function getJSON(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function setJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.warn('localStorage 写入失败:', e.message);
    }
  }

  // === 搜索历史 ===

  function getHistory() {
    return getJSON(KEYS.HISTORY, []);
  }

  function addHistory(stock) {
    const history = getHistory();
    // 去重：移除已存在的同一股票
    const filtered = history.filter(
      h => !(h.code === stock.code && h.market === stock.market)
    );
    // 添加到最前面，最多保留 20 条
    filtered.unshift({
      code: stock.code,
      name: stock.name,
      market: stock.market || '',
      time: Date.now(),
    });
    // 限制数量
    if (filtered.length > 20) filtered.length = 20;
    setJSON(KEYS.HISTORY, filtered);
    return filtered;
  }

  function clearHistory() {
    localStorage.removeItem(KEYS.HISTORY);
  }

  function removeHistoryItem(code, market) {
    const history = getHistory().filter(
      h => !(h.code === code && h.market === market)
    );
    setJSON(KEYS.HISTORY, history);
    return history;
  }

  // === 自选股收藏 ===

  function getFavorites() {
    return getJSON(KEYS.FAVORITES, []);
  }

  function addFavorite(stock) {
    const favorites = getFavorites();
    // 检查是否已收藏
    if (favorites.some(f => f.code === stock.code && f.market === stock.market)) {
      return { favorites, added: false };
    }
    favorites.push({
      code: stock.code,
      name: stock.name,
      market: stock.market || '',
      time: Date.now(),
    });
    setJSON(KEYS.FAVORITES, favorites);
    return { favorites, added: true };
  }

  function removeFavorite(code, market) {
    const favorites = getFavorites().filter(
      f => !(f.code === code && f.market === market)
    );
    setJSON(KEYS.FAVORITES, favorites);
    return favorites;
  }

  function isFavorite(code, market) {
    return getFavorites().some(f => f.code === code && f.market === market);
  }

  function toggleFavorite(stock) {
    if (isFavorite(stock.code, stock.market)) {
      removeFavorite(stock.code, stock.market);
      return false;
    } else {
      addFavorite(stock);
      return true;
    }
  }

  // === API Key 管理 ===

  function getApiKey() {
    return localStorage.getItem(KEYS.API_KEY) || '';
  }

  function setApiKey(key) {
    localStorage.setItem(KEYS.API_KEY, key.trim());
    // 同步到运行时配置
    CONFIG.deepseek.apiKey = key.trim();
  }

  // === 每日使用统计 ===

  function getDailyUsage() {
    const today = new Date().toDateString();
    const usage = getJSON(KEYS.DAILY_USAGE, { date: '', count: 0 });
    if (usage.date !== today) {
      return { date: today, count: 0 };
    }
    return usage;
  }

  function incrementDailyUsage() {
    const usage = getDailyUsage();
    usage.count++;
    setJSON(KEYS.DAILY_USAGE, usage);
    return usage;
  }

  function canAnalyze() {
    const usage = getDailyUsage();
    return usage.count < CONFIG.analysis.dailyFreeLimit;
  }

  // === 上次查看的股票 ===

  function getLastStock() {
    return getJSON(KEYS.LAST_STOCK, null);
  }

  function setLastStock(stock) {
    setJSON(KEYS.LAST_STOCK, {
      code: stock.code,
      name: stock.name,
      market: stock.market || '',
    });
  }

  // === 初始化 ===

  function init() {
    // 加载已保存的 API Key
    const savedKey = getApiKey();
    if (savedKey) {
      CONFIG.deepseek.apiKey = savedKey;
    }
  }

  // === 全部清除 ===
  function clearAll() {
    Object.values(KEYS).forEach(key => localStorage.removeItem(key));
  }

  // === 公开接口 ===
  return {
    init,
    getHistory,
    addHistory,
    clearHistory,
    removeHistoryItem,
    getFavorites,
    addFavorite,
    removeFavorite,
    isFavorite,
    toggleFavorite,
    getApiKey,
    setApiKey,
    getDailyUsage,
    incrementDailyUsage,
    canAnalyze,
    getLastStock,
    setLastStock,
    clearAll,
  };
})();
