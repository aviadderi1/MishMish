// דוחות PDF של האפליקציה האישית: דוח יום ודוח מלאי. משתמש בכותב ה-PDF של report.js.
(function (g) {
  const W = 1240, H = 1754, M = 90;
  const money = (n) => '₪' + Number(n || 0).toLocaleString('he-IL');
  const LABEL = { new: 'פתוחה', sent: 'פתוחה', paid: 'נמסר ושולם', failed: 'לא נמסר' };
  const dateLabel = (day) => new Date(day + 'T12:00').toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const stamp = () => new Date().toLocaleString('he-IL', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  function page() {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, W, H);
    x.direction = 'rtl'; x.textBaseline = 'middle';
    const text = (s, px, py, font, color = '#15231D', align = 'right') => { x.font = font + ' Rubik, sans-serif'; x.fillStyle = color; x.textAlign = align; x.fillText(s, px, py); };
    const fit = (t, w, font) => {
      x.font = font + ' Rubik, sans-serif'; t = String(t == null ? '' : t);
      if (x.measureText(t).width <= w) return t;
      while (t && x.measureText(t + '…').width > w) t = t.slice(0, -1);
      return t + '…';
    };
    const done = () => new Promise((res) => c.toBlob((b) => b.arrayBuffer().then((a) => res(new Uint8Array(a))), 'image/jpeg', 0.92));
    return { c, x, text, fit, done };
  }
  function head(p, title, sub) {
    p.text(title, W - M, 120, '700 56px', '#123C2F');
    p.text(sub, W - M, 180, '400 30px', '#56635C');
    p.text('MishMish', M, 120, '600 38px', '#15231D', 'left');
    p.x.fillStyle = '#123C2F'; p.x.fillRect(M, 220, W - 2 * M, 6);
  }
  function foot(p, n, of) {
    p.x.fillStyle = '#D5DAD4'; p.x.fillRect(M, H - 100, W - 2 * M, 2);
    p.text('הופק ב-' + stamp(), W - M, H - 70, '400 23px', '#56635C');
    p.text(`עמוד ${n} מתוך ${of}`, M, H - 70, '400 23px', '#56635C', 'left');
  }
  async function fonts() {
    if (document.fonts && document.fonts.load) await Promise.all(['400', '500', '600', '700'].map((w) => document.fonts.load(`${w} 20px Rubik`, 'אב').catch(() => {})));
  }
  const chunk = (rows, n) => { const out = []; for (let i = 0; i < rows.length; i += n) out.push(rows.slice(i, i + n)); return out.length ? out : [[]]; };
  const loadImg = (src) => new Promise((res) => { if (!src) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });

  // דוח יום: כל ההזמנות של היום וסיכום
  const DCOLS = [['#', 60], ['לקוח', 250], ['עיר', 190], ['מוצר', 290], ['סטטוס', 170], ['סכום', 100]];
  async function dayPdf(day, orders, cash, loan) {
    await fonts();
    const paid = orders.filter((o) => o.status === 'paid');
    const pages = chunk(orders, 24);
    if (pages[pages.length - 1].length > 8) pages.push([]);
    const jpegs = [];
    for (let i = 0; i < pages.length; i++) {
      const p = page();
      head(p, 'דוח יום', dateLabel(day));
      let y = 260; const rowH = 58;
      p.x.fillStyle = '#123C2F'; p.x.fillRect(M, y, W - 2 * M, rowH);
      let rx = W - M - 14;
      DCOLS.forEach(([n, w], k) => { p.text(n, k === 5 ? M + 14 : rx, y + rowH / 2, '600 27px', '#FFFFFF', k === 5 ? 'left' : 'right'); rx -= w; });
      y += rowH;
      pages[i].forEach((o, n) => {
        let cx = W - M - 14;
        const cells = [String(i * 24 + n + 1), o.customer, o.city, g.orderLabel(o), LABEL[o.status] || '', money(o.amount)];
        cells.forEach((cell, k) => {
          const w = DCOLS[k][1], font = (k === 1 || k === 5 ? '500' : '400') + ' 26px';
          const ink = k === 4 && o.status !== 'paid' ? '#A33E0B' : '#15231D';
          p.text(k === 5 ? cell : p.fit(cell, w - 14, font), k === 5 ? M + 14 : cx, y + rowH / 2, font, ink, k === 5 ? 'left' : 'right');
          cx -= w;
        });
        y += rowH;
        p.x.fillStyle = '#D5DAD4'; p.x.fillRect(M, y - 1, W - 2 * M, 2);
      });
      if (i === pages.length - 1) {
        y += 50;
        const open = orders.filter((o) => o.status !== 'paid');
        const lines = [['משלוחים שנמסרו', `${paid.length} מתוך ${orders.length}`], ['נגבה במזומן', money(paid.reduce((s, o) => s + Number(o.amount || 0), 0))], ['לא נגבה', money(open.reduce((s, o) => s + Number(o.amount || 0), 0))], [`מחירי משלוח לנהג (${paid.length})`, money(paid.reduce((s, o) => s + Number(o.fee || 0), 0))]];
        const boxW = 640;
        lines.forEach(([a, b], k) => {
          if (k === 1) { p.x.fillStyle = '#DDF0E8'; p.x.fillRect(M, y, boxW, 72); }
          p.x.strokeStyle = '#D5DAD4'; p.x.lineWidth = 2; p.x.strokeRect(M, y, boxW, 72);
          p.text(a, M + boxW - 22, y + 36, '400 30px');
          p.text(b, M + 22, y + 36, '700 32px', '#15231D', 'left');
          y += 72;
        });
        const lo = loan && loan.amount ? loan : null;
        if (lo) {
          [['הלוואה מהקופה', money(lo.amount)], ['הוחזר לקופה', money(lo.returned)]].forEach(([a, b]) => {
            p.x.fillStyle = '#FBE3E1'; p.x.fillRect(M, y, boxW, 72);
            p.text(a, M + boxW - 22, y + 36, '400 30px', '#A1251B'); p.text(b, M + 22, y + 36, '700 32px', '#A1251B', 'left'); y += 72;
          });
        }
        if (cash) {
          const d = (cash.total || 0) - (paid.reduce((s, o) => s + Number(o.amount || 0), 0) - (lo ? lo.open : 0));
          [['נספר בקופה', money(cash.total)], [d === 0 ? 'הפרש' : d < 0 ? 'חסר בקופה' : 'עודף בקופה', money(Math.abs(d))]].forEach(([a, b], k) => {
            if (k === 1) { p.x.fillStyle = d === 0 ? '#DDF0E8' : '#F9E7D8'; p.x.fillRect(M, y, boxW, 72); }
            p.x.strokeStyle = '#D5DAD4'; p.x.lineWidth = 2; p.x.strokeRect(M, y, boxW, 72);
            p.text(a, M + boxW - 22, y + 36, '400 30px', k === 1 && d ? '#6F2D08' : '#15231D');
            p.text(b, M + 22, y + 36, '700 32px', k === 1 && d ? '#6F2D08' : '#15231D', 'left');
            y += 72;
          });
        }
        const out = {};
        paid.forEach((o) => g.orderItems(o).forEach((i) => { out[i.product] = (out[i.product] || 0) + (Number(i.qty) || 0); }));
        const names = Object.keys(out);
        if (names.length) {
          y += 50;
          p.text('יצא מהמלאי', W - M, y, '700 32px', '#123C2F'); y += 50;
          names.forEach((n) => { p.text(p.fit(n, 700, '400 28px'), W - M, y, '400 28px'); p.text(String(out[n]), W - M - 760, y, '700 28px', '#15231D', 'left'); y += 46; });
        }
      }
      foot(p, i + 1, pages.length);
      jpegs.push(await p.done());
    }
    return g.Report.makePdf(jpegs);
  }

  // דוח מלאי: תמונה, שם וכמות לכל מוצר
  async function stockPdf(products) {
    await fonts();
    const rows = [...products];
    const imgs = await Promise.all(rows.map((r) => loadImg(r.photo)));
    const per = 15, pages = chunk(rows.map((r, i) => ({ r, img: imgs[i], n: i + 1 })), per);
    const total = rows.reduce((s, r) => s + (Number(r.qty) || 0), 0);
    const when = new Date().toLocaleString('he-IL', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const jpegs = [];
    for (let i = 0; i < pages.length; i++) {
      const p = page();
      head(p, 'דוח מלאי', 'נכון ל-' + when);
      let y = 260; const hh = 58, rowH = 86;
      p.x.fillStyle = '#123C2F'; p.x.fillRect(M, y, W - 2 * M, hh);
      p.text('#', W - M - 14, y + hh / 2, '600 27px', '#FFFFFF');
      p.text('תמונה', W - M - 80, y + hh / 2, '600 27px', '#FFFFFF');
      p.text('מוצר', W - M - 230, y + hh / 2, '600 27px', '#FFFFFF');
      p.text('כמות במלאי', M + 14, y + hh / 2, '600 27px', '#FFFFFF', 'left');
      y += hh;
      pages[i].forEach(({ r, img, n }) => {
        p.text(String(n), W - M - 14, y + rowH / 2, '400 27px');
        const s = 66, ix = W - M - 80 - s, iy = y + (rowH - s) / 2;
        if (img) {
          const k = Math.max(s / img.width, s / img.height), sw = s / k, sh = s / k;
          p.x.save(); p.x.beginPath(); p.x.rect(ix, iy, s, s); p.x.clip();
          p.x.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, ix, iy, s, s); p.x.restore();
        } else { p.x.fillStyle = '#E3E7E1'; p.x.fillRect(ix, iy, s, s); }
        p.text(p.fit(r.name, 600, '500 28px'), W - M - 230, y + rowH / 2, '500 28px');
        p.text(String(r.qty || 0), M + 14, y + rowH / 2, '700 32px', Number(r.qty) <= 0 ? '#A33E0B' : '#15231D', 'left');
        y += rowH;
        p.x.fillStyle = '#D5DAD4'; p.x.fillRect(M, y - 1, W - 2 * M, 2);
      });
      if (i === pages.length - 1) {
        y += 40;
        const bw = 560, bx = M;
        p.x.fillStyle = '#E1ECF7'; p.x.fillRect(bx, y, bw, 76);
        p.text('סך הכול יחידות', bx + bw - 22, y + 38, '700 30px');
        p.text(String(total), bx + 22, y + 38, '700 32px', '#15231D', 'left');
        p.text(`${rows.length} מוצרים`, W - M, y + 38, '400 28px', '#56635C');
      }
      foot(p, i + 1, pages.length);
      jpegs.push(await p.done());
    }
    return g.Report.makePdf(jpegs);
  }

  g.SoloReport = {
    day: async (day, orders, share, cash, loan) => g.Report.deliver(await dayPdf(day, orders, cash, loan), `דוח-יום-${day}.pdf`, share),
    stock: async (products, share) => g.Report.deliver(await stockPdf(products), `דוח-מלאי-${new Date().toISOString().slice(0, 10)}.pdf`, share),
    dayPdf, stockPdf
  };
})(self);
