const navToggle = document.querySelector('.nav-toggle');
const navLinks = document.querySelector('.nav-links');
const toast = document.querySelector('.toast');

function showToast(message) {
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove('show'), 1600);
}

function setMenu(open) {
  navLinks.classList.toggle('open', open);
  navToggle.setAttribute('aria-expanded', String(open));
  navToggle.setAttribute('aria-label', open ? '关闭导航' : '打开导航');
}

navToggle.addEventListener('click', () => setMenu(!navLinks.classList.contains('open')));
document.querySelectorAll('.site-header a').forEach((link) => {
  link.addEventListener('click', () => setMenu(false));
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && navLinks.classList.contains('open')) {
    setMenu(false);
    navToggle.focus();
  }
});

document.querySelectorAll('[data-copy]').forEach((control) => {
  control.addEventListener('click', async (event) => {
    event.preventDefault();
    const value = control.getAttribute('data-copy') || '';
    try {
      await navigator.clipboard.writeText(value);
      showToast(`已复制：${value}`);
    } catch {
      showToast('请手动复制微信号 ' + value);
    }
  });
});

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

  try {
    render();
    controls.hidden = false;
    select.addEventListener('change', render);
    window.addEventListener('pageshow', render);
  } catch {
    // The static HTML already includes the complete Beijing timetable.
  }
})();

// The plain link works before the SDK loads, on timeout, and with scripts disabled.
(() => {
  const fallback = document.getElementById('monthly-paypal-fallback');
  const planId = new URL(fallback.href).searchParams.get('plan_id');
  const container = document.getElementById('paypal-button-container-' + planId);
  const status = document.getElementById('paypal-status');
  const success = document.querySelector('.subscription-success');
  const number = document.getElementById('subscription-id');
  const copy = document.getElementById('copy-subscription');
  const unavailable = '订阅按钮未加载，请使用下方官方入口。';
  const timeout = window.setTimeout(() => useLink(unavailable), 10000);

  function useLink(message) {
    if (!success.hidden) return;
    window.clearTimeout(timeout);
    container.hidden = true;
    fallback.classList.remove('secondary');
    status.textContent = message;
  }

  function onError() {
    useLink('暂时无法确认订阅结果。请先在 PayPal 核对扣款记录，如已付款请私信鸭鸭，勿重复支付。');
  }

  function onApprove(data) {
    const id = data?.subscriptionID;
    if (typeof id !== 'string' || !id.trim()) return onError();
    window.clearTimeout(timeout);
    container.hidden = true;
    status.textContent = '';
    fallback.classList.add('secondary');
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
          return actions.subscription.create({ plan_id: planId });
        },
        onApprove,
        onError,
        onCancel() {
          if (success.hidden) status.textContent = '已退出本次订阅流程。如需继续，请先确认未扣款。';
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
  document.head.append(sdk);
})();
