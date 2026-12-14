const STORE_KEY = 'tarotPrototypeStateV3';
try { localStorage.removeItem('tarotPrototypeStateV2'); localStorage.removeItem('tarotPrototypeState'); } catch (e) {}
const SYSTEM_PROMPT = '你是塔罗学习陪练。只使用通用塔罗象征知识与用户提供的牌卡关键词，不引用任何具体图书的原文或案例。回答用简体中文，简洁、具体、鼓励用户自行思考，不把塔罗当作确定性预言。';

const FREE_PRESETS = {
  groq:{ base:'https://api.groq.com/openai/v1', model:'qwen/qwen3.8-27b' },
  openrouter:{ base:'https://openrouter.ai/api/v1', model:'meta/llama-3.3-70b-instruct:free' },
  gemini:{ base:'', model:'gemini-2.5-flash' },
  custom:{ base:'', model:'' }
};

function loadState() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY)) || {};
    return Object.assign({ learned:[], elements:[], spreads:[], challenges:[], history:[], answered:[], practice:{}, daily:{}, settings:{ provider:'groq', baseUrl:FREE_PRESETS.groq.base, apiKey:'', model:FREE_PRESETS.groq.model, temperature:0.7, maxTokens:600, practice:{}, modules:{month:true,week:true,progress:true} } }, s);
  } catch (e) {
    return { learned:[], elements:[], spreads:[], challenges:[], history:[], answered:[], daily:{}, settings:{ provider:'groq', baseUrl:FREE_PRESETS.groq.base, apiKey:'', model:FREE_PRESETS.groq.model, temperature:0.7, maxTokens:600, practice:{}, modules:{} } };
  }
}
function saveState(s) { localStorage.setItem(STORE_KEY, JSON.stringify(s)); }
function inList(list, id) { return list.indexOf(id) >= 0; }
function mark(listName, id) {
  const s = loadState();
  if (!inList(s[listName], id)) s[listName].push(id);
  saveState(s);
}
function randomItem(a) { return a[Math.floor(Math.random()*a.length)]; }

async function askModel(messages, onDelta) {
  const s = loadState();
  if (!s.settings.apiKey) throw new Error('请先在“设置”里填写自己的免费 API Key');
  return askCustom(messages, s.settings, onDelta);
}

async function askCustom(messages, cfg, onDelta) {
  let url, body, headers = { 'Content-Type':'application/json' };
  const base = (cfg.baseUrl || '').replace(/\/$/, '');
  if (cfg.provider === 'gemini') {
    url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(cfg.model || 'gemini-2.5-flash') + ':streamGenerateContent?alt=sse&key=' + encodeURIComponent(cfg.apiKey);
    body = { contents: messages.map(m => ({ role:m.role === 'system' ? 'user' : m.role, parts:[{ text:(m.role === 'system' ? SYSTEM_PROMPT + '\n' : '') + m.content }] })) };
  } else {
    url = base + '/chat/completions';
    headers.Authorization = 'Bearer ' + cfg.apiKey;
    body = { model:cfg.model || 'default', messages:[{ role:'system', content:SYSTEM_PROMPT }].concat(messages), stream:true, temperature:cfg.temperature || 0.7, max_tokens:cfg.maxTokens || 600 };
  }
  const res = await fetch(url, { method:'POST', headers, body:JSON.stringify(body) });
  if (!res.ok) throw new Error('自定义模型调用失败：' + res.status);
  const reader = res.body.getReader(); const decoder = new TextDecoder(); let text = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const lines = decoder.decode(value).split('\n');
    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      const raw = line.slice(5).trim(); if (raw === '[DONE]') continue;
      try {
        const j = JSON.parse(raw);
        const d = j.choices && j.choices[0] && (j.choices[0].delta || j.choices[0].message);
        const piece = cfg.provider === 'gemini'
          ? (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts && j.candidates[0].content.parts[0] && j.candidates[0].content.parts[0].text)
          : (d && d.content);
        if (piece) { text += piece; if (onDelta) onDelta(piece); }
      } catch (e) {}
    }
  }
  return text;
}

function openSettings() {
  const cfg = loadState().settings;
  const panel = document.getElementById('panel'); const backdrop = document.getElementById('panelBackdrop');
  if (!panel || !backdrop) return;
  const pr=(cfg.practice)||{};
  const choiceOpts=[5,10,20].map(n=>'<option value="'+n+'"'+(Number(pr.choiceCount)===n?' selected':'')+'>'+n+' 题</option>').join('')+'<option value="custom"'+(pr.choiceCount&&!([5,10,20].indexOf(Number(pr.choiceCount))>=0)?' selected':'')+'>自定义</option>';
  const essayOpts=[1,2,3].map(n=>'<option value="'+n+'"'+(Number(pr.essayCount)===n?' selected':'')+'>'+n+' 题</option>').join('')+'<option value="custom"'+(pr.essayCount&&!([1,2,3].indexOf(Number(pr.essayCount))>=0)?' selected':'')+'>自定义</option>';
  const choiceCustom=(pr.choiceCount&&!([5,10,20].indexOf(Number(pr.choiceCount))>=0))?pr.choiceCount:(pr.choiceCustom||'');
  const essayCustom=(pr.essayCount&&!([1,2,3].indexOf(Number(pr.essayCount))>=0))?pr.essayCount:(pr.essayCustom||'');
  const opts = [['groq','Groq（免费额度）'],['openrouter','OpenRouter（免费额度）'],['gemini','Gemini（免费额度）'],['deepseek','DeepSeek（按量付费）'],['custom','自定义 OpenAI 兼容']];
  const presets = { groq:{base:'https://api.groq.com/openai/v1',model:'qwen/qwen3.8-27b'}, openrouter:{base:'https://openrouter.ai/api/v1',model:'meta/llama-3.3-70b-instruct:free'}, gemini:{base:'',model:'gemini-2.5-flash'}, deepseek:{base:'https://api.deepseek.com',model:'deepseek-flash'}, custom:{base:'',model:''} };
  panel.innerHTML = '<div class="panel-head"><h2>设置</h2><button class="close-btn" id="closePanel">×</button></div>' +
    '<div class="block"><h3>每次练习的题数</h3>' +
    '<label>选择题类（简单题、中等题·选择）</label><select id="cfgChoiceCount">'+choiceOpts+'</select>' +
    '<input id="cfgChoiceCustom" type="number" min="1" max="200" value="'+choiceCustom+'" placeholder="自定义题数" style="margin-top:6px">' +
    '<label>简答/困难类（中等题·简答、困难题）</label><select id="cfgEssayCount">'+essayOpts+'</select>' +
    '<input id="cfgEssayCustom" type="number" min="1" max="50" value="'+essayCustom+'" placeholder="自定义题数" style="margin-top:6px">' +
    '<p class="quote" style="margin-top:8px">选“自定义”时，以输入框里的数字为准。</p></div>' +
    '<div class="block"><h3>AI 解读说明</h3><p class="quote">本站不提供统一的云模型，请在下方填写你自己的免费 API Key。未配置或调用失败时，练习会自动用本地模板兜底，不影响基本学习。</p><a class="btn ghost" href="guide.html" target="_blank" style="margin-top:8px">查看配置教程</a></div>' +
    '<div class="block"><h3>自定义 API</h3><label>服务商</label><select id="cfgProvider">' + opts.map(o=>'<option value="'+o[0]+'"'+(cfg.provider===o[0]?' selected':'')+'>'+o[1]+'</option>').join('') + '</select>' +
    '<label>Base URL</label><input id="cfgBase" value="'+(cfg.baseUrl||'')+'" placeholder="https://api.groq.com/openai/v1">' +
    '<label>API Key</label><input id="cfgKey" type="password" value="'+(cfg.apiKey||'')+'" placeholder="只保存在本机浏览器">' +
    '<label>模型名</label><input id="cfgModel" value="'+(cfg.model||'')+'" placeholder="qwen/qwen3.8-27b">' +
    '<p class="quote" style="margin-top:10px">注意：自定义 key 保存在当前浏览器，仅适合原型；公开售卖前需改为后端代理。</p>' +
    '<button class="btn" id="saveCfg" style="margin-top:14px">保存设置</button></div>';
  backdrop.classList.add('open'); panel.classList.add('open');
  panel.querySelector('#closePanel').onclick = closePanel;
  panel.querySelector('#cfgChoiceCustom').style.display=panel.querySelector('#cfgChoiceCount').value==='custom'?'block':'none';
  panel.querySelector('#cfgEssayCustom').style.display=panel.querySelector('#cfgEssayCount').value==='custom'?'block':'none';
  panel.querySelector('#cfgProvider').onchange = function () {
    const p = this.value, pre = presets[p];
    if (pre) {
      panel.querySelector('#cfgBase').value = pre.base;
      panel.querySelector('#cfgModel').value = presets[p].model;
    }
  };
  panel.querySelector('#cfgChoiceCount').onchange=function(){
    const inp=panel.querySelector('#cfgChoiceCustom');
    inp.style.display=this.value==='custom'?'block':'none';
  };
  panel.querySelector('#cfgEssayCount').onchange=function(){
    const inp=panel.querySelector('#cfgEssayCustom');
    inp.style.display=this.value==='custom'?'block':'none';
  };
  panel.querySelector('#saveCfg').onclick = function () {
    const s = loadState(); const p = panel.querySelector('#cfgProvider').value;
    const ccSel=panel.querySelector('#cfgChoiceCount').value, ecSel=panel.querySelector('#cfgEssayCount').value;
    const ccCustom=Number(panel.querySelector('#cfgChoiceCustom').value)||5;
    const ecCustom=Number(panel.querySelector('#cfgEssayCustom').value)||1;
    const choiceCount=ccSel==='custom'?ccCustom:Number(ccSel);
    const essayCount=ecSel==='custom'?ecCustom:Number(ecSel);
    s.settings = { provider:p, baseUrl:panel.querySelector('#cfgBase').value, apiKey:panel.querySelector('#cfgKey').value, model:panel.querySelector('#cfgModel').value, temperature:0.7, maxTokens:600,
      practice:{ choiceCount:choiceCount, choiceCustom:ccCustom, essayCount:essayCount, essayCustom:ecCustom } };
    saveState(s); closePanel(); alert('设置已保存');
  };
}
function closePanel() {
  const b=document.getElementById('panelBackdrop'), p=document.getElementById('panel');
  if (b) b.classList.remove('open'); if (p) p.classList.remove('open');
}

function roman(n) {
  const map=['0','I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV','XV','XVI','XVII','XVIII','XIX','XX','XXI'];
  return map[n] || String(n);
}
function fallbackArt(card) {
  const label = card.isMajor ? roman(card.num) : (card.num || '');
  const name = String(card.name || '').slice(0, 4);
  return '<svg viewBox="0 0 100 140" fill="none" stroke="currentColor" stroke-width="1.1" class="fallback-art"><circle cx="50" cy="62" r="30"/><circle cx="50" cy="62" r="20"/><text x="50" y="68" text-anchor="middle" font-family="Georgia, serif" font-size="20" fill="currentColor" stroke="none">'+label+'</text><text x="50" y="128" text-anchor="middle" font-family="sans-serif" font-size="12" fill="currentColor" stroke="none">'+name+'</text></svg>';
}
function showFallback(img, id) {
  const card = ALL_CARDS.find(c => c.id === id);
  if (card) img.parentNode.innerHTML = fallbackArt(card);
}
function cardImage(card) {
  const url = (typeof CARD_IMAGES !== 'undefined') && CARD_IMAGES[card.id];
  if (url) return '<img class="rws-img" src="'+url+'" alt="'+card.name+'" onerror="showFallback(this,\''+card.id+'\')">';
  return fallbackArt(card);
}
function cardFaceHTML(card, extraClass) {
  const sub = card.isMajor ? '大阿卡纳 '+roman(card.num) : (card.suit || '');
  return '<div class="card-face '+(extraClass||'')+'"><div class="card-num">'+sub+'</div><div class="card-art">'+cardImage(card)+'</div><div class="card-name">'+card.name+'</div><div class="card-sub">'+(card.en||card.element||'')+'</div></div>';
}
function setProgress(id, done, total) {
  const f=document.getElementById(id+'Fill'), l=document.getElementById(id+'Label');
  if (f) f.style.width=(total?Math.round(done/total*100):0)+'%';
  if (l) l.textContent=done+' / '+total;
}
function renderProgress() {
  const s=loadState();
  setProgress('major', s.learned.filter(id=>id.indexOf('major-')===0).length, 22);
  setProgress('minor', s.learned.filter(id=>id.indexOf('major-')!==0).length, 56);
  setProgress('element', s.elements.length, ELEMENTS.length);
  const spreadTotal=(typeof BANK!=='undefined' && BANK.spreads)?BANK.spreads.length:SPREAD_DEFS.length;
  setProgress('spread', s.spreads.length, spreadTotal);
  const answered=(s.answered||[]).length;
  const quizTotal=(typeof BANK!=='undefined'&&BANK)?(BANK.easy.length+BANK.medium.length+BANK.hard.length):(CHALLENGES.easy.length+CHALLENGES.medium.length+CHALLENGES.hard.length);
  setProgress('challenge', answered, quizTotal);
}

function todayKey(d) {
  const dt=d||new Date();
  return dt.getFullYear()+'-'+String(dt.getMonth()+1).padStart(2,'0')+'-'+String(dt.getDate()).padStart(2,'0');
}
function logStudy(field, amount) {
  const s=loadState();
  if (!s.daily) s.daily={};
  const k=todayKey();
  if (!s.daily[k]) s.daily[k]={learned:0,quiz:0,draw:0};
  s.daily[k][field]=(s.daily[k][field]||0)+(amount||1);
  saveState(s);
}
function renderStudyLog() {
  const box=document.getElementById('studyLog'); if(!box) return;
  const s=loadState(), daily=s.daily||{};
  const days=[];
  for(let i=6;i>=0;i--){ const d=new Date(); d.setDate(d.getDate()-i); days.push(d); }
  let streak=0;
  for(let i=0;;i++){
    const d=new Date(); d.setDate(d.getDate()-i);
    if(daily[todayKey(d)]) streak++; else break;
    if(i>3650) break;
  }
  const sl=document.getElementById('streakLabel'); if(sl) sl.textContent='连续 '+streak+' 天';
  box.innerHTML=days.map(d=>{
    const k=todayKey(d), rec=daily[k];
    const wd=['日','一','二','三','四','五','六'][d.getDay()];
    const label=(d.getMonth()+1)+'/'+d.getDate()+' 周'+wd;
    const isToday=k===todayKey();
    let detail='未学习';
    if(rec){ const parts=[]; if(rec.learned)parts.push('学牌'+rec.learned); if(rec.quiz)parts.push('答题'+rec.quiz); if(rec.draw)parts.push('抽牌'+rec.draw); detail=parts.join(' · ')||'有记录'; }
    return '<div class="study-log-day'+(isToday?' today':'')+(rec?' active':'')+'"><div class="sld-date">'+label+'</div><div class="sld-detail">'+detail+'</div></div>';
  }).join('');
}
function initHome() {
  document.getElementById('startBtn').onclick=function(){ location.href='cards.html'; };
}

function dayAmount(rec) { return rec ? (rec.learned||0)+(rec.quiz||0)+(rec.draw||0) : 0; }
let heatMonth=new Date(), heatWeek=new Date();
function initProgress() {
  const s=loadState(), mods=(s.settings&&s.settings.modules)||{month:true,week:true,progress:true,daily:true};
  const keyMap={month:'moduleMonth',week:'moduleWeek',progress:'moduleProgress',daily:'moduleDaily'};
  const order=Array.isArray(mods.order)?mods.order:['month','week','progress','daily'];
  const main=document.querySelector('.wrap');
  const notice=main?main.querySelector('.notice'):null;
  if(main){
    order.forEach(k=>{ const el=document.getElementById(keyMap[k]); if(el) main.insertBefore(el,notice); });
  }
  const mm=document.getElementById('moduleMonth'), mw=document.getElementById('moduleWeek'), mp=document.getElementById('moduleProgress'), md=document.getElementById('moduleDaily');
  if(mm) mm.style.display=mods.month!==false?'':'none';
  if(mw) mw.style.display=mods.week!==false?'':'none';
  if(mp) mp.style.display=mods.progress!==false?'':'none';
  if(md) md.style.display=mods.daily!==false?'':'none';
  renderProgress();
  renderHeatmap();
  renderWeekChart();
  renderStudyLog();
  const pv=document.getElementById('monthPrev'), nv=document.getElementById('monthNext');
  if(pv) pv.onclick=function(){ heatMonth.setMonth(heatMonth.getMonth()-1); renderHeatmap(); };
  if(nv) nv.onclick=function(){ heatMonth.setMonth(heatMonth.getMonth()+1); renderHeatmap(); };
  const wv=document.getElementById('weekPrev'), wn=document.getElementById('weekNext');
  if(wv) wv.onclick=function(){ heatWeek.setDate(heatWeek.getDate()-7); renderWeekChart(); };
  if(wn) wn.onclick=function(){ heatWeek.setDate(heatWeek.getDate()+7); renderWeekChart(); };
}
function renderHeatmap() {
  const box=document.getElementById('monthHeatmap'); if(!box) return;
  const s=loadState(), daily=s.daily||{};
  const y=heatMonth.getFullYear(), m=heatMonth.getMonth();
  const label=document.getElementById('monthLabel'); if(label) label.textContent=y+' 年 '+(m+1)+' 月';
  const first=new Date(y,m,1), days=new Date(y,m+1,0).getDate();
  const startDow=(first.getDay()+6)%7;
  let html='<div class="heat-head">'+['一','二','三','四','五','六','日'].map(w=>'<span>'+w+'</span>').join('')+'</div><div class="heat-grid">';
  for(let i=0;i<startDow;i++) html+='<div class="heat-cell blank"></div>';
  for(let d=1;d<=days;d++){
    const dt=new Date(y,m,d), k=todayKey(dt), amt=dayAmount(daily[k]);
    const lvl=amt===0?0:(amt<=2?1:(amt<=5?2:(amt<=9?3:4)));
    html+='<div class="heat-cell h'+lvl+'" title="'+k+' · '+amt+' 次">'+d+'</div>';
  }
  html+='</div>';
  box.innerHTML=html;
}
function renderWeekChart() {
  const box=document.getElementById('weekChart'); if(!box) return;
  const s=loadState(), daily=s.daily||{};
  const monday=new Date(heatWeek); monday.setDate(monday.getDate()-((monday.getDay()+6)%7));
  const sunday=new Date(monday); sunday.setDate(sunday.getDate()+6);
  const label=document.getElementById('weekLabel');
  if(label) label.textContent=(monday.getMonth()+1)+'/'+monday.getDate()+' – '+(sunday.getMonth()+1)+'/'+sunday.getDate();
  const vals=[];
  for(let i=0;i<7;i++){ const d=new Date(monday); d.setDate(d.getDate()+i); vals.push(dayAmount(daily[todayKey(d)])); }
  const max=Math.max.apply(null,vals.concat([1]));
  box.innerHTML='<div class="week-bars">'+vals.map((v,i)=>{
    const h=Math.max(4,Math.round(v/max*120));
    return '<div class="week-col"><div class="week-bar-track"><div class="week-bar" style="height:'+h+'px"></div></div><div class="week-day">'+['一','二','三','四','五','六','日'][i]+'</div><div class="week-val">'+v+'</div></div>';
  }).join('')+'</div>';
}

const SETTINGS_PRESETS={groq:{base:'https://api.groq.com/openai/v1',model:'qwen/qwen3.8-27b'},openrouter:{base:'https://openrouter.ai/api/v1',model:'meta/llama-3.3-70b-instruct:free'},gemini:{base:'',model:'gemini-2.5-flash'},deepseek:{base:'https://api.deepseek.com',model:'deepseek-flash'},custom:{base:'',model:''}};
function initSettings() {
  const s=loadState(), cfg=s.settings||{}, pr=cfg.practice||{}, mods=cfg.modules||{};
  const $=id=>document.getElementById(id);
  $('choiceCount').value=pr.choiceCount&&![5,10,20].includes(Number(pr.choiceCount))?'custom':String(pr.choiceCount||5);
  $('choiceCustom').value=pr.choiceCustom||''; $('choiceCustom').style.display=$('choiceCount').value==='custom'?'block':'none';
  $('essayCount').value=pr.essayCount&&![1,2,3].includes(Number(pr.essayCount))?'custom':String(pr.essayCount||1);
  $('essayCustom').value=pr.essayCustom||''; $('essayCustom').style.display=$('essayCount').value==='custom'?'block':'none';
  $('modMonth').checked=mods.month!==false; $('modWeek').checked=mods.week!==false; $('modProgress').checked=mods.progress!==false; $('modDaily').checked=mods.daily!==false;
  const orderList=$('moduleOrderList');
  if(orderList && Array.isArray(mods.order)){
    mods.order.forEach(key=>{ const row=orderList.querySelector('[data-mod="'+key+'"]'); if(row) orderList.appendChild(row); });
  }
  if(orderList){
    orderList.querySelectorAll('.mod-move').forEach(btn=>btn.onclick=function(){
      const row=this.closest('.module-order-row'), dir=this.getAttribute('data-dir');
      if(dir==='up' && row.previousElementSibling) orderList.insertBefore(row,row.previousElementSibling);
      else if(dir==='down' && row.nextElementSibling) orderList.insertBefore(row.nextElementSibling,row);
    });
  }
  $('provider').value=cfg.provider||'groq'; $('baseUrl').value=cfg.baseUrl||''; $('apiKey').value=cfg.apiKey||''; $('model').value=cfg.model||'';
  const stat=$('answeredStat'); if(stat) stat.textContent='当前已答 '+((s.answered||[]).length)+' 题';
  $('choiceCount').onchange=function(){ $('choiceCustom').style.display=this.value==='custom'?'block':'none'; };
  $('essayCount').onchange=function(){ $('essayCustom').style.display=this.value==='custom'?'block':'none'; };
  $('provider').onchange=function(){ const p=SETTINGS_PRESETS[this.value]; if(p){ $('baseUrl').value=p.base; $('model').value=p.model; } };
  $('resetAnswered').onclick=function(){
    if(!confirm('确定清空所有答题记录？清空后可以重新练习全部题目。')) return;
    const st=loadState(); st.answered=[]; saveState(st);
    $('answeredStat').textContent='当前已答 0 题';
  };
  $('saveSettings').onclick=function(){
    const st=loadState();
    const cc=$('choiceCount').value==='custom'?(Number($('choiceCustom').value)||5):Number($('choiceCount').value);
    const ec=$('essayCount').value==='custom'?(Number($('essayCustom').value)||1):Number($('essayCount').value);
    st.settings.provider=$('provider').value; st.settings.baseUrl=$('baseUrl').value;
    st.settings.apiKey=$('apiKey').value; st.settings.model=$('model').value;
    st.settings.practice={choiceCount:cc,choiceCustom:Number($('choiceCustom').value)||5,essayCount:ec,essayCustom:Number($('essayCustom').value)||1};
    const order=$('moduleOrderList')?Array.prototype.map.call($('moduleOrderList').querySelectorAll('.module-order-row'),r=>r.getAttribute('data-mod')):['month','week','progress','daily'];
    st.settings.modules={month:$('modMonth').checked,week:$('modWeek').checked,progress:$('modProgress').checked,daily:$('modDaily').checked,order:order};
    saveState(st);
    $('saveMsg').className='quiz-feedback ok'; $('saveMsg').textContent='设置已保存。';
  };
}

let activeFilter='intro';
function renderCardsPage() {
  const grid=document.getElementById('cardGrid'), s=loadState();
  if (activeFilter==='intro') {
    if (!grid) return;
    const hb=(typeof HANDBOOK!=='undefined')?HANDBOOK:null;
    if (!hb || !hb.intro) { grid.innerHTML='<div class="empty">绪论内容未加载。</div>'; return; }
    let html='<div class="intro-panel"><div class="intro-head"><div class="eyebrow">序 · 第一部分</div><h2>绪论与使用方法</h2><p>在开始辨认 78 张牌之前，先理解这套系统如何运转，以及怎样用它学习。</p></div>';
    hb.intro.forEach((sec,i)=>{
      html+='<div class="intro-section"><h3><span class="intro-no">'+(i+1)+'</span>'+sec.title+'</h3>'+sec.paras.map(p=>'<p>'+p+'</p>').join('')+'</div>';
    });
    html+='</div>';
    grid.innerHTML=html;
    return;
  }
  if (activeFilter==='elements') {
    grid.innerHTML=ELEMENTS.map(e=>{
      const hbEl=(typeof HANDBOOK!=='undefined' && HANDBOOK.elements)?HANDBOOK.elements.find(x=>x.id===e.id):null;
      const domain=hbEl?hbEl.domain:'';
      const nature=hbEl?hbEl.nature:'';
      return '<button class="wide-card" data-id="'+e.id+'"><h3>'+e.name+'</h3>'+(domain?'<p class="elem-domain">'+domain+'</p>':'')+'<p>'+(nature||e.read)+'</p><span>'+(inList(s.elements,e.id)?'已学习':'点击学习')+'</span></button>';
    }).join('');
  } else if (activeFilter==='spreads') {
    const list=(typeof BANK!=='undefined' && BANK.spreads)?BANK.spreads:SPREAD_DEFS;
    grid.innerHTML=list.map(p=>'<button class="wide-card" data-id="'+p.id+'"><h3>'+p.name+'</h3><p>'+p.subtitle+'</p><span>'+(inList(s.spreads,p.id)?'已学习':'点击学习')+'</span></button>').join('');
  } else {
    let cards;
    if (activeFilter==='major') cards=MAJOR.map(c=>Object.assign({},c,{isMajor:true}));
    else { const suit=SUITS.find(x=>x.id===activeFilter); cards=suit.cards.map(c=>Object.assign({},c,{suit:suit.name,element:suit.element,isMajor:false})); }
    grid.innerHTML=cards.map(c=>'<button class="card-item" data-id="'+c.id+'">'+cardFaceHTML(c)+'<div class="card-sub">'+(inList(s.learned,c.id)?'已学习':'点击学习')+'</div></button>').join('');
  }
  grid.querySelectorAll('[data-id]').forEach(btn=>btn.onclick=function(){ openDetail(btn.getAttribute('data-id')); });
}

function spreadDiagram(sp) {
  const cols=sp.cols||3, rows=Math.max.apply(null,sp.positions.map(p=>p.r))+1;
  const cellW=78, cellH=112, gapX=14, gapY=18, pad=18;
  const W=pad*2+cols*cellW+(cols-1)*gapX;
  const H=pad*2+rows*cellH+(rows-1)*gapY+22;
  let s='<svg class="spread-diagram" viewBox="0 0 '+W+' '+H+'" width="100%" role="img" aria-label="'+sp.name+'位置图">';
  sp.positions.forEach(p=>{
    const x=pad+p.c*(cellW+gapX), y=pad+p.r*(cellH+gapY);
    s+='<g><rect x="'+x+'" y="'+y+'" width="'+cellW+'" height="'+cellH+'" rx="7" fill="none" stroke="var(--accent)" stroke-width="1.5" stroke-dasharray="6 5"/>';
    s+='<text x="'+(x+cellW/2)+'" y="'+(y+cellH/2)+'" text-anchor="middle" dominant-baseline="central" fill="var(--ink)" font-size="13">'+p.name+'</text></g>';
  });
  s+='</svg>';
  return s;
}

function openDetail(id) {
  let card=ALL_CARDS.find(c=>c.id===id), element=ELEMENTS.find(e=>e.id===id), spread=SPREAD_DEFS.find(p=>p.id===id);
  const bankSpread=(typeof BANK!=='undefined' && BANK.spreads)?BANK.spreads.find(p=>p.id===id):null;
  if (!card && !element && !spread && !bankSpread) return;
  const s=loadState(); const name=card?card.name:(element?element.name:(bankSpread?bankSpread.name:spread.name));
  let html='<div class="panel-head"><h2>'+name+'</h2><button class="close-btn" id="closePanel">×</button></div>';
  if (card) {
    const hb=(typeof HANDBOOK!=='undefined' && HANDBOOK.cards && HANDBOOK.cards[card.id])?HANDBOOK.cards[card.id]:null;
    html+='<div class="panel-art">'+cardImage(card)+'</div>';
    if (hb) {
      html+='<div class="block"><h3>牌位信息</h3><p class="quote">'+hb.position+'</p></div>';
      html+='<div class="block"><h3>核心关键词</h3><div class="chips">'+hb.keywords.map(k=>'<span class="chip">'+k+'</span>').join('')+'</div></div>';
      html+='<div class="block"><h3>画面意象</h3><p>'+hb.image+'</p></div>';
      html+='<div class="block"><h3>核心含义</h3><p>'+hb.core+'</p></div>';
      html+='<div class="block"><h3>正位解读</h3><p>'+hb.upText+'</p></div>';
      html+='<div class="block"><h3>逆位解读</h3><p>'+hb.revText+'</p></div>';
      html+='<div class="block"><h3>感情与事业提示</h3><p>'+hb.advice+'</p></div>';
    } else {
      html+='<div class="block"><h3>牌面观察</h3><p class="quote">'+(MAJOR_IMAGE_HINTS[card.id]||card.imageHint||'观察画面的中心、人物姿态与背景，把第一眼注意到的元素写下来。')+'</p></div>';
      html+='<div class="block"><h3>正位关键词</h3><div class="chips">'+card.up.map(k=>'<span class="chip">'+k+'</span>').join('')+'</div></div>';
      html+='<div class="block"><h3>逆位关键词</h3><div class="chips">'+card.rev.map(k=>'<span class="chip rev">'+k+'</span>').join('')+'</div></div>';
      html+='<div class="block"><h3>单张精讲</h3><p>牌面：先描述你看到的画面元素，不急着解释。</p><p>正位：'+card.up.join('、')+'。'+card.scene+'</p><p>逆位：'+card.rev.join('、')+'。留意能量是否被卡住、过度或转向。</p><p>不同问题：感情看关系与感受；事业看行动与资源；自我成长看内心状态。</p><p>练习提示：把这张牌放进一个你自己的问题里，写三句话。</p></div>';
    }
    if (card.quiz) html+='<div class="quiz"><h3>小测验</h3><p style="font-size:13px">'+card.quiz.q+'</p>'+card.quiz.options.map((o,i)=>'<button data-answer="'+i+'">'+(i+1)+'. '+o+'</button>').join('')+'<div class="quiz-feedback" id="quizFeedback"></div></div>';
    html+='<button class="btn" id="markBtn"'+(inList(s.learned,card.id)?' disabled':'')+'>'+(inList(s.learned,card.id)?'已加入学习':'标记已学')+'</button>';
    html+='<button class="btn secondary" id="aiCardBtn" style="margin-top:10px">让 AI 出题</button><div id="aiCardOut" class="reading"></div>';
  } else if (element) {
    const hbEl=(typeof HANDBOOK!=='undefined' && HANDBOOK.elements && HANDBOOK.elements.find(e=>e.id===element.id));
    if (hbEl) {
      html+='<div class="block"><h3>领域</h3><p>'+hbEl.domain+'</p></div>';
      html+='<div class="block"><h3>元素本性</h3><p>'+hbEl.nature+'</p></div>';
      html+='<div class="block"><h3>身心映射</h3><p>'+hbEl.body+'</p></div>';
      html+='<div class="block"><h3>读牌要诀</h3><p>'+hbEl.tips+'</p></div>';
      html+='<div class="block"><h3>季节与方位</h3><p class="quote">'+hbEl.season+'</p></div>';
    } else {
      html+='<div class="block"><h3>元素属性</h3><p>'+element.keywords.join('、')+'</p><p>'+element.read+'</p></div><div class="block"><h3>练习</h3><p class="quote">'+element.practice+'</p></div>';
    }
    html+='<button class="btn" id="markBtn"'+(inList(s.elements,element.id)?' disabled':'')+'>'+(inList(s.elements,element.id)?'已学习':'标记已学')+'</button>';
  } else if (bankSpread) {
    html+='<div class="spread-subtitle">'+bankSpread.subtitle+'</div>';
    html+='<div class="block"><h3>牌阵图</h3>'+spreadDiagram(bankSpread)+'</div>';
    html+='<div class="block"><h3>牌阵定位</h3><p>'+bankSpread['牌阵定位']+'</p></div>';
    html+='<div class="block"><h3>适用场景</h3><p>'+bankSpread['适用场景']+'</p></div>';
    html+='<div class="block"><h3>位置含义</h3><p>'+bankSpread['位置含义']+'</p></div>';
    html+='<div class="block"><h3>解读方法</h3><p>'+bankSpread['解读方法']+'</p></div>';
    html+='<div class="block"><h3>常见误区</h3><p>'+bankSpread['常见误区']+'</p></div>';
    html+='<div class="block"><h3>一句话小结</h3><p class="quote">'+bankSpread['一句话小结']+'</p></div>';
    html+='<button class="btn" id="markBtn"'+(inList(s.spreads,bankSpread.id)?' disabled':'')+'>'+(inList(s.spreads,bankSpread.id)?'已学习':'标记已学')+'</button>';
  }
  const panel=document.getElementById('panel'), backdrop=document.getElementById('panelBackdrop');
  panel.innerHTML=html; backdrop.classList.add('open'); panel.classList.add('open');
  panel.querySelector('#closePanel').onclick=closePanel;
  panel.querySelector('#markBtn').onclick=function(){
    if (card) { mark('learned',card.id); logStudy('learned'); }
    else if (element) { mark('elements',element.id); logStudy('learned'); }
    else { mark('spreads',(bankSpread||spread).id); logStudy('learned'); }
    this.textContent='已学习'; this.disabled=true; renderCardsPage();
  };
  if (card && card.quiz) panel.querySelectorAll('.quiz button').forEach(b=>b.onclick=function(){
    const i=Number(this.getAttribute('data-answer'));
    document.getElementById('quizFeedback').textContent=i===card.quiz.answer?'答对了。':'再想想：'+card.quiz.options[card.quiz.answer];
  });
  const aiBtn=panel.querySelector('#aiCardBtn');
  if (aiBtn) aiBtn.onclick=async function(){
    const out=document.getElementById('aiCardOut'); out.innerHTML='<p>正在出题…</p>';
    try { const text=await askModel([{role:'user',content:'请用「'+card.name+'」的正位关键词'+card.up.join('、')+'和逆位关键词'+card.rev.join('、')+'，出一道适合新手的单选题，包含题干、四个选项和答案，不要引用任何图书。'}]); out.innerHTML='<p>'+escapeHtml(text)+'</p>'; }
    catch(e){ out.innerHTML='<p>'+escapeHtml(e.message)+'</p>'; }
  };
}

function initCards() {
  document.querySelectorAll('.tab').forEach(t=>t.onclick=function(){
    document.querySelectorAll('.tab').forEach(x=>x.classList.remove('active'));
    t.classList.add('active'); activeFilter=t.getAttribute('data-filter'); renderCardsPage();
  });
  renderCardsPage();
}

const PRACTICE_MODES={
  easy:{name:'简单题',kind:'choice'},
  mediumChoice:{name:'中等题 · 选择',kind:'choice'},
  mediumEssay:{name:'中等题 · 简答',kind:'essay'},
  hard:{name:'困难题',kind:'essay'}
};
let practiceMode='', practiceQs=[], practiceState={index:0,score:0};

function practiceCount(mode) {
  const s=loadState(), cfg=(s.settings&&s.settings.practice)||{};
  const kind=PRACTICE_MODES[mode].kind;
  const key=kind==='choice'?'choiceCount':'essayCount';
  let n=Number(cfg[key])||(kind==='choice'?5:1);
  return n;
}
function nameToCard(name) {
  if (!name) return null;
  let clean=String(name).replace(/（(正位|逆位)）/g,'').trim();
  clean=clean.replace(/侍卫/g,'侍从');
  let c=ALL_CARDS.find(x=>x.name===clean);
  if(!c) c=ALL_CARDS.find(x=>clean.indexOf(x.name)===0);
  return c||null;
}
function extractCards(text) {
  const out=[]; if(!text) return out;
  const re=/『([^』]+)』/g; let m;
  while((m=re.exec(text))){ const c=nameToCard(m[1]); if(c && out.indexOf(c.id)<0) out.push(c.id); }
  return out;
}
function cardImgs(ids, small) {
  ids=ids||[];
  if(!ids.length) return '';
  return '<div class="challenge-cards">'+ids.map(id=>{const c=ALL_CARDS.find(x=>x.id===id);return c?cardFaceHTML(c, small?'small-face':''):'';}).join('')+'</div>';
}
function initChallenge() {
  document.querySelectorAll('.practice-entry').forEach(b=>b.onclick=function(){
    startPractice(this.getAttribute('data-mode'));
  });
}
function startPractice(mode) {
  practiceMode=mode;
  const bank=(typeof BANK!=='undefined')?BANK:null;
  if(!bank){ alert('题库未加载'); return; }
  let pool;
  if(mode==='easy') pool=bank.easy;
  else if(mode==='mediumChoice') pool=bank.medium.filter(q=>q.isChoice);
  else if(mode==='mediumEssay') pool=bank.medium.filter(q=>!q.isChoice);
  else pool=bank.hard;
  const n=Math.min(practiceCount(mode),pool.length);
  const shuffled=pool.slice().sort(()=>Math.random()-0.5);
  practiceQs=shuffled.slice(0,n);
  practiceState={index:0,score:0};
  document.getElementById('practiceHome').style.display='none';
  document.getElementById('practiceBox').style.display='block';
  renderPractice();
}
function exitPractice() {
  document.getElementById('practiceBox').style.display='none';
  document.getElementById('practiceHome').style.display='block';
  initChallenge();
}
function markAnswered(qid) {
  const s=loadState();
  if(!s.answered) s.answered=[];
  if(s.answered.indexOf(qid)<0) s.answered.push(qid);
  saveState(s);
}
function isAnswered(qid) {
  const s=loadState();
  return (s.answered||[]).indexOf(qid)>=0;
}
function renderPractice() {
  const box=document.getElementById('practiceBox');
  const mode=PRACTICE_MODES[practiceMode], q=practiceQs[practiceState.index];
  if(practiceState.index>=practiceQs.length){
    const isChoice=mode.kind==='choice';
    box.innerHTML='<div class="result-card"><h2>本次练习完成</h2><p>'+(isChoice?('答对 '+practiceState.score+' / '+practiceQs.length):('已完成 '+practiceQs.length+' 题，简答题请自行对照参考答案。'))+'</p>'+
      '<button class="btn" id="againBtn">再练一次</button> <button class="btn secondary" id="exitBtn">返回题型选择</button></div>';
    document.getElementById('againBtn').onclick=function(){ startPractice(practiceMode); };
    document.getElementById('exitBtn').onclick=exitPractice;
    logStudy('quiz',practiceQs.length); return;
  }
  let html='<div class="result-card"><div class="practice-topbar"><button class="btn ghost" id="exitTopBtn">← 退出练习</button>'+(mode.kind==='choice'?'<span>答对 '+practiceState.score+'</span>':'')+'</div>'+
    '<div class="result-head"><h2>'+mode.name+' · 第 '+(practiceState.index+1)+' / '+practiceQs.length+' 题'+(isAnswered(q.id)?' <span class="answered-tag">已答</span>':'')+'</h2></div>';
  html+='<div class="q-text">'+q.q+'</div>';
  if(practiceMode==='hard'){
    // 困难题：抽牌牌面 + 位置说明
    const ids=extractCards(q.cardLine);
    html+=cardImgs(ids);
    html+='<div class="block"><h3>抽牌与位置</h3><p>'+q.cardLine+'</p></div>';
  } else if(practiceMode==='easy'){
    const ids=extractCards(q.q);
    if(ids.length) html+=cardImgs(ids,true);
  } else if(practiceMode==='mediumChoice'){
    const ids=extractCards(q.q);
    if(ids.length) html+=cardImgs(ids,true);
  } else if(practiceMode==='mediumEssay'){
    const ids=extractCards(q.q);
    if(ids.length) html+=cardImgs(ids,true);
  }
  if(mode.kind==='choice'){
    const isTF=q.type==='判断';
    const opts=isTF?['正确','错误']:(q.options||[]);
    html+=opts.map((o,i)=>'<button class="quiz-option" data-i="'+i+'">'+(isTF?o:(String.fromCharCode(65+i)+'. '+o))+'</button>').join('');
    html+='<div class="quiz-feedback" id="cfb"></div>';
  } else {
    html+='<label class="essay-label">写下你的解读</label><textarea id="essayAnswer" rows="5" placeholder="逐位解读 → 组合逻辑 → 结合场景给结论"></textarea>';
    html+='<button class="btn secondary" id="showRefBtn" style="margin-top:10px">作答完成，查看参考答案</button>';
    html+='<div id="refBox" class="ref-box" style="display:none"></div>';
  }
  html+='<div id="practiceNav" style="margin-top:14px"></div></div>';
  box.innerHTML=html;
  const exitTop=document.getElementById('exitTopBtn'); if(exitTop) exitTop.onclick=exitPractice;

  if(mode.kind==='choice'){
    box.querySelectorAll('.quiz-option').forEach(b=>b.onclick=function(){
      markAnswered(q.id);
      box.querySelectorAll('.quiz-option').forEach(x=>x.classList.add('locked'));
      const i=Number(this.getAttribute('data-i'));
      const isTF=q.type==='判断';
      const chosen=isTF?(i===0?'正确':'错误'):('ABCD'[i]);
      const ok=chosen===q.answer;
      if(ok) practiceState.score++;
      const fb=document.getElementById('cfb');
      fb.className='quiz-feedback '+(ok?'ok':'no');
      fb.innerHTML=(ok?'<strong>答对了。</strong>':'<strong>答错了。</strong> 参考答案：'+q.answer)+(q.explain?'<br><span>解析：'+q.explain+'</span>':'');
      document.getElementById('practiceNav').innerHTML='<button class="btn" id="nextBtn">下一题</button>';
      document.getElementById('nextBtn').onclick=function(){ practiceState.index++; renderPractice(); };
    });
  } else {
    document.getElementById('showRefBtn').onclick=function(){
      markAnswered(q.id);
      const rb=document.getElementById('refBox'); rb.style.display='block';
      let ref='';
      if(practiceMode==='mediumEssay'){
        ref='<h4>参考答案</h4><p>'+q.answerText+'</p>'+(q.key?'<h4>作答要点</h4><p>'+q.key+'</p>':'');
      } else {
        ref='<h4>逐位解读</h4>'+q.positions.map(p=>'<p><strong>'+p.name+'：</strong>'+p.card+' — '+p.meaning+'</p>').join('')+
            '<h4>综合结论</h4><p>'+q.conclusion+'</p><h4>行动建议</h4><p>'+q.advice+'</p>';
      }
      rb.innerHTML=ref;
      document.getElementById('practiceNav').innerHTML='<button class="btn" id="nextBtn">下一题</button> <button class="btn secondary" id="exitBtn">返回</button>';
      document.getElementById('nextBtn').onclick=function(){ practiceState.index++; renderPractice(); };
      document.getElementById('exitBtn').onclick=exitPractice;
    };
  }
}

let dailyMode='self', dailyHistoryTab='self';
function dailySpreads() {
  const map={ single:{name:'单张牌 · 今日提示',positions:[{name:'提示',prompt:'今天最值得留意什么'}]} };
  if(typeof BANK!=='undefined' && BANK.spreads){
    BANK.spreads.forEach(sp=>{
      const short=String(sp.name).replace(/^[一二三四五六七八]、/,'').replace(/（[^）]*张[^）]*）/g,'').replace(/牌阵/g,'');
      map['bank-'+sp.id]={name:short+'（'+sp.positions.length+'张）',positions:sp.positions.map(p=>({name:p.name,prompt:p.name+'位代表什么'}))};
    });
  }
  return map;
}
function getDailyHist(mode) {
  const s=loadState();
  if(!s.history) s.history={self:[],practice:[]};
  if(Array.isArray(s.history)){ s.history={self:s.history,practice:[]}; saveState(s); }
  if(!s.history[mode]) s.history[mode]=[];
  return s.history[mode];
}
function initDaily() {
  const q=document.getElementById('question'); q.placeholder=randomItem(QUESTIONS);
  const sel=document.getElementById('spread');
  const defs=dailySpreads();
  sel.innerHTML=Object.keys(defs).map(k=>'<option value="'+k+'">'+defs[k].name+'</option>').join('');
  const randomBtn=document.getElementById('randomQBtn'), randomFb=document.getElementById('randomFeedback');
  randomBtn.onclick=function(){
    const picked=randomItem(QUESTIONS); q.value=picked;
    if(randomFb){ randomFb.textContent='已填入随机问题'; randomFb.classList.add('show');
      clearTimeout(randomBtn._t); randomBtn._t=setTimeout(()=>{ randomFb.classList.remove('show'); },2200); }
  };
  document.getElementById('drawBtn').onclick=drawDaily;
  document.getElementById('clearHistory').onclick=function(){
    const label=dailyHistoryTab==='self'?'自用':'练习';
    if(!confirm('确定清空'+label+'记录？')) return;
    const s=loadState(); if(!s.history||Array.isArray(s.history)) s.history={self:[],practice:[]};
    s.history[dailyHistoryTab]=[]; saveState(s); renderHistory();
  };
  function applyModeUI(){
    document.querySelectorAll('.mode-btn').forEach(x=>x.classList.toggle('active',x.getAttribute('data-mode')===dailyMode));
    const hint=document.getElementById('modeHint');
    if(hint) hint.textContent=dailyMode==='self'?'自用：进入牌墙自己选牌':'练习：随机抽牌，先写解读再对照';
    const btn=document.getElementById('drawBtn'); if(btn) btn.textContent=dailyMode==='self'?'进入选牌 →':'抽牌开始练习';
    if(randomBtn) randomBtn.style.display=dailyMode==='practice'?'':'none';
    if(randomFb && dailyMode!=='practice') randomFb.classList.remove('show');
  }
  document.querySelectorAll('.mode-btn').forEach(b=>b.onclick=function(){
    dailyMode=this.getAttribute('data-mode'); applyModeUI();
  });
  applyModeUI();
  document.querySelectorAll('.history-tab').forEach(b=>b.onclick=function(){
    dailyHistoryTab=this.getAttribute('data-mode');
    document.querySelectorAll('.history-tab').forEach(x=>x.classList.toggle('active',x===this));
    renderHistory();
  });
  renderHistory();
}
function dailyRefText(drawn) {
  let t='<div class="reading"><h3>本地参考解读</h3>';
  drawn.forEach(d=>{
    const hb=(typeof HANDBOOK!=='undefined' && HANDBOOK.cards && HANDBOOK.cards[d.card.id]);
    const kw=d.reversed?d.card.rev:d.card.up; let detail=d.card.scene;
    if(hb){ const src=d.reversed?hb.revText:hb.upText; detail=src.length>80?src.slice(0,80)+'…':src; }
    t+='<p><strong>'+d.position.name+'：</strong>'+d.card.name+'以'+(d.reversed?'逆位':'正位')+'出现，关键词是'+(hb?hb.keywords.slice(0,3).join('、'):kw.slice(0,3).join('、'))+'。关于「'+d.position.prompt+'」，'+detail+'</p>';
  });
  t+='<p><strong>整体提示：</strong>先从「'+(drawn[0].reversed?drawn[0].card.rev:drawn[0].card.up)[0]+'」入手，不必一次解决所有问题。</p></div>';
  return t;
}
function showDailyReading(drawn, question, def, mode) {
  let html='<div class="result-head"><h2>'+escapeHtml(question)+'</h2><span>'+def.name+'</span></div>';
  html+='<div class="drawn-cards">'+drawn.map(d=>'<div class="drawn-card">'+cardFaceHTML(d.card)+'<div class="orientation '+(d.reversed?'rev':'')+'">'+(d.reversed?'逆位':'正位')+'</div><div class="card-pos">'+d.position.name+'</div></div>').join('')+'</div>';
  if(mode==='practice'){
    html+='<label class="essay-label">先写下你自己的解读</label><textarea id="dailyAnswer" rows="5" placeholder="逐位 → 组合 → 结合问题给结论"></textarea>';
    html+='<button class="btn secondary" id="showDailyRef" style="margin-top:10px">作答完成，查看参考解读</button><div id="dailyRefBox" style="display:none"></div>';
  } else {
    html+=dailyRefText(drawn);
  }
  html+='<button class="btn secondary" id="aiDaily" style="margin-top:12px">让 AI 深度解读</button><div id="aiDailyOut" class="reading"></div>';
  const result=document.getElementById('result'); result.innerHTML=html;
  if(mode==='practice'){
    document.getElementById('showDailyRef').onclick=function(){
      const box=document.getElementById('dailyRefBox'); box.style.display='block'; box.innerHTML=dailyRefText(drawn);
    };
  }
  document.getElementById('aiDaily').onclick=async function(){
    const out=document.getElementById('aiDailyOut'); out.innerHTML='<p>正在解读…</p>';
    const info=drawn.map(d=>({name:d.card.name,orientation:d.reversed?'逆位':'正位',position:d.position.name,keywords:d.reversed?d.card.rev:d.card.up}));
    try{ const text=await askModel([{role:'user',content:'用户问题：'+question+'。抽到的牌：'+JSON.stringify(info)+'。请用三段话给出结合牌阵位置的原创解读，给出一条可执行建议，不要断言未来，不要引用图书。'}]); out.innerHTML='<p>'+escapeHtml(text)+'</p>'; }
    catch(e){ out.innerHTML='<p>'+escapeHtml(e.message)+'</p>'; }
  };
  const s=loadState();
  if(!s.history||Array.isArray(s.history)) s.history={self:[],practice:[]};
  if(!s.history[mode]) s.history[mode]=[];
  s.history[mode].unshift({time:new Date().toLocaleString('zh-CN',{hour12:false}),question:question,spread:def.name,cards:drawn.map(d=>({id:d.card.id,reversed:d.reversed,position:d.position.name}))});
  s.history[mode]=s.history[mode].slice(0,12); saveState(s); renderHistory(); logStudy('draw');
}
function drawDaily() {
  const spreadKey=document.getElementById('spread').value;
  const defs=dailySpreads(), def=defs[spreadKey]||defs.single;
  const question=document.getElementById('question').value.trim()||randomItem(QUESTIONS);
  if(dailyMode==='self'){ openPickWall(def,question); return; }
  const positions=def.positions, pool=ALL_CARDS.slice(), drawn=[];
  for (let i=0;i<positions.length;i++){ const c=pool.splice(Math.floor(Math.random()*pool.length),1)[0]; drawn.push({card:c,reversed:Math.random()<0.4,position:positions[i]}); }
  showDailyReading(drawn,question,def,'practice');
}

let pickState=null;
function cardBackArt(num){
  return '<div class="pick-card-back"><img src="assets/card-back.jpg" alt="牌背"><span class="pick-card-num">'+num+'</span></div>';
}
function openPickWall(def,question) {
  pickState={def:def,question:question,pool:ALL_CARDS.slice(),picked:[],slot:0};
  renderPickWall();
}
function renderPickWall() {
  const st=pickState, result=document.getElementById('result');
  const need=st.def.positions.length, done=st.picked.length>=need;
  let html='<div class="pickwall-head"><div><h2>'+escapeHtml(st.question)+'</h2><span class="pickwall-sub">'+st.def.name+' · 自己选牌</span></div>';
  html+='<button class="btn ghost" id="pickCancel">取消</button></div>';
  html+='<div class="pick-slots">';
  for(let i=0;i<need;i++){
    const got=st.picked[i];
    html+='<div class="pick-slot'+(i===st.slot&&!done?' active':'')+(got?' filled':'')+'"><div class="pick-slot-name">'+(i+1)+'. '+st.def.positions[i].name+'</div><div class="pick-slot-body">'+(got?(cardFaceHTML(got.card,'small-face')+'<div class="orientation '+(got.reversed?'rev':'')+'">'+(got.reversed?'逆位':'正位')+'</div>'):'<span class="pick-slot-empty">'+(i===st.slot?'点下方牌选择':'待选')+'</span>')+'</div></div>';
  }
  html+='</div>';
  if(done){
    html+='<div class="pickwall-actions"><button class="btn" id="pickConfirm">确认解读 →</button><button class="btn ghost" id="pickReset">重选</button></div>';
  } else {
    html+='<p class="pickwall-scroll-hint">← 左右拖动下方滚动条浏览 78 张 · 点牌背选中 →</p>';
    html+='<div class="pick-strip" id="pickStrip"><div class="pick-strip-row">';
    for(let i=0;i<ALL_CARDS.length;i++){
      const used=st.picked.some(p=>p.card.id===ALL_CARDS[i].id);
      html+='<button class="pick-slim'+(used?' used':'')+'" data-idx="'+i+'"'+(used?' disabled':'')+'><span class="pick-slim-num">'+String(i+1).padStart(2,'0')+'</span><span class="pick-slim-back"><img src="assets/card-back.jpg" alt="牌背"></span></button>';
    }
    html+='</div></div>';
  }
  result.innerHTML=html;
  document.getElementById('pickCancel').onclick=function(){ result.innerHTML='<div class="empty">已取消选牌。</div>'; pickState=null; };
  if(done){
    document.getElementById('pickConfirm').onclick=function(){ showDailyReading(st.picked,st.question,st.def,'self'); pickState=null; };
    document.getElementById('pickReset').onclick=function(){ openPickWall(st.def,st.question); };
  } else {
    const strip=document.getElementById('pickStrip');
    strip.scrollLeft=st.scroll||0;
    strip.addEventListener('scroll',function(){ st.scroll=strip.scrollLeft; });
    result.querySelectorAll('.pick-slim:not(.used)').forEach(b=>b.onclick=function(){
      const idx=Number(this.getAttribute('data-idx'));
      const card=st.pool.find(c=>c.id===ALL_CARDS[idx].id);
      if(!card) return;
      st.picked.push({card:card,reversed:Math.random()<0.4,position:st.def.positions[st.slot]});
      st.pool=st.pool.filter(c=>c.id!==card.id);
      st.slot++;
      renderPickWall();
    });
  }
}
function renderHistory() {
  const box=document.getElementById('history'); if(!box) return;
  const list=getDailyHist(dailyHistoryTab);
  if(!list.length){ box.innerHTML='<div class="empty">还没有'+(dailyHistoryTab==='self'?'自用':'练习')+'记录。</div>'; return; }
  box.innerHTML=list.map(h=>'<div class="history-item">'+h.time+'　'+h.question+(h.spread?'<span style="color:var(--accent);font-size:12px"> ['+h.spread+']</span>':'')+'<br><span style="color:var(--ink)">'+h.cards.map(c=>{const card=ALL_CARDS.find(x=>x.id===c.id);return (card?card.name:c.id)+(c.reversed?'(逆)':'')+(c.position?'('+c.position+')':'');}).join(' · ')+'</span></div>').join('');
}
function escapeHtml(t){ return String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

document.addEventListener('DOMContentLoaded', function () {
  document.getElementById('settingsBtn') && (document.getElementById('settingsBtn').onclick=openSettings);
  document.getElementById('panelBackdrop') && (document.getElementById('panelBackdrop').onclick=closePanel);
  document.addEventListener('keydown', e=>{ if(e.key==='Escape') closePanel(); });
  const page=document.body.getAttribute('data-page');
  if (page==='home') initHome();
  if (page==='cards') initCards();
  if (page==='challenge') initChallenge();
  if (page==='daily') initDaily();
  if (page==='progress') initProgress();
  if (page==='settings') initSettings();
});
