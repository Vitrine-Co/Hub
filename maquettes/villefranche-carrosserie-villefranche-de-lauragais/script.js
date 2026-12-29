/* =====================================================================
   Villefranche Carrosserie · script unique (JavaScript vanilla, sans dépendance)
   Modules : menu, horaires (heure de Paris), pneu qui roule, panneau
   d'outils, formulaire de RDV, carte à la demande, apparitions.
   ===================================================================== */
(() => {
  'use strict';
  document.documentElement.classList.add('js');

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 767.98px)');
  const desktop = matchMedia('(min-width: 1024px)');
  const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select,textarea,[tabindex]:not([tabindex="-1"])';

  /* Piège le focus dans un conteneur (menu ouvert, panneau bas) */
  const trapFocus = (e, box, extra = []) => {
    if (e.key !== 'Tab') return;
    const items = [...extra, ...$$(FOCUSABLE, box)].filter(el => el.offsetParent !== null || el === document.activeElement);
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };

  /* ---------- 1. Menu mobile : sommaire plein écran ---------- */
  const burger = $('[data-burger]');
  const nav = $('#nav');
  if (burger && nav) {
    const setMenu = open => {
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Fermer le sommaire' : 'Ouvrir le sommaire');
      nav.classList.toggle('is-open', open);
      document.body.classList.toggle('nav-open', open);
      if (open) $('.nav-link', nav)?.focus();
    };
    burger.addEventListener('click', () => setMenu(burger.getAttribute('aria-expanded') !== 'true'));
    document.addEventListener('keydown', e => {
      if (!nav.classList.contains('is-open')) return;
      if (e.key === 'Escape') { setMenu(false); burger.focus(); }
      else trapFocus(e, nav, [burger]);
    });
    // Un lien d'ancre sur la même page referme le menu
    nav.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
    desktop.addEventListener?.('change', () => setMenu(false));
  }

  /* ---------- 2. Horaires : ouvert / fermé à l'heure de Paris ---------- */
  // Créneaux en minutes depuis minuit, par jour (0 = dimanche)
  const SLOTS = { 0: [], 1: [[480, 720], [840, 1110]], 2: [[480, 720], [840, 1110]], 3: [[480, 720], [840, 1110]],
    4: [[480, 720], [840, 1110]], 5: [[480, 720], [840, 1110]], 6: [[480, 720]] };
  const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const hm = m => `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`;

  // Date et heure actuelles à Paris, quel que soit le fuseau du visiteur
  const parisNow = () => {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short'
    }).formatToParts(new Date()).map(p => [p.type, p.value]));
    const wd = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[parts.weekday];
    return { day: wd, min: (+parts.hour % 24) * 60 + +parts.minute, iso: `${parts.year}-${parts.month}-${parts.day}` };
  };

  const statusText = () => {
    const { day, min } = parisNow();
    const now = SLOTS[day].find(([a, b]) => min >= a && min < b);
    if (now) return { open: true, text: `Ouvert en ce moment · ferme à ${hm(now[1])}` };
    const later = SLOTS[day].find(([a]) => a > min);
    if (later) return { open: false, text: `Fermé pour l’instant · ouvre à ${hm(later[0])}` };
    for (let i = 1; i <= 7; i++) {
      const d = (day + i) % 7;
      if (SLOTS[d].length) return { open: false, text: `Fermé · ouvre ${i === 1 ? 'demain' : DAYS[d]} à ${hm(SLOTS[d][0][0])}` };
    }
    return { open: false, text: 'Fermé' };
  };

  const updateHours = () => {
    const st = statusText();
    const { day } = parisNow();
    $$('[data-status]').forEach(el => {
      el.textContent = st.text; el.hidden = false;
      el.classList.toggle('is-open', st.open); el.classList.toggle('is-closed', !st.open);
    });
    $$('[data-days]').forEach(tr => tr.classList.toggle('is-today', tr.dataset.days.split(' ').includes(String(day))));
    $$('[data-today]').forEach(el => {
      const s = SLOTS[day];
      el.textContent = s.length ? `Aujourd’hui : ${s.map(([a, b]) => `${hm(a)}–${hm(b)}`).join(' · ')}` : "Aujourd’hui : fermé, on rouvre lundi à 8h";
    });
  };
  updateHours();
  setInterval(updateHours, 60000);

  /* ---------- 3. Pneu qui roule : rotation = distance / rayon ---------- */
  const tire = $('[data-tire]');
  const track = $('[data-track]');
  if (tire && track) {
    const spin = $$('[data-spin]', tire);
    const coupe = $('.coupe');
    let x0 = 0, course = 0, radius = 1, range = 1, hideAt = Infinity, lastX = 0, far = false, ticking = false;

    const measure = () => {
      const tw = track.clientWidth, d = tire.offsetWidth;
      const m = mobile.matches;
      const from = parseFloat(tire.dataset.from || 0), to = parseFloat((m && tire.dataset.toM) || tire.dataset.to || .62);
      radius = d / 2;
      x0 = from * (tw - d);
      // Mobile : le pneu traverse toute la piste et sort du cadre (course = largeur de piste, ~ 215°)
      course = m ? to * tw : (to - from) * (tw - d);
      const r = track.getBoundingClientRect();
      range = Math.max(240, r.bottom + scrollY - innerHeight * parseFloat((m && tire.dataset.endM) || tire.dataset.end || .1));
      // Les légendes s'effacent avant de toucher la coupe A-A (ou le bord de la piste)
      const tr = tire.getBoundingClientRect();
      const base = tr.left - lastX;
      const reach = Math.max(0, ...$$('.fig-leader', tire).filter(l => l.offsetParent).map(l => l.getBoundingClientRect().right - tr.left));
      let limit = r.right + 30;
      if (coupe && coupe.offsetParent) limit = Math.min(limit, coupe.getBoundingClientRect().left - 12);
      // …et avant de franchir le pli central de la double page
      const spread = track.closest('.spread');
      if (spread && !m) { const sr = spread.getBoundingClientRect(); limit = Math.min(limit, sr.left + sr.width / 2 - 14); }
      hideAt = reach ? limit - base - reach : Infinity;
    };

    const draw = () => {
      ticking = false;
      const p = reduce.matches ? 0 : Math.min(1, Math.max(0, scrollY / range));
      const x = x0 + p * course;
      const deg = ((x - x0) / radius) * 57.29578; // radians -> degrés, sens horaire
      lastX = x;
      tire.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
      spin.forEach(el => { el.style.transform = `rotate(${deg.toFixed(2)}deg)`; });
      const nowFar = x > hideAt;
      if (nowFar !== far) { far = nowFar; tire.classList.toggle('is-far', far); }
    };
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(draw); } };

    measure(); draw();
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', () => { measure(); onScroll(); }, { passive: true });
    addEventListener('load', () => { measure(); draw(); });
    document.fonts?.ready.then(() => { measure(); draw(); });
    reduce.addEventListener?.('change', draw);
  }

  /* ---------- 4. Panneau d'outils et fiche du service ---------- */
  const SERVICES = {
    entretien: { rep: 'A', tool: 'Clé mixte de 13', ref: 'PN-01', title: 'Vidange & entretien', stamp: ['CARNET', 'TAMPONNÉ'],
      text: "On vidange avec l’huile que demande votre constructeur, pas celle qui traîne en promo. Filtres changés, niveaux faits, et un tour rapide du véhicule au passage. Carnet tamponné, garantie préservée.",
      rows: [['Vidange + filtre à huile', '69 €'], ['Révision complète', '149 €'], ['Filtre à air', 'dès 25 €'], ["Filtre d’habitacle", 'dès 29 €']] },
    freinage: { rep: 'B', tool: 'Pied à coulisse', ref: 'PN-02', title: 'Freinage', stamp: ['MESURÉ', 'PAS DEVINÉ'],
      text: "On mesure vos disques et vos plaquettes au pied à coulisse, pas à l’œil. S’il reste de la marge, on vous le dit et on ne change rien. Un frein, ça ne se discute pas, mais ça ne se surfacture pas non plus.",
      rows: [['Purge du liquide de frein', '59 €'], ['Plaquettes avant', 'dès 89 €'], ['Disques + plaquettes avant', 'dès 199 €']] },
    diagnostic: { rep: 'C', tool: 'Multimètre', ref: 'PN-03', title: 'Diagnostic & électricité', stamp: ['CAUSE', 'TROUVÉE'],
      text: "Un voyant allumé, une batterie qui fatigue, un démarrage qui hésite. On branche la valise, on lit les codes, puis on cherche la vraie cause. Remplacer des pièces au hasard, ce n’est pas un diagnostic.",
      rows: [['Lecture des codes défaut', '39 €'], ['Diagnostic complet', '69 €'], ['Batterie fournie et posée', 'dès 99 €'], ['Nettoyage FAP / vanne EGR', 'dès 129 €']] },
    distribution: { rep: 'D', tool: 'Clé à cliquet', ref: 'PN-04', title: 'Distribution & embrayage', stamp: ['CALAGE', 'VÉRIFIÉ'],
      text: "Les gros chantiers. On respecte les échéances de votre moteur et on fait le calage avec les bons outils. Si l’embrayage patine ou que la courroie arrive au bout, mieux vaut nous voir avant la dépanneuse.",
      rows: [["Courroie d’accessoires", 'dès 89 €'], ['Kit distribution + pompe à eau', 'dès 389 €'], ['Kit embrayage', 'dès 490 €']] },
    clim: { rep: 'E', tool: 'Manomètres de climatisation', ref: 'PN-05', title: 'Clim & refroidissement', stamp: ['PRESSION', 'CONTRÔLÉE'],
      text: "On contrôle les pressions du circuit, on cherche les fuites, puis on recharge. On vérifie aussi le refroidissement moteur : en juillet sur la rocade de Castres, ce n’est pas le moment de chauffer.",
      rows: [["Contrôle d’étanchéité", '39 €'], ['Remplacement liquide de refroidissement', 'dès 49 €'], ['Recharge de climatisation', 'dès 79 €']] },
    pneus: { rep: 'F', tool: 'Croix démonte-roue', ref: 'PN-06', title: 'Pneus & géométrie', stamp: ['ROULE', 'DROIT'],
      text: "Crevaison, montage, équilibrage, parallélisme. Toutes dimensions, autos comme motos. Si votre volant tire d’un côté ou que vos pneus s’usent sur un seul bord, c’est souvent la géométrie.",
      rows: [['Réparation de crevaison', '20 €'], ['Montage + équilibrage (les 2 pneus)', '25 €'], ['Réglage du parallélisme', '59 €']] },
    moto: { rep: 'G', tool: 'Clé à bougie', ref: 'PN-07', title: 'Moto & scooter', stamp: ['2 ROUES', 'BIENVENUES'],
      text: "Du 50 cm³ au gros trail, on s’en occupe. Révision, chaîne, fourche, et un pré-contrôle avant le contrôle technique moto pour éviter la contre-visite. On roule aussi, on sait ce qu’on vous rend.",
      rows: [['Révision moto ou scooter', 'dès 99 €'], ['Kit chaîne (chaîne + pignons)', 'dès 149 €'], ['Vidange de fourche', 'dès 119 €'], ['Pré-contrôle technique moto', '39 €']] }
  };

  // Tampon rectangulaire (filtre de rugosité statique #rough du sprite)
  const stampSVG = ([a, b]) => `<span class="stamp stamp-fiche" aria-hidden="true"><svg viewBox="0 0 150 68" width="150" height="68"><g filter="url(#rough)" fill="currentColor" stroke="currentColor"><rect x="4" y="4" width="142" height="60" rx="3" fill="none" stroke-width="3.2"/><rect x="9" y="9" width="132" height="50" rx="1" fill="none" stroke-width="1"/><text x="75" y="31" text-anchor="middle" font-size="${a.length > 7 ? 16 : 19}" letter-spacing="1.5" stroke="none" font-family="Archivo Narrow, Liberation Sans Narrow, Arial Narrow, sans-serif" font-weight="900">${a}</text><text x="75" y="51" text-anchor="middle" font-size="12" letter-spacing="1.2" stroke="none" font-family="Archivo Narrow, Liberation Sans Narrow, Arial Narrow, sans-serif" font-weight="700">${b}</text></g></svg></span>`;

  const board = $('.pegs');
  const fiche = $('#fiche');
  if (board && fiche) {
    const tools = $$('.tool', board);
    const body = $('[data-fiche-body]', fiche);
    const emptyHTML = body.innerHTML;
    const dlg = $('[data-fiche-dlg]');
    const live = $('[data-fiche-live]');
    const home = fiche.parentNode;
    const closeBtn = $('[data-fiche-close]', fiche);
    let current = null, opener = null;

    const render = k => {
      const s = SERVICES[k];
      body.innerHTML = `<p class="f-tool">Outil : ${s.tool}</p>
        <h3 class="f-title" id="fiche-t" tabindex="-1">${s.title}</h3>
        <p class="f-text">${s.text}</p>
        <ul class="rows">${s.rows.map(r => `<li><span>${r[0]}</span><i aria-hidden="true"></i><b>${r[1]}</b></li>`).join('')}</ul>
        <p class="rows-note">Tarifs TTC, main-d’œuvre comprise, donnés à titre indicatif. Prix ferme sur devis.</p>
        <div class="ctas"><a class="btn btn--primary" href="contact.html?prestation=${k}#rdv"><svg class="ico" aria-hidden="true" focusable="false"><use href="#i-cal"/></svg>Prendre rendez-vous</a><a class="btn btn--ghost" href="tel:+33561816166"><svg class="ico" aria-hidden="true" focusable="false"><use href="#i-tel"/></svg>Appeler le 05 61 81 61 66</a></div>
        <a class="link more" href="services.html#${k}">Le détail : ${s.title.toLowerCase()}</a>
        ${stampSVG(s.stamp)}`;
      fiche.classList.remove('is-in'); void fiche.offsetWidth; fiche.classList.add('is-in');
      if (live && !isSheet()) live.textContent = `Fiche ${s.title} affichée.`;
    };

    // Panneau bas (mobile) : vraie modale <dialog> + showModal(). Le reste de la page devient inerte
    // (en-tête, barre Appeler / RDV compris) et ::backdrop assombrit fortement le fond.
    // Le bouton Retour du téléphone ferme la fiche (une seule entrée d'historique ajoutée, retirée à la fermeture).
    const isSheet = () => mobile.matches && !!dlg?.showModal;
    let pushed = false, afterPop = null;
    const openSheet = () => {
      if (!dlg.open) {
        dlg.append(fiche);
        dlg.showModal();
        document.body.classList.add('nav-open', 'sheet-open');
        if (!pushed) { history.pushState({ pnFiche: 1 }, ''); pushed = true; }
      }
      dlg.scrollTop = 0;
      $('#fiche-t', fiche)?.focus({ preventScroll: true });
    };
    const closeSheet = (fromHistory = false) => {
      if (dlg?.open) dlg.close();
      if (fiche.parentNode !== home) home.prepend(fiche);
      document.body.classList.remove('nav-open', 'sheet-open');
      if (pushed) { pushed = false; if (!fromHistory) history.back(); }
    };
    addEventListener('popstate', () => {
      if (pushed) { pushed = false; if (dlg.open) rehang(true); }
      if (afterPop) { const go = afterPop; afterPop = null; go(); }
    });

    let fromHistory = false;
    const select = (k, { focusSheet = true } = {}) => {
      tools.forEach(t => t.setAttribute('aria-pressed', String(t.dataset.k === k)));
      current = k;
      if (k) { render(k); if (isSheet() && focusSheet) openSheet(); }
      else { body.innerHTML = emptyHTML; if (live) live.textContent = ''; if (dlg?.open) closeSheet(fromHistory); }
    };

    // Raccrocher l'outil (fermer) et rendre le focus à l'outil
    const rehang = (viaHistory = false) => {
      const t = tools.find(o => o.dataset.k === current);
      fromHistory = viaHistory === true;
      select(null);
      fromHistory = false;
      (opener || t)?.focus();
    };

    tools.forEach(t => t.addEventListener('click', () => {
      if (t.getAttribute('aria-disabled') === 'true') return;
      opener = t;
      select(t.getAttribute('aria-pressed') === 'true' ? null : t.dataset.k);
    }));
    closeBtn?.addEventListener('click', () => rehang());
    if (dlg) {
      // Un lien suivi depuis la fiche ouverte : on ferme d'abord (et on retire l'entrée d'historique), puis on suit le lien
      dlg.addEventListener('click', e => {
        const a = e.target.closest('a[href]');
        if (a) {
          if (e.ctrlKey || e.metaKey || e.shiftKey || a.target === '_blank') return;
          e.preventDefault();
          const href = a.href;
          if (pushed) { afterPop = () => { location.href = href; }; rehang(); }
          else { rehang(); location.href = href; }
          return;
        }
        // Clic sur le fond assombri (::backdrop), hors de la fiche
        const r = dlg.getBoundingClientRect();
        if (e.target === dlg && (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right)) rehang();
      });
      // Échap : on gère nous-mêmes la fermeture pour rendre le focus à l'outil
      dlg.addEventListener('cancel', e => { e.preventDefault(); rehang(); });
      dlg.addEventListener('keydown', e => trapFocus(e, dlg));
      // Passage mobile <-> tablette : on referme proprement le panneau bas
      mobile.addEventListener?.('change', () => { if (dlg.open) rehang(); });
    }

    // Sur grand écran, un outil est décroché d'office pour montrer la silhouette
    const def = board.dataset.default;
    if (def && !mobile.matches) select(def, { focusSheet: false });
  }

  /* ---------- 5. Formulaire de rendez-vous (Formspree) ---------- */
  const form = $('form[data-rdv]');
  if (form) {
    const MSG = {
      nom: { empty: "Indiquez votre nom, qu’on sache qui rappeler." },
      tel: { empty: 'Il nous faut un numéro pour vous rappeler.', bad: 'Ce numéro ne semble pas complet. Format attendu : 06 12 34 56 78.' },
      email: { bad: 'Cette adresse e-mail ne semble pas valide (ex. : vous@exemple.fr).' },
      type: { empty: 'Auto ou moto ? Choisissez l’un des deux.' },
      vehicule: { empty: 'Précisez la marque et le modèle, même approximativement.' },
      prestation: { empty: 'Choisissez une prestation, ou « Autre / je ne sais pas ».' },
      date: { past: 'Cette date est déjà passée. Choisissez un jour à venir.', sunday: 'Le dimanche, le garage est fermé. Choisissez un autre jour.' },
      consent: { empty: 'Cochez la case pour qu’on puisse utiliser vos coordonnées.' }
    };
    const today = parisNow().iso;
    const dateInput = form.elements.date;
    if (dateInput) dateInput.min = today;

    // Pré-sélection depuis ?prestation=<id>
    const pre = new URLSearchParams(location.search).get('prestation');
    const sel = form.elements.prestation;
    if (pre && sel && [...sel.options].some(o => o.value === pre)) {
      sel.value = pre;
      if (pre === 'moto' && form.elements.type) form.querySelector('input[name="type"][value="moto"]').checked = true;
    }

    // Règles de validation : renvoie un message d'erreur ou ''
    const rules = {
      nom: v => v.trim().length < 2 ? MSG.nom.empty : '',
      tel: v => {
        const n = v.replace(/[\s.\-()]/g, '');
        if (!n) return MSG.tel.empty;
        return /^(?:\+33|0033|0)[1-9]\d{8}$/.test(n) || /^(?:\+|00)(?!33)\d{8,15}$/.test(n) ? '' : MSG.tel.bad;
      },
      email: v => !v.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : MSG.email.bad,
      type: () => form.querySelector('input[name="type"]:checked') ? '' : MSG.type.empty,
      vehicule: v => v.trim().length < 2 ? MSG.vehicule.empty : '',
      prestation: v => v ? '' : MSG.prestation.empty,
      date: v => {
        if (!v) return '';
        if (v < today) return MSG.date.past;
        return new Date(v + 'T12:00:00Z').getUTCDay() === 0 ? MSG.date.sunday : '';
      },
      consent: () => form.elements.consent.checked ? '' : MSG.consent.empty
    };

    const fieldBox = name => form.querySelector(`[data-field="${name}"]`);
    const setState = (name, msg, showOk = true) => {
      const box = fieldBox(name);
      if (!box) return;
      const err = $('.err', box);
      const inputs = name === 'type' ? $$('input[name="type"]', form) : [form.elements[name]];
      box.classList.toggle('is-error', !!msg);
      const val = name === 'type' || name === 'consent' ? '' : form.elements[name].value.trim();
      box.classList.toggle('is-ok', !msg && showOk && !!val);
      if (err) { $('span', err).textContent = msg; err.hidden = !msg; }
      inputs.forEach(i => msg ? i.setAttribute('aria-invalid', 'true') : i.removeAttribute('aria-invalid'));
    };
    const check = (name, showOk) => { const m = rules[name](form.elements[name]?.value ?? ''); setState(name, m, showOk); return m; };

    // Validation à la sortie du champ, correction en direct si une erreur est affichée
    Object.keys(rules).forEach(name => {
      const els = name === 'type' ? $$('input[name="type"]', form) : [form.elements[name]];
      els.forEach(el => {
        if (!el) return;
        // Sortie du champ : on ne signale rien tant que le champ est vide et pas encore en erreur.
        // Case RGPD et boutons radio : validés seulement au changement ou à l'envoi (pas au simple passage du focus).
        el.addEventListener('blur', () => {
          if (name === 'type' || name === 'consent') return;
          if (el.value.trim() === '' && !fieldBox(name).classList.contains('is-error')) return;
          check(name);
        });
        el.addEventListener(el.type === 'checkbox' || el.type === 'radio' || el.tagName === 'SELECT' ? 'change' : 'input', () => {
          if (fieldBox(name).classList.contains('is-error') || el.type === 'radio' || el.tagName === 'SELECT' || el.type === 'checkbox') check(name);
        });
      });
    });

    const alertBox = $('[data-form-alert]', form);
    const submit = $('[type="submit"]', form);
    const confirm = $('[data-confirm]');
    const demo = form.action.includes('XXXXXXX');

    const done = () => {
      form.hidden = true;
      confirm.hidden = false;
      $('[data-confirm-real]', confirm).hidden = demo;
      $('[data-confirm-demo]', confirm).hidden = !demo;
      const st = $('.stamp', confirm); if (st) st.hidden = demo;
      confirm.focus();
      confirm.scrollIntoView({ block: 'start', behavior: reduce.matches ? 'auto' : 'smooth' });
    };

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const errors = Object.keys(rules).filter(n => check(n));
      if (errors.length) {
        $('span', alertBox).textContent = "Il manque quelques informations. Les champs concernés sont signalés en rouge.";
        alertBox.hidden = false;
        const first = errors[0] === 'type' ? form.querySelector('input[name="type"]') : form.elements[errors[0]];
        first.focus();
        return;
      }
      alertBox.hidden = true;
      // Pot de miel rempli : on fait comme si tout allait bien, sans rien envoyer
      if (form.elements._gotcha.value) { done(); return; }
      if (demo) { done(); return; }
      const label = submit.innerHTML;
      submit.setAttribute('aria-disabled', 'true'); submit.disabled = true;
      submit.textContent = 'Envoi en cours…';
      try {
        const res = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error(res.status);
        done();
      } catch {
        $('span', alertBox).textContent = "L’envoi n’a pas fonctionné. Réessayez dans un instant, ou appelez-nous au 05 61 81 61 66.";
        alertBox.hidden = false; alertBox.focus?.();
      } finally {
        submit.disabled = false; submit.removeAttribute('aria-disabled'); submit.innerHTML = label;
      }
    });
  }

  /* ---------- 6. Barre fixe : masquée quand le clavier est ouvert ---------- */
  const FIELDS = 'input:not([type="checkbox"]):not([type="radio"]),select,textarea';
  document.addEventListener('focusin', e => { if (mobile.matches && e.target.matches(FIELDS)) document.body.classList.add('kb-open'); });
  document.addEventListener('focusout', e => { if (e.target.matches(FIELDS)) setTimeout(() => { if (!document.activeElement?.matches(FIELDS)) document.body.classList.remove('kb-open'); }, 50); });

  /* ---------- 7. Carte Google Maps chargée seulement après clic ---------- */
  const mapBtn = $('[data-map-load]');
  if (mapBtn) mapBtn.addEventListener('click', () => {
    const box = $('[data-map]');
    const f = document.createElement('iframe');
    f.src = 'https://www.google.com/maps?q=31290%20Villefranche-de-Lauragais&output=embed';
    f.title = "Carte : Villefranche Carrosserie, 31290 Villefranche-de-Lauragais";
    f.loading = 'lazy'; f.referrerPolicy = 'no-referrer-when-downgrade';
    $('.map-ph', box).replaceWith(f);
    f.setAttribute('tabindex', '0'); f.focus();
  });

  /* ---------- 7 bis. Services : détails repliés partout (défilement court) ---------- */
  // On ouvre seulement le service visé par l’ancre (#freinage…) quand on arrive depuis un lien.
  const more = $$('[data-svc-more]');
  if (more.length) {
    const openTarget = () => {
      const id = location.hash.slice(1);
      const art = id && document.getElementById(id);
      const d = art && art.querySelector('[data-svc-more]');
      if (d) d.open = true;
    };
    openTarget();
    window.addEventListener('hashchange', openTarget);
  }

  /* ---------- 7 ter. Services sur mobile : chaque fiche repliée sur son titre + prix de départ ---------- */
  $$('.svc-toggle').forEach(btn => {
    const art = btn.closest('.svc');
    const set = open => { art.classList.toggle('is-open', open); btn.setAttribute('aria-expanded', String(open)); };
    btn.addEventListener('click', () => set(!art.classList.contains('is-open')));
    if (location.hash && art.id === location.hash.slice(1)) set(true);
    window.addEventListener('hashchange', () => { if (art.id === location.hash.slice(1)) set(true); });
  });

  /* ---------- 8. Apparitions discrètes (tableaux de prix, avis) ---------- */
  const reveals = $$('[data-reveal]');
  if (reveals.length && 'IntersectionObserver' in window && !reduce.matches) {
    const io = new IntersectionObserver(entries => entries.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add('is-visible'); io.unobserve(en.target); }
    }), { threshold: .15 });
    reveals.forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight) return; // déjà à l'écran : pas d'effet
      el.classList.add('reveal-wait'); io.observe(el);
    });
  }
})();
