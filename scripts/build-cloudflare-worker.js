const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
const dishesCode = source.match(/const defaultDishes = \[[\s\S]*?\n\];/);
const htmlMatch = source.match(/const HTML = String\.raw`([\s\S]*?)`;\n\nlet dataDir/);
if (!dishesCode || !htmlMatch) throw new Error('Could not extract the website source.');

const defaultDishes = new Function(`${dishesCode[0]}\nreturn defaultDishes;`)();
const html = htmlMatch[1]
  .replace('这是离线版，所有记录仅保存在这台电脑。', '这是共享食帖，所有访问这个网址的人都能看到点菜记录。')
  .replace('OFFLINE EDITION · 默认摄影来自 UNSPLASH', 'SHARED ONLINE EDITION · 默认摄影来自 UNSPLASH');
const worker = `// Generated from server.js. Run: node scripts/build-cloudflare-worker.js
const DEFAULT_DISHES = ${JSON.stringify(defaultDishes)};
const HTML = ${JSON.stringify(html)};
const IMAGE_ASSETS = new Set(DEFAULT_DISHES.map((dish) => dish.image));
const GITHUB_ASSETS = 'https://raw.githubusercontent.com/yushaoaurorasc/mori-table/main/assets/';

function responseJson(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
}
function clean(value, max, fallback = '') {
  const text = String(value || '').trim().replace(/[\\u0000-\\u001f]/g, ' ');
  return (text || fallback).slice(0, max);
}
async function readData(env) {
  if (!env.MORI_DATA) return { version: 2, orders: [], dishes: [] };
  const stored = await env.MORI_DATA.get('mori-table-data', 'json');
  return { version: 2, orders: Array.isArray(stored?.orders) ? stored.orders : [], dishes: Array.isArray(stored?.dishes) ? stored.dishes : [] };
}
async function saveData(env, data) {
  if (!env.MORI_DATA) throw new Error('KV binding is not configured');
  await env.MORI_DATA.put('mori-table-data', JSON.stringify({ version: 2, orders: data.orders || [], dishes: data.dishes || [] }));
}
function dishes(data) { return DEFAULT_DISHES.concat(data.dishes); }
async function requestJson(request) {
  const length = Number(request.headers.get('content-length') || 0);
  if (length > 4500000) throw new Error('too large');
  return request.json();
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname === '/') return new Response(HTML, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
    if (request.method === 'GET' && url.pathname === '/api/status') return responseJson({ publicUrl: url.origin, tunnelState: 'ready' });
    if (request.method === 'GET' && url.pathname.startsWith('/assets/')) {
      const name = decodeURIComponent(url.pathname.slice(8));
      if (!IMAGE_ASSETS.has(name)) return new Response('Not Found', { status: 404 });
      const image = await fetch(GITHUB_ASSETS + encodeURIComponent(name), { cf: { cacheTtl: 86400, cacheEverything: true } });
      return new Response(image.body, { status: image.status, headers: { 'content-type': image.headers.get('content-type') || 'image/jpeg', 'cache-control': 'public, max-age=86400' } });
    }
    try {
      if (request.method === 'GET' && url.pathname === '/api/dishes') return responseJson(dishes(await readData(env)));
      if (request.method === 'GET' && url.pathname === '/api/orders') return responseJson((await readData(env)).orders);
      if (request.method === 'POST' && url.pathname === '/api/dishes') {
        const x = await requestJson(request);
        const name = clean(x.name, 24), desc = clean(x.desc, 100), category = clean(x.category, 12);
        if (!name || !desc || !category) return responseJson({ error: '请填写菜名、分类和描述' }, 400);
        const image = String(x.image || '');
        if (image && (!/^data:image\\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image) || image.length > 3000000)) return responseJson({ error: '图片格式不支持或文件过大' }, 400);
        const data = await readData(env);
        const dish = { id: 'custom-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7), name, en: clean(x.en, 32, 'SIGNATURE DISH').toUpperCase(), desc, category, time: clean(x.time, 12, '约 30 min'), kcal: clean(x.kcal, 12, '热量随心'), emoji: '🍽️', image, tag: clean(x.tag, 12, '私房推荐'), custom: true, createdAt: new Date().toISOString() };
        data.dishes.push(dish); await saveData(env, data); return responseJson(dish, 201);
      }
      if (request.method === 'DELETE' && url.pathname === '/api/dishes') {
        const x = await requestJson(request), id = String(x.id || ''), data = await readData(env);
        if (!data.dishes.some((dish) => dish.id === id)) return responseJson({ error: 'not found' }, 404);
        data.dishes = data.dishes.filter((dish) => dish.id !== id); data.orders = data.orders.filter((order) => order.dishId !== id); await saveData(env, data); return responseJson({ ok: true });
      }
      if ((request.method === 'POST' || request.method === 'DELETE') && url.pathname === '/api/orders') {
        const x = await requestJson(request), user = clean(x.user, 12), date = String(x.date || ''), dishId = String(x.dishId || ''), data = await readData(env);
        if (!user || !/^\\d{4}-\\d{2}-\\d{2}$/.test(date) || !dishes(data).some((dish) => dish.id === dishId)) return responseJson({ error: 'invalid' }, 400);
        const same = (order) => order.user === user && order.date === date && order.dishId === dishId;
        if (request.method === 'DELETE') data.orders = data.orders.filter((order) => !same(order)); else if (!data.orders.some(same)) data.orders.push({ user, date, dishId, createdAt: new Date().toISOString() });
        await saveData(env, data); return responseJson({ ok: true });
      }
    } catch (error) {
      return responseJson({ error: error.message === 'too large' ? '图片太大，请换一张' : '请求失败' }, 400);
    }
    return new Response('Not Found', { status: 404 });
  }
};
`;
fs.writeFileSync(path.join(root, 'cloudflare-worker.js'), worker);
console.log('Wrote cloudflare-worker.js');
