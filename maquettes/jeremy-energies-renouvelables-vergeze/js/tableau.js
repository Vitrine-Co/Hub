/* ==========================================================
   VOLTORA — tableau électrique vivant (page d'accueil)
   Le SVG dessine le matériel ; le canvas superposé dessine
   ce qui bouge : le courant dans les fils, les arcs à
   l'enclenchement, les étincelles, l'oscilloscope.
   Les valeurs (puissance, intensité, kWh, tension) sont
   calculées à partir des appareils réellement en marche.
   ========================================================== */
(() => {
  const svg = document.querySelector('.tableau');
  const cv = document.querySelector('.tableau-wrap .courant');
  if (!svg || !cv) return;
  const ctx = cv.getContext('2d');
  const hero = svg.closest('.hero');
  const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = svg) => r.querySelector(s);
  const $$ = (s, r = svg) => [...r.querySelectorAll(s)];

  /* ---------- Géométrie (coordonnées du viewBox 640 × 612) ---------- */
  const VB_W = 640;
  const CX = [170, 250, 330, 410, 490, 570];
  const X_N = 58, X_PH = 74, Y_BUS_N = 300, Y_BUS_PH = 312, Y_CHARGE = 470;
  // zones où le courant passe « dans » un appareil : on ne dessine pas les particules
  const caches = [[18, 60, 96, 104], [26, 184, 80, 96], [136, 424, 468, 20], ...CX.map(c => [c - 24, 330, 48, 90])];
  const cache = (x, y) => caches.some(([a, b, w, h]) => x > a && x < a + w && y > b && y < b + h);

  // Trajet de la phase (aller) et du neutre (retour) pour chaque circuit
  const trajet = pts => {
    const seg = []; let L = 0;
    for (let k = 1; k < pts.length; k++) {
      const [x1, y1] = pts[k - 1], [x2, y2] = pts[k];
      const l = Math.hypot(x2 - x1, y2 - y1); seg.push({ x1, y1, x2, y2, l, d: L }); L += l;
    }
    return { seg, L, at(s) {
      for (const g of seg) if (s <= g.d + g.l) { const t = (s - g.d) / g.l; return [g.x1 + (g.x2 - g.x1) * t, g.y1 + (g.y2 - g.y1) * t]; }
      const g = seg[seg.length - 1]; return [g.x2, g.y2];
    } };
  };
  const PH = CX.map(c => trajet([[X_PH, 36], [X_PH, Y_BUS_PH], [c + 6, Y_BUS_PH], [c + 6, Y_CHARGE]]));
  const NE = CX.map(c => trajet([[c - 6, Y_CHARGE], [c - 6, Y_BUS_N], [X_N, Y_BUS_N], [X_N, 36]]));
  const BUS = trajet([[X_PH, 280], [X_PH, Y_BUS_PH], [576, Y_BUS_PH]]);

  /* ---------- État ---------- */
  const dg = $('.dg');
  const brks = $$('.brk');
  const charges = $$('.charge');
  const pws = $$('.pw');
  const C = brks.map((b, i) => ({
    i, b, g: charges[i], pw: pws[i], type: charges[i].className.baseVal.match(/charge--(\w+)/)[1],
    ferme: false,     // levier du disjoncteur
    actif: false,     // l'appareil reçoit le courant (après l'arrivée de l'onde)
    niveau: 0,        // luminosité / chaleur (inertie)
    scintille: 0,
    charge: 0.38,     // batterie de la voiture
    pos: 0, sens: 0,  // volet : 0 fermé, 1 ouvert
    acc: 0,
  }));
  const P_NOM = [100, 150, 2400, 1500, 7400, 200];
  let dgFerme = false, pret = false;
  let parts = [], ondes = [], arcs = [], etincelles = [], flashs = [];
  let kwh = 4812.374, wh = 0, pAff = 0, tLed = 0, phase = 0;

  const alim = c => dgFerme && c.ferme;
  const puissance = c => {
    if (!c.actif) return 0;
    if (c.type === 'borne') return c.charge >= 1 ? 0 : P_NOM[4];
    if (c.type === 'volet') return c.sens ? P_NOM[5] : 0;
    return P_NOM[c.i];
  };

  /* ---------- Canvas ---------- */
  let k = 1;
  const dimension = () => {
    const r = cv.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    k = (r.width / VB_W) * dpr;
  };
  new ResizeObserver(dimension).observe(cv); dimension();

  /* ---------- Effets ---------- */
  const r = (a, b) => a + Math.random() * (b - a);
  // arc électrique : éclairs brisés recalculés à chaque image
  const arc = (x, y, taille, ms) => { if (!reduit) { arcs.push({ x, y, taille, fin: performance.now() + ms }); flashs.push({ x, y, rayon: taille * 5, t: 1 }); } };
  const gerbe = (x, y, n) => { if (reduit) return; for (let j = 0; j < n; j++) { const a = r(-Math.PI, 0), v = r(60, 220); etincelles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vie: r(.35, .8), t: 0 }); } };
  const eclair = (x1, y1, x2, y2, dep) => {
    let pts = [[x1, y1], [x2, y2]];
    for (let n = 0; n < 4; n++) {
      const nv = [pts[0]];
      for (let j = 1; j < pts.length; j++) {
        const [a, b] = pts[j - 1], [c, d] = pts[j];
        nv.push([(a + c) / 2 + r(-dep, dep), (b + d) / 2 + r(-dep, dep)], [c, d]);
      }
      pts = nv; dep /= 1.8;
    }
    return pts;
  };
  const trace = (pts) => { ctx.beginPath(); pts.forEach(([x, y], j) => j ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); };

  // onde de mise sous tension : une tête lumineuse qui file jusqu'à l'appareil
  const lancerOnde = (tr, vitesse, auBout) => { if (reduit) { auBout && auBout(); return; } ondes.push({ tr, s: 0, v: vitesse, auBout }); };

  // remplit le fil de particules pour un circuit (courant établi)
  const debit = p => 1.2 + 2.6 * Math.sqrt(p / 1000);
  const amorcer = c => {
    if (reduit) return;
    const p = puissance(c); if (!p) return;
    const pas = 85 / debit(p);
    for (const [tr, n] of [[PH[c.i], false], [NE[c.i], true]]) for (let s = r(0, pas); s < tr.L; s += pas * r(.7, 1.3)) parts.push({ i: c.i, n, s, a: 1 });
  };

  /* ---------- Actions ---------- */
  const majAria = () => {
    dg.setAttribute('aria-checked', String(dgFerme));
    C.forEach(c => c.b.setAttribute('aria-checked', String(c.ferme)));
  };
  const allumer = c => {
    c.actif = true;
    if (c.type === 'lum') c.scintille = 0.28;
    if (c.type === 'volet') c.sens = c.pos > 0.5 ? -1 : 1;
    amorcer(c);
  };
  const eteindre = c => {
    const p = puissance(c);
    c.actif = false; if (c.type === 'volet') c.sens = 0;
    parts.forEach(q => { if (q.i === c.i) q.mort = true; });
    ondes = ondes.filter(o => o.c !== c);
    return p;
  };
  const position = (c) => [CX[c.i] + 6, 324];

  const fermer = (c, auto) => {
    c.ferme = true; c.b.classList.add('on');
    if (dgFerme) {
      const [x, y] = position(c); arc(x, y, 9, 200); gerbe(x, y, 4);
      const o = { tr: PH[c.i], s: 0, v: 950, c, auBout: () => { if (alim(c)) allumer(c); } };
      if (reduit) allumer(c); else ondes.push(o);
    }
    majAria(); if (!auto) etat();
  };
  const ouvrir = c => {
    c.ferme = false; c.b.classList.remove('on');
    const p = eteindre(c);
    if (dgFerme && p > 0) { const [x, y] = position(c); arc(x, y, 6 + Math.min(p / 600, 12), 120 + Math.min(p / 30, 220)); gerbe(x, y, Math.min(2 + p / 400, 18)); }
    majAria(); etat();
  };
  const fermerDG = () => {
    dgFerme = true; dg.classList.add('on'); svg.classList.add('alim');
    arc(X_PH, 248, 16, 320); gerbe(X_PH, 248, 22);
    lancerOnde(BUS, 900);
    C.filter(c => c.ferme).forEach(c => lancerOnde(PH[c.i], 950, () => { if (alim(c)) allumer(c); }));
    majAria(); etat();
  };
  const ouvrirDG = () => {
    const ptot = C.reduce((t, c) => t + puissance(c), 0);
    dgFerme = false; dg.classList.remove('on'); svg.classList.remove('alim');
    C.forEach(eteindre); ondes = [];
    if (ptot > 0) { arc(X_PH, 248, 14 + Math.min(ptot / 500, 16), 260); gerbe(X_PH, 248, 12 + Math.min(ptot / 300, 30)); }
    majAria(); etat();
  };

  const etat = () => {
    const n = C.filter(alim).length;
    svg.classList.toggle('vivant', dgFerme && n > 0);
    hero && hero.classList.toggle('coupe', pret && !dgFerme);
    $('.etat').textContent = dgFerme ? `${n}/6 circuits sous tension` : 'Disjoncteur général ouvert';
  };

  const basculer = g => {
    if (!pret) return;
    if (g === dg) return dgFerme ? ouvrirDG() : fermerDG();
    const c = C[+g.dataset.i]; c.ferme ? ouvrir(c) : fermer(c);
  };
  [dg, ...brks].forEach(g => {
    g.addEventListener('click', () => basculer(g));
    g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); basculer(g); } });
  });

  /* ---------- Appareils : rendu de l'état physique ---------- */
  const mix = (a, b, t) => {
    const h = x => [1, 3, 5].map(j => parseInt(x.slice(j, j + 2), 16));
    const [r1, g1, b1] = h(a), [r2, g2, b2] = h(b);
    return `rgb(${Math.round(r1 + (r2 - r1) * t)},${Math.round(g1 + (g2 - g1) * t)},${Math.round(b1 + (b2 - b1) * t)})`;
  };
  const fr = (n, d = 1) => n.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const watts = p => p >= 1000 ? fr(p / 1000) + ' kW' : Math.round(p) + ' W';

  const physique = (c, dt) => {
    const cible = c.actif ? 1 : 0;
    // inertie : la lampe s'allume vite et garde une lueur, la plaque et le radiateur chauffent et refroidissent lentement
    const tau = { lum: c.actif ? .06 : .35, tv: .1, plaque: c.actif ? 2.2 : 5, radia: c.actif ? 2.8 : 6, borne: .3, volet: .3 }[c.type];
    c.niveau += (cible - c.niveau) * (1 - Math.exp(-dt / tau));
    if (c.type === 'lum') {
      let b = c.niveau;
      if (c.scintille > 0) { c.scintille -= dt; b *= r(.25, 1); }
      $('.verre', c.g).setAttribute('fill', mix('#2A2E35', '#FFF1C2', b));
      $('.filament', c.g).setAttribute('stroke', mix('#6A6F77', '#FFFFFF', b));
      $('.halo', c.g).setAttribute('opacity', (b * .95).toFixed(3));
    } else if (c.type === 'tv') {
      c.g.classList.toggle('on', c.actif);
    } else if (c.type === 'plaque') {
      $$('.zone', c.g).forEach(z => z.setAttribute('stroke', mix('#3A3F47', '#FF5A1F', c.niveau)));
      $$('.zone-g', c.g).forEach(z => z.setAttribute('opacity', (c.niveau * .9).toFixed(3)));
    } else if (c.type === 'radia') {
      $$('.ailette', c.g).forEach(a => a.setAttribute('fill', mix('#5A606A', '#D9653A', c.niveau)));
      $$('.onde', c.g).forEach(o => o.setAttribute('opacity', (c.niveau * .9).toFixed(3)));
    } else if (c.type === 'borne') {
      if (c.actif && c.charge < 1) c.charge = Math.min(1, c.charge + dt * .018);
      c.g.classList.toggle('on', c.actif && c.charge < 1);
      c.g.classList.toggle('plein', c.actif && c.charge >= 1);
      $('.jauge', c.g).setAttribute('width', (38 * c.charge).toFixed(1));
    } else if (c.type === 'volet') {
      if (c.actif && c.sens) {
        c.pos += c.sens * dt / 3.2;
        if (c.pos >= 1 || c.pos <= 0) { c.pos = Math.max(0, Math.min(1, c.pos)); c.sens = 0; parts.forEach(q => { if (q.i === c.i) q.mort = true; }); }
      }
      $('.tablier', c.g).setAttribute('transform', `translate(0 ${(-c.pos * 62).toFixed(2)})`);
    }
    // texte de consommation sous l'appareil
    const p = puissance(c);
    let t = watts(p);
    if (c.type === 'borne') { if (c.actif && c.charge >= 1) t = 'chargée'; const pc = Math.floor(c.charge * 100) + ' %', e = $('.pct', c.g); if (e.textContent !== pc) e.textContent = pc; }
    if (c.type === 'volet' && !c.sens) t = c.pos > .99 ? 'ouvert' : c.pos < .01 ? 'fermé' : 'arrêté';
    if (c.pw.textContent !== t) c.pw.textContent = t;
    c.pw.classList.toggle('actif', p > 0);
  };

  /* ---------- Boucle ---------- */
  let dernier = performance.now(), tTexte = 0, visible = true, tourne = false;
  const boucle = (now) => {
    const dt = Math.min((now - dernier) / 1000, .05); dernier = now;
    C.forEach(c => physique(c, dt));
    const ptot = C.reduce((t, c) => t + puissance(c), 0);

    // compteur : impulsion lumineuse toutes les 1 Wh, comme un vrai Linky
    wh += ptot * dt / 3600; kwh += ptot * dt / 3.6e6;
    if (wh >= 1) { wh -= Math.floor(wh); tLed = now + 70; }
    $('.linky .led').classList.toggle('clic', now < tLed);
    pAff += (ptot - pAff) * (1 - Math.exp(-dt / .25));
    const I = pAff / 230, V = 232.4 - pAff / 1000 * .38;

    tTexte -= dt;
    if (tTexte <= 0 && pret) {
      tTexte = .12;
      $('.lcd-kw').textContent = fr(pAff / 1000, 2);
      $('.lcd-kwh').textContent = kwh.toLocaleString('fr-FR', { minimumIntegerDigits: 6, minimumFractionDigits: 3, maximumFractionDigits: 3, useGrouping: false }) + ' kWh';
      $('.m-a').textContent = fr(I + (I > .1 ? r(-.08, .08) : 0)) + ' A';
      const ratio = Math.min(pAff / 12000, 1);
      $('.jauge-p').setAttribute('width', (96 * ratio).toFixed(1));
      $('.jauge-p').setAttribute('fill', ratio > .85 ? '#E0673A' : ratio > .6 ? '#E6C014' : '#5DB96B');
      $('.m-pct').textContent = Math.round(ratio * 100) + ' %';
      $('.m-v').textContent = (dgFerme ? fr(V + r(-.3, .3)) : fr(232.4)) + ' V';
    }

    // création des particules : débit proportionnel au courant du circuit
    C.forEach(c => {
      const p = puissance(c); if (!p || reduit) return;
      c.acc += dt * debit(p);
      while (c.acc >= 1) { c.acc -= 1; parts.push({ i: c.i, n: false, s: 0, a: 1 }, { i: c.i, n: true, s: 0, a: 1 }); }
    });

    /* --- dessin --- */
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.globalCompositeOperation = 'lighter';

    // particules (électrons) : jaune sur la phase, bleu pâle sur le neutre
    const v = 85;
    parts = parts.filter(q => {
      q.s += v * dt; if (q.mort) q.a -= dt * 7;
      const tr = q.n ? NE[q.i] : PH[q.i];
      if (q.s > tr.L || q.a <= 0) return false;
      const [x, y] = tr.at(q.s);
      if (cache(x, y)) return true;
      ctx.globalAlpha = q.a * (q.n ? .5 : 1);
      ctx.fillStyle = q.n ? 'rgba(120,170,255,.25)' : 'rgba(255,215,90,.28)';
      ctx.beginPath(); ctx.arc(x, y, 3.6, 0, 6.283); ctx.fill();
      ctx.fillStyle = q.n ? '#BFD6FF' : '#FFF6C8';
      ctx.beginPath(); ctx.arc(x, y, 1.35, 0, 6.283); ctx.fill();
      return true;
    });
    ctx.globalAlpha = 1;

    // ondes de mise sous tension (tête brillante + traînée)
    ondes = ondes.filter(o => {
      o.s += o.v * dt;
      for (let j = 0; j < 14; j++) {
        const s = o.s - j * 5; if (s < 0 || s > o.tr.L) continue;
        const [x, y] = o.tr.at(s); if (cache(x, y)) continue;
        const f = 1 - j / 14;
        ctx.fillStyle = `rgba(255,236,150,${.22 * f})`; ctx.beginPath(); ctx.arc(x, y, 7 * f + 2, 0, 6.283); ctx.fill();
        ctx.fillStyle = `rgba(255,255,240,${f})`; ctx.beginPath(); ctx.arc(x, y, 2.2 * f + .6, 0, 6.283); ctx.fill();
      }
      if (o.s - 70 > o.tr.L) { o.auBout && o.auBout(); return false; }
      return true;
    });

    // arcs électriques
    arcs = arcs.filter(a => {
      if (now > a.fin) return false;
      for (let j = 0; j < 3; j++) {
        const pts = eclair(a.x + r(-2, 2), a.y - a.taille, a.x + r(-a.taille, a.taille), a.y + a.taille * r(.2, .9), a.taille * .7);
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(120,160,255,.45)'; ctx.lineWidth = 4.5; trace(pts);
        ctx.strokeStyle = 'rgba(220,235,255,.95)'; ctx.lineWidth = 1.3; trace(pts);
      }
      return true;
    });
    flashs = flashs.filter(f => {
      f.t -= dt * 4; if (f.t <= 0) return false;
      const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.rayon);
      g.addColorStop(0, `rgba(200,220,255,${.55 * f.t})`); g.addColorStop(1, 'rgba(200,220,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, f.y, f.rayon, 0, 6.283); ctx.fill();
      return true;
    });
    // étincelles (gravité)
    etincelles = etincelles.filter(e => {
      e.t += dt; if (e.t > e.vie) return false;
      const x0 = e.x, y0 = e.y;
      e.vy += 520 * dt; e.x += e.vx * dt; e.y += e.vy * dt;
      ctx.strokeStyle = `rgba(255,${Math.round(200 - 120 * e.t / e.vie)},80,${1 - e.t / e.vie})`;
      ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(e.x, e.y); ctx.stroke();
      return true;
    });

    // oscilloscope : sinusoïde 50 Hz (ralentie), amplitude = courant consommé
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.lineWidth = .6;
    for (let y = 356; y <= 410; y += 13.5) { ctx.beginPath(); ctx.moveTo(24, y); ctx.lineTo(108, y); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(66, 352); ctx.lineTo(66, 412); ctx.stroke();
    phase += dt * (reduit ? 0 : 5.5);
    const A = dgFerme ? 1.5 + 24 * Math.min(I / 51, 1) : 0;
    ctx.globalCompositeOperation = 'lighter';
    for (const [lw, col] of [[4, 'rgba(255,215,90,.25)'], [1.4, '#FFE36A']]) {
      ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath();
      for (let x = 24; x <= 108; x += 1.5) { const y = 383 - A * Math.sin((x - 24) / 84 * 4 * Math.PI - phase); x === 24 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';

    if (visible && !document.hidden) requestAnimationFrame(boucle); else tourne = false;
  };
  const relancer = () => { if (!tourne && visible && !document.hidden) { tourne = true; dernier = performance.now(); requestAnimationFrame(boucle); } };
  document.addEventListener('visibilitychange', relancer);

  /* ---------- Séquence d'ouverture ---------- */
  const attendre = ms => new Promise(res => setTimeout(res, ms));
  const demarrer = async () => {
    if (reduit) {
      svg.classList.add('trace'); pret = true;
      dgFerme = true; dg.classList.add('on'); svg.classList.add('alim');
      C.forEach(c => { c.ferme = true; c.b.classList.add('on'); c.actif = true; c.niveau = 1; if (c.type === 'volet') c.pos = 1; });
      majAria(); etat(); relancer(); return;
    }
    relancer();
    await attendre(60); svg.classList.add('trace');
    await attendre(450); $('.lcd-kw').textContent = '88,88';   // test des segments de l'écran, comme au branchement
    await attendre(450); pret = true; tTexte = 0;
    await attendre(250); fermerDG();
    await attendre(700);
    for (const c of C) { fermer(c, true); await attendre(420); }
    etat();
  };
  majAria(); etat();
  if ('IntersectionObserver' in window) {
    let lance = false;
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !lance && e.intersectionRatio >= .4) { lance = true; demarrer(); }
      if (lance) relancer();
    }, { threshold: [0, .4] }).observe(svg);
  } else demarrer();
})();
