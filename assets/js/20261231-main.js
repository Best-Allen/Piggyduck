'use strict';

function showToast(message) {
  const toast = document.querySelector('.toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove('show'), 2200);
}

(() => {
  const header = document.querySelector('.site-header');
  const toggle = header?.querySelector('.nav-toggle');
  const links = header?.querySelector('.nav-links');
  if (!toggle || !links) return;

  function setMenu(open) {
    links.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? '关闭导航' : '打开导航');
  }
  function closeOutside(event) {
    if (!toggle.contains(event.target) && !links.contains(event.target)) setMenu(false);
  }
  toggle.addEventListener('click', () => setMenu(!links.classList.contains('open')));
  links.addEventListener('click', event => {
    if (event.target.closest('a')) setMenu(false);
  });
  document.addEventListener('click', closeOutside);
  document.addEventListener('focusin', closeOutside);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && links.classList.contains('open')) {
      setMenu(false);
      toggle.focus();
    }
  });
  window.matchMedia?.('(max-width: 980px)')?.addEventListener?.('change', () => setMenu(false));
  toggle.hidden = false;
  header.classList.add('ready');
})();

document.querySelectorAll('[data-copy]').forEach(control => {
  const value = control.dataset.copy;
  if (!value) return;
  control.addEventListener('click', async event => {
    event.preventDefault();
    try {
      await navigator.clipboard.writeText(value);
      showToast('已复制微信号');
    } catch {
      const text = control.querySelector('strong') || document.getElementById('wechat-id');
      if (text) window.getSelection()?.selectAllChildren(text);
      showToast('无法自动复制，请手动复制微信号');
    }
  });
  control.disabled = false;
});

(() => {
  function reveal(hash) {
    const item = document.getElementById(hash.slice(1));
    if (!item?.matches('#faq details')) return;
    item.open = true;
    item.scrollIntoView({ block: 'start' });
  }
  window.addEventListener('hashchange', () => reveal(location.hash));
  document.querySelectorAll('a[href^="#faq-"]').forEach(link => {
    link.addEventListener('click', () => {
      if (link.hash === location.hash) reveal(link.hash);
    });
  });
  reveal(location.hash);
})();

// The schedule is fixed to Beijing (UTC+8). Convert each session separately so
// the weekday and the offset reflect the selected zone in this Beijing week.
(() => {
  const select = document.querySelector('#live-zone');
  const controls = document.querySelector('#zone-control');
  if (!select || !controls || typeof Intl === 'undefined') return;

  function render() {
    const zone = select.value === 'device'
      ? Intl.DateTimeFormat().resolvedOptions().timeZone
      : select.value;
    if (!zone) throw new Error('Unknown time zone');
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: zone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    });
    const cn = new Date(Date.now() + 8 * 3600000);
    const monday = Date.UTC(cn.getUTCFullYear(), cn.getUTCMonth(),
      cn.getUTCDate() - (cn.getUTCDay() + 6) % 7);
    const dayNames = { Mon:'周一', Tue:'周二', Wed:'周三', Thu:'周四', Fri:'周五', Sat:'周六', Sun:'周日' };
    const slot = (dayOffset, beijingHour) => {
      const instant = new Date(monday + dayOffset * 86400000 + (beijingHour - 8) * 3600000);
      const parts = Object.fromEntries(fmt.formatToParts(instant).map(p => [p.type, p.value]));
      if (!dayNames[parts.weekday] || !parts.hour || !parts.minute) throw new Error('Incomplete time');
      return { day:dayNames[parts.weekday], time:parts.hour + ':' + parts.minute };
    };
    const zoom = [0, 2, 4].map(d => slot(d, 9));
    const chat = [1, 3].map(d => slot(d, 22));
    const put = (id, text) => { document.getElementById(id).textContent = text; };
    const detail = rows => rows.map(r => r.day + ' ' + r.time).join('、');
    const same = rows => rows.every(r => r.time === rows[0].time);
    put('zoom-clock', same(zoom) ? zoom[0].time : '本周');
    put('zoom-days', same(zoom)
      ? zoom[0].day + '公开 · ' + zoom[1].day + '、' + zoom[2].day + '会员'
      : detail(zoom.slice(0, 1)) + ' 公开 · ' + detail(zoom.slice(1)) + ' 会员');
    put('chat-clock', same(chat) ? chat[0].time : '本周');
    put('chat-days', same(chat) ? chat.map(r => r.day).join('、') : detail(chat));
    put('zone-note', zone === 'Asia/Shanghai' ? '以上均为北京时间' :
      '按本周时差换算，以北京时间为准。' + (select.value === 'device' ? '（' + zone + '）' : ''));
  }

  // Restore the original text even if a later change or pageshow fails mid-render.
  const fields = ['zoom-clock', 'zoom-days', 'chat-clock', 'chat-days', 'zone-note']
    .map(id => document.getElementById(id));
  if (fields.some(field => !field)) return;
  const beijing = fields.map(field => field.textContent);
  function refresh() {
    try {
      render();
      controls.hidden = false;
    } catch {
      fields.forEach((field, i) => { field.textContent = beijing[i]; });
      select.value = 'Asia/Shanghai';
      controls.hidden = true;
    }
  }
  select.addEventListener('change', refresh);
  window.addEventListener('pageshow', refresh);
  refresh();
})();

// Read both independent prices from each public card. Keep plain links usable
// if a card or a required control is missing.
const selectMonthly = (() => {
  const checkout = document.querySelector('.checkout');
  const term = document.getElementById('term');
  const currency = document.getElementById('currency');
  const quote = document.getElementById('quote');
  const paypal = document.querySelector('.paypal-option');
  if (!checkout || !term || !currency || !quote || !paypal) return;
  const rates = new Map();
  for (const card of document.querySelectorAll('.pricing-grid article')) {
    const months = card.querySelector('[data-months]')?.dataset.months;
    const amounts = Array.from(card.querySelectorAll('.price strong'), el => Number(el.textContent));
    if (!months || rates.has(months) || amounts.length !== 2 ||
        amounts.some(n => !Number.isSafeInteger(n) || n <= 0)) return;
    rates.set(months, { USD: amounts[0], CNY: amounts[1] });
  }
  if (!rates.has('1') || Array.from(term.options).some(o => !rates.has(o.value))) return;

  function update() {
    const months = term.value;
    const code = currency.value;
    const amount = rates.get(months)?.[code];
    if (!amount) {
      paypal.hidden = true;
      quote.textContent = '请先核对周期和币种，暂勿付款。';
      return;
    }
    const monthly = months === '1' && code === 'USD';
    const unit = code === 'CNY' ? 'RMB' : 'USD';
    const total = document.createElement('strong');
    total.textContent = amount + ' ' + unit + (monthly ? ' / 月 · 自动续订' : ' · 一次付清');
    const note = document.createElement('span');
    if (monthly) {
      note.textContent = '仅官网美元月付在 PayPal 确认订阅后每月扣款，可随时在 PayPal 后台取消。';
    } else {
      const method = code === 'CNY' ? '用支付宝或微信扫码付款' : '请先私信鸭鸭核对美元收款方式';
      note.textContent = method + '，到期不自动续费。';
      if (Number(months) > 1) {
        const saving = rates.get('1')[code] * Number(months) - amount;
        note.textContent += '比同币种连续月付 ' + months + ' 次少付 ' + saving + ' ' + unit + '。';
      }
    }
    quote.replaceChildren(total, note);
    paypal.hidden = !monthly;
    for (const label of document.querySelectorAll('.pay-list > .pay-method')) label.hidden = code !== 'CNY';
  }
  term.addEventListener('change', update);
  currency.addEventListener('change', update);
  document.querySelectorAll('[data-months]').forEach(link => {
    link.addEventListener('click', () => {
      if (term.disabled || !rates.has(link.dataset.months)) return;
      term.value = link.dataset.months;
      update();
    });
  });
  window.addEventListener('pageshow', update);
  update();
  checkout.hidden = false;
  return () => {
    term.value = '1';
    currency.value = 'USD';
    term.disabled = currency.disabled = true;
    update();
  };
})();

// The plain link works before the SDK loads, on timeout, and with scripts disabled.
(() => {
  const fallback = document.getElementById('monthly-paypal-fallback');
  if (!fallback) return;
  const direct = fallback.getAttribute('href') || '';
  const match = /^https:\/\/www\.paypal\.com\/webapps\/billing\/plans\/subscribe\?plan_id=(P-[A-Z0-9]{24})$/.exec(direct);
  const planId = match?.[1];
  const container = document.getElementById('paypal-button-container-' + planId);
  const status = document.getElementById('paypal-status');
  const success = document.querySelector('.subscription-success');
  const number = document.getElementById('subscription-id');
  const copy = document.getElementById('copy-subscription');
  if (planId !== 'P-71R789770Y638333LNMZ5XYQ' || !container) {
    fallback.removeAttribute('href');
    fallback.textContent = '订阅入口无法核对，请先私信鸭鸭。';
    return;
  }
  if (!status || !success || !number || !copy) return;
  let pending = false;
  const unavailable = '订阅按钮未加载，请使用下方官方入口。';
  const timeout = window.setTimeout(() => useLink(unavailable), 10000);

  function useLink(message) {
    if (!success.hidden) return;
    window.clearTimeout(timeout);
    container.hidden = true;
    fallback.setAttribute('href', direct);
    fallback.classList.remove('secondary');
    status.textContent = message;
  }

  function onError() {
    useLink('暂时无法确认订阅结果。请先在 PayPal 核对扣款记录，如已付款请私信鸭鸭，勿重复支付。');
  }

  function onApprove(data) {
    if (!success.hidden) return;
    const id = data?.subscriptionID;
    if (typeof id !== 'string' || !id.trim()) return onError();
    window.clearTimeout(timeout);
    container.hidden = true;
    status.textContent = '';
    fallback.classList.add('secondary');
    fallback.removeAttribute('href');
    fallback.setAttribute('aria-disabled', 'true');
    fallback.textContent = '已收到订阅编号，勿重复支付。';
    // The user may have changed plans while the PayPal window was open.
    selectMonthly?.();
    number.textContent = id.trim();
    success.hidden = false;
    success.focus();
  }

  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(number.textContent);
      showToast('已复制订阅编号');
    } catch {
      window.getSelection()?.selectAllChildren(number);
      showToast('请手动复制已选中的订阅编号');
    }
  });

  async function renderButtons() {
    if (container.hidden) return;
    try {
      const buttons = window.paypal.Buttons({
        style: { shape: 'pill', color: 'gold', layout: 'vertical', label: 'subscribe' },
        createSubscription(_data, actions) {
          if (pending || container.hidden || !success.hidden || container.closest('[hidden]')) return;
          pending = true;
          fallback.removeAttribute('href');
          return actions.subscription.create({ plan_id: planId });
        },
        onApprove,
        onError,
        onCancel() {
          if (!success.hidden || container.hidden) return;
          pending = false;
          fallback.setAttribute('href', direct);
          status.textContent = '已退出本次订阅流程。如需继续，请先确认未扣款。';
        }
      });
      if (buttons.isEligible && !buttons.isEligible()) return useLink(unavailable);
      await buttons.render('#' + container.id);
      if (container.hidden) return;
      if (!container.childElementCount) return useLink(unavailable);
      window.clearTimeout(timeout);
      fallback.classList.add('secondary');
    } catch {
      if (!container.hidden) useLink(unavailable);
    }
  }

  const sdk = document.createElement('script');
  sdk.src = 'https://www.paypal.com/sdk/js?client-id=BAAVlbrqU1PBcq91jK6nOqqW3w8ESgJxnJeTuxRFjYXacNiJm-S-HJi8QAeauZZYdNh17UeSeHTV2aJ1HU&vault=true&intent=subscription';
  sdk.async = true;
  sdk.onload = renderButtons;
  sdk.onerror = () => useLink(unavailable);
  sdk.referrerPolicy = 'no-referrer';
  document.head.append(sdk);
})();

// Prioritize the hero. Warm the original QR on payment intent or after a
// short delay, keeping native lazy loading when data saving is enabled.
(() => {
  const image = document.querySelector('.payment-card img');
  if (!image || navigator.connection?.saveData) return;
  const warm = () => { if (!image.complete) image.loading = 'eager'; };
  document.querySelectorAll('a[href="#join"]').forEach(a => {
    a.addEventListener('pointerenter', warm, { once: true });
    a.addEventListener('focus', warm, { once: true });
  });
  window.setTimeout(warm, 1400);
})();
