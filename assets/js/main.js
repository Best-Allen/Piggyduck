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

navToggle?.addEventListener('click', () => {
  const open = navLinks?.classList.toggle('open') ?? false;
  navToggle.setAttribute('aria-expanded', String(open));
});

document.querySelectorAll('.nav-links a').forEach((link) => {
  link.addEventListener('click', () => {
    navLinks?.classList.remove('open');
    navToggle?.setAttribute('aria-expanded', 'false');
  });
});

document.querySelectorAll('[data-copy]').forEach((control) => {
  control.addEventListener('click', async (event) => {
    event.preventDefault();
    const value = control.getAttribute('data-copy') || '';
    try {
      await navigator.clipboard.writeText(value);
      showToast(`已复制：${value}`);
    } catch (error) {
      showToast(value);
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
