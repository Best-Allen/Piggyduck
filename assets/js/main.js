'use strict';
(() => {
  const $ = (s, root=document) => root.querySelector(s);
  const items = (s, root=document) => [...root.querySelectorAll(s)];
  const menu = $('.menu'), nav = $('#navigation');
  function expand(isOpen) {
    nav.classList.toggle('open', isOpen);
    menu.setAttribute('aria-expanded', String(isOpen));
    menu.setAttribute('aria-label', isOpen ? '关闭导航' : '打开导航');
  }
  menu.hidden = false;
  menu.onclick = () => expand(!nav.classList.contains('open'));
  document.addEventListener('click', evt => { if (!menu.contains(evt.target)) expand(false); });
  document.addEventListener('keydown', evt => {
    if (evt.key === 'Escape' && nav.classList.contains('open')) { expand(false); menu.focus(); }
  });
  const tabs = $('.tabs');
  function choose(v) {
    items('[data-example]').forEach(t => t.setAttribute('aria-pressed',String(t.dataset.example === v)));
    items('.story').forEach(s => s.hidden = s.id !== 'ex'+v);
  }
  items('[data-example]').forEach(t => t.onclick = () => choose(t.dataset.example));
  choose('0'); tabs.hidden = false;
  const tz = $('#live-zone');
  function schedule() {
    const zone = tz.value === 'device' ? Intl.DateTimeFormat().resolvedOptions().timeZone : tz.value;
    const today = new Date(Date.now()+28800000);
    const mon = Date.UTC(today.getUTCFullYear(),today.getUTCMonth(),today.getUTCDate()-(today.getUTCDay()+6)%7);
    const fm = new Intl.DateTimeFormat('en-US',{timeZone:zone,weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
    const wk = {Sun:'周日',Mon:'周一',Tue:'周二',Wed:'周三',Thu:'周四',Fri:'周五',Sat:'周六'};
    const rows=items('[data-week]').map(el => {
      const n = Number(el.dataset.week);
      const stamp = new Date(mon + n*86400000 + (n%2 ? 14 : 1)*3600000);
      const meta = Object.fromEntries(fm.formatToParts(stamp).map(k=>[k.type,k.value]));
      return [el,wk[meta.weekday]+' '+meta.hour+':'+meta.minute,stamp.toISOString()];
    });
    rows.forEach(([el,s,d])=>{el.textContent=s;el.dateTime=d;});
    $('#zone-note').textContent = (zone==='Asia/Shanghai' ? '以上为北京时间' : '已按本周时差换算，以北京时间为准'+(tz.value==='device'?'（'+zone+'）':''))+'，节假日或特殊情况以当周预告为准。';
  }
  try {
    schedule(); $('#zone-control').hidden=false;
    tz.onchange=schedule;
    window.addEventListener('pageshow',schedule);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule();});
  } catch { /* Default table remains in Beijing time. */ }
  let timer;
  function announce(s) {
    const el=$('#toast'); el.textContent=s; el.hidden=false;
    clearTimeout(timer);timer=setTimeout(()=>el.hidden=true,2400);
  }
  items('[data-copy]').forEach(button => button.onclick=async()=>{
    if (button.dataset.copy==='preview') {announce('本地预览不复制联系方式');return;}
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      announce('微信号已复制');
    } catch {
      const target=$('.byline strong');
      const range=document.createRange();range.selectNodeContents(target);
      const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
      target.scrollIntoView({block:'center'});announce('已选中微信号，请手动复制');
    }
  });
  if(document.documentElement.dataset.preview==='yes'){
    items('a[data-local]').forEach(a=>a.onclick=e=>{e.preventDefault();announce('本地预览不会跳转或发起付款');});
  }
  const check=$('#usd-check'),pp=$('#monthly-paypal');
  function resetUSD(){check.checked=false;pp.hidden=true;}
  $('.confirm-usd').hidden=false;
  check.onchange=()=>pp.hidden=!check.checked;
  $('.usd').ontoggle=()=>{if(!$('.usd').open) resetUSD();};
  pp.addEventListener('click',()=>setTimeout(resetUSD,0));
  window.addEventListener('pageshow',resetUSD);
  resetUSD();
  const dlg=$('#focusqr');
  if(!dlg) return;
  let opener;
  function focusCode(btn) {
    if(!dlg.showModal)return;
    $('#focus-title').textContent=btn.dataset.title;
    const cell=$('.code',btn).cloneNode(true);cell.className='bigcode';
    $('.enlarged').replaceChildren(cell);
    opener=btn; dlg.showModal();
  }
  $('.close',dlg).onclick=()=>dlg.close();
  dlg.addEventListener('click',e=>{
    const q=dlg.getBoundingClientRect();
    if(e.target===dlg && (e.clientX<q.left||e.clientX>q.right||e.clientY<q.top||e.clientY>q.bottom))dlg.close();
  });
  dlg.onclose=()=>{ $('.enlarged').replaceChildren();opener?.focus({preventScroll:true}); };
  const buttons=items('.scan');
  buttons.forEach(btn=>btn.onclick=()=>focusCode(btn));
  if (!buttons.length || document.documentElement.dataset.preview==='yes')return;
  // Reuse the owner's single published sprite. Fail closed if another image is put at that path.
  async function reveal() {
    const rsp=await fetch('assets/img/payment-methods.png',{credentials:'omit',mode:'same-origin',redirect:'error',cache:'no-cache'});
    if(!rsp.ok) throw Error('Unavailable');
    const raw=await rsp.arrayBuffer();
    const hex=[...new Uint8Array(await crypto.subtle.digest('SHA-256',raw))].map(x=>x.toString(16).padStart(2,'0')).join('');
    if(hex!=='3133973fa2056084e1f97b94cfc3a56d406a359d10f4a6dcd3d1bec8527d1d89')throw Error('Mismatch');
    const src=URL.createObjectURL(new Blob([raw],{type:'image/png'}));
    try {
      const image=new Image();image.src=src;await image.decode();
      if(image.naturalWidth!==1080||image.naturalHeight!==1920) throw Error('Size');
      // Only present the two selected source regions in their original pixel grid.
      // The old USD code in the middle is intentionally unused.
      const coords={wx:[611,1361,286],ali:[595,364,318]};
      const rendered=await Promise.all(buttons.map(async btn=>{
        const [x,y,w]=coords[btn.dataset.pay];
        const tile=document.createElement('canvas');tile.width=tile.height=w+96;
        const g=tile.getContext('2d');g.fillStyle='white';g.fillRect(0,0,w+96,w+96);
        g.imageSmoothingEnabled=false;g.drawImage(image,x,y,w,w,48,48,w,w);
        const visible=new Image();visible.alt=btn.dataset.title;visible.src=tile.toDataURL('image/png');
        await visible.decode();return [btn,visible];
      }));
      rendered.forEach(([btn,icon])=>{ $('.code',btn).replaceChildren(icon);btn.disabled=false; });
    } finally { URL.revokeObjectURL(src); }
  }
  function unavailable(){
    buttons.forEach(btn=>{ $('.cover',btn).textContent='暂时无法显示';btn.disabled=true; });
    $('#payhelp').textContent='收款码暂时无法显示，请用下方微信或 Discord 联系鸭鸭核对。请勿向他人转账。';
  }
  reveal().catch(unavailable);
})();
