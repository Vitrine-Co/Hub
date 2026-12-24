/* VOLTORA — scripts du site (vanilla, sans dépendance) */
document.documentElement.classList.add('js');

/* ---------- Menu mobile ---------- */
(() => {
  const btn = document.querySelector('.burger');
  const nav = document.getElementById('menu');
  const voile = document.querySelector('.voile');
  if (!btn || !nav) return;
  const basculer = (ouvrir) => {
    btn.setAttribute('aria-expanded', String(ouvrir));
    btn.setAttribute('aria-label', ouvrir ? 'Fermer le menu' : 'Ouvrir le menu');
    nav.classList.toggle('ouvert', ouvrir);
    voile && voile.classList.toggle('ouvert', ouvrir);
    document.documentElement.style.overflow = ouvrir ? 'hidden' : '';
  };
  btn.addEventListener('click', () => basculer(btn.getAttribute('aria-expanded') !== 'true'));
  voile && voile.addEventListener('click', () => basculer(false));
  nav.querySelectorAll('a').forEach(a => a.addEventListener('click', () => basculer(false)));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('ouvert')) { basculer(false); btn.focus(); } });
  window.matchMedia('(min-width: 1024px)').addEventListener('change', e => { if (e.matches) basculer(false); });
})();

/* ---------- Défilement doux pour les ancres internes ---------- */
document.querySelectorAll('a[href^="#"]').forEach(a => {
  a.addEventListener('click', e => {
    const id = a.getAttribute('href');
    if (id.length < 2) return;
    const cible = document.querySelector(id);
    if (!cible) return;
    e.preventDefault();
    const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    cible.scrollIntoView({ behavior: reduit ? 'auto' : 'smooth', block: 'start' });
    history.replaceState(null, '', id);
  });
});

/* ---------- Apparition douce au défilement ---------- */
(() => {
  const els = document.querySelectorAll('.apparait');
  if (!('IntersectionObserver' in window)) { els.forEach(el => el.classList.add('vu')); return; }
  const io = new IntersectionObserver((entrees) => {
    entrees.forEach(en => { if (en.isIntersecting) { en.target.classList.add('vu'); io.unobserve(en.target); } });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  els.forEach(el => io.observe(el));
})();

/* ---------- Comparateur avant / après ---------- */
document.querySelectorAll('.compare').forEach(c => {
  const r = c.querySelector('input[type="range"]');
  if (!r) return;
  const maj = () => c.style.setProperty('--pos', r.value + '%');
  r.addEventListener('input', maj); maj();
});

/* ---------- Estimation indicative (page devis) ---------- */
(() => {
  const form = document.getElementById('form-devis');
  const sortie = document.getElementById('estimation');
  if (!form || !sortie) return;
  const calc = () => {
    const t = form.querySelector('input[name="intervention"]:checked');
    const z = form.querySelector('select[name="commune"]');
    if (!t) { sortie.textContent = '—'; return; }
    const base = Number(t.dataset.base || 0);
    const depl = z && z.value ? Number(z.selectedOptions[0].dataset.depl || 0) : 0;
    if (!base) { sortie.textContent = 'Sur devis'; return; }
    sortie.textContent = 'dès ' + (base + depl).toLocaleString('fr-FR') + ' € TTC';
  };
  form.addEventListener('change', calc); calc();
})();

/* ---------- Validation + envoi Formspree ---------- */
(() => {
  const form = document.getElementById('form-devis');
  if (!form) return;
  const retour = form.querySelector('.retour');
  const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
  const telOk = v => v.replace(/[\s.\-]/g, '').match(/^(\+33|0)[1-9]\d{8}$/);

  const verifier = (champ) => {
    const bloc = champ.closest('.champ'); if (!bloc) return true;
    const msg = bloc.querySelector('.erreur');
    let err = '';
    const v = champ.value.trim();
    if (champ.required && !v) err = 'Ce champ est nécessaire.';
    else if (champ.type === 'email' && v && !emailOk(v)) err = 'Adresse e-mail incomplète (ex. nom@domaine.fr).';
    else if (champ.type === 'tel' && v && !telOk(v)) err = 'Numéro à 10 chiffres (ex. 06 12 34 56 78).';
    bloc.classList.toggle('invalide', !!err);
    champ.setAttribute('aria-invalid', err ? 'true' : 'false');
    if (msg) msg.textContent = err;
    return !err;
  };

  form.querySelectorAll('input, select, textarea').forEach(ch => {
    ch.addEventListener('blur', () => { if (ch.closest('.champ')) verifier(ch); });
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    retour.className = 'retour';
    const champs = [...form.querySelectorAll('.champ input, .champ select, .champ textarea')];
    const ok = champs.map(verifier).every(Boolean);
    if (!ok) { const premier = form.querySelector('[aria-invalid="true"]'); premier && premier.focus(); return; }

    const bouton = form.querySelector('button[type="submit"]');
    // Site de démonstration : tant que l'identifiant Formspree n'est pas renseigné, on n'envoie rien.
    if (form.action.includes('VOTRE_ID')) {
      retour.className = 'retour ok';
      retour.textContent = 'Démonstration : la demande n\u2019a pas été envoyée. Sur le site réel, elle arrive directement dans la boîte mail de l\u2019électricien.';
      return;
    }
    bouton.disabled = true; bouton.textContent = 'Envoi…';
    try {
      const rep = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
      if (!rep.ok) throw new Error();
      form.reset();
      retour.className = 'retour ok';
      retour.textContent = 'Demande bien reçue. Je vous rappelle dès que possible.';
    } catch {
      retour.className = 'retour ko';
      retour.textContent = 'L\u2019envoi n\u2019a pas abouti. Appelez-moi directement au 06 51 28 29 54.';
    } finally {
      bouton.disabled = false; bouton.textContent = 'Envoyer ma demande';
    }
  });
})();

/* ---------- Année du pied de page ---------- */
document.querySelectorAll('[data-annee]').forEach(el => { el.textContent = new Date().getFullYear(); });
