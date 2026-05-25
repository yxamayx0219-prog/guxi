/**
 * 股析 - 股票数据 API 模块
 * 对接东方财富公开接口，获取实时行情、K线、搜索联想
 */
const StockAPI = (() => {
  // === 缓存管理 ===
  const cache = new Map();

  function getCache(key) {
    const item = cache.get(key);
    if (!item) return null;
    if (Date.now() - item.time > item.ttl) {
      cache.delete(key);
      return null;
    }
    return item.data;
  }

  function setCache(key, data, ttl = CONFIG.stockAPI.quoteCacheTime) {
    cache.set(key, { data, time: Date.now(), ttl });
  }

  // === 代理检测 ===
  const isLocal = (() => {
    const h = window.location.hostname;
    return h === 'localhost' || h === '127.0.0.1' || h.startsWith('192.168.') || h === '[::1]';
  })();

  function proxyURL(url) {
    if (isLocal || !CONFIG.proxyURL) return url;
    return CONFIG.proxyURL + '?' + encodeURIComponent(url);
  }

  // === HTTP 请求封装 ===
  async function fetchJSON(url, retryWithProxy = true) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), CONFIG.stockAPI.timeout);

    async function doFetch(fetchUrl) {
      try {
        const resp = await fetch(fetchUrl, {
          signal: controller.signal,
          headers: {
            'Accept': 'application/json',
            'Referer': 'https://quote.eastmoney.com/',
          },
        });

        if (!resp.ok) {
          throw new Error(`HTTP ${resp.status}: ${resp.statusText}`);
        }

        const data = await resp.json();
        return data;
      } catch (err) {
        if (err.name === 'AbortError') {
          throw new Error('请求超时，请检查网络连接');
        }
        throw err;
      } finally {
        clearTimeout(timeout);
      }
    }

    // 先尝试直连
    try {
      return await doFetch(url);
    } catch (err) {
      // 直连失败且非本地环境，走代理重试
      if (!isLocal && retryWithProxy && CONFIG.proxyURL) {
        console.log('[API] 直连失败，切换代理:', err.message);
        return await doFetch(proxyURL(url));
      }
      throw err;
    }
  }

  // === 股票代码解析 ===
  /**
   * 根据市场简称和代码生成东方财富 secid
   * @param {string} market - 'sh' | 'sz' | 'bj'
   * @param {string} code - 6位数字代码
   * @returns {string} 如 '1.600519'
   */
  function toSecID(market, code) {
    const prefix = CONFIG.marketPrefix[market];
    if (!prefix) throw new Error(`不支持的市场类型: ${market}`);
    return `${prefix.secid}${code}`;
  }

  /**
   * 从完整代码自动判断市场
   * @param {string} raw - 如 '600519', 'sh600519', '000001'
   * @returns {{ market: string, code: string }}
   */
  function parseCode(raw) {
    let code = raw.replace(/\s/g, '').toLowerCase();

    // 已经带前缀
    if (code.startsWith('sh') || code.startsWith('sz') || code.startsWith('bj')) {
      return { market: code.slice(0, 2), code: code.slice(2) };
    }

    // 根据首位数字判断市场
    if (code.startsWith('6')) return { market: 'sh', code };
    if (code.startsWith('0') || code.startsWith('3')) return { market: 'sz', code };
    if (code.startsWith('4') || code.startsWith('8')) return { market: 'bj', code };

    throw new Error(`无法识别股票代码: ${raw}`);
  }

  // === 核心 API ===

  /**
   * 搜索股票（联想提示）
   * @param {string} keyword - 搜索关键词
   * @returns {Promise<Array<{code, name, market, type}>>}
   */
  async function search(keyword) {
    if (!keyword || keyword.trim().length < 1) return [];

    const cacheKey = `search_${keyword}`;
    const cached = getCache(cacheKey);
    if (cached) return cached;

    const url = `${CONFIG.stockAPI.searchURL}?type=8193&pageIndex=1&pageSize=8&keyword=${encodeURIComponent(keyword)}`;

    try {
      const data = await fetchJSON(url);

      if (!data || !data.Data || !Array.isArray(data.Data)) {
        return [];
      }

      const results = data.Data.map(item => ({
        code: item.Code || item.StockCode || '',
        name: item.Name || item.StockName || '',
        market: item.MktNum || item.Market || '',
        type: item.SecurityTypeName || 'A股',
        // 拼接显示用代码
        displayCode: (item.MktNum === '1' ? 'SH' : item.MktNum === '0' ? 'SZ' : '') + (item.Code || ''),
      })).filter(item => item.code && item.name);

      setCache(cacheKey, results, 60000); // 搜索缓存 1 分钟
      return results;
    } catch (err) {
      console.warn('搜索联想失败:', err.message);
      return [];
    }
  }

  /**
   * 获取实时行情数据
   * @param {string} market - 'sh' | 'sz' | 'bj'
   * @param {string} code - 6位代码
   * @returns {Promise<Object>} 结构化行情数据
   */
  async function getQuote(market, code) {
    const secid = toSecID(market, code);
    const cacheKey = `quote_${secid}`;
    const cached = getCache(cacheKey);
    if (cached) return cached;

    // 东方财富 push2 实时行情 API
    // 字段说明: f43=现价 f44=最高 f45=最低 f46=今开 f47=成交量 f48=换手率
    // f49=动态PE f50=成交额 f51=涨跌幅 f52=涨跌额 f55=总股本
    // f57=代码 f58=名称 f60=昨收 f116=总市值 f117=流通市值
    // f162=PE(TTM) f167=市净率 f168=流通股本 f169=振幅 f170=量比
    const fields = 'f43,f44,f45,f46,f47,f48,f49,f50,f51,f52,f55,f57,f58,f60,f116,f117,f162,f167,f168,f169,f170';
    const url = `${CONFIG.stockAPI.quoteURL}?secid=${secid}&fields=${fields}`;

    const data = await fetchJSON(url);

    if (!data || !data.data) {
      throw new Error('获取行情数据失败');
    }

    const d = data.data;
    const quote = {
      code: d.f57 || code,
      name: d.f58 || '',
      market: market,
      marketName: CONFIG.marketPrefix[market]?.name || '',

      // 价格
      price: d.f43 !== undefined ? d.f43 / 100 : 0,        // 分→元
      open: d.f46 !== undefined ? d.f46 / 100 : 0,
      high: d.f44 !== undefined ? d.f44 / 100 : 0,
      low: d.f45 !== undefined ? d.f45 / 100 : 0,
      prevClose: d.f60 !== undefined ? d.f60 / 100 : 0,

      // 涨跌
      change: d.f52 !== undefined ? d.f52 / 100 : 0,        // 涨跌额
      changePercent: d.f51 !== undefined ? d.f51 / 100 : 0,  // 涨跌幅(%)

      // 量能
      volume: d.f47 || 0,          // 成交量(手)
      amount: d.f50 || 0,          // 成交额(元)
      turnoverRate: d.f48 !== undefined ? d.f48 / 100 : 0,   // 换手率(%)
      volumeRatio: d.f170 !== undefined ? d.f170 / 100 : 0,  // 量比
      amplitude: d.f169 !== undefined ? d.f169 / 100 : 0,    // 振幅(%)

      // 估值
      pe: d.f49 !== undefined ? d.f49 / 100 : 0,             // 动态PE
      peTTM: d.f162 !== undefined ? d.f162 / 100 : 0,
      pb: d.f167 !== undefined ? d.f167 / 100 : 0,

      // 市值/股本
      totalMarketCap: d.f116 || 0,
      circulatingMarketCap: d.f117 || 0,
      totalShares: d.f55 || 0,
      circulatingShares: d.f168 || 0,
    };

    // 判断涨跌方向
    quote.isUp = quote.changePercent >= 0;
    quote.isDown = quote.changePercent < 0;

    setCache(cacheKey, quote);
    return quote;
  }

  /**
   * 获取K线数据并计算均线
   * @param {string} market - 市场
   * @param {string} code - 代码
   * @param {number} limit - K线数量（至少60根以计算MA60）
   * @returns {Promise<{ma5, ma10, ma30, ma60, klines}>}
   */
  async function getKLineWithMA(market, code, limit = 60) {
    const secid = toSecID(market, code);
    const cacheKey = `kline_${secid}_${limit}`;
    const cached = getCache(cacheKey);
    if (cached) return cached;

    // 东方财富 K线历史 API
    // klt: 101=日K, 102=周K, 103=月K
    // fqt: 1=前复权, 0=不复权
    const url = `${CONFIG.stockAPI.klineURL}?secid=${secid}&fields1=f1,f2,f3,f4,f5,f6&fields2=f51,f52,f53,f54,f55,f56,f57,f58,f59,f60,f61&klt=101&fqt=1&end=20500101&lmt=${limit}`;

    const data = await fetchJSON(url);

    if (!data || !data.data || !data.data.klines) {
      throw new Error('获取K线数据失败');
    }

    // 解析K线: 日期,开盘,收盘,最高,最低,成交量,成交额,振幅,涨跌幅,涨跌额,换手率
    const klines = data.data.klines.map(line => {
      const parts = line.split(',');
      return {
        date: parts[0],
        open: parseFloat(parts[1]),
        close: parseFloat(parts[2]),
        high: parseFloat(parts[3]),
        low: parseFloat(parts[4]),
        volume: parseFloat(parts[5]),
        amount: parseFloat(parts[6]),
      };
    });

    // 计算移动平均线
    const closes = klines.map(k => k.close);

    function calcMA(arr, period) {
      if (arr.length < period) return null;
      const slice = arr.slice(-period);
      return slice.reduce((a, b) => a + b, 0) / period;
    }

    const result = {
      klines,
      ma5: calcMA(closes, 5),
      ma10: calcMA(closes, 10),
      ma30: calcMA(closes, 30),
      ma60: calcMA(closes, 60),
    };

    setCache(cacheKey, result, CONFIG.stockAPI.klineCacheTime);
    return result;
  }

  /**
   * 一键获取完整行情数据（行情 + MA）
   * @param {string} market
   * @param {string} code
   * @returns {Promise<Object>} 合并后的完整数据
   */
  async function getFullData(market, code) {
    const [quote, klineData] = await Promise.all([
      getQuote(market, code),
      getKLineWithMA(market, code),
    ]);

    return {
      ...quote,
      ma5: klineData.ma5,
      ma10: klineData.ma10,
      ma30: klineData.ma30,
      ma60: klineData.ma60,
      klines: klineData.klines,
      // 数据获取时间
      fetchTime: new Date().toISOString(),
    };
  }

  /**
   * 格式化金额显示
   */
  function formatAmount(num) {
    if (num === null || num === undefined || isNaN(num)) return '--';
    const abs = Math.abs(num);
    if (abs >= 1e12) return (num / 1e12).toFixed(2) + '万亿';
    if (abs >= 1e8) return (num / 1e8).toFixed(2) + '亿';
    if (abs >= 1e4) return (num / 1e4).toFixed(2) + '万';
    return num.toFixed(2);
  }

  function formatVolume(num) {
    if (num === null || num === undefined || isNaN(num)) return '--';
    const abs = Math.abs(num);
    if (abs >= 1e8) return (num / 1e8).toFixed(2) + '亿手';
    if (abs >= 1e4) return (num / 1e4).toFixed(2) + '万手';
    return num.toFixed(0) + '手';
  }

  function formatShares(num) {
    if (num === null || num === undefined || isNaN(num)) return '--';
    const abs = Math.abs(num);
    if (abs >= 1e8) return (num / 1e8).toFixed(2) + '亿';
    if (abs >= 1e4) return (num / 1e4).toFixed(2) + '万';
    return num.toFixed(0);
  }

  // === 公开接口 ===
  return {
    search,
    getQuote,
    getKLineWithMA,
    getFullData,
    parseCode,
    toSecID,
    formatAmount,
    formatVolume,
    formatShares,
  };
})();
