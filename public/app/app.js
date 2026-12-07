// האפליקציה האישית: הזמנות, מסירה, סיכום ומלאי. משתמש אחד, בלי מנהלים ונהגים.
(function (g) {
  const { esc, money } = g.UI;
  const REASONS = ['הלקוח לא נמצא', 'הלקוח לא ענה', 'הלקוח סירב', 'כתובת שגויה', 'אחר'];
  const ICON = {
    search: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"></circle><path d="M20 20l-4-4"></path></svg>',
    cal: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"></rect><path d="M3 10h18M8 3v4M16 3v4"></path></svg>',
    phone: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"></path></svg>',
    gear: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"></path></svg>',
    plus: '<svg aria-hidden="true" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"></path></svg>',
    camera: '<svg aria-hidden="true" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#56635C" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="14" rx="2"></rect><circle cx="12" cy="13" r="3.5"></circle><path d="M8 6l1.5-2h5L16 6"></path></svg>'
  };
  const STATUS = { new: 'פתוחה', sent: 'פתוחה', paid: 'שולם', failed: 'לא נמסר' };
  const num = (v) => { const n = Number(String(v == null ? '' : v).replace(/[^\d.]/g, '')); return Number.isFinite(n) ? n : 0; };
  const ms = (t) => (t && t.toMillis ? t.toMillis() : Number(t) || 0);
  const ls = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* עד הסגירה */ } }
  };

  g.mountSolo = function (root, db) {
    root.classList.add('app', 'mgr', 'solo');
    const today = () => db.today();
    const st = {
      ready: false, fatal: '', banner: '',
      tab: 'orders', view: null, day: today(), sumDay: today(),
      products: [], open: [], months: {},
      form: null, deliverId: null, cal: null, product: null,
      routing: false, search: null, busy: false, cash: {}, cashForm: null, loans: [], loanDraft: {}
    };
    const monthSubs = {};
    const cashSubs = {};
    const NOTES = [[200, '#1F5FA8'], [100, '#B8660F'], [50, '#23784F'], [20, '#B3363A']];
    function ensureCash(day) {
      if (cashSubs[day]) return;
      cashSubs[day] = db.watchCash(day, (c) => { st.cash[day] = c; draw(); });
    }
    const cashTotal = (c) => NOTES.reduce((s, [v]) => s + v * (num(c.counts && c.counts[v]) || 0), 0) + num(c.coins);

    /* ---------- נתונים ---------- */
    function ensureMonth(m) {
      if (monthSubs[m]) return;
      monthSubs[m] = db.watchRange(m + '-01', m + '-31', (list) => { st.months[m] = list; draw(); });
    }
    function dayOrders(day) {
      const map = new Map();
      (st.months[day.slice(0, 7)] || []).forEach((o) => { if (o.day === day) map.set(o.id, o); });
      st.open.forEach((o) => { if (o.day === day) map.set(o.id, o); });
      return [...map.values()].sort((a, b) => ms(a.createdAt) - ms(b.createdAt));
    }
    const findOrder = (id) => st.open.find((o) => o.id === id) || Object.values(st.months).flat().find((o) => o.id === id) || (st.search && st.search.all && st.search.all.find((o) => o.id === id));
    const prodLabel = (o) => g.orderLabel(o);
    const sortedProducts = () => [...st.products].sort((a, b) => String(a.name).localeCompare(String(b.name), 'he'));

    /* ---------- מסלול מהמיקום הנוכחי ---------- */
    const routeKey = () => 'mishmish-solo-route-' + today();
    const route = () => ls.get(routeKey());
    function openSorted() {
      const r = route();
      const list = [...st.open].sort((a, b) => ms(a.createdAt) - ms(b.createdAt));
      if (!r) return list;
      const rank = (o) => { const i = r.ids.indexOf(o.id); return i < 0 ? 1e6 : i; };
      return list.sort((a, b) => rank(a) - rank(b));
    }
    const sleep = (t) => new Promise((res) => setTimeout(res, t));
    let lastGeo = 0;
    async function geocode(address) {
      const cache = ls.get('mishmish-geo') || {};
      if (cache[address]) return cache[address];
      const wait = 1100 - (Date.now() - lastGeo); // שירות המפות מאפשר בקשה אחת בשנייה
      if (wait > 0) await sleep(wait);
      lastGeo = Date.now();
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=il&accept-language=he&q=${encodeURIComponent(address)}`);
      if (!r.ok) throw new Error('geo ' + r.status);
      const j = await r.json();
      if (!j.length) return null;
      cache[address] = [Number(j[0].lon), Number(j[0].lat)];
      ls.set('mishmish-geo', cache);
      return cache[address];
    }
    const here = () => new Promise((res, rej) => {
      if (!navigator.geolocation) return rej(new Error('nogeo'));
      navigator.geolocation.getCurrentPosition((p) => res([p.coords.longitude, p.coords.latitude]), rej, { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 });
    });
    async function planRoute() {
      const os = st.open;
      if (!os.length || st.routing) return;
      st.routing = true; draw();
      try {
        let from;
        try { from = await here(); } catch (e) {
          g.UI.toast(root, 'לא הצלחתי לקבל את המיקום שלך', 'הפעל מיקום (GPS) ואשר לאפליקציה גישה למיקום');
          return;
        }
        const found = [], missing = [];
        for (const o of os) {
          const c = o.address || o.city ? await geocode([o.address, o.city].filter(Boolean).join(', ')) : null;
          if (c) found.push({ id: o.id, c }); else missing.push(o.id);
        }
        if (!found.length) { g.UI.toast(root, 'אף כתובת לא נמצאה במפה', 'בדוק את הכתובות בהזמנות'); return; }
        const coords = [from].concat(found.map((f) => f.c)).map((c) => c.join(',')).join(';');
        const r = await fetch(`https://router.project-osrm.org/trip/v1/driving/${coords}?source=first&destination=any&roundtrip=false&overview=false`);
        const j = await r.json();
        if (j.code !== 'Ok') throw new Error('route ' + j.code);
        const ordered = found.map((f, i) => ({ id: f.id, at: j.waypoints[i + 1].waypoint_index })).sort((a, b) => a.at - b.at);
        ls.set(routeKey(), { ids: ordered.map((x) => x.id).concat(missing), missing, km: Math.round(j.trips[0].distance / 1000) });
        if (missing.length) g.UI.toast(root, `${missing.length} כתובות לא נמצאו במפה`, 'הן בסוף הרשימה');
      } catch (e) {
        console.error(e);
        g.UI.toast(root, 'המסלול לא חושב', 'בדוק אינטרנט ונסה שוב');
      } finally {
        st.routing = false; draw();
      }
    }
    const hiddenTel = (phone) => `tel:%2331%23${db.digits(phone)}`; // #31# = חיוג מחסוי

    /* ---------- רכיבים ---------- */
    const nav = () => `<nav class="nav" aria-label="ניווט ראשי">${[['orders', 'הזמנות'], ['summary', 'סיכום'], ['stock', 'מלאי']]
      .map(([k, t]) => `<button type="button" class="${st.tab === k ? 'on' : ''}" data-a="tab" data-v="${k}" ${st.tab === k ? 'aria-current="page"' : ''}>${t}</button>`).join('')}</nav>`;
    const callLink = (o) => (o.phone ? `<a class="hcall" href="${hiddenTel(o.phone)}" aria-label="חיוג מחסוי ל${esc(o.customer)}">${ICON.phone}<span>חסוי</span></a>` : '');
    const banner = () => (st.banner ? `<div class="banner" role="alert">${esc(st.banner)}</div>` : '') + (db.demo ? '<div class="demo">מצב הדגמה: הנתונים נשמרים רק במכשיר הזה</div>' : '');

    function ordersView() {
      const t = today(), isToday = st.day === t;
      const all = dayOrders(st.day);
      const open = isToday ? openSorted() : all.filter(db.isOpen);
      const done = all.filter((o) => !db.isOpen(o));
      const paid = done.filter((o) => o.status === 'paid'), failed = done.filter((o) => o.status === 'failed');
      const sum = (l) => l.reduce((s, o) => s + num(o.amount), 0);
      const totalN = open.length + done.length;
      const r = isToday && route();
      const cards = open.map((o, i) => `<div class="ocard ${i === 0 && isToday ? 'first' : ''}">
          <button type="button" class="tap" data-a="deliver" data-v="${esc(o.id)}">
            <span class="num">${i + 1}</span>
            <span class="grow"><span class="oname">${esc(o.customer)}</span><span class="oline">${esc([o.address, o.city].filter(Boolean).join(', '))}</span><span class="oline">${esc(prodLabel(o))} · <b style="color:#15231D">${money(o.amount)}</b>${!isToday || o.day === t ? '' : ` · <span style="color:#A33E0B">מ-${esc(new Date(o.day + 'T12:00').toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' }))}</span>`}</span></span>
          </button>${callLink(o)}</div>`).join('');
      const doneRow = (o) => `<button type="button" class="drow" data-a="doneOrder" data-v="${esc(o.id)}"><span class="grow"><span style="display:block;font-size:15px;font-weight:500">${esc(o.customer)}</span><span class="mut" style="font-size:13px">${esc([o.city, prodLabel(o)].filter(Boolean).join(' · '))}${o.failReason ? ' · ' + esc(o.failReason) : ''}</span></span><span style="text-align:left"><b>${money(o.amount)}</b><span style="display:block;font-size:13px;color:${o.status === 'paid' ? '#0B5443' : '#A33E0B'}">${STATUS[o.status]}</span></span></button>`;
      return `<header class="hdr"><div class="top"><h1>הזמנות</h1><div style="display:flex;gap:8px"><button type="button" class="ibtn" data-a="search" aria-label="חיפוש הזמנות">${ICON.search}</button><button type="button" class="ibtn" data-a="settings" aria-label="הגדרות">${ICON.gear}</button></div></div>
          <div class="sub">${isToday ? 'היום' : 'ביום הזה'}: ${paid.length} מתוך ${totalN} נמסרו · ${money(sum(paid))} מתוך ${money(sum(open) + sum(done))}</div></header>
        ${banner()}
        <main class="main">
          <button type="button" class="datebtn" data-a="cal" data-v="orders" aria-label="בחירת תאריך: ${esc(g.UI.dayLabel(st.day))}"><span>${esc(g.UI.dayLabel(st.day))}</span>${ICON.cal}</button>
          ${isToday ? '' : '<button type="button" class="btn ghost" data-a="toToday">חזרה להיום</button>'}
          ${isToday && open.length ? `<button type="button" class="btn" data-a="route" ${st.routing ? 'disabled' : ''}>${st.routing ? 'מחשב מסלול מהמיקום שלך…' : 'תכנן נסיעה מהמיקום שלי'}</button>` : ''}
          ${r && open.length ? `<div class="routeinfo"><span>יציאה: המיקום הנוכחי שלך</span><b>מסלול של ${r.km} ק"מ</b></div>` : ''}
          ${cards}
          ${!totalN ? `<div class="empty">${isToday ? 'אין הזמנות להיום.<br>לחץ על + כדי להוסיף הזמנה.' : 'אין הזמנות ביום הזה.'}</div>` : ''}
          ${paid.length ? `<section class="card"><div class="secth ok">נמסרו</div>${paid.map(doneRow).join('')}</section>` : ''}
          ${failed.length ? `<section class="card"><div class="secth bad">לא נמסרו</div>${failed.map(doneRow).join('')}</section>` : ''}
          <div style="height:70px;flex-shrink:0"></div>
        </main>
        <button type="button" class="fab" data-a="newOrder" aria-label="הזמנה חדשה" style="display:flex;align-items:center;justify-content:center">${ICON.plus}</button>
        ${nav()}`;
    }

    function deliverView() {
      const o = findOrder(st.deliverId);
      if (!o || !db.isOpen(o)) { st.view = null; return ordersView(); }
      const list = openSorted(), i = list.findIndex((x) => x.id === o.id);
      return `<header class="hdr"><div class="top"><span class="sub">משלוח ${i + 1} מתוך ${list.length}</span>
          <div style="display:flex;gap:8px"><button type="button" class="btn hdrbtn" data-a="edit">עריכה</button><button type="button" class="btn hdrbtn" data-a="back">לרשימה</button></div></div>
          <h1 style="font-size:30px">${esc(o.customer)}</h1><div style="font-size:17px;color:#E2ECE6">${esc([o.address, o.city].filter(Boolean).join(', '))}</div></header>
        ${banner()}
        <main class="main">
          <section class="prodcard"><div>למסור ללקוח</div>${g.orderItems(o).length ? g.orderItems(o).map((i) => `<b style="display:block">${esc(i.product)}${Number(i.qty) > 0 ? ' × ' + esc(i.qty) : ''}</b>`).join('') : '<b>—</b>'}</section>
          <section class="collectbox"><div>לגבות במזומן</div><b>${money(o.amount)}</b></section>
        </main>
        <div class="footer">
          <button type="button" class="btn paid" data-a="paid" ${st.busy ? 'disabled' : ''}>בוצע ושולם</button>
          <button type="button" class="btn ghost" data-a="failed">לא נמסר</button>
        </div>`;
    }

    function formView() {
      const f = st.form, editing = !!f.id;
      const field = (id, label, key, attrs = '') => `<div class="field"><label for="${id}">${label}</label><input id="${id}" data-f="${key}" value="${esc(f[key] == null ? '' : f[key])}" ${attrs}></div>`;
      const ps = sortedProducts();
      // כמה מכל מוצר מבוקש בכל השורות, מול מה שיש במלאי
      const want = {};
      f.items.forEach((it) => { if (it.productId) want[it.productId] = (want[it.productId] || 0) + num(it.qty); });
      const short = Object.keys(want).map((id) => st.products.find((x) => x.id === id)).filter((p) => p && want[p.id] > num(p.qty));
      const line = (it, i) => {
        const known = st.products.find((x) => x.id === it.productId);
        const opts = ps.map((x) => `<option value="${esc(x.id)}" ${x.id === it.productId ? 'selected' : ''}>${esc(x.name)} (נשארו ${num(x.qty)})</option>`).join('');
        return `<div class="itemrow">
            <select data-item="${i}" data-k="productId" aria-label="מוצר ${i + 1}"><option value="">בחר מוצר</option>${opts}${it.productId && !known ? `<option value="${esc(it.productId)}" selected>${esc(it.product || 'מוצר שנמחק')}</option>` : ''}</select>
            <input data-item="${i}" data-k="qty" value="${esc(it.qty)}" inputmode="numeric" autocomplete="off" aria-label="כמות מוצר ${i + 1}">
            <button type="button" class="itemdel" data-a="itemDel" data-v="${i}" aria-label="הסרת מוצר ${i + 1}" ${f.items.length < 2 ? 'disabled' : ''}>×</button></div>`;
      };
      return `<header class="hdr"><div class="top"><div><div class="sub">${esc(new Date().toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' }))}</div><h1>${editing ? 'עריכת הזמנה' : 'הזמנה חדשה'}</h1></div>
          <button type="button" class="btn hdrbtn" data-a="back">ביטול</button></div></header>
        ${banner()}
        <main class="main">
          ${field('cust', 'שם הלקוח', 'customer', 'autocomplete="off"')}
          ${field('phone', 'טלפון', 'phone', 'type="tel" dir="ltr" style="text-align:right" autocomplete="off"')}
          <div class="two">${field('city', 'עיר', 'city', 'autocomplete="off"')}<div class="sugwrap">${field('addr', 'רחוב ומספר', 'address', 'autocomplete="off"')}<div class="sug" id="sug-addr"></div></div></div>
          ${ps.length ? `<section class="items"><div class="itemrow itemhead"><span>מוצרים מהמלאי</span><span>כמות</span><span></span></div>
            ${f.items.map(line).join('')}
            <button type="button" class="itemadd" data-a="itemAdd">+ הוסף מוצר נוסף</button></section>
            ${short.map((p) => `<div class="warnline">במלאי יש רק ${num(p.qty)} ${esc(p.name)}</div>`).join('')}`
            : '<div class="mut">אין מוצרים במלאי. אפשר להוסיף בלשונית מלאי.</div>'}
          <div class="two">${field('amount', 'סכום לגבייה (₪)', 'amount', 'inputmode="decimal" autocomplete="off"')}${field('fee', 'מחיר משלוח לנהג (₪)', 'fee', 'inputmode="decimal" autocomplete="off"')}</div>
          ${st.formErr ? `<div class="err" role="alert">${esc(st.formErr)}</div>` : ''}
          <button type="button" class="btn" data-a="saveOrder" ${st.busy ? 'disabled' : ''}>${editing ? 'שמירת שינויים' : 'שמירת הזמנה'}</button>
          ${editing ? '<button type="button" class="btn ghost" style="color:#A33E0B;border-color:#A33E0B" data-a="deleteOrder">מחיקת ההזמנה</button>' : ''}
        </main>`;
    }

    function searchView() {
      const s = st.search, q = (s.q || '').trim().toLowerCase(), qd = db.digits(q);
      let rows = '';
      if (!s.all) rows = '<div class="empty">טוען הזמנות…</div>';
      else if (q) {
        const hits = s.all.filter((o) => [o.customer, o.city, o.address, o.product].some((v) => String(v || '').toLowerCase().includes(q)) || (qd.length >= 3 && db.digits(o.phone).includes(qd)))
          .sort((a, b) => (a.day < b.day ? 1 : -1)).slice(0, 100);
        rows = hits.length ? `<section class="card">${hits.map((o) => `<button type="button" class="drow" data-a="searchHit" data-v="${esc(o.id)}"><span class="grow"><span style="display:block;font-weight:600">${esc(o.customer)} · ${money(o.amount)}</span><span class="mut" style="font-size:13px">${esc(g.UI.dayLabel(o.day))} · ${esc([o.city, prodLabel(o)].filter(Boolean).join(' · '))}</span></span><span style="font-size:13px;color:${o.status === 'paid' ? '#0B5443' : o.status === 'failed' ? '#A33E0B' : '#3F4B45'}">${STATUS[o.status] || ''}</span></button>`).join('')}</section>` : '<div class="empty">לא נמצאו הזמנות</div>';
      } else rows = '<div class="empty">חיפוש לפי שם, טלפון, עיר או מוצר</div>';
      return `<header class="hdr"><div class="top"><h1>חיפוש</h1><button type="button" class="btn hdrbtn" data-a="back">סגירה</button></div>
          <input class="inp" id="searchq" data-f="search.q" value="${esc(s.q || '')}" placeholder="שם, טלפון, עיר, מוצר" aria-label="חיפוש" autocomplete="off"></header>
        <main class="main">${rows}</main>`;
    }

    function summaryView() {
      const t = today(), day = st.sumDay, isToday = day === t;
      const all = dayOrders(day).concat(isToday ? st.open.filter((o) => o.day !== day) : []);
      const paid = all.filter((o) => o.status === 'paid');
      const notPaid = all.filter((o) => o.status !== 'paid');
      const sum = (l) => l.reduce((s, o) => s + num(o.amount), 0);
      const out = {};
      paid.forEach((o) => g.orderItems(o).forEach((i) => { const k = i.product || 'ללא מוצר'; out[k] = (out[k] || 0) + (num(i.qty) || 0); }));
      const prev = new Date(day + 'T12:00'); prev.setDate(prev.getDate() - 1);
      const next = new Date(day + 'T12:00'); next.setDate(next.getDate() + 1);
      const short = new Date(day + 'T12:00').toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: 'numeric' });
      return `<header class="hdr"><div class="top"><span class="sub">סיכום יום · ${esc(short)}</span>
          <div style="display:flex;gap:8px">${isToday ? '' : `<button type="button" class="btn hdrbtn" data-a="sumDay" data-v="${db.today(next)}">הבא</button>`}<button type="button" class="btn hdrbtn" data-a="sumDay" data-v="${db.today(prev)}">הקודם</button></div></div>
          <div class="hero">${money(sum(paid))}</div><div class="sub">נגבו במזומן מתוך ${money(sum(all))}</div></header>
        ${banner()}
        <main class="main">
          <button type="button" class="btn ghost" data-a="cal" data-v="summary">דוחות קודמים</button>
          ${isToday ? '' : '<button type="button" class="btn ghost" data-a="sumDay" data-v="' + t + '">חזרה להיום</button>'}
          <div class="tiles">
            <div class="tile"><b>${paid.length} מתוך ${all.length}</b><span>משלוחים נמסרו</span></div>
            <div class="tile"><b>${money(sum(notPaid))}</b><span>${isToday ? 'עוד לא נגבו' : 'לא נגבו'}</span></div>
          </div>
          ${otherLoans(day)}
          ${cashCard(day, sum(paid))}
          <section class="card pad"><h2 style="font-size:17px">יצא מהמלאי ${isToday ? 'היום' : 'ביום הזה'}</h2>
            ${Object.keys(out).length ? Object.keys(out).map((k) => `<div class="row"><span>${esc(k)}</span><b>${out[k]}</b></div>`).join('') : '<div class="mut">עוד לא יצא כלום</div>'}</section>
          <button type="button" class="btn" data-a="dayPdf" ${all.length ? '' : 'disabled'}>דוח PDF של ${isToday ? 'היום' : 'היום הזה'}</button>
        </main>
        ${nav()}`;
    }

    // סכום מחירי המשלוח לנהג: רק משלוחים שנמסרו ושולמו
    const feesOf = (day) => { const paid = dayOrders(day).filter((o) => o.status === 'paid'); return { n: paid.length, sum: paid.reduce((s, o) => s + num(o.fee), 0) }; };
    const feeLine = (day) => { const f = feesOf(day); return `<div class="row" style="font-size:15px;padding:6px 10px;border-radius:8px;background:#E1ECF7;color:#173F70"><span>מחירי משלוח לנהג (${f.n} משלוחים)</span><b>${money(f.sum)}</b></div>`; };
    // הלוואה מהקופה של יום: כמה נלקח, כמה הוחזר, כמה עוד פתוח
    const loanOf = (day) => { const l = st.loans.find((x) => x.day === day) || {}; const amount = num(l.amount), returned = Math.min(num(l.returned), amount); return { amount, returned, open: amount - returned }; };
    const diffRow = (d, id) => `<div ${id ? `id="${id}"` : ''} class="row" style="padding:8px 10px;border-radius:8px;font-weight:700;background:${d === 0 ? '#DDF0E8' : '#F9E7D8'};color:${d === 0 ? '#0B5443' : '#6F2D08'}"><span>${d === 0 ? 'מתאים בדיוק' : d < 0 ? 'חסר' : 'עודף'}</span><span>${money(Math.abs(d))}</span></div>`;
    function loanBlock(day) {
      const l = loanOf(day);
      return `<div class="loanrow"><label for="loan-${day}">הלוואה מהקופה</label>
          <input id="loan-${day}" data-loan="${day}" value="${esc(st.loanDraft[day] != null ? st.loanDraft[day] : (l.amount || ''))}" inputmode="numeric" autocomplete="off" placeholder="0"></div>
        ${l.open ? `<div class="loannote"><span>${money(l.open)} שלקחת ועליך להחזיר לקופה</span><button type="button" class="btn small" style="background:#C0392B" data-a="loanBack" data-v="${day}">החזרתי</button></div>` : ''}
        ${l.returned ? `<div style="font-size:13px;color:#0B5443">הוחזרו לקופה ${money(l.returned)}${l.open ? '' : ' · ההלוואה סגורה'}</div>` : ''}`;
    }
    // הלוואות פתוחות מימים קודמים, כדי לא לשכוח להחזיר
    function otherLoans(day) {
      const list = st.loans.filter((x) => x.day !== day && loanOf(x.day).open > 0).sort((a, b) => (a.day < b.day ? -1 : 1));
      if (!list.length) return '';
      return `<section class="card pad" style="border:2px solid #C0392B;background:#FDF1F0"><h2 style="font-size:16px;color:#A1251B">הלוואות פתוחות מהקופה</h2>
        ${list.map((x) => `<div class="row"><span>${esc(new Date(x.day + 'T12:00').toLocaleDateString('he-IL', { weekday: 'short', day: 'numeric', month: 'numeric' }))} · <b style="color:#A1251B">${money(loanOf(x.day).open)}</b></span><button type="button" class="btn small" style="background:#C0392B" data-a="loanBack" data-v="${x.day}">החזרתי</button></div>`).join('')}</section>`;
    }
    function cashCard(day, collected) {
      ensureCash(day);
      const c = st.cash[day];
      const l = loanOf(day), expected = collected - l.open;
      const counted = c ? cashTotal(c) : null, d = c ? counted - expected : 0;
      const when = c && c.countedAt ? new Date(c.countedAt).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }) : '';
      return `<section class="card pad" style="border:2px solid #123C2F">
          <div class="row"><h2 style="font-size:17px">ספירת קופה</h2>${when ? `<span class="mut" style="font-size:13px">נספר ב-${esc(when)}</span>` : ''}</div>
          <div class="row"><span>נגבה לפי ההזמנות</span><b>${money(collected)}</b></div>
          ${feeLine(day)}
          ${loanBlock(day)}
          ${l.open ? `<div class="row"><span>צריך להיות בקופה</span><b>${money(expected)}</b></div>` : ''}
          ${c ? `<div class="row"><span>נספר בקופה</span><b>${money(counted)}</b></div>
            ${diffRow(d)}` : '<div class="mut">עוד לא ספרת את הקופה של היום הזה</div>'}
          <button type="button" class="btn" data-a="cashOpen">${c ? 'ספירה מחדש' : 'ספירת קופה'}</button>
        </section>`;
    }

    function cashView() {
      const f = st.cashForm, day = st.sumDay;
      const collected = dayOrders(day).filter((o) => o.status === 'paid').reduce((s, o) => s + num(o.amount), 0);
      const l = loanOf(day), expected = collected - l.open;
      const total = cashTotal(f), d = total - expected;
      return `<header class="hdr"><div class="top"><h1>ספירת קופה</h1><button type="button" class="btn hdrbtn" data-a="back">ביטול</button></div>
          <div class="sub">${esc(new Date(day + 'T12:00').toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' }))} · לחיצה על שטר מוסיפה אותו</div></header>
        <main class="main" style="gap:8px">
          ${NOTES.map(([v, color]) => `<div style="display:flex;align-items:center;gap:10px;flex-shrink:0">
              <button type="button" class="note" style="background:${color};height:82px" data-a="cashNote" data-v="${v}" data-d="1" aria-label="הוספת שטר ${v} שקלים"><i class="n1"></i><i class="n2" style="top:12px"></i><b style="font-size:36px;top:10px">${v}</b><span style="bottom:10px">שקלים</span></button>
              <div class="note-side"><b>× ${num(f.counts[v])}</b><span class="mut" style="font-size:13px">${money(v * num(f.counts[v]))}</span><button type="button" style="width:64px;height:40px;font-size:22px" data-a="cashNote" data-v="${v}" data-d="-1" aria-label="הורדת שטר ${v}">−</button></div></div>`).join('')}
          <div style="display:flex;align-items:center;gap:10px;flex-shrink:0"><label for="coins" style="flex:1;font-size:15px;font-weight:500">מטבעות (סכום כולל)</label>
            <input id="coins" class="inp" style="width:110px;font-weight:600;font-size:18px" data-f="cash.coins" value="${esc(f.coins)}" inputmode="numeric" autocomplete="off"></div>
        </main>
        <div class="footer">
          <div class="row" style="font-size:15px"><span>נגבה לפי ההזמנות</span><b>${money(collected)}</b></div>
          ${feeLine(day)}
          ${l.open ? `<div class="row" style="font-size:15px;color:#A1251B;font-weight:600"><span>הלוואה מהקופה</span><b>−${money(l.open)}</b></div>` : ''}
          <div class="row" style="align-items:baseline"><span style="font-size:16px">נספר</span><span id="cashTotal" style="font-size:32px;font-weight:700;color:#123C2F">${money(total)}</span></div>
          ${diffRow(d, 'cashDiff')}
          <button type="button" class="btn" style="min-height:56px;font-size:18px;font-weight:700" data-a="cashSave" ${st.busy ? 'disabled' : ''}>שמירת הספירה</button>
        </div>`;
    }

    function stockView() {
      const ps = sortedProducts();
      const units = ps.reduce((s, p) => s + num(p.qty), 0);
      return `<header class="hdr"><h1>מלאי</h1><div class="sub">${ps.length} מוצרים · ${units} יחידות</div></header>
        ${banner()}
        <main class="main">
          ${ps.length ? `<div class="two"><button type="button" class="btn ghost" data-a="stockPdf" data-v="open">דוח מלאי PDF</button><button type="button" class="btn ghost" data-a="stockPdf" data-v="share">שיתוף הדוח</button></div>
            <button type="button" class="btn ghost" style="background:#E1ECF7;color:#173F70;border-color:#E1ECF7" data-a="stockStart">מלאי התחלתי</button>` : ''}
          ${ps.map((p) => `<div class="prow">
              <button type="button" class="tap" style="display:flex;align-items:center;gap:10px;flex:1;min-width:0" data-a="editProduct" data-v="${esc(p.id)}" aria-label="עריכת ${esc(p.name)}">
                ${p.photo ? `<img class="pimg" src="${esc(p.photo)}" alt="">` : '<span class="pimg">אין תמונה</span>'}
                <span class="grow" style="font-size:16px;font-weight:600">${esc(p.name)}</span></button>
              <button type="button" class="qbtn" data-a="qty" data-v="${esc(p.id)}" data-d="-1" aria-label="הורדת יחידה מ${esc(p.name)}">−</button>
              <b class="qty ${num(p.qty) <= 0 ? 'low' : ''}">${num(p.qty)}</b>
              <button type="button" class="qbtn" data-a="qty" data-v="${esc(p.id)}" data-d="1" aria-label="הוספת יחידה ל${esc(p.name)}">+</button></div>`).join('')}
          ${ps.length ? '' : '<div class="empty">עוד אין מוצרים במלאי.<br>לחץ על "הוסף מוצר חדש".</div>'}
          <div style="height:70px;flex-shrink:0"></div>
        </main>
        <button type="button" class="pillfab" data-a="newProduct">+ הוסף מוצר חדש</button>
        ${nav()}`;
    }

    function productSheet() {
      const p = st.product;
      return `<div class="ovl" data-a="closeProduct"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="ph-t">
        <h2 id="ph-t">${p.id ? 'עריכת מוצר' : 'מוצר חדש'}</h2>
        <div class="photo"><div class="ph">${p.photo ? `<img src="${esc(p.photo)}" alt="תמונת המוצר">` : ICON.camera}</div>
          <div class="btns"><label class="btn ghost" for="cam">צילום מוצר</label><label class="btn ghost" for="gal">בחירה מהגלריה</label></div></div>
        <input class="vh" type="file" id="cam" accept="image/*" capture="environment" tabindex="-1">
        <input class="vh" type="file" id="gal" accept="image/*" tabindex="-1">
        <div class="field"><label for="pname">שם המוצר</label><input id="pname" data-f="product.name" value="${esc(p.name || '')}" autocomplete="off"></div>
        <div class="field"><label for="pqty">כמות במלאי</label><input id="pqty" data-f="product.qty" value="${esc(p.qty == null ? '' : p.qty)}" inputmode="numeric" autocomplete="off"></div>
        ${p.err ? `<div class="err" role="alert">${esc(p.err)}</div>` : ''}
        <button type="button" class="btn" data-a="saveProduct" ${p.busy ? 'disabled' : ''}>${p.busy ? 'שומר…' : 'שמירה'}</button>
        ${p.id ? '<button type="button" class="btn ghost" style="color:#A33E0B;border-color:#A33E0B" data-a="deleteProduct">מחיקת המוצר</button>' : ''}
        <button type="button" class="btn ghost" data-a="closeProduct">ביטול</button>
      </div></div>`;
    }

    function calSheet() {
      const c = st.cal, t = today();
      const [y, m] = c.month.split('-').map(Number);
      const first = new Date(y, m - 1, 1), daysIn = new Date(y, m, 0).getDate();
      const cells = [];
      for (let i = 0; i < first.getDay(); i++) cells.push('<span></span>');
      for (let d = 1; d <= daysIn; d++) {
        const key = `${c.month}-${String(d).padStart(2, '0')}`;
        const os = dayOrders(key);
        const cls = os.some(db.isOpen) ? 'open' : os.length ? 'done' : '';
        cells.push(`<button type="button" class="cday ${cls} ${key === t ? 'today' : ''} ${key === c.sel ? 'sel' : ''}" data-a="calPick" data-v="${key}" aria-label="${esc(g.UI.dayLabel(key))}${os.length ? `, ${os.length} הזמנות` : ''}" ${key === c.sel ? 'aria-pressed="true"' : ''}><span>${d}</span><i aria-hidden="true"></i></button>`);
      }
      const sel = dayOrders(c.sel);
      const paidSum = sel.filter((o) => o.status === 'paid').reduce((s, o) => s + num(o.amount), 0);
      const title = new Date(y, m - 1, 15).toLocaleDateString('he-IL', { month: 'long', year: 'numeric' });
      const shift = (n) => { const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
      return `<div class="ovl" data-a="closeCal"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="cal-t">
        <div class="row"><button type="button" class="mnav" data-a="calMonth" data-v="${shift(-1)}" aria-label="חודש קודם">›</button><h2 id="cal-t">${esc(title)}</h2><button type="button" class="mnav" data-a="calMonth" data-v="${shift(1)}" aria-label="חודש הבא">‹</button></div>
        <div class="cal7">${['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'].map((d) => `<span class="dow">${d}</span>`).join('')}${cells.join('')}</div>
        <div class="legend"><span><i style="background:#2E9B67"></i>כל ההזמנות נמסרו</span><span><i style="background:#B84A12"></i>יש הזמנות פתוחות</span></div>
        <section class="dinfo"><div class="row"><b style="font-size:16px">${esc(new Date(c.sel + 'T12:00').toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' }))}</b><b>${money(paidSum)}</b></div>
          ${sel.length ? sel.slice(0, 8).map((o) => `<div class="row"><span>${esc(o.customer)}${o.city ? ' · ' + esc(o.city) : ''}</span><span>${money(o.amount)} · ${STATUS[o.status] || ''}</span></div>`).join('') + (sel.length > 8 ? `<div class="mut">ועוד ${sel.length - 8} הזמנות</div>` : '') : '<div class="mut">אין הזמנות ביום הזה</div>'}</section>
        <button type="button" class="btn" data-a="calGo">${c.for === 'summary' ? 'לסיכום של היום הזה' : 'מעבר ליום הזה'}</button>
      </div></div>`;
    }

    function draw() {
      if (st.fatal) {
        g.UI.render(root, `<header class="hdr"><h1>MishMish</h1></header><main class="main"><div class="err" role="alert">${esc(st.fatal)}</div><button type="button" class="btn" data-a="retry">נסה שוב</button></main>`);
        return;
      }
      if (!st.ready) { g.UI.render(root, '<header class="hdr"><h1>MishMish</h1></header><main class="main"><div class="empty">טוען…</div></main>'); return; }
      let html;
      if (st.view === 'form') html = formView();
      else if (st.view === 'deliver') html = deliverView();
      else if (st.view === 'search') html = searchView();
      else if (st.view === 'cash') html = cashView();
      else if (st.tab === 'summary') html = summaryView();
      else if (st.tab === 'stock') html = stockView();
      else html = ordersView();
      if (st.cal) html += calSheet();
      if (st.product) html += productSheet();
      g.UI.render(root, html);
    }

    /* ---------- פעולות ---------- */
    const blankForm = () => ({ customer: '', phone: '', city: '', address: '', items: [{ productId: '', product: '', qty: '1' }], amount: '', fee: '' });
    async function compress(file) {
      const url = URL.createObjectURL(file);
      try {
        const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
        const max = 480, k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        return c.toDataURL('image/jpeg', 0.72);
      } finally { URL.revokeObjectURL(url); }
    }
    function openCal(forWhat) {
      const sel = forWhat === 'summary' ? st.sumDay : st.day;
      st.cal = { for: forWhat, month: sel.slice(0, 7), sel };
      ensureMonth(st.cal.month);
      draw();
    }
    function nextAfterPaid(id) {
      const list = openSorted().filter((o) => o.id !== id);
      if (list.length) { st.deliverId = list[0].id; st.view = 'deliver'; } else { st.view = null; st.deliverId = null; }
    }

    const actions = {
      retry() { st.fatal = ''; start(); },
      tab(v) { st.tab = v; st.view = null; if (v === 'summary') ensureMonth(st.sumDay.slice(0, 7)); draw(); const m = root.querySelector('.main'); if (m) m.scrollTop = 0; },
      toToday() { st.day = today(); draw(); },
      cal(v) { openCal(v); },
      closeCal(v, e) { if (e.target.closest('.sheet') && e.target.dataset.a !== 'closeCal') return; st.cal = null; draw(); },
      calMonth(v) { st.cal.month = v; if (st.cal.sel.slice(0, 7) !== v) st.cal.sel = v === today().slice(0, 7) ? today() : v + '-01'; ensureMonth(v); draw(); },
      calPick(v) { st.cal.sel = v; draw(); },
      calGo() {
        const c = st.cal; st.cal = null;
        if (c.for === 'summary') { st.sumDay = c.sel; ensureMonth(c.sel.slice(0, 7)); } else { st.day = c.sel; ensureMonth(c.sel.slice(0, 7)); }
        draw();
      },
      route() { planRoute(); },
      deliver(v) { st.deliverId = v; st.view = 'deliver'; draw(); },
      back() { st.view = st.view === 'form' && st.form && st.form.fromDeliver ? 'deliver' : null; st.form = null; st.formErr = ''; draw(); },
      newOrder() { st.form = blankForm(); st.formErr = ''; st.view = 'form'; draw(); setTimeout(() => { const el = root.querySelector('#cust'); if (el) el.focus(); }, 50); },
      edit(v) {
        const o = findOrder(v || st.deliverId); if (!o) return;
        const items = g.orderItems(o).map((i) => {
          let pid = i.productId || '';
          if (!pid && i.product) { const p = st.products.find((x) => x.name === i.product); if (p) pid = p.id; }
          return { productId: pid, product: i.product || '', qty: String(i.qty || 1) };
        });
        st.form = { id: o.id, customer: o.customer || '', phone: o.phone || '', city: o.city || '', address: o.address || '', items: items.length ? items : [{ productId: '', product: '', qty: '1' }], amount: o.amount == null ? '' : String(o.amount), fee: o.fee == null ? '' : String(o.fee), fromDeliver: !v };
        st.formErr = ''; st.view = 'form'; draw();
      },
      async saveOrder() {
        const f = st.form;
        if (!f.customer.trim()) { st.formErr = 'חסר שם לקוח'; return draw(); }
        const items = f.items.filter((it) => it.productId).map((it) => {
          const p = st.products.find((x) => x.id === it.productId);
          return { productId: it.productId, product: p ? p.name : (it.product || ''), qty: num(it.qty) || 1 };
        });
        if (st.products.length && !items.length) { st.formErr = 'בחר לפחות מוצר אחד מהמלאי'; return draw(); }
        const o = { customer: f.customer.trim(), phone: f.phone.trim(), city: f.city.trim(), address: f.address.trim(), items, productId: null, qty: null, amount: num(f.amount), fee: num(f.fee) };
        o.product = g.orderLabel(o);
        if (f.id) o.id = f.id;
        st.busy = true; draw();
        try {
          await db.saveOrder(o);
          g.UI.toast(root, f.id ? 'ההזמנה עודכנה' : 'ההזמנה נשמרה', `${o.customer} · ${money(o.amount)}`);
          st.view = f.fromDeliver ? 'deliver' : null; st.form = null; st.formErr = '';
          if (!f.id) st.day = today();
        } catch (e) { st.formErr = 'השמירה נכשלה. נסה שוב'; }
        st.busy = false; draw();
      },
      deleteOrder() {
        const id = st.form.id;
        g.UI.sheet(root, `<h2>למחוק את ההזמנה של ${esc(st.form.customer)}?</h2><button type="button" class="btn" style="background:#A33E0B" data-s="yes">מחיקה</button><button type="button" class="btn ghost" data-s="close">ביטול</button>`, async (a) => {
          if (a !== 'yes') return;
          await db.deleteOrder(id);
          st.view = null; st.form = null; st.deliverId = null; draw();
          g.UI.toast(root, 'ההזמנה נמחקה', '');
        });
      },
      loanBack(v) {
        const l = loanOf(v);
        if (!l.open) return;
        g.UI.sheet(root, `<h2>החזרה לקופה</h2><div class="mut">הלוואה מ${esc(new Date(v + 'T12:00').toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' }))}: נשאר להחזיר ${money(l.open)}</div>
          <div class="field"><label for="loanRet">כמה החזרת לקופה (₪)</label><input id="loanRet" value="${l.open}" inputmode="numeric" autocomplete="off"></div>
          <button type="button" class="btn" style="background:#2E9B67" data-s="ok">החזרתי</button><button type="button" class="btn ghost" data-s="close">ביטול</button>`, async (a, value) => {
          if (a !== 'ok') return;
          const back = Math.min(num(value), l.open);
          if (!back) return;
          await db.saveLoan(v, { returned: l.returned + back });
          g.UI.toast(root, `הוחזרו לקופה ${money(back)}`, back < l.open ? `נשאר להחזיר ${money(l.open - back)}` : 'ההלוואה סגורה');
        });
      },
      itemAdd() { st.form.items.push({ productId: '', product: '', qty: '1' }); draw(); const s = root.querySelectorAll('.itemrow select'); if (s.length) s[s.length - 1].focus(); },
      itemDel(v) { if (st.form.items.length > 1) { st.form.items.splice(Number(v), 1); draw(); } },
      async stockStart(v, e) {
        const ps = sortedProducts();
        // "יצא" מחושב מכל ההזמנות שסומנו בוצע ושולם, כולל הזמנות מלפני שהכפתור נוסף
        let all;
        if (e && e.target) e.target.disabled = true;
        try { all = await db.allOrders(); } catch (x) { all = null; }
        if (e && e.target) e.target.disabled = false;
        if (!all) { g.UI.toast(root, 'לא הצלחתי לטעון את ההזמנות', 'בדוק אינטרנט ונסה שוב'); return; }
        const outBy = {};
        const byName = {}; ps.forEach((p) => { byName[p.name] = p.id; });
        all.filter((o) => o.status === 'paid').forEach((o) => g.orderItems(o).forEach((i) => {
          const id = i.productId || byName[i.product];
          if (id) outBy[id] = (outBy[id] || 0) + (num(i.qty) || 0);
        }));
        ps.forEach((p) => { p.outCalc = outBy[p.id] || 0; });
        const start = (p) => num(p.qty) + p.outCalc;
        const tot = (f) => ps.reduce((s, p) => s + f(p), 0);
        g.UI.sheet(root, `<h2>מלאי התחלתי</h2><div class="mut">הכמות שספרת והכנסת לכל מוצר, כמה יצא במשלוחים וכמה נשאר</div>
          <table class="tbl sst"><thead><tr><th scope="col">מוצר</th><th scope="col">התחלתי</th><th scope="col">יצא</th><th scope="col">נשאר</th></tr></thead>
          <tbody>${ps.map((p) => `<tr><td>${esc(p.name)}</td><td>${start(p)}</td><td class="outc">${p.outCalc}</td><td><b>${num(p.qty)}</b></td></tr>`).join('')}</tbody>
          <tfoot><tr><td>סך הכול</td><td>${tot(start)}</td><td class="outc">${tot((p) => p.outCalc)}</td><td>${tot((p) => num(p.qty))}</td></tr></tfoot></table>
          <button type="button" class="btn ghost" data-s="close">סגירה</button>`, () => {});
      },
      settings() {
        let ver = '';
        try { ver = g.AndroidApp && g.AndroidApp.appVersion ? g.AndroidApp.appVersion() : ''; } catch (e) { ver = ''; }
        g.UI.sheet(root, `<h2>הגדרות</h2><div class="mut">MishMish${ver ? ' · גרסה ' + esc(ver) : ''}</div>
          <div style="border:1px solid #E7B9A3;background:#FBF1EC;border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;gap:10px">
            <b style="font-size:16px;color:#6F2D08">איפוס נתונים</b>
            <span style="font-size:14px;color:#6F2D08">מוחק את כל ההזמנות, המלאי וספירות הקופה. אי אפשר לשחזר.</span>
            <button type="button" class="btn" style="background:#A33E0B;min-height:52px" data-s="reset">איפוס נתונים</button></div>
          <button type="button" class="btn ghost" data-s="close">סגירה</button>`, (a) => { if (a === 'reset') actions.resetAsk(); });
      },
      async resetAsk() {
        let n = null;
        try { n = await db.counts(); } catch (e) { g.UI.toast(root, 'אין חיבור לשרת', 'צריך אינטרנט כדי לאפס'); return; }
        g.UI.sheet(root, `<div style="width:52px;height:52px;border-radius:50%;background:#F9E0D6;color:#A33E0B;display:flex;align-items:center;justify-content:center;font-size:30px;font-weight:700" aria-hidden="true">!</div>
          <h2 style="color:#7A2B07">למחוק את כל הנתונים?</h2>
          <div style="font-size:15px;line-height:1.5">יימחקו לצמיתות: <b>${n.orders} הזמנות</b>, <b>${n.products} מוצרים במלאי</b> וכל ספירות הקופה והדוחות. אי אפשר לבטל את הפעולה.</div>
          <div class="field"><label for="resetConfirm">כדי לאשר, כתוב: מחק</label><input id="resetConfirm" autocomplete="off" style="border:2px solid #A33E0B"></div>
          <button type="button" class="btn" id="resetGo" style="background:#A33E0B;min-height:54px;font-weight:700" data-s="go" disabled>מחיקה סופית של כל הנתונים</button>
          <button type="button" class="btn ghost" data-s="close">ביטול</button>`, async (a, value) => {
          if (a !== 'go' || String(value || '').trim() !== 'מחק') return;
          g.UI.toast(root, 'מוחק את כל הנתונים…', '');
          try {
            await db.resetAll();
            try { Object.keys(localStorage).filter((k) => k.startsWith('mishmish-solo-route-')).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* אין */ }
            st.cash = {}; st.view = null; st.tab = 'orders'; st.day = today(); st.sumDay = today(); draw();
            g.UI.toast(root, 'כל הנתונים נמחקו', 'האפליקציה ריקה ומוכנה להתחלה חדשה');
          } catch (e) { console.error(e); g.UI.toast(root, 'המחיקה לא הושלמה', 'בדוק אינטרנט ונסה שוב'); }
        });
        setTimeout(() => { const el = root.querySelector('#resetConfirm'); if (el) el.focus(); }, 50);
      },
      orderMenu(v) {
        const o = findOrder(v); if (!o || !db.isOpen(o)) return;
        g.UI.sheet(root, `<h2>${esc(o.customer)}</h2><div class="mut">${esc([[o.address, o.city].filter(Boolean).join(', '), prodLabel(o), money(o.amount)].filter(Boolean).join(' · '))}</div>
          <button type="button" class="btn ghost" style="min-height:52px;font-size:16px" data-s="edit">עריכת הזמנה</button>
          <button type="button" class="btn" style="background:#A33E0B;min-height:52px" data-s="delete">מחיקת הזמנה</button>
          <button type="button" class="link" data-s="close">ביטול</button>`, (a) => {
          if (a === 'edit') actions.edit(o.id);
          if (a === 'delete') {
            g.UI.sheet(root, `<h2>למחוק את ההזמנה של ${esc(o.customer)}?</h2><button type="button" class="btn" style="background:#A33E0B" data-s="yes">מחיקה</button><button type="button" class="btn ghost" data-s="close">ביטול</button>`, async (b) => {
              if (b !== 'yes') return;
              await db.deleteOrder(o.id);
              g.UI.toast(root, 'ההזמנה נמחקה', o.customer);
            });
          }
        });
      },
      async paid() {
        const o = findOrder(st.deliverId); if (!o || st.busy) return;
        st.busy = true; draw();
        try {
          await db.markPaid(o.id);
          g.UI.toast(root, `נמסר ושולם · ${money(o.amount)}`, `${o.customer}${o.city ? ' · ' + o.city : ''}`);
          nextAfterPaid(o.id);
        } catch (e) { g.UI.toast(root, 'לא נשמר', 'נסה שוב'); }
        st.busy = false; draw();
      },
      failed() {
        const o = findOrder(st.deliverId); if (!o) return;
        g.UI.sheet(root, `<h2>למה לא נמסר?</h2>${REASONS.map((r) => `<button type="button" class="btn ghost" data-s="${esc(r)}">${esc(r)}</button>`).join('')}<button type="button" class="link" data-s="close">ביטול</button>`, async (reason) => {
          await db.markFailed(o.id, reason);
          g.UI.toast(root, 'סומן כלא נמסר', `${o.customer} · ${reason}`);
          nextAfterPaid(o.id); draw();
        });
      },
      doneOrder(v) {
        const o = findOrder(v); if (!o) return;
        g.UI.sheet(root, `<h2>${esc(o.customer)} · ${money(o.amount)}</h2>
          <div class="mut">${esc([o.address, o.city].filter(Boolean).join(', '))}<br>${esc(prodLabel(o))} · ${STATUS[o.status]}${o.failReason ? ' · ' + esc(o.failReason) : ''}</div>
          ${o.phone ? `<a class="btn ghost" style="display:flex;align-items:center;justify-content:center;text-decoration:none" href="${hiddenTel(o.phone)}">חיוג מחסוי</a>` : ''}
          <button type="button" class="btn" data-s="reopen">החזרה להזמנות הפתוחות</button>
          ${o.status === 'paid' && g.orderItems(o).some((i) => i.productId) ? '<div class="mut" style="font-size:13px">הכמות תחזור למלאי</div>' : ''}
          <button type="button" class="btn ghost" data-s="close">סגירה</button>`, async (a) => {
          if (a !== 'reopen') return;
          await db.reopen(o.id);
          g.UI.toast(root, 'ההזמנה חזרה לרשימה', o.customer);
        });
      },
      search() { st.search = { q: '', all: null }; st.view = 'search'; draw(); setTimeout(() => { const el = root.querySelector('#searchq'); if (el) el.focus(); }, 50); db.allOrders().then((all) => { if (st.search) { st.search.all = all; draw(); } }).catch(() => { if (st.search) { st.search.all = []; draw(); } }); },
      searchHit(v) {
        const o = findOrder(v); if (!o) return;
        if (db.isOpen(o)) { st.deliverId = o.id; st.view = 'deliver'; } else { st.tab = 'orders'; st.view = null; st.day = o.day; ensureMonth(o.day.slice(0, 7)); }
        draw();
      },
      cashOpen() {
        const c = st.cash[st.sumDay];
        st.cashForm = { counts: { ...((c && c.counts) || {}) }, coins: c && c.coins ? String(c.coins) : '' };
        st.view = 'cash'; draw();
      },
      cashNote(v, e) {
        const d = Number(e.target.closest('[data-d]').dataset.d);
        st.cashForm.counts[v] = Math.max(0, num(st.cashForm.counts[v]) + d); draw();
      },
      async cashSave() {
        const f = st.cashForm, day = st.sumDay;
        const counts = {}; NOTES.forEach(([v]) => { counts[v] = num(f.counts[v]); });
        const expected = dayOrders(day).filter((o) => o.status === 'paid').reduce((s, o) => s + num(o.amount), 0) - loanOf(day).open;
        const c = { counts, coins: num(f.coins), total: 0, expected };
        c.total = cashTotal(c);
        st.busy = true; draw();
        try { await db.saveCash(day, c); st.view = null; st.cashForm = null; g.UI.toast(root, 'הספירה נשמרה', `נספרו ${money(c.total)}`); }
        catch (e) { g.UI.toast(root, 'הספירה לא נשמרה', 'נסה שוב'); }
        st.busy = false; draw();
      },
      sumDay(v) { st.sumDay = v; ensureMonth(v.slice(0, 7)); draw(); },
      async dayPdf(v, e) {
        const day = st.sumDay, isToday = day === today();
        const os = dayOrders(day).concat(isToday ? st.open.filter((o) => o.day !== day) : []);
        e.target.disabled = true;
        try { await g.SoloReport.day(day, os, false, st.cash[day], loanOf(day)); } catch (x) { console.error(x); g.UI.toast(root, 'הדוח לא נוצר', 'נסה שוב'); }
        e.target.disabled = false;
      },
      async stockPdf(v, e) {
        e.target.disabled = true;
        try { await g.SoloReport.stock(sortedProducts(), v === 'share'); } catch (x) { console.error(x); g.UI.toast(root, 'הדוח לא נוצר', 'נסה שוב'); }
        e.target.disabled = false;
      },
      qty(v, e) {
        const d = Number(e.target.closest('[data-d]').dataset.d);
        const p = st.products.find((x) => x.id === v);
        if (!p || (d < 0 && num(p.qty) <= 0)) return;
        p.qty = num(p.qty) + d; draw(); // תגובה מיידית, השרת יעדכן אחר כך
        db.addQty(v, d);
      },
      newProduct() { st.product = { name: '', qty: '', photo: '' }; draw(); },
      editProduct(v) { const p = st.products.find((x) => x.id === v); if (p) { st.product = { id: p.id, name: p.name, qty: String(num(p.qty)), photo: p.photo || '' }; draw(); } },
      closeProduct(v, e) { if (e.target.closest('.sheet') && e.target.dataset.a !== 'closeProduct') return; st.product = null; draw(); },
      async saveProduct() {
        const p = st.product;
        if (!String(p.name || '').trim()) { p.err = 'חסר שם מוצר'; return draw(); }
        p.busy = true; p.err = ''; draw();
        try {
          const data = { name: p.name.trim(), qty: num(p.qty), photo: p.photo || '' };
          if (p.id) data.id = p.id;
          await db.saveProduct(data);
          st.product = null;
          g.UI.toast(root, p.id ? 'המוצר עודכן' : 'המוצר נוסף למלאי', `${data.name} · ${data.qty} יחידות`);
        } catch (e) { p.busy = false; p.err = 'השמירה נכשלה. נסה שוב'; }
        draw();
      },
      deleteProduct() {
        const p = st.product;
        g.UI.sheet(root, `<h2>למחוק את ${esc(p.name)} מהמלאי?</h2><div class="mut">הזמנות קיימות לא יימחקו.</div><button type="button" class="btn" style="background:#A33E0B" data-s="yes">מחיקה</button><button type="button" class="btn ghost" data-s="close">ביטול</button>`, async (a) => {
          if (a !== 'yes') return;
          await db.deleteProduct(p.id); st.product = null; draw();
        });
      },
      pickStreet(v) { st.form.address = v + ' '; fillSug(''); draw(); setTimeout(() => { const el = root.querySelector('#addr'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, 0); }
    };

    // לחיצה ארוכה על הזמנה פתוחה: תפריט עריכה ומחיקה
    let press = null, suppressClick = false;
    const endPress = () => { if (press) { clearTimeout(press.t); press = null; } };
    root.addEventListener('pointerdown', (e) => {
      suppressClick = false;
      const b = e.target.closest('[data-a="deliver"]');
      if (!b) return;
      endPress();
      press = { x: e.clientX, y: e.clientY, t: setTimeout(() => { press = null; suppressClick = true; if (navigator.vibrate) navigator.vibrate(30); actions.orderMenu(b.dataset.v); }, 550) };
    });
    root.addEventListener('pointermove', (e) => { if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) endPress(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => root.addEventListener(n, endPress));
    root.addEventListener('contextmenu', (e) => { if (e.target.closest('[data-a="deliver"]')) e.preventDefault(); });
    root.addEventListener('click', (e) => {
      if (suppressClick && e.target.closest('[data-a="deliver"]')) { suppressClick = false; e.preventDefault(); e.stopPropagation(); return; }
      const b = e.target.closest('[data-a]');
      if (!b || !root.contains(b)) return;
      // לחיצה בתוך חלונית לא סוגרת אותה
      if (b.classList.contains('ovl') && e.target !== b) return;
      const f = actions[b.dataset.a];
      if (f) { e.preventDefault(); f(b.dataset.v, { target: b }); }
    });
    root.addEventListener('input', (e) => {
      if (e.target.dataset && e.target.dataset.loan) { st.loanDraft[e.target.dataset.loan] = e.target.value; return; }
      if (e.target.dataset && e.target.dataset.item != null && st.form) {
        const it = st.form.items[Number(e.target.dataset.item)];
        if (it) { it[e.target.dataset.k] = e.target.value; if (e.target.tagName === 'SELECT') draw(); else updateShort(); }
        return;
      }
      if (e.target.id === 'resetConfirm') { const go = root.querySelector('#resetGo'); if (go) go.disabled = e.target.value.trim() !== 'מחק'; return; }
      const k = e.target.dataset && e.target.dataset.f;
      if (!k) return;
      const [obj, key] = k.includes('.') ? k.split('.') : ['form', k];
      const target = obj === 'form' ? st.form : obj === 'product' ? st.product : obj === 'cash' ? st.cashForm : st.search;
      if (!target) return;
      target[key] = e.target.value;
      if (obj === 'search' || obj === 'cash') draw();
      if (obj === 'form' && key === 'address') suggestStreets();
    });
    root.addEventListener('change', async (e) => {
      if (e.target.dataset && e.target.dataset.loan) {
        const day = e.target.dataset.loan, amount = num(e.target.value), l = loanOf(day);
        delete st.loanDraft[day];
        await db.saveLoan(day, { amount, returned: Math.min(l.returned, amount) });
        g.UI.toast(root, amount ? `נרשמה הלוואה מהקופה ${money(amount)}` : 'ההלוואה נמחקה', amount ? 'הסכום יורד מהקופה עד שתחזיר' : '');
        return;
      }
      if (e.target.dataset && e.target.dataset.item != null && e.target.tagName === 'SELECT' && st.form) { const it = st.form.items[Number(e.target.dataset.item)]; if (it) { it.productId = e.target.value; draw(); } return; }
      if ((e.target.id === 'cam' || e.target.id === 'gal') && e.target.files && e.target.files[0] && st.product) {
        try { st.product.photo = await compress(e.target.files[0]); } catch (x) { st.product.err = 'לא הצלחתי לקרוא את התמונה'; }
        draw();
      }
    });
    // עדכון אזהרת המלאי בזמן הקלדה בלי לצייר מחדש את הטופס
    function updateShort() {
      const f = st.form; if (!f) return;
      const want = {};
      f.items.forEach((it) => { if (it.productId) want[it.productId] = (want[it.productId] || 0) + num(it.qty); });
      const html = Object.keys(want).map((id) => st.products.find((x) => x.id === id)).filter((p) => p && want[p.id] > num(p.qty)).map((p) => `<div class="warnline">במלאי יש רק ${num(p.qty)} ${esc(p.name)}</div>`).join('');
      root.querySelectorAll('.warnline').forEach((w) => w.remove());
      const sec = root.querySelector('.items');
      if (sec && html) sec.insertAdjacentHTML('afterend', html);
    }
    const fillSug = (html) => { const s = root.querySelector('#sug-addr'); if (s) { s.innerHTML = html; s.style.display = html ? 'block' : 'none'; } };
    async function suggestStreets() {
      const typed = (st.form.address || '').trim();
      if (typed.length < 1 || /\d/.test(typed) || !st.form.city.trim()) return fillSug('');
      const list = await g.UI.streetsOf(st.form.city);
      if (!st.form || (st.form.address || '').trim() !== typed) return;
      const hits = list.filter((x) => x.includes(typed)).slice(0, 8);
      fillSug(hits.map((x) => `<button type="button" data-a="pickStreet" data-v="${esc(x)}">${esc(x)}</button>`).join(''));
    }

    // כפתור חזרה של אנדרואיד
    g.handleBack = () => {
      const sc = root.querySelector(':scope > .scrim');
      if (sc) { sc.remove(); return true; }
      if (st.product) { st.product = null; draw(); return true; }
      if (st.cal) { st.cal = null; draw(); return true; }
      if (st.view) { actions.back(); return true; }
      if (st.tab !== 'orders') { actions.tab('orders'); return true; }
      if (st.day !== today()) { st.day = today(); draw(); return true; }
      return false;
    };
    g.onDbError = (e) => {
      if (e && e.code === 'permission-denied') { st.banner = 'אין הרשאה לנתונים. צריך לעדכן את חוקי Firestore (ראה הוראות ההתקנה).'; draw(); }
    };
    // מעבר לחצות כשהאפליקציה פתוחה: היום מתעדכן
    let lastToday = today();
    setInterval(() => { const t = today(); if (t !== lastToday) { if (st.day === lastToday) st.day = t; if (st.sumDay === lastToday) st.sumDay = t; lastToday = t; ensureMonth(t.slice(0, 7)); draw(); } }, 60000);

    let started = false;
    async function start() {
      draw();
      try { await db.ready(); } catch (e) {
        console.error(e);
        st.fatal = e && e.code === 'auth/operation-not-allowed' ? 'הכניסה עם אימייל וסיסמה כבויה ב-Firebase. צריך להפעיל אותה (ראה הוראות ההתקנה).' : 'אין חיבור לשרת. בדוק אינטרנט ונסה שוב.';
        return draw();
      }
      if (started) return;
      started = true;
      st.ready = true;
      db.watchProducts((ps) => { st.products = ps; draw(); });
      db.watchOpen((os) => { st.open = os; draw(); });
      db.watchLoans((ls) => { st.loans = ls; draw(); });
      ensureMonth(today().slice(0, 7));
      draw();
    }
    start();
    if (g.AndroidApp && g.AndroidApp.nativeUpdateAvailable) setTimeout(() => { if (g.AndroidApp.nativeUpdateAvailable()) g.showNativeUpdate(); }, 1500);
    return { st, draw };
  };
})(self);
