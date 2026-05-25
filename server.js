/**
 * 股析 - CORS 代理服务器（可选）
 * 用于解决浏览器直接请求东方财富 API 时的跨域问题
 *
 * 使用方式:
 *   node server.js
 *   默认端口 3001，可通过 PORT 环境变量修改
 *
 * 注意：此代理仅用于开发/测试，生产环境建议使用 CloudFlare Workers 等服务
 */
const http = require('http');
const https = require('https');
const url = require('url');

const PORT = process.env.PORT || 3001;

// 允许代理的域名白名单
const ALLOWED_HOSTS = [
  'push2.eastmoney.com',
  'push2his.eastmoney.com',
  'searchapi.eastmoney.com',
];

const server = http.createServer((req, res) => {
  // CORS 头
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  // 预检请求
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // 解析目标 URL
  const targetUrl = req.url.slice(1); // 去掉开头的 /
  if (!targetUrl) {
    res.writeHead(400);
    res.end('Missing target URL');
    return;
  }

  const parsed = url.parse(targetUrl);

  // 检查白名单
  if (!ALLOWED_HOSTS.some(h => parsed.hostname === h)) {
    res.writeHead(403);
    res.end('Host not allowed');
    return;
  }

  // 转发请求
  const options = {
    hostname: parsed.hostname,
    port: parsed.port || 443,
    path: parsed.path,
    method: req.method,
    headers: {
      ...req.headers,
      host: parsed.hostname,
      referer: 'https://www.eastmoney.com/',
    },
  };

  const proxy = https.request(options, (proxyRes) => {
    res.writeHead(proxyRes.statusCode, proxyRes.headers);
    proxyRes.pipe(res);
  });

  proxy.on('error', (err) => {
    console.error('Proxy error:', err.message);
    res.writeHead(502);
    res.end('Proxy error: ' + err.message);
  });

  req.pipe(proxy);
});

server.listen(PORT, () => {
  console.log(`[股析] CORS 代理服务器已启动: http://localhost:${PORT}`);
  console.log('[股析] 允许代理的域名:', ALLOWED_HOSTS.join(', '));
  console.log('[股析] 使用方式: http://localhost:' + PORT + '/https://push2.eastmoney.com/api/qt/stock/get?...');
});
