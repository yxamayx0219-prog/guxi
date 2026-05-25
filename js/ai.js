/**
 * 股析 - DeepSeek AI 智能分析模块
 * 对接 DeepSeek Chat API，提供股票多维分析
 */
const AIAnalysis = (() => {
  // === 分析缓存 ===
  const analysisCache = new Map();

  function getAnalysisCache(code) {
    const item = analysisCache.get(code);
    if (!item) return null;
    if (Date.now() - item.time > CONFIG.analysis.cacheTime) {
      analysisCache.delete(code);
      return null;
    }
    return item.data;
  }

  function setAnalysisCache(code, data) {
    analysisCache.set(code, { data, time: Date.now() });
  }

  // === Prompt 构建 ===

  /**
   * 将行情数据组装为 DeepSeek 分析 Prompt
   */
  function buildPrompt(stockData) {
    const sign = stockData.isUp ? '+' : '';

    // 格式化市值
    const fmtMC = (n) => {
      if (!n) return '--';
      if (n >= 1e12) return (n / 1e12).toFixed(2) + '万亿';
      if (n >= 1e8) return (n / 1e8).toFixed(2) + '亿';
      return n;
    };

    // 格式化成交额
    const fmtAmt = (n) => {
      if (!n) return '--';
      return (n / 1e8).toFixed(2) + '亿元';
    };

    return `你是一位专业的股票投资分析师，拥有丰富的技术分析和基本面分析经验。请对以下股票进行全面分析：

【股票基本信息】
- 股票名称：${stockData.name}
- 股票代码：${stockData.code}
- 所属市场：${stockData.marketName}（${stockData.market}）
- 数据时间：${stockData.fetchTime || new Date().toLocaleString()}

【实时价格与涨跌】
- 当前价格：${stockData.price?.toFixed(2)} 元
- 涨跌额：${sign}${stockData.change?.toFixed(2)} 元
- 涨跌幅：${sign}${stockData.changePercent?.toFixed(2)}%
- 今开：${stockData.open?.toFixed(2)} 元
- 昨收：${stockData.prevClose?.toFixed(2)} 元
- 最高：${stockData.high?.toFixed(2)} 元
- 最低：${stockData.low?.toFixed(2)} 元
- 振幅：${stockData.amplitude?.toFixed(2)}%

【市值与股本】
- 总市值：${fmtMC(stockData.totalMarketCap)}
- 流通市值：${fmtMC(stockData.circulatingMarketCap)}
- 总股本：${stockData.totalShares ? (stockData.totalShares / 1e8).toFixed(2) + '亿股' : '--'}
- 流通股本：${stockData.circulatingShares ? (stockData.circulatingShares / 1e8).toFixed(2) + '亿股' : '--'}

【量能与交易】
- 成交额：${fmtAmt(stockData.amount)}
- 成交量：${stockData.volume ? (stockData.volume / 10000).toFixed(2) + '万手' : '--'}
- 换手率：${stockData.turnoverRate?.toFixed(2)}%
- 量比：${stockData.volumeRatio?.toFixed(2)}
- 动态市盈率：${stockData.pe?.toFixed(2)}
- 市盈率(TTM)：${stockData.peTTM?.toFixed(2)}
- 市净率：${stockData.pb?.toFixed(2)}

【移动平均线 (MA)】
- MA5（5日均价）：${stockData.ma5 ? stockData.ma5.toFixed(2) + ' 元' : '暂无数据'}
- MA10（10日均价）：${stockData.ma10 ? stockData.ma10.toFixed(2) + ' 元' : '暂无数据'}
- MA30（30日均价）：${stockData.ma30 ? stockData.ma30.toFixed(2) + ' 元' : '暂无数据'}
- MA60（60日均价）：${stockData.ma60 ? stockData.ma60.toFixed(2) + ' 元' : '暂无数据'}

均线位置关系：${analyzeMAPosition(stockData)}

请从以下维度进行专业分析，要求分析客观、数据驱动、逻辑清晰：

1. **技术面分析**
   - K线形态解读与均线排列分析
   - 量价关系（结合量比、换手率、成交额）
   - 关键支撑位与压力位判断

2. **资金面分析**
   - 换手率与交易活跃度
   - 筹码分布特征

3. **走势预判**
   - 短期（1-5个交易日）走势预判及星级评分（1-5星）
   - 中期（1-4周）走势预判及星级评分
   - 长期（1-6个月）走势预判及星级评分

4. **风险提示**
   - 列出 3-4 条具体的潜在风险

5. **操作建议**（必须明确给出以下四种之一）
   - 买入 / 持有 / 观望 / 卖出
   - 并给出具体的操作理由和参考价位区间

要求：
- 使用 Markdown 格式组织内容
- 均线位置关系分析需结合具体数值
- 操作建议必须明确，不能模棱两可
- 分析末尾必须包含风险免责声明
- 保持客观中立，不承诺收益`;
  }

  /**
   * 分析当前价格与各均线的关系
   */
  function analyzeMAPosition(data) {
    if (!data.price) return '数据不足';
    const parts = [];
    if (data.ma5 !== null) {
      parts.push(`当前价 ${data.price.toFixed(2)} ${data.price >= data.ma5 ? '高于' : '低于'} MA5(${data.ma5.toFixed(2)})`);
    }
    if (data.ma10 !== null) {
      parts.push(`${data.price >= data.ma10 ? '高于' : '低于'} MA10(${data.ma10.toFixed(2)})`);
    }
    if (data.ma30 !== null) {
      parts.push(`${data.price >= data.ma30 ? '高于' : '低于'} MA30(${data.ma30.toFixed(2)})`);
    }
    if (data.ma60 !== null) {
      parts.push(`${data.price >= data.ma60 ? '高于' : '低于'} MA60(${data.ma60.toFixed(2)})`);
    }
    // 判断均线排列
    const mas = [data.ma5, data.ma10, data.ma30, data.ma60].filter(m => m !== null);
    if (mas.length >= 3) {
      const isBullish = mas.every((v, i) => i === 0 || mas[i - 1] >= v);
      parts.push(isBullish ? '（均线呈多头排列）' : '（均线非典型多头排列）');
    }
    return parts.join('，');
  }

  // === DeepSeek API 调用 ===

  /**
   * 调用 DeepSeek API 进行股票分析
   * @param {Object} stockData - 完整行情数据
   * @param {Function} onChunk - 流式回调 (chunkText) => void
   * @returns {Promise<string>} 完整分析文本
   */
  async function analyze(stockData, onChunk = null) {
    // 检查 API Key
    if (!CONFIG.deepseek.apiKey) {
      throw new Error('NO_API_KEY');
    }

    // 检查缓存
    const cached = getAnalysisCache(stockData.code);
    if (cached && !onChunk) {
      return cached;
    }

    const prompt = buildPrompt(stockData);

    const body = {
      model: CONFIG.deepseek.model,
      messages: [
        {
          role: 'system',
          content: '你是一位专业的股票投资分析师。请使用 Markdown 格式输出分析结果，标题使用 ### 格式。分析必须客观、数据驱动，操作建议必须明确。末尾必须包含风险免责声明。'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      max_tokens: CONFIG.deepseek.maxTokens,
      temperature: CONFIG.deepseek.temperature,
      stream: !!onChunk,
    };

    const resp = await fetch(CONFIG.deepseek.baseURL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${CONFIG.deepseek.apiKey}`,
      },
      body: JSON.stringify(body),
    });

    if (!resp.ok) {
      const err = await resp.text();
      if (resp.status === 401) {
        throw new Error('API Key 无效，请检查配置');
      }
      if (resp.status === 402) {
        throw new Error('API 余额不足，请充值');
      }
      if (resp.status === 429) {
        throw new Error('请求频率过高，请稍后重试');
      }
      throw new Error(`API 请求失败: ${resp.status} - ${err}`);
    }

    // 流式处理
    if (onChunk) {
      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let fullText = '';
      let buffer = '';

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed || !trimmed.startsWith('data: ')) continue;

            const data = trimmed.slice(6);
            if (data === '[DONE]') continue;

            try {
              const parsed = JSON.parse(data);
              const content = parsed.choices?.[0]?.delta?.content;
              if (content) {
                fullText += content;
                onChunk(fullText);
              }
            } catch (e) {
              // 跳过无法解析的行
            }
          }
        }
      } finally {
        reader.releaseLock();
      }

      setAnalysisCache(stockData.code, fullText);
      return fullText;
    }

    // 非流式处理
    const data = await resp.json();
    const result = data.choices?.[0]?.message?.content || '';

    if (!result) {
      throw new Error('AI 未返回有效分析结果');
    }

    setAnalysisCache(stockData.code, result);
    return result;
  }

  /**
   * 生成模拟分析结果（用于演示/无 API Key 时）
   */
  function generateDemoAnalysis(stockData) {
    const name = stockData.name || '该股票';
    const price = stockData.price?.toFixed(2) || '--';
    const change = stockData.changePercent?.toFixed(2) || '0';
    const sign = stockData.isUp ? '+' : '';
    const upDown = stockData.isUp ? '上涨' : '下跌';

    const trendRating = stockData.isUp ? '偏多' : '偏空';
    const starShort = stockData.isUp ? 4 : 2;
    const starMid = stockData.isUp ? 3 : 3;
    const starLong = 4;
    const suggestion = stockData.isUp ? '持有/逢低关注' : '观望';
    const suggestionType = stockData.isUp ? 'hold' : 'hold';

    const starStr = (n) => '⭐'.repeat(n) + '☆'.repeat(5 - n);

    return `### 📊 技术面分析

**K线形态与均线排列**

${name}当前报 **${price}** 元，今日${upDown} ${sign}${change}%。${
  stockData.ma5 && stockData.price >= stockData.ma5
    ? `股价站稳 MA5（${stockData.ma5?.toFixed(2)}），短期均线支撑有力。`
    : `股价在均线附近震荡，方向待确认。`
}${
  stockData.ma30 && stockData.price >= stockData.ma30
    ? `MA30（${stockData.ma30?.toFixed(2)}）在下方形成为中期支撑。`
    : ''
}

> **🔑 关键位判断：** 上方压力关注整数关口，下方支撑关注 MA5（${stockData.ma5?.toFixed(2) || '--'} 元）及 MA10（${stockData.ma10?.toFixed(2) || '--'} 元）。

**量价关系**

今日成交额 ${
  stockData.amount ? (stockData.amount / 1e8).toFixed(2) + '亿' : '--'
}，量比 ${stockData.volumeRatio?.toFixed(2) || '--'}${
  stockData.volumeRatio < 1 ? '（略低于近期均值）' : '（接近近期均值）'
}。换手率 ${stockData.turnoverRate?.toFixed(2) || '--'}%${
  stockData.turnoverRate < 1 ? '处于极低水平，筹码锁定良好。' : '处于正常水平。'
}

### 💰 资金面分析

换手率 ${stockData.turnoverRate?.toFixed(2) || '--'}% ${
  stockData.turnoverRate < 0.5
    ? '处于极低水平，显示主力筹码高度锁定，市场浮筹极少。'
    : stockData.turnoverRate < 2
    ? '处于正常偏低水平，市场交易活跃度一般。'
    : '处于较高水平，市场交易活跃。'
}

市盈率（TTM）${stockData.peTTM?.toFixed(2) || '--'}，市净率 ${stockData.pb?.toFixed(2) || '--'}，${
  stockData.pb < 1 ? '市净率低于 1，属于低估区间。' :
  stockData.pb < 3 ? '估值处于合理区间。' :
  stockData.pb < 5 ? '估值偏高，需关注成长性。' :
  '估值较高，需要谨慎对待。'
}

### 📅 走势预判

> **短期（1-5日）：** ${starStr(starShort)} ${trendShort(stockData)}
> **中期（1-4周）：** ${starStr(starMid)} 中性偏${trendRating === '偏多' ? '多' : '空'}，需观察后续量能变化。
> **长期（1-6月）：** ${starStr(starLong)} 看好，关注基本面和行业景气度变化。

### ⚠️ 风险提示

1. 整体市场情绪变化可能影响个股估值水平
2. 行业政策调整带来的不确定性
3. 当前估值水平对应的潜在回调风险
4. 量能不足可能导致上攻动能减弱

---

### 💡 操作建议

<div class="op-card ${suggestionType}">

**${suggestionType === 'buy' ? '🟢 买入' : suggestionType === 'hold' ? '🟡 持有/观望' : '🔴 卖出'}**

${
  stockData.isUp
    ? '已持仓者建议继续持有，合理控制仓位。短线可在均线支撑位附近逢低适当关注。空仓者可等待回踩确认后再考虑介入，不建议追高。'
    : '建议暂时观望，等待企稳信号出现。关注量能变化和关键支撑位的有效性。已持仓者可根据个人风险偏好决策。'
}

</div>

---

*⚠️ 本分析由 AI 基于实时行情数据自动生成，仅供参考，不构成任何投资建议。股市有风险，投资需谨慎。过往表现不代表未来收益。*

*💡 提示：上述为演示分析结果。如需更精准分析，请在设置中配置 DeepSeek API Key 以激活 AI 深度分析功能。*`;
  }

  function trendShort(data) {
    if (data.changePercent > 3) return '强势，有望继续上行';
    if (data.changePercent > 0) return '偏多，短期趋势向好';
    if (data.changePercent > -2) return '震荡整理，方向待选择';
    return '偏空，注意风险控制';
  }

  // === 公开接口 ===
  return {
    analyze,
    generateDemoAnalysis,
    buildPrompt,
    getAnalysisCache,
  };
})();
