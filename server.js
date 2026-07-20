const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');

let publicUrl = '';
let tunnelState = 'starting';
const hosted = process.env.MORI_PUBLIC_DEPLOY === '1';

const defaultDishes = [
  {id:'rose-pasta',name:'玫瑰奶油意面',en:'ROSE PASTA',desc:'番茄的微酸和淡奶油轻轻相拥，撒一把帕玛森。',category:'主食',time:'25 min',kcal:'520 kcal',emoji:'🍝',image:'pasta.jpg',tag:'今日氛围'},
  {id:'miso-salmon',name:'味噌蜜汁三文鱼',en:'MISO SALMON',desc:'焦糖色的脆边，味噌与蜂蜜带来温柔的咸甜。',category:'主菜',time:'30 min',kcal:'460 kcal',emoji:'🍣',image:'salmon.jpg',tag:'编辑推荐'},
  {id:'fig-salad',name:'无花果布拉塔沙拉',en:'FIG & BURRATA',desc:'奶香布拉塔、甜无花果与芝麻菜，淋上黑醋汁。',category:'沙拉',time:'12 min',kcal:'310 kcal',emoji:'🥗',image:'salad.jpg',tag:'轻盈之选'},
  {id:'pumpkin-soup',name:'烤南瓜浓汤',en:'ROASTED PUMPKIN',desc:'烤南瓜的焦香融进奶油，点缀南瓜籽与迷迭香。',category:'汤品',time:'35 min',kcal:'280 kcal',emoji:'🥣',image:'soup.jpg',tag:'治愈系'},
  {id:'berry-toast',name:'莓果法式吐司',en:'BERRY TOAST',desc:'外脆内软的布里欧修，搭配酸甜莓果和云朵奶油。',category:'甜点',time:'18 min',kcal:'390 kcal',emoji:'🍓',image:'toast.jpg',tag:'人气甜点'},
  {id:'matcha-tiramisu',name:'抹茶提拉米苏',en:'MATCHA TIRAMISU',desc:'马斯卡彭像云一样轻，抹茶微苦收住恰好的甜。',category:'甜点',time:'40 min',kcal:'360 kcal',emoji:'🍵',image:'tiramisu.jpg',tag:'周末限定'},
  {id:'lemon-chicken',name:'香柠迷迭香烤鸡',en:'LEMON CHICKEN',desc:'柠檬清香钻进酥脆鸡皮，配一盘烤时蔬。',category:'主菜',time:'50 min',kcal:'580 kcal',emoji:'🍗',image:'chicken.jpg',tag:'聚餐首选'},
  {id:'avocado-bowl',name:'牛油果溏心蛋碗',en:'AVOCADO BOWL',desc:'谷物、牛油果与溏心蛋，一碗装满清晨的能量。',category:'主食',time:'15 min',kcal:'440 kcal',emoji:'🥑',image:'avocado.jpg',tag:'元气早餐'}
];

const HTML = String.raw`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"><meta name="theme-color" content="#f6f0e8">
<title>MORI TABLE · 今日食帖</title><meta name="description" content="MORI TABLE 是一个可一起点菜、分享菜单和上传 DIY 菜谱的线上食帖。">
<style>
@import url('data:text/css,');
:root{--ink:#292621;--muted:#847d74;--paper:#f7f3ed;--card:#fffdf9;--line:#ddd4c9;--rose:#c77c70;--sage:#748878;--shadow:0 18px 50px rgba(61,48,34,.09)}*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--paper);color:var(--ink);font-family:"PingFang SC","Microsoft YaHei",system-ui,sans-serif}.noise{position:fixed;inset:0;pointer-events:none;opacity:.2;background-image:url("data:image/svg+xml,%3Csvg viewBox='0 0 180 180' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.08'/%3E%3C/svg%3E");z-index:20}.serif{font-family:Georgia,"Times New Roman","Songti SC",serif}.sharebar{display:flex;align-items:center;justify-content:center;gap:12px;min-height:42px;padding:8px 18px;background:#292621;color:#fff;font-size:12px;letter-spacing:.04em;text-align:center}.sharebar.waiting{background:#887d70}.sharebar.error{background:#a7655e}.sharebar button{border:1px solid #ffffff80;background:#fff;color:#292621;border-radius:30px;padding:6px 12px;cursor:pointer;font-size:11px}.sharebar code{font:11px Georgia;word-break:break-all}.wrap{max-width:1180px;margin:auto;padding:0 28px}nav{height:88px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid rgba(108,94,77,.2)}.brand{display:flex;align-items:center;gap:12px}.brandmark{width:36px;height:36px;border:1px solid var(--ink);border-radius:50%;display:grid;place-items:center;font:italic 17px Georgia}.brand b{letter-spacing:.18em;font:600 13px Georgia}.brand small{display:block;color:var(--muted);font-size:9px;letter-spacing:.28em;margin-top:3px}.nav-right{display:flex;gap:10px;align-items:center}.softbtn,.darkbtn{border:1px solid var(--line);border-radius:999px;padding:10px 16px;background:rgba(255,255,255,.45);color:var(--ink);cursor:pointer;font-size:13px;transition:.25s}.softbtn:hover{background:#fff;transform:translateY(-1px)}.darkbtn{background:var(--ink);color:white;border-color:var(--ink)}
.hero{display:grid;grid-template-columns:1.1fr .9fr;min-height:520px;align-items:center;gap:70px;padding:58px 0 72px}.eyebrow{text-transform:uppercase;letter-spacing:.28em;font:11px Georgia;color:var(--rose);margin-bottom:20px}.hero h1{font:italic 72px/1.02 Georgia,"Songti SC",serif;margin:0 0 18px;letter-spacing:-.04em}.hero h1 span{font-style:normal;font-size:.64em;display:block;margin-top:10px;letter-spacing:.06em}.hero p{color:var(--muted);line-height:1.9;max-width:530px;font-size:15px}.date-row{display:flex;gap:12px;margin-top:28px;align-items:center}.datebox{border:1px solid var(--line);background:rgba(255,255,255,.45);padding:12px 16px;border-radius:100px;display:flex;gap:10px;align-items:center}.datebox input{border:0;background:transparent;font:13px Georgia;color:var(--ink);outline:0}.hero-art{height:405px;position:relative}.plate{position:absolute;width:330px;height:330px;right:15px;top:28px;border:14px solid #f8f5ef;border-radius:50%;background:#e9dfcf center/cover no-repeat;box-shadow:0 35px 65px rgba(59,42,24,.18),inset 0 0 0 2px #d8cec2;display:grid;place-items:center;font-size:82px;transform:rotate(-4deg)}.plate:after{content:'today’s pick';position:absolute;right:-36px;bottom:52px;background:#b67267;color:white;padding:10px 17px;letter-spacing:.16em;text-transform:uppercase;font:9px Georgia;transform:rotate(6deg);box-shadow:0 9px 22px #8d6b6350}.stem{position:absolute;left:28px;bottom:26px;width:145px;height:210px;border-left:2px solid #7f8f76;transform:rotate(-24deg);opacity:.75}.stem:before,.stem:after{content:'';position:absolute;width:74px;height:28px;background:#819078;border-radius:100% 0 100% 0;transform:rotate(28deg);left:-5px;top:65px}.stem:after{transform:scaleX(-1) rotate(20deg);left:-68px;top:112px}
.section-head{display:flex;justify-content:space-between;align-items:end;margin-bottom:28px}.section-head h2{font:italic 42px Georgia;margin:0}.section-head p{margin:6px 0 0;color:var(--muted);font-size:13px}.filters{display:flex;gap:8px;flex-wrap:wrap}.filter{border:0;background:transparent;padding:8px 14px;border-radius:30px;color:var(--muted);cursor:pointer}.filter.active{background:#e7ded3;color:var(--ink)}.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:22px}.card{background:var(--card);border-radius:3px;padding:12px 12px 18px;box-shadow:var(--shadow);position:relative;transition:.3s}.card:hover{transform:translateY(-6px) rotate(-.2deg);box-shadow:0 24px 60px rgba(61,48,34,.14)}.photo{height:220px;display:grid;place-items:center;position:relative;overflow:hidden;font-size:76px;background:#d8cfc2 center/cover no-repeat}.photo:before{content:'';position:absolute;inset:0;background:linear-gradient(180deg,transparent 62%,rgba(28,23,18,.14))}.photo span{z-index:1;filter:drop-shadow(0 12px 9px rgba(55,39,23,.18));transform:rotate(-4deg)}.photo.real span{display:none}.tag{position:absolute;top:22px;left:22px;background:#f8f2e9e8;backdrop-filter:blur(8px);padding:7px 10px;font:9px Georgia;letter-spacing:.12em;text-transform:uppercase;z-index:2}.delete-dish{position:absolute;top:20px;right:20px;z-index:3;width:28px;height:28px;border:0;border-radius:50%;background:#292621cc;color:#fff;cursor:pointer;font-size:14px}.card-body{padding:16px 5px 0}.card-cat{font:9px Georgia;letter-spacing:.18em;color:var(--rose);text-transform:uppercase}.card h3{font:20px Georgia,"Songti SC";margin:7px 0 5px}.card .desc{color:var(--muted);font-size:12px;line-height:1.7;min-height:42px}.meta{display:flex;justify-content:space-between;color:#9a9288;font:10px Georgia;margin:14px 0 13px;border-top:1px solid #eee7de;padding-top:12px}.orderbtn{width:100%;padding:11px;border:1px solid var(--ink);background:transparent;color:var(--ink);cursor:pointer;letter-spacing:.12em;font-size:11px;transition:.2s}.orderbtn:hover,.orderbtn.chosen{background:var(--ink);color:white}.orderbtn.chosen:after{content:'  ✓'}
.orders{margin:85px 0 70px;background:#ded5c8;padding:48px;border-radius:3px;display:grid;grid-template-columns:.8fr 1.2fr;gap:55px;position:relative;overflow:hidden}.orders:after{content:'TABLE NOTES';font:italic 80px Georgia;color:#f7f3ed55;position:absolute;bottom:-22px;left:-5px;white-space:nowrap;pointer-events:none}.orders h2{font:italic 42px Georgia;margin:0 0 12px}.orders .sub{color:#71695f;line-height:1.8;font-size:13px}.order-list{background:#f7f3ed;padding:6px 22px;position:relative;z-index:1;min-height:185px}.order-row{display:grid;grid-template-columns:38px 1fr auto;align-items:center;gap:12px;padding:15px 0;border-bottom:1px solid #ded5c9}.order-row:last-child{border:0}.avatar{width:36px;height:36px;border-radius:50%;display:grid;place-items:center;background:#b77b70;color:white;font:italic 15px Georgia}.order-row b{display:block;font-size:13px;font-weight:500}.order-row small{color:var(--muted);font-size:11px}.count{font:italic 18px Georgia}.empty{height:175px;display:grid;place-items:center;text-align:center;color:var(--muted);font:13px/1.8 Georgia}footer{display:flex;justify-content:space-between;padding:30px 0 45px;border-top:1px solid var(--line);color:var(--muted);font-size:10px;letter-spacing:.12em}
.modal{position:fixed;inset:0;background:rgba(45,38,31,.38);backdrop-filter:blur(8px);z-index:30;display:none;place-items:center;padding:20px;overflow:auto}.modal.show{display:grid}.dialog{width:min(430px,100%);background:#f9f5ee;padding:42px;box-shadow:0 35px 90px rgba(32,25,18,.24);text-align:center;position:relative}.dialog .seal{width:52px;height:52px;border:1px solid var(--ink);border-radius:50%;display:grid;place-items:center;margin:0 auto 20px;font:italic 20px Georgia}.dialog h2{font:italic 32px Georgia;margin:0 0 9px}.dialog p{color:var(--muted);font-size:12px;line-height:1.7}.dialog input{width:100%;border:0;border-bottom:1px solid var(--ink);background:transparent;padding:14px 4px;margin:14px 0 22px;text-align:center;font-size:16px;outline:0}.dialog button{width:100%;padding:13px}.dish-dialog{width:min(680px,100%);text-align:left;padding:35px}.dish-dialog h2{text-align:center}.dish-dialog>p{text-align:center}.close-modal{position:absolute;right:18px;top:14px;border:0!important;background:transparent!important;color:var(--ink)!important;width:auto!important;font-size:20px;padding:5px!important;cursor:pointer}.form-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:22px}.field{display:block;font-size:10px;letter-spacing:.12em;color:var(--muted)}.field.full{grid-column:1/-1}.dish-dialog input,.dish-dialog select,.dish-dialog textarea{width:100%;margin:7px 0 0;border:1px solid var(--line);background:#fffdf9;padding:11px;text-align:left;font:13px inherit;outline:0}.dish-dialog textarea{min-height:72px;resize:vertical}.upload-box{height:160px;border:1px dashed #b8aa9a;background:#eee7de center/cover no-repeat;display:grid;place-items:center;cursor:pointer;color:#746b61;font-size:12px}.upload-box.has-photo span{background:#fffdf9dd;padding:7px 10px}.upload-box input{display:none}.form-actions{display:flex;gap:10px;margin-top:18px}.toast{position:fixed;bottom:25px;left:50%;transform:translate(-50%,30px);background:#292621;color:white;border-radius:30px;padding:12px 20px;font-size:12px;z-index:50;opacity:0;transition:.3s;pointer-events:none}.toast.show{opacity:1;transform:translate(-50%,0)}
@media(max-width:900px){.hero{grid-template-columns:1fr;padding-top:44px}.hero-art{display:none}.hero h1{font-size:58px}.grid{grid-template-columns:repeat(2,1fr)}.orders{grid-template-columns:1fr}.filters{margin-top:16px}.section-head{display:block}}
@media(max-width:560px){.wrap{padding:0 18px}nav{height:70px}.brand small{display:none}.share-action{display:none}.softbtn,.darkbtn{padding:9px 12px}.hero{min-height:auto;padding:48px 0 58px}.hero h1{font-size:46px}.hero p{font-size:13px}.date-row{align-items:stretch;flex-direction:column}.datebox{justify-content:center}.section-head h2{font-size:34px}.grid{grid-template-columns:1fr;gap:18px}.photo{height:260px}.orders{margin:60px -18px 40px;padding:38px 22px;border-radius:0}.orders h2{font-size:34px}.order-list{padding:5px 15px}footer{gap:16px;line-height:1.6}.dialog{padding:34px 25px}.dish-dialog{padding:30px 20px}.form-grid{grid-template-columns:1fr}.field.full{grid-column:auto}}
</style></head><body><div class="noise"></div><div class="sharebar waiting" id="sharebar"><span id="shareStatus">正在生成公网分享网址，请稍候…</span><button id="copyPublic" style="display:none">复制网址</button></div>
<div class="wrap"><nav><div class="brand"><div class="brandmark">m.</div><div><b>MORI TABLE</b><small>JUDEE FOR ONITA · DAILY FOOD JOURNAL</small></div></div><div class="nav-right"><button class="softbtn" id="addDishBtn">＋ DIY 新菜</button><button class="softbtn share-action" id="shareBtn">↗ 分享食帖</button><button class="darkbtn" id="loginBtn">登录 / LOGIN</button></div></nav>
<main><section class="hero"><div><div class="eyebrow" id="dateEyebrow">FRIDAY · SLOW DINING</div><h1>Today’s table<span>今日食帖</span></h1><p>把喜欢的味道放进今天。选一道想吃的菜，留下一张属于你们的餐桌便签——慢慢吃，好好生活。</p><div class="date-row"><label class="datebox">◷ <input id="datePick" type="date"></label><button class="darkbtn" id="jumpMenu">浏览今日菜单 ↓</button></div></div><div class="hero-art"><div class="stem"></div><div class="plate" id="heroEmoji">🍣</div></div></section>
<section id="menu"><div class="section-head"><div><h2 class="serif">Curated for you</h2><p id="recommendText">今日推荐 · 一点新鲜，一点松弛</p></div><div class="filters" id="filters"></div></div><div class="grid" id="grid"></div></section>
<section class="orders"><div><div class="eyebrow">OUR TABLE · <span id="orderDate"></span></div><h2>今天吃什么？</h2><p class="sub">每一次选择，都是给餐桌的一封短笺。<br>这是离线版，所有记录仅保存在这台电脑。</p><button class="softbtn" id="copyOrders" style="margin-top:18px;background:#f7f3ed">复制点菜清单</button></div><div class="order-list" id="orderList"></div></section></main>
<footer><span>© 2026 MORI TABLE · MADE FOR SLOW DAYS</span><span>OFFLINE EDITION · 默认摄影来自 UNSPLASH</span></footer></div>
<div class="modal" id="modal"><div class="dialog"><div class="seal">m.</div><h2>Welcome to the table</h2><p>输入一个昵称，就可以把想吃的菜加入今日餐桌。<br>无需密码，昵称只保存在这台电脑。</p><input id="nameInput" maxlength="12" placeholder="你的昵称 / Your name"><button class="darkbtn" id="saveName">入座 · TAKE A SEAT</button></div></div>
<div class="modal" id="dishModal"><form class="dialog dish-dialog" id="dishForm"><button class="close-modal" type="button" id="closeDish">×</button><div class="seal">diy</div><h2>Add your signature dish</h2><p>上传一张照片，写下你的招牌菜。保存后所有访问本页的人都可以选择。</p><div class="form-grid"><label class="field">菜名 *<input id="dishName" maxlength="24" required placeholder="例如：妈妈的红烧肉"></label><label class="field">英文小标题<input id="dishEn" maxlength="32" placeholder="SIGNATURE DISH"></label><label class="field">分类 *<select id="dishCategory" required><option>主菜</option><option>主食</option><option>沙拉</option><option>汤品</option><option>甜点</option><option>饮品</option><option>其他</option></select></label><label class="field">标签<input id="dishTag" maxlength="12" placeholder="私房推荐"></label><label class="field">制作时间<input id="dishTime" maxlength="12" placeholder="30 min"></label><label class="field">热量<input id="dishKcal" maxlength="12" placeholder="约 450 kcal"></label><label class="field full">菜品描述 *<textarea id="dishDesc" maxlength="100" required placeholder="写下味道、食材或推荐理由……"></textarea></label><label class="field full">真实照片（建议上传）<span class="upload-box" id="uploadBox"><span>＋ 选择照片 · JPG / PNG / WEBP</span><input id="dishImage" type="file" accept="image/jpeg,image/png,image/webp"></span></label></div><div class="form-actions"><button class="softbtn" type="button" id="cancelDish">取消</button><button class="darkbtn" type="submit" id="saveDish">保存并上架 · PUBLISH</button></div></form></div><div class="toast" id="toast"></div>
<script>
let dishes=[],active='全部',orders=[],user=localStorage.getItem('mori-user')||'',pendingDish='',uploadedImage='';const $=s=>document.querySelector(s);const datePick=$('#datePick');
function localDate(){const d=new Date(),o=d.getTimezoneOffset();return new Date(d-o*60000).toISOString().slice(0,10)}datePick.value=localDate();
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function photoUrl(d){return d.image&&d.image.startsWith('data:')?d.image:(d.image?'/assets/'+encodeURIComponent(d.image):'')}
function dateLabel(v){const d=new Date(v+'T12:00:00');return new Intl.DateTimeFormat('zh-CN',{month:'long',day:'numeric',weekday:'long'}).format(d)}
function hash(s){return [...s].reduce((a,c)=>((a<<5)-a+c.charCodeAt(0))|0,0)}
function recommended(){return dishes.length?dishes[Math.abs(hash(datePick.value))%dishes.length]:null}
function syncHeader(){const rec=recommended(),hero=$('#heroEmoji');if(rec){const url=photoUrl(rec);hero.textContent=url?'':rec.emoji;hero.style.backgroundImage=url?'url("'+url+'")':'';$('#recommendText').textContent='今日推荐 · '+rec.name}$('#orderDate').textContent=dateLabel(datePick.value);const wd=new Intl.DateTimeFormat('en',{weekday:'long'}).format(new Date(datePick.value+'T12:00:00')).toUpperCase();$('#dateEyebrow').textContent=wd+' · SLOW DINING'}
function renderFilters(){const cats=['全部',...new Set(dishes.map(d=>d.category))];if(!cats.includes(active))active='全部';$('#filters').innerHTML=cats.map(c=>'<button class="filter '+(c===active?'active':'')+'" data-c="'+esc(c)+'">'+esc(c)+'</button>').join('');document.querySelectorAll('.filter').forEach(b=>b.onclick=()=>{active=b.dataset.c;renderFilters();renderCards()})}
function renderCards(){const own=new Set(orders.filter(o=>o.user===user&&o.date===datePick.value).map(o=>o.dishId));$('#grid').innerHTML=dishes.filter(d=>active==='全部'||d.category===active).map(d=>{const url=photoUrl(d),style=url?' style="background-image:url(&quot;'+esc(url)+'&quot;)"':'';return '<article class="card"><div class="photo '+(url?'real':'')+'"'+style+'><i class="tag">'+esc(d.tag)+'</i>'+(d.custom?'<button class="delete-dish" data-delete="'+d.id+'" title="删除这道 DIY 菜">×</button>':'')+'<span>'+esc(d.emoji)+'</span></div><div class="card-body"><div class="card-cat">'+esc(d.en)+' · '+esc(d.category)+'</div><h3>'+esc(d.name)+'</h3><div class="desc">'+esc(d.desc)+'</div><div class="meta"><span>◷ '+esc(d.time)+'</span><span>'+esc(d.kcal)+'</span></div><button class="orderbtn '+(own.has(d.id)?'chosen':'')+'" data-id="'+d.id+'">'+(own.has(d.id)?'已加入今日餐桌':'我想吃 · ADD TO TABLE')+'</button></div></article>'}).join('');document.querySelectorAll('.orderbtn').forEach(b=>b.onclick=()=>toggleDish(b.dataset.id));document.querySelectorAll('.delete-dish').forEach(b=>b.onclick=e=>{e.stopPropagation();deleteDish(b.dataset.delete)})}
function renderOrders(){const today=orders.filter(o=>o.date===datePick.value),groups={};today.forEach(o=>{const d=dishes.find(x=>x.id===o.dishId);if(d)(groups[o.user]??=[]).push(d)});const entries=Object.entries(groups);$('#orderList').innerHTML=entries.length?entries.map(([name,ds])=>'<div class="order-row"><div class="avatar">'+esc(name.slice(0,1).toUpperCase())+'</div><div><b>'+esc(name)+(name===user?' · 我':'')+'</b><small>'+ds.map(d=>esc(d.emoji+' '+d.name)).join(' · ')+'</small></div><div class="count">'+ds.length+'</div></div>').join(''):'<div class="empty">餐桌还是空的<br>选一道喜欢的菜，成为今天第一位入座的人吧。</div>';renderCards()}
async function loadDishes(){try{dishes=await fetch('/api/dishes').then(r=>r.json());renderFilters();syncHeader();renderOrders()}catch(e){showToast('读取菜单失败，请重新打开应用')}}
async function loadOrders(){try{orders=await fetch('/api/orders').then(r=>r.json());renderOrders()}catch(e){showToast('读取记录失败，请重新打开应用')}}
function needLogin(id){pendingDish=id||'';$('#modal').classList.add('show');setTimeout(()=>$('#nameInput').focus(),100)}
async function toggleDish(id){if(!user)return needLogin(id);const exists=orders.some(o=>o.user===user&&o.date===datePick.value&&o.dishId===id);await fetch('/api/orders',{method:exists?'DELETE':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({user,date:datePick.value,dishId:id})});await loadOrders();showToast(exists?'已从今日餐桌移除':'已加入今日餐桌 ♡')}
function listText(){const t=orders.filter(o=>o.date===datePick.value),groups={};t.forEach(o=>{const d=dishes.find(x=>x.id===o.dishId);if(d)(groups[o.user]??=[]).push(d.name)});return 'MORI TABLE · '+dateLabel(datePick.value)+'\n\n'+(Object.keys(groups).length?Object.entries(groups).map(([n,ds])=>'· '+n+'：'+ds.join('、')).join('\n'):'今天还没有点菜')+'\n\n慢慢吃，好好生活。'}
async function copyText(text){try{await navigator.clipboard.writeText(text)}catch{const ta=document.createElement('textarea');ta.value=text;document.body.append(ta);ta.select();document.execCommand('copy');ta.remove()}showToast('已复制，可以粘贴到微信分享')}
let shareUrl='';async function refreshShare(){try{const s=await fetch('/api/status').then(r=>r.json()),bar=$('#sharebar'),label=$('#shareStatus'),btn=$('#copyPublic');shareUrl=s.publicUrl||'';if(shareUrl){bar.className='sharebar';label.innerHTML='公网分享已开启：<code>'+esc(shareUrl)+'</code>';btn.style.display='inline-block';clearInterval(window.shareTimer)}else if(s.tunnelState==='missing'||s.tunnelState==='error'){bar.className='sharebar error';label.textContent='公网分享启动失败，请确认 cloudflared.exe 和主程序放在同一文件夹';btn.style.display='none'}else{bar.className='sharebar waiting';label.textContent='正在生成公网分享网址，请稍候…'}}catch{}}
function shareText(){return shareUrl?'打开 MORI TABLE 一起点菜：\n'+shareUrl+'\n\n'+listText():listText()}
function showToast(t){const el=$('#toast');el.textContent=t;el.classList.add('show');clearTimeout(window.tt);window.tt=setTimeout(()=>el.classList.remove('show'),2200)}
function openDishForm(){$('#dishModal').classList.add('show');setTimeout(()=>$('#dishName').focus(),100)}
function closeDishForm(){$('#dishModal').classList.remove('show')}
function prepareImage(file){return new Promise((resolve,reject)=>{if(!file)return resolve('');if(file.size>8*1024*1024)return reject(new Error('图片不能超过 8MB'));const src=URL.createObjectURL(file),img=new Image();img.onload=()=>{const scale=Math.min(1,1200/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*scale);c.height=Math.round(img.height*scale);c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(src);resolve(c.toDataURL('image/jpeg',.82))};img.onerror=()=>{URL.revokeObjectURL(src);reject(new Error('无法读取这张图片'))};img.src=src})}
async function deleteDish(id){if(!confirm('确定删除这道 DIY 菜吗？相关点菜记录也会一起删除。'))return;const r=await fetch('/api/dishes',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({id})});if(!r.ok)return showToast('删除失败');await loadDishes();await loadOrders();showToast('DIY 菜已删除')}
$('#dishImage').onchange=async e=>{try{uploadedImage=await prepareImage(e.target.files[0]);const box=$('#uploadBox');box.style.backgroundImage=uploadedImage?'url("'+uploadedImage+'")':'';box.classList.toggle('has-photo',!!uploadedImage);box.querySelector('span').textContent=uploadedImage?'✓ 已选择，点击可更换':'＋ 选择照片 · JPG / PNG / WEBP'}catch(err){e.target.value='';uploadedImage='';showToast(err.message)}};
$('#dishForm').onsubmit=async e=>{e.preventDefault();const payload={name:$('#dishName').value.trim(),en:$('#dishEn').value.trim(),category:$('#dishCategory').value,tag:$('#dishTag').value.trim(),time:$('#dishTime').value.trim(),kcal:$('#dishKcal').value.trim(),desc:$('#dishDesc').value.trim(),image:uploadedImage};const btn=$('#saveDish');btn.disabled=true;btn.textContent='正在保存…';try{const r=await fetch('/api/dishes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});if(!r.ok){const x=await r.json().catch(()=>({}));throw new Error(x.error||'保存失败')}$('#dishForm').reset();uploadedImage='';$('#uploadBox').style.backgroundImage='';$('#uploadBox').classList.remove('has-photo');$('#uploadBox span').textContent='＋ 选择照片 · JPG / PNG / WEBP';closeDishForm();active='全部';await loadDishes();showToast('新菜已上架，大家可以点啦 ♡')}catch(err){showToast(err.message)}finally{btn.disabled=false;btn.textContent='保存并上架 · PUBLISH'}};
$('#saveName').onclick=()=>{const n=$('#nameInput').value.trim();if(!n)return showToast('先写下你的昵称');user=n;localStorage.setItem('mori-user',n);$('#modal').classList.remove('show');$('#loginBtn').textContent=n+' · 已入座';renderOrders();if(pendingDish){const id=pendingDish;pendingDish='';toggleDish(id)}};$('#nameInput').onkeydown=e=>{if(e.key==='Enter')$('#saveName').click()};$('#modal').onclick=e=>{if(e.target.id==='modal')$('#modal').classList.remove('show')};$('#dishModal').onclick=e=>{if(e.target.id==='dishModal')closeDishForm()};
$('#addDishBtn').onclick=openDishForm;$('#closeDish').onclick=closeDishForm;$('#cancelDish').onclick=closeDishForm;$('#loginBtn').onclick=()=>needLogin('');$('#shareBtn').onclick=()=>copyText(shareText());$('#copyPublic').onclick=()=>copyText(shareUrl);$('#copyOrders').onclick=()=>copyText(listText());$('#jumpMenu').onclick=()=>$('#menu').scrollIntoView({behavior:'smooth'});datePick.onchange=()=>{syncHeader();renderOrders()};if(user)$('#loginBtn').textContent=user+' · 已入座';refreshShare();window.shareTimer=setInterval(refreshShare,1500);(async()=>{await loadDishes();await loadOrders()})();
</script></body></html>`;

let dataDir, seaApi=null, isSea=false;
try { seaApi=require('node:sea'); isSea=seaApi.isSea(); dataDir=isSea ? path.dirname(process.execPath) : __dirname; }
catch { dataDir = __dirname; }
if (process.env.MORI_DATA_DIR) dataDir = process.env.MORI_DATA_DIR;
const dataFile = path.join(dataDir, 'mori-table-data.json');
const imageAssets = new Set(defaultDishes.map(d=>d.image));

function readData() {
  try {
    const parsed=JSON.parse(fs.readFileSync(dataFile,'utf8'));
    return {version:2,orders:Array.isArray(parsed.orders)?parsed.orders:[],dishes:Array.isArray(parsed.dishes)?parsed.dishes:[]};
  } catch { return {version:2,orders:[],dishes:[]}; }
}
function saveData(data) { fs.writeFileSync(dataFile,JSON.stringify({version:2,orders:data.orders||[],dishes:data.dishes||[]},null,2),'utf8'); }
function getAllDishes(data=readData()) { return defaultDishes.concat(data.dishes); }
function json(res, status, body) { const out=JSON.stringify(body); res.writeHead(status, {'Content-Type':'application/json; charset=utf-8','Content-Length':Buffer.byteLength(out),'Cache-Control':'no-store'}); res.end(out); }
function body(req) { return new Promise((resolve,reject)=>{ let raw='',done=false; req.on('data',c=>{if(done)return;raw+=c;if(raw.length>4500000){done=true;reject(new Error('too large'));req.destroy();}}); req.on('end',()=>{if(done)return;try{resolve(JSON.parse(raw||'{}'))}catch(e){reject(e)}}); req.on('error',e=>{if(!done)reject(e)}); }); }
function clean(v,max,fallback=''){const s=String(v||'').trim().replace(/[\u0000-\u001f]/g,' ');return (s||fallback).slice(0,max)}
function serveAsset(name,res){
  if(!imageAssets.has(name)){res.writeHead(404);return res.end('Not Found')}
  try{const bytes=isSea?Buffer.from(seaApi.getAsset(name)):fs.readFileSync(path.join(__dirname,'assets',name));res.writeHead(200,{'Content-Type':'image/jpeg','Content-Length':bytes.length,'Cache-Control':'public, max-age=31536000, immutable'});res.end(bytes)}
  catch{res.writeHead(404);res.end('Not Found')}
}

const server = http.createServer(async (req,res)=>{
  const url = new URL(req.url, 'http://127.0.0.1');
  if (req.method==='GET' && url.pathname==='/') { res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}); return res.end(HTML); }
  if (req.method==='GET' && url.pathname==='/api/status') {
    if(hosted){const host=req.headers['x-forwarded-host']||req.headers.host;const proto=(req.headers['x-forwarded-proto']||'https').split(',')[0];return json(res,200,{publicUrl:`${proto}://${host}`,tunnelState:'ready'});}
    return json(res,200,{publicUrl,tunnelState});
  }
  if (req.method==='GET' && url.pathname.startsWith('/assets/')) return serveAsset(decodeURIComponent(url.pathname.slice(8)),res);
  if (req.method==='GET' && url.pathname==='/api/dishes') return json(res,200,getAllDishes());
  if (req.method==='POST' && url.pathname==='/api/dishes') {
    try {
      const x=await body(req),name=clean(x.name,24),desc=clean(x.desc,100),category=clean(x.category,12);
      if(!name||!desc||!category)return json(res,400,{error:'请填写菜名、分类和描述'});
      const image=String(x.image||'');if(image&&(!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image)||image.length>3000000))return json(res,400,{error:'图片格式不支持或文件过大'});
      const data=readData(),dish={id:'custom-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7),name,en:clean(x.en,32,'SIGNATURE DISH').toUpperCase(),desc,category,time:clean(x.time,12,'约 30 min'),kcal:clean(x.kcal,12,'热量随心'),emoji:'🍽️',image,tag:clean(x.tag,12,'私房推荐'),custom:true,createdAt:new Date().toISOString()};
      data.dishes.push(dish);saveData(data);return json(res,201,dish);
    } catch(e) { return json(res,400,{error:e.message==='too large'?'图片太大，请换一张':'保存失败'}); }
  }
  if (req.method==='DELETE' && url.pathname==='/api/dishes') {
    try {const x=await body(req),id=String(x.id||''),data=readData();if(!data.dishes.some(d=>d.id===id))return json(res,404,{error:'not found'});data.dishes=data.dishes.filter(d=>d.id!==id);data.orders=data.orders.filter(o=>o.dishId!==id);saveData(data);return json(res,200,{ok:true});}
    catch{return json(res,400,{error:'bad request'});}
  }
  if (req.method==='GET' && url.pathname==='/api/orders') return json(res,200,readData().orders);
  if ((req.method==='POST'||req.method==='DELETE') && url.pathname==='/api/orders') {
    try {
      const x=await body(req); const user=String(x.user||'').trim().slice(0,12), date=String(x.date||''), dishId=String(x.dishId||'');
      const data=readData();if(!user||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!getAllDishes(data).some(d=>d.id===dishId)) return json(res,400,{error:'invalid'});
      const same=o=>o.user===user&&o.date===date&&o.dishId===dishId;
      if(req.method==='DELETE') data.orders=data.orders.filter(o=>!same(o)); else if(!data.orders.some(same)) data.orders.push({user,date,dishId,createdAt:new Date().toISOString()});
      saveData(data); return json(res,200,{ok:true});
    } catch { return json(res,400,{error:'bad request'}); }
  }
  res.writeHead(404);res.end('Not Found');
});

function openBrowser(url) {
  setTimeout(()=>{
    const p=process.platform;
    if(p==='win32') spawn('cmd',['/c','start','',url],{detached:true,stdio:'ignore'}).unref();
    else if(p==='darwin') spawn('open',[url],{detached:true,stdio:'ignore'}).unref();
    else spawn('xdg-open',[url],{detached:true,stdio:'ignore'}).unref();
  },500);
}
let tunnelProcess=null;
function startTunnel(port){
  if(hosted){tunnelState='ready';return;}
  const exe=process.env.MORI_CLOUDFLARED||(isSea?path.join(path.dirname(process.execPath),'cloudflared.exe'):path.join(__dirname,process.platform==='win32'?'cloudflared.exe':'cloudflared'));
  if(!fs.existsSync(exe)&&isSea){try{console.log('  首次运行：正在准备公网分享组件…');fs.writeFileSync(exe,Buffer.from(seaApi.getAsset('cloudflared.exe')))}catch(e){tunnelState='error';console.log('  无法释放公网分享组件：'+e.message);return;}}
  if(!fs.existsSync(exe)){tunnelState='missing';console.log('  公网分享组件未找到：'+exe);return;}
  tunnelState='starting';
  try{
    tunnelProcess=spawn(exe,['tunnel','--url',`http://127.0.0.1:${port}`,'--no-autoupdate','--protocol','http2'],{stdio:['ignore','pipe','pipe'],windowsHide:true});
    const inspect=chunk=>{const text=String(chunk),match=text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);if(match&&!publicUrl){publicUrl=match[0];tunnelState='ready';console.log('\n  ✓ 公网分享已开启：'+publicUrl);console.log('  把上面的网址发给任何人即可访问。\n');}};
    tunnelProcess.stdout.on('data',inspect);tunnelProcess.stderr.on('data',inspect);
    tunnelProcess.on('error',e=>{tunnelState='error';console.log('  公网分享启动失败：'+e.message)});
    tunnelProcess.on('exit',code=>{if(!publicUrl){tunnelState='error';console.log('  公网分享组件已退出，代码：'+code)}});
  }catch(e){tunnelState='error';console.log('  公网分享启动失败：'+e.message)}
}
process.on('exit',()=>{try{tunnelProcess?.kill()}catch{}});
function listen(port){
  server.once('error',e=>{ if(e.code==='EADDRINUSE'&&port<8810) listen(port+1); else { console.error('启动失败：',e.message); process.stdin.resume(); } });
  server.listen(port,'0.0.0.0',()=>{
    const url=`http://127.0.0.1:${port}`;
    console.log('\n  MORI TABLE · 公网分享食帖');
    console.log('  本机管理页：'+url);
    console.log('  正在生成公网分享网址，请稍候…');
    console.log('  数据文件：'+dataFile);
    console.log('  关闭此窗口即可停止应用。\n');
    startTunnel(port);
    openBrowser(url);
  });
}
listen(Number(process.env.PORT||process.env.MORI_PORT)||8787);
