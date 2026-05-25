/**
 * 股析 - 全局配置
 * GuXi Stock Analysis App Configuration
 */
const CONFIG = {
  // APP 信息
  appName: '股析',
  appVersion: '1.0.0',

  // DeepSeek API 配置
  deepseek: {
    // ⚠️ 请在此处填入你的 DeepSeek API Key
    // 获取地址: https://platform.deepseek.com/api_keys
    apiKey: '',
    baseURL: 'https://api.deepseek.com/v1/chat/completions',
    model: 'deepseek-chat',
    // 每次分析最大 token
    maxTokens: 2048,
    // 温度参数 (0-2, 越低越确定)
    temperature: 0.7,
  },

  // 股票数据 API 配置
  stockAPI: {
    // 东方财富实时行情 API
    quoteURL: 'https://push2.eastmoney.com/api/qt/stock/get',
    // 东方财富 K线历史 API
    klineURL: 'https://push2his.eastmoney.com/api/qt/stock/kline/get',
    // 东方财富搜索 API
    searchURL: 'https://searchapi.eastmoney.com/bussiness/Web/GetCMSSearchResult',
    // 请求超时 (ms)
    timeout: 10000,
    // 行情缓存时间 (ms) - 15秒内不重复请求
    quoteCacheTime: 15000,
    // K线缓存时间 (ms) - 5分钟
    klineCacheTime: 300000,
    // 搜索防抖时间 (ms)
    searchDebounce: 300,
  },

  // AI 分析配置
  analysis: {
    // 同一股票分析结果缓存时间 (ms) - 30分钟
    cacheTime: 1800000,
    // 每日免费分析次数限制
    dailyFreeLimit: 20,
  },

  // 市场前缀映射
  marketPrefix: {
    sh: { secid: '1.', name: '上证' },
    sz: { secid: '0.', name: '深证' },
    bj: { secid: '0.', name: '北证' },
    hk: { secid: '116.', name: '港股' },
  },
};

// CORS 代理地址（部署到 github.io 等非本地环境时自动启用）
// corsproxy.io 为免费公共代理，如不稳定可替换
CONFIG.proxyURL = CONFIG.proxyURL || 'https://corsproxy.io/';
