// שכבת הנתונים של האפליקציה האישית: Firebase, או מצב הדגמה מקומי (?demo) לבדיקות.
(function (g) {
  const pad = (n) => String(n).padStart(2, '0');
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const digits = (s) => String(s || '').replace(/\D/g, '');
  const OPEN = ['new', 'sent'];
  const isOpen = (o) => OPEN.includes(o.status);
  // המוצרים של הזמנה: רשימת items, או מוצר יחיד בהזמנות ישנות
  const itemsOf = (o) => (Array.isArray(o.items) && o.items.length ? o.items : (o.productId || o.product ? [{ productId: o.productId || null, product: o.product || '', qty: Number(o.qty) || 0 }] : []));
  g.orderItems = itemsOf;
  g.orderLabel = (o) => itemsOf(o).map((i) => (i.product || '') + (Number(i.qty) > 0 ? ` × ${i.qty}` : '')).join(', ');
  // כניסה אוטומטית בלי סיסמה: חשבון קבוע של האפליקציה
  const APP_EMAIL = 'app@mishmish.app';
  const APP_PASS = 'mishmish-solo-2026';

  /* ---------- מצב הדגמה ---------- */
  const KEY = 'mishmish-solo-demo-v1';
  function seed() {
    const today = dayKey();
    const d = (n) => { const x = new Date(); x.setDate(x.getDate() - n); return dayKey(x); };
    const products = [['p1', 'מארז פרימיום', 14, '#B8733A'], ['p2', 'מארז משפחתי', 3, '#6E8B3D'], ['p3', 'מארז בסיסי', 22, '#8A6A9E'], ['p4', 'בקבוק שמן זית', 40, '#5E7F92']]
      .map(([id, name, qty, color]) => ({ id, name, qty, photo: swatch(color), createdAt: 1 }));
    const o = (id, customer, phone, city, address, productId, qty, amount, status, day) => ({ id, customer, phone, city, address, productId, product: products.find((p) => p.id === productId).name, qty, amount, status, day, createdAt: Date.now() });
    const orders = [
      o('o1', 'יוסי כהן', '052-000-0102', 'קריית אתא', 'הגפן 7', 'p3', 1, 150, 'new', today),
      o('o2', 'נועה לוי', '052-000-0101', 'חיפה', 'הנשיא 12', 'p1', 2, 480, 'new', today),
      o('o3', 'רונית מזרחי', '052-000-0103', 'עכו', 'בן עמי 3', 'p2', 1, 320, 'paid', today),
      o('o4', 'תמר גל', '052-000-0104', 'נהריה', 'הגעתון 20', 'p3', 1, 240, 'paid', d(2)),
      o('o5', 'אבי שני', '052-000-0105', 'קריית ים', 'שד׳ ירושלים 9', 'p1', 1, 370, 'paid', d(2)),
      o('o6', 'ליאת רז', '052-000-0106', 'עפולה', 'החשמונאים 5', 'p4', 4, 440, 'failed', d(3))
    ];
    return { products, orders, cash: {}, seq: 100 };
  }
  function swatch(color) {
    const c = document.createElement('canvas'); c.width = c.height = 120;
    const x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, 120, 120);
    return c.toDataURL('image/jpeg', 0.8);
  }

  function demoDB() {
    let s;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { s = null; }
    if (!s) s = seed();
    if (!s.cash) s.cash = {};
    const subs = new Set();
    const commit = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* בזיכרון */ } subs.forEach((f) => f()); };
    const watch = (fn, cb) => { const run = () => cb(JSON.parse(JSON.stringify(fn()))); subs.add(run); setTimeout(run, 0); return () => subs.delete(run); };
    const id = () => 'x' + (++s.seq);
    const order = (oid) => s.orders.find((o) => o.id === oid);
    const prod = (pid) => s.products.find((p) => p.id === pid);
    // sign -1 במסירה: יורד מהמלאי ונספר כ"יצא"; sign 1 בהחזרה
    const move = (o, sign) => itemsOf(o).forEach((i) => { const p = i.productId && prod(i.productId); const q = Number(i.qty) || 0; if (p) { p.qty += sign * q; p.out = (Number(p.out) || 0) - sign * q; } });
    return {
      demo: true, today: dayKey, digits, isOpen,
      ready: () => Promise.resolve(),
      reset() { s = seed(); commit(); },
      watchProducts: (cb) => watch(() => s.products, cb),
      watchOpen: (cb) => watch(() => s.orders.filter(isOpen), cb),
      watchRange: (from, to, cb) => watch(() => s.orders.filter((o) => o.day >= from && o.day <= to), cb),
      async allOrders() { return JSON.parse(JSON.stringify(s.orders)); },
      async saveOrder(o) {
        if (o.id) { Object.assign(order(o.id), o); commit(); return o.id; }
        const n = { ...o, id: id(), status: 'new', day: dayKey(), createdAt: Date.now() };
        s.orders.push(n); commit(); return n.id;
      },
      async deleteOrder(oid) { s.orders = s.orders.filter((o) => o.id !== oid); commit(); },
      async markPaid(oid) { const o = order(oid); Object.assign(o, { status: 'paid', day: dayKey(), doneAt: Date.now() }); move(o, -1); commit(); },
      async markFailed(oid, reason) { Object.assign(order(oid), { status: 'failed', failReason: reason, day: dayKey(), doneAt: Date.now() }); commit(); },
      async reopen(oid) { const o = order(oid); if (o.status === 'paid') move(o, 1); Object.assign(o, { status: 'new', failReason: null, day: dayKey() }); commit(); },
      async saveProduct(p) {
        if (p.id) Object.assign(prod(p.id), p); else s.products.push({ ...p, id: id(), createdAt: Date.now() });
        commit();
      },
      async deleteProduct(pid) { s.products = s.products.filter((p) => p.id !== pid); commit(); },
      async addQty(pid, delta) { prod(pid).qty += delta; commit(); },
      watchCash: (day, cb) => watch(() => s.cash[day] || null, cb),
      async saveCash(day, c) { s.cash[day] = { ...c, day, countedAt: Date.now() }; commit(); },
      async counts() { return { orders: s.orders.length, products: s.products.length }; },
      async resetAll() { s = { products: [], orders: [], cash: {}, loans: {}, seq: s.seq }; commit(); },
      watchLoans: (cb) => watch(() => Object.values(s.loans || {}), cb),
      async saveLoan(day, l) { if (!s.loans) s.loans = {}; s.loans[day] = { ...(s.loans[day] || {}), ...l, day }; commit(); }
    };
  }

  /* ---------- Firebase ---------- */
  function fireDB() {
    const fb = g.firebase;
    if (!fb.apps.length) fb.initializeApp(g.APP_CONFIG.firebase);
    const auth = fb.auth(), fs = fb.firestore();
    fs.enablePersistence({ synchronizeTabs: true }).catch(() => {});
    const col = (n) => fs.collection(n);
    const docs = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const inc = (n) => fb.firestore.FieldValue.increment(n);
    const now = () => fb.firestore.FieldValue.serverTimestamp();
    const ms = (t) => (t && t.toMillis ? t.toMillis() : Number(t) || Date.now());
    const live = (q, cb) => q.onSnapshot((snap) => cb(docs(snap)), (e) => { console.error(e); g.onDbError && g.onDbError(e); });
    // בלי קליטה Firestore שומר מקומית וממשיך: לא מחכים לשרת יותר משנייה וחצי
    const quick = (p) => { p.catch((e) => { console.error(e); g.onDbError && g.onDbError(e); }); return Promise.race([p, new Promise((r) => setTimeout(r, 1500))]); };
    let readyP = null;
    const ready = () => readyP || (readyP = new Promise((resolve, reject) => {
      const off = auth.onAuthStateChanged(async (u) => {
        if (u) { off(); resolve(); return; }
        try { await auth.signInWithEmailAndPassword(APP_EMAIL, APP_PASS); } catch (e) {
          try { await auth.createUserWithEmailAndPassword(APP_EMAIL, APP_PASS); } catch (e2) { off(); readyP = null; reject(e2); }
        }
      });
    }));
    const stockBatch = async (oid, fields, sign) => {
      const ref = col('orders').doc(oid);
      const snap = await ref.get();
      const o = snap.data() || {};
      const b = fs.batch();
      b.update(ref, fields);
      if (sign) {
        for (const i of itemsOf(o)) {
          const q = Number(i.qty) || 0;
          if (!i.productId || !q) continue;
          const pref = col('products').doc(i.productId);
          if ((await pref.get()).exists) b.update(pref, { qty: inc(sign * q), out: inc(-sign * q) }); // מוצר שנמחק לא נוצר מחדש
        }
      }
      return b.commit();
    };
    return {
      demo: false, today: dayKey, digits, isOpen, ready,
      watchProducts: (cb) => live(col('products'), cb),
      watchOpen: (cb) => live(col('orders').where('status', 'in', OPEN), cb),
      watchRange: (from, to, cb) => live(col('orders').where('day', '>=', from).where('day', '<=', to), cb),
      async allOrders() { return docs(await col('orders').get()); },
      saveOrder(o) {
        const { id, ...f } = o;
        if (id) return quick(col('orders').doc(id).update(f)).then(() => id);
        const ref = col('orders').doc();
        return quick(ref.set({ ...f, status: 'new', day: dayKey(), createdAt: now() })).then(() => ref.id);
      },
      deleteOrder: (id) => quick(col('orders').doc(id).delete()),
      markPaid: (id) => quick(stockBatch(id, { status: 'paid', day: dayKey(), doneAt: now() }, -1)),
      markFailed: (id, reason) => quick(col('orders').doc(id).update({ status: 'failed', failReason: reason, day: dayKey(), doneAt: now() })),
      async reopen(id) {
        const snap = await col('orders').doc(id).get();
        const wasPaid = snap.exists && snap.data().status === 'paid';
        return quick(stockBatch(id, { status: 'new', failReason: null, day: dayKey() }, wasPaid ? 1 : 0));
      },
      saveProduct(p) {
        const { id, ...f } = p;
        if (id) return quick(col('products').doc(id).update(f));
        return quick(col('products').add({ ...f, createdAt: now() }));
      },
      deleteProduct: (id) => quick(col('products').doc(id).delete()),
      addQty: (id, delta) => quick(col('products').doc(id).update({ qty: inc(delta) })),
      // ספירת הקופה נשמרת באוסף reports, שההרשאות כבר מאפשרות
      watchCash: (day, cb) => col('reports').doc('cash_' + day).onSnapshot((d) => cb(d.exists ? { ...d.data(), countedAt: ms(d.data().countedAt) } : null), (e) => console.error(e)),
      saveCash: (day, c) => quick(col('reports').doc('cash_' + day).set({ ...c, day, kind: 'cash', countedAt: now() })),
      // הלוואות מהקופה: מסמך לכל יום, נשאר פתוח עד שמסמנים שהוחזר
      watchLoans: (cb) => live(col('reports').where('kind', '==', 'loan'), cb),
      saveLoan: (day, l) => quick(col('reports').doc('loan_' + day).set({ ...l, day, kind: 'loan' }, { merge: true })),
      async counts() {
        const [o, p] = await Promise.all([col('orders').get({ source: 'server' }), col('products').get({ source: 'server' })]);
        return { orders: o.size, products: p.size };
      },
      // איפוס: מוחק את כל המסמכים בכל האוספים של האפליקציה
      async resetAll() {
        for (const name of ['orders', 'products', 'reports', 'areas', 'drivers', 'tokens']) {
          const snap = await col(name).get({ source: 'server' });
          for (let i = 0; i < snap.docs.length; i += 400) {
            const b = fs.batch();
            snap.docs.slice(i, i + 400).forEach((d) => b.delete(d.ref));
            await b.commit();
          }
        }
      }
    };
  }

  g.createSoloDB = function () {
    const demo = /[?&]demo\b/.test(location.search) || !(g.APP_CONFIG && g.APP_CONFIG.firebase);
    return demo ? demoDB() : fireDB();
  };
})(self);
