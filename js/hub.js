/* Vitrine & Co : paquet de cartes, dates, formulaire, fin de l'offre. */
{
const EMAIL = "vitrine-co@mail.fr";
/* Clé Web3Forms : faite pour être visible dans la page, ce n'est pas un mot de passe.
   L'adresse qui reçoit les messages se règle sur web3forms.com. */
const CLE_WEB3FORMS = "8ee609a3-cf43-4663-aebf-17852f9e4d0b";
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
document.documentElement.classList.remove("no-js");

/* ---------- Le paquet ---------- */
const paquet = $("#rail"), cartes = $$(".projet", paquet), n = cartes.length;
let ici = 0;
cartes.forEach((c, k) => {
  /* Une fiche ajoutée sans capture ni bouton de métier reste affichable */
  if (!$(".ecran", c) && c.dataset.image) { const e = document.createElement("div"); e.className = "ecran"; const i = new Image(); i.src = c.dataset.image; i.alt = ""; i.loading = "lazy"; e.append(i); ($(".client", c) || $("h2", c)).after(e); }
  if (!$(`.metiers [data-carte="${k}"]`)) { const li = document.createElement("li"), b = document.createElement("button"); b.type = "button"; b.dataset.carte = k; b.textContent = c.dataset.badge; li.append(b); $(".metiers ul").append(li); }
});
function poser(k, dire) {
  ici = (k + n) % n; if (dire) paquet.classList.add("joue");
  cartes.forEach((c, j) => {
    let p = (j - ici + n) % n; if (p > n / 2) p -= n;
    c.dataset.pos = Math.max(-2, Math.min(2, p));
    c.inert = p !== 0 && Math.abs(p) !== 1; c.setAttribute("aria-hidden", p !== 0);
    const l = $(".lien", c); if (l) l.tabIndex = p ? -1 : 0;
    if (Math.abs(p) < (dire ? 3 : 2)) $$("img", c).forEach(i => i.loading = "eager");
  });
  $("#jeu").style.setProperty("--fond", getComputedStyle(cartes[ici]).getPropertyValue("--bg"));
  $("#count").textContent = `${ici + 1} sur ${n}`;
  $$(".metiers button").forEach(b => b.setAttribute("aria-pressed", +b.dataset.carte === ici));
  if (dire) $("#annonce").textContent = `${$("h2", cartes[ici]).textContent}, ${$(".client", cartes[ici])?.textContent || ""}`;
}
poser(0);
$("#next").onclick = () => poser(ici + 1, true);
$("#prev").onclick = () => poser(ici - 1, true);
$$(".metiers button").forEach(b => b.onclick = () => { poser(+b.dataset.carte, true); const r = paquet.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight + 120) paquet.scrollIntoView({ block: "center" }); });
$(".table").addEventListener("keydown", e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); poser(ici + d, true); } });

/* Glisser la carte du dessus */
let x0 = null, dx = 0, bouge = false;
paquet.addEventListener("pointerdown", e => { if (e.button) return; x0 = e.clientX; dx = 0; bouge = false; });
addEventListener("pointermove", e => {
  if (x0 === null) return; dx = e.clientX - x0;
  if (Math.abs(dx) > 6) { bouge = true; const c = cartes[ici]; c.classList.add("tire"); c.style.setProperty("--x", dx + "px"); c.style.setProperty("--r", dx / 22 + "deg"); }
});
const lacher = () => {
  if (x0 === null) return; x0 = null; const c = cartes[ici];
  c.classList.remove("tire"); c.style.removeProperty("--x"); c.style.removeProperty("--r");
  if (Math.abs(dx) > 60) poser(ici + (dx < 0 ? 1 : -1), true);
};
addEventListener("pointerup", lacher); addEventListener("pointercancel", lacher);
paquet.addEventListener("dragstart", e => e.preventDefault());
paquet.addEventListener("click", e => {
  if (bouge) { e.preventDefault(); bouge = false; return; }
  const c = e.target.closest(".projet"); if (!c || e.target.closest(".lien") && c === cartes[ici]) return;
  const k = cartes.indexOf(c); if (k !== ici) poser(k, true); else $(".lien", c)?.click();
});

/* Les petites cartes des prix ne se chargent qu'à l'approche */
new IntersectionObserver((v, o) => { if (v[0].isIntersecting) { v[0].target.classList.add("vu"); o.disconnect(); } }, { rootMargin: "600px" }).observe($("#offres"));

/* ---------- Dix jours, avec les vraies dates ---------- */
const jour = k => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() + k); return d; };
const num = d => d.getDate() === 1 ? "1er" : d.getDate();
$("#jours").innerHTML = Array.from({ length: 10 }, (_, k) => { const d = jour(k); return `<li class="${k === 0 ? "j1" : k < 7 ? "j2" : k < 9 ? "j4" : k === 9 ? "j3" : ""}"><b>${d.getDate()}</b><span>${d.toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", "")}</span></li>`; }).join("");
const fin = jour(9);
$("#jour-fin").textContent = `le ${num(fin)} ${fin.toLocaleDateString("fr-FR", { month: "long" })}`;

/* ---------- Choisir une formule, et la carte à votre nom ---------- */
const form = $("#contact-form"), etat = $("#form-etat"), envoi = $("button[type=submit]", form), txt = $(".cta-txt", envoi);
$$("[data-formule]").forEach(a => a.addEventListener("click", () => {
  const m = form.message, d = /^La formule \S+ m’intéresse\. ?/;
  $("#choix").hidden = false; $("#choix").textContent = `Formule ${a.dataset.formule} choisie`;
  m.value = `La formule ${a.dataset.formule} m’intéresse. ` + m.value.replace(d, "");
}));
/* La carte du visiteur prend les couleurs de son métier */
const METIERS = [ /* mots reconnus, photo (ou rien), fond, texte, accroche */
  [/menuis|b[ée]nist|charpent|cuisinist/i, "bois", "#20302b", "#f2b84b", "Du bois taillé pour chez\u00a0vous."], [/[ée]lectric/i, "electricite", "#e9bd3b", "#17181f", "La lumière revient."],
  [/restau|brasser|traiteur|cuisini(er|ère)|bistro|pizz/i, "restaurant", "#8e1328", "#fff6ec", "La table est mise."], [/coiff|barbier/i, "coiffure", "#d9dedc", "#1b1c1c", "Votre prochaine coupe ?"],
  [/garag|m[ée]cani|carross/i, "garage", "#e4dac0", "#a02f1e", "Qu’est-ce qui fait ce bruit ?"], [/institut|esth[ée]t|ongl|beaut[ée]/i, "beaute", "#c0152f", "#fff4f1", "Une heure rien que pour vous."],
  [/jardin|paysag|[ée]lag/i, "jardin", "#2f6b34", "#f4f8ef", "Un jardin où l’on reste."], [/ma[çc]on|couvr|carrel|terrass/i, "maconnerie", "#a53f24", "#fbf8f4", "Du solide, dès la première pierre."],
  [/fleur/i, "", "#e8a9b4", "#4a1526", "Un bouquet pour ce soir ?"], [/plomb|chauff/i, "", "#1d4a6b", "#eef6fb", "Une fuite ? J’arrive."],
  [/peint/i, "", "#e9d9a8", "#3b2c10", "Quelle couleur pour le salon ?"], [/boulang|p[âa]tiss/i, "", "#e3b36b", "#3a1f0b", "Le pain sort du four."]
];
const votre = $(".votre"), mini = $(".mini");
const maCarte = () => {
  const nom = form.nom.value.trim().slice(0, 40), metier = form.metier.value.trim().slice(0, 40), v = nom || metier;
  const m = METIERS.find(x => x[0].test(metier)), i = nom ? [...nom][0].toUpperCase() : "?";
  $("#v-nom").textContent = $(".v-site").textContent = nom || "Votre nom ici";
  $("#v-metier").textContent = metier ? metier[0].toUpperCase() + metier.slice(1) : "La prochaine carte";
  $("#v-init").textContent = $("#v-init2").textContent = i;
  $("#v-gros").textContent = m ? m[4] : nom || "Il manque la vôtre.";
  $("#v-aide").textContent = v ? "Un simple aperçu" : "Tapez votre nom et votre métier";
  votre.style.setProperty("--vb", m ? m[2] : v ? "#1f3b2f" : "#fff"); votre.style.setProperty("--vi", m ? m[3] : v ? "#f3ece0" : "#8a3418");
  mini.classList.toggle("photo", !!m?.[1]); if (m?.[1]) mini.style.setProperty("--photo", `url(${new URL(`captures/photo-${m[1]}.webp`, document.baseURI)})`);
};
form.nom.addEventListener("input", maCarte); form.metier.addEventListener("input", maCarte);
/* La barre du bas s'efface devant le formulaire */
new IntersectionObserver(v => $(".barre").classList.toggle("cache", v[0].isIntersecting), { rootMargin: "0px 0px -45% 0px" }).observe($("#contact"));
$(".pied p").firstChild.data = $(".pied p").firstChild.data.replace(/\d{4}/, new Date().getFullYear());

/* ---------- Envoi ---------- */
/* Sans adresse ni numéro valable, impossible de répondre : on le dit avant l'envoi */
const verifier = () => { const v = form.contact.value.trim(); form.contact.setCustomValidity(!v || /^\S+@\S+\.\S{2,}$/.test(v) || (/^[+\d\s().-]+$/.test(v) && /^(0\d{9}|(\+|00)\d{8,15})$/.test(v.replace(/[\s().-]/g, ""))) ? "" : "Indiquez un e-mail (nom@exemple.fr) ou un numéro à 10 chiffres."); };
form.contact.addEventListener("input", verifier); verifier();
form.addEventListener("input", () => { if (txt.textContent === "Envoyé") { envoi.disabled = false; txt.textContent = "Envoyer"; etat.textContent = ""; } });
form.addEventListener("submit", async e => {
  e.preventDefault();
  const d = new FormData(form);
  if (d.get("botcheck")) return;
  envoi.disabled = true; txt.textContent = "Envoi…"; etat.textContent = "";
  try {
    const rep = await fetch("https://api.web3forms.com/submit", {
      method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ access_key: CLE_WEB3FORMS, subject: `Nouvelle demande de site : ${[d.get("nom"), d.get("metier")].filter(Boolean).join(", ")}`, from_name: "Site Vitrine & Co",
        nom: d.get("nom"), metier: d.get("metier"), contact: d.get("contact"), message: d.get("message"),
        ...(/\S+@\S+\.\S+/.test(d.get("contact")) ? { replyto: d.get("contact") } : {}) })
    });
    const res = await rep.json().catch(() => ({}));
    if (!rep.ok || !res.success) throw new Error(res.message || rep.status);
    form.reset(); $("#choix").hidden = true; maCarte(); txt.textContent = "Envoyé";
    etat.textContent = "Merci, votre message est bien arrivé. Je vous réponds au plus vite.";
  } catch (err) {
    envoi.disabled = false; txt.textContent = "Réessayer";
    etat.textContent = `L’envoi n’a pas marché. Réessayez, ou écrivez à ${EMAIL}, ou appelez le 06 28 51 72 37.`;
  }
});

/* ---------- Mentions légales ---------- */
const mentions = $("#mentions");
$$("[data-mentions]").forEach(a => a.addEventListener("click", e => { e.preventDefault(); mentions.showModal(); }));
mentions.addEventListener("click", e => { if (e.target === mentions) mentions.close(); });
if (location.hash === "#mentions") mentions.showModal();

/* ---------- Fin de l'offre : le prix barré redevient le prix affiché ---------- */
const promo = $(".promo[data-fin]");
if (promo && new Date() > new Date(promo.dataset.fin + "T23:59:59")) {
  promo.remove();
  $$(".prix").forEach(p => { const a = $("del", p), r = $("b", p); if (a && r) { r.textContent = a.textContent; a.remove(); } });
  $$("[data-apres-offre]").forEach(el => {
    const v = el.dataset.apresOffre;
    if (el.id === "ld-entreprise") { const ld = JSON.parse(el.textContent); ld.priceRange = v; el.textContent = JSON.stringify(ld); }
    else if (el.tagName === "META") el.content = v; else el.textContent = v;
  });
}
}
