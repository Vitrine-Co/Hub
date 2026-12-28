/* BHV Brasserie de l&#x27;Hôtel de Ville — scripts communs */
(function () {
  "use strict";

  /* Horaires : 0 = dimanche ... 6 = samedi. Créneaux en minutes depuis minuit. */
  var HORAIRES = {
    0: [[12 * 60, 14 * 60 + 30]],
    1: [],
    2: [[12 * 60, 14 * 60], [19 * 60, 22 * 60]],
    3: [[12 * 60, 14 * 60], [19 * 60, 22 * 60]],
    4: [[12 * 60, 14 * 60], [19 * 60, 22 * 60]],
    5: [[12 * 60, 14 * 60], [19 * 60, 22 * 60]],
    6: [[12 * 60, 14 * 60], [19 * 60, 22 * 60]]
  };

  var mouvementReduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Header ---------- */
  var header = document.querySelector(".header");
  var accueil = document.body.classList.contains("page-accueil");
  var entree = document.querySelector(".entree");
  function majHeader() {
    if (!header || !accueil) return;
    // Sur l'accueil, le header reste transparent tant qu'on est dans l'entrée
    var seuil = entree ? entree.offsetTop + entree.offsetHeight - header.offsetHeight - 1 : 40;
    header.classList.toggle("header--plein", window.scrollY > seuil);
  }

  /* ---------- Entrée : de la terrasse à la salle ---------- */
  function borne(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function phase(p, a, b) { return borne((p - a) / (b - a)); }
  function douce(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function sortie(t) { return 1 - Math.pow(1 - t, 3); }

  var majEntree = function () {};
  if (entree) {
    if (mouvementReduit) {
      entree.classList.add("entree--statique");
    } else {
      var facade = entree.querySelector(".entree-facade");
      var salle = entree.querySelector(".entree-salle");
      var seuilNoir = entree.querySelector(".entree-seuil");
      var dehors = entree.querySelector(".entree-texte--dehors .entree-contenu");
      var dedans = entree.querySelector(".entree-texte--dedans .entree-contenu");
      var blocDehors = entree.querySelector(".entree-texte--dehors");
      var indice = entree.querySelector(".entree-indice");

      // Dessine la scène pour un avancement p (0 = devant la façade, 1 = dans la salle)
      var dessiner = function (p) {
        // On marche vers la porte : ça accélère un peu, avec un très léger pas
        var avance = phase(p, 0, 0.6);
        var zoom = 1 + Math.pow(avance, 1.6) * 1.5;
        var pas = Math.sin(avance * Math.PI * 4) * 3 * (1 - avance);
        facade.style.transform = "translateY(" + pas.toFixed(2) + "px) scale(" + zoom.toFixed(4) + ")";
        facade.style.opacity = (1 - phase(p, 0.48, 0.66)).toFixed(3);

        // Le passage de la porte : un bref noir
        var s = p < 0.55 ? phase(p, 0.36, 0.55) : 1 - phase(p, 0.55, 0.78);
        seuilNoir.style.opacity = (douce(s) * 0.85).toFixed(3);

        // La salle s'ouvre devant nous et se pose
        salle.style.opacity = phase(p, 0.5, 0.7).toFixed(3);
        salle.style.transform = "scale(" + (1.22 - sortie(phase(p, 0.5, 1)) * 0.22).toFixed(4) + ")";

        // Textes
        var d = phase(p, 0, 0.2);
        dehors.style.opacity = (1 - d).toFixed(3);
        dehors.style.transform = "translateY(" + (-30 * d).toFixed(1) + "px)";
        blocDehors.style.visibility = d >= 1 ? "hidden" : "";
        var i = sortie(phase(p, 0.74, 1));
        dedans.style.opacity = i.toFixed(3);
        dedans.style.transform = "translateY(" + (16 * (1 - i)).toFixed(1) + "px)";
        indice.style.opacity = (1 - phase(p, 0, 0.1)).toFixed(3);
        indice.style.visibility = p > 0.1 ? "hidden" : "";
      };

      // Précharge la salle pour qu'elle soit prête au passage de la porte
      var pre = new Image();
      pre.src = salle.querySelector("img").src;

      var etat = "dehors";            // dehors | marche | dedans
      var p = 0, verrou = 0, derniereMolette = 0;
      var arriveeEnHaut = 0; // mis à jour par majEntree

      var jouer = function (vers) {
        if (etat === "marche") return;
        var depart = p, cible = vers === "dedans" ? 1 : 0;
        if (depart === cible) return;
        var duree = vers === "dedans" ? 1400 : 850;
        var t0 = null;
        etat = "marche";
        entree.classList.add("entree--marche");
        function image(t) {
          if (t0 === null) t0 = t;
          var k = borne((t - t0) / duree);
          // la marche est régulière ; on laisse le dessin gérer les accélérations
          p = depart + (cible - depart) * (vers === "dedans" ? k : douce(k));
          dessiner(p);
          if (k < 1) { requestAnimationFrame(image); return; }
          etat = vers;
          entree.classList.remove("entree--marche");
          verrou = performance.now() + 450;
        }
        requestAnimationFrame(image);
      };

      var enHaut = function () { return window.scrollY <= 2; };

      // Molette : un seul cran suffit pour entrer
      window.addEventListener("wheel", function (e) {
        var maintenant = performance.now();
        var enchaine = maintenant - derniereMolette < 140;
        derniereMolette = maintenant;
        if (etat === "marche") { e.preventDefault(); return; }
        // On laisse finir l'inertie du pavé tactile avant de rendre la main
        if (maintenant < verrou || (enchaine && maintenant < verrou + 900)) {
          if (enHaut()) { e.preventDefault(); verrou = Math.max(verrou, maintenant + 120); return; }
        }
        if (!enHaut()) return;
        if (e.deltaY > 0 && etat === "dehors") { e.preventDefault(); jouer("dedans"); }
        else if (e.deltaY < 0 && etat === "dedans") {
          // Si on vient juste de remonter en haut d'un grand coup, on ne ressort pas tout de suite
          if (enchaine && maintenant - arriveeEnHaut < 700) { e.preventDefault(); return; }
          e.preventDefault(); jouer("dehors");
        }
      }, { passive: false });

      // Tactile : un petit glissement vers le haut suffit
      var yDepart = null;
      window.addEventListener("touchstart", function (e) { yDepart = e.touches[0].clientY; }, { passive: true });
      window.addEventListener("touchmove", function (e) {
        if (etat === "marche") { e.preventDefault(); return; }
        if (yDepart === null || !enHaut()) return;
        var dy = yDepart - e.touches[0].clientY;
        if (dy > 12 && etat === "dehors") { e.preventDefault(); yDepart = null; jouer("dedans"); }
        else if (dy < -12 && etat === "dedans") { e.preventDefault(); yDepart = null; jouer("dehors"); }
      }, { passive: false });

      // Clavier
      window.addEventListener("keydown", function (e) {
        var actif = document.activeElement;
        if (!enHaut() || (actif && actif.matches && actif.matches("input, textarea, select, button"))) return;
        var bas = ["ArrowDown", "PageDown", " ", "Spacebar"].indexOf(e.key) > -1;
        var haut = ["ArrowUp", "PageUp"].indexOf(e.key) > -1;
        if (etat === "marche" && (bas || haut)) { e.preventDefault(); return; }
        if (bas && etat === "dehors") { e.preventDefault(); jouer("dedans"); }
        else if (haut && etat === "dedans") { e.preventDefault(); jouer("dehors"); }
      });

      // « Entrez »
      indice.addEventListener("click", function (e) { e.preventDefault(); jouer("dedans"); });

      // Si on arrive plus bas dans la page (rechargement, barre de défilement), on est déjà à l'intérieur
      var etaitEnHaut = true;
      majEntree = function () {
        var h = enHaut();
        if (h && !etaitEnHaut) arriveeEnHaut = performance.now();
        etaitEnHaut = h;
        if (etat === "dehors" && !h) { p = 1; dessiner(1); etat = "dedans"; }
      };
      dessiner(0);
    }
  }

  var enAttente = false;
  function auDefilement() {
    if (enAttente) return;
    enAttente = true;
    requestAnimationFrame(function () {
      enAttente = false;
      majEntree();
      majHeader();
    });
  }
  majEntree();
  majHeader();
  window.addEventListener("scroll", auDefilement, { passive: true });
  window.addEventListener("resize", auDefilement);

  var burger = document.querySelector(".burger");
  var nav = document.getElementById("nav");
  if (burger && nav) {
    burger.addEventListener("click", function () {
      var ouvert = nav.classList.toggle("ouverte");
      burger.setAttribute("aria-expanded", ouvert ? "true" : "false");
      header.classList.toggle("header--menu", ouvert);
    });
    nav.addEventListener("click", function (e) {
      if (e.target.closest("a")) {
        nav.classList.remove("ouverte");
        burger.setAttribute("aria-expanded", "false");
        header.classList.remove("header--menu");
      }
    });
  }

  /* ---------- Apparition douce des sections ---------- */
  // Les listes [data-cascade] : chaque élément arrive un peu après le précédent
  document.querySelectorAll("[data-cascade]").forEach(function (liste) {
    Array.prototype.forEach.call(liste.children, function (el, n) {
      el.classList.add("apparait");
      el.style.setProperty("--i", Math.min(n, 8));
    });
  });
  var aAnimer = document.querySelectorAll(".apparait");
  // Une image masquée par clip-path n'est jamais « visible » pour l'observateur :
  // on observe donc son conteneur, qui transmet la classe.
  document.querySelectorAll(".image-revele").forEach(function (img) {
    var cadre = img.parentElement;
    if ("IntersectionObserver" in window) {
      var o = new IntersectionObserver(function (en) {
        if (en[0].isIntersecting) { img.classList.add("visible"); o.disconnect(); }
      }, { threshold: 0.15 });
      o.observe(cadre);
    } else {
      img.classList.add("visible");
    }
  });
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entrees) {
      entrees.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("visible"); io.unobserve(en.target); }
      });
    }, { threshold: 0.12 });
    aAnimer.forEach(function (el) { io.observe(el); });
  } else {
    aAnimer.forEach(function (el) { el.classList.add("visible"); });
  }

  /* ---------- Ouvert / fermé ---------- */
  function hhmm(min) {
    var h = Math.floor(min / 60), m = min % 60;
    return h + "h" + (m ? String(m).padStart(2, "0") : "");
  }
  function statutActuel(d) {
    var jour = d.getDay(), min = d.getHours() * 60 + d.getMinutes();
    var creneaux = HORAIRES[jour];
    for (var i = 0; i < creneaux.length; i++) {
      if (min >= creneaux[i][0] && min < creneaux[i][1]) {
        return { ouvert: true, texte: "Ouvert maintenant · jusqu'à " + hhmm(creneaux[i][1]) };
      }
    }
    for (var j = 0; j < creneaux.length; j++) {
      if (min < creneaux[j][0]) return { ouvert: false, texte: "Fermé · ouvre à " + hhmm(creneaux[j][0]) };
    }
    var noms = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
    for (var k = 1; k <= 7; k++) {
      var jj = (jour + k) % 7;
      if (HORAIRES[jj].length) {
        return { ouvert: false, texte: "Fermé · réouverture " + (k === 1 ? "demain" : noms[jj]) + " à " + hhmm(HORAIRES[jj][0][0]) };
      }
    }
    return { ouvert: false, texte: "Fermé" };
  }
  var maintenant = new Date();
  document.querySelectorAll("[data-statut]").forEach(function (el) {
    var s = statutActuel(maintenant);
    el.textContent = s.texte;
    el.classList.add(s.ouvert ? "statut--ouvert" : "statut--ferme");
  });
  document.querySelectorAll(".horaires tr[data-jour]").forEach(function (tr) {
    if (Number(tr.getAttribute("data-jour")) === maintenant.getDay()) tr.classList.add("aujourdhui");
  });

  /* ---------- Réservation ---------- */
  var form = document.getElementById("form-resa");
  if (form) {
    var champDate = form.elements.date;
    var champHeure = form.elements.heure;
    var radiosService = form.querySelectorAll('input[name="service"]');
    var champCouverts = form.elements.couverts;

    // Couverts 1 à 12
    for (var n = 1; n <= 12; n++) {
      var o = document.createElement("option");
      o.value = n; o.textContent = n + (n === 1 ? " personne" : " personnes");
      if (n === 2) o.selected = true;
      champCouverts.appendChild(o);
    }

    function iso(d) {
      return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    }
    var auj = new Date();
    champDate.min = iso(auj);
    var max = new Date(); max.setDate(max.getDate() + 60);
    champDate.max = iso(max);

    function dateChoisie() {
      if (!champDate.value) return null;
      var p = champDate.value.split("-");
      return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    }
    function serviceChoisi() {
      var r = form.querySelector('input[name="service"]:checked');
      return r ? r.value : "";
    }

    function majCreneaux() {
      var d = dateChoisie(), service = serviceChoisi();
      var precedent = champHeure.value;
      champHeure.innerHTML = "";
      var vide = document.createElement("option");
      vide.value = "";
      champHeure.appendChild(vide);

      // Le dimanche : pas de service du soir
      var radioSoir = form.querySelector('input[value="soir"]');
      var dimanche = d && d.getDay() === 0;
      radioSoir.disabled = !!dimanche;
      if (dimanche && service === "soir") {
        form.querySelector('input[value="midi"]').checked = true;
        service = "midi";
      }

      if (!d || !service) { vide.textContent = "Choisissez d'abord la date et le service"; champHeure.disabled = true; return; }
      if (d.getDay() === 1) { vide.textContent = "Fermé le lundi"; champHeure.disabled = true; return; }

      var debut, fin;
      if (service === "midi") { debut = 12 * 60; fin = d.getDay() === 0 ? 13 * 60 + 45 : 13 * 60 + 30; }
      else { debut = 19 * 60; fin = 21 * 60 + 15; }

      var estAujourdhui = iso(d) === iso(new Date());
      var minMaintenant = new Date().getHours() * 60 + new Date().getMinutes() + 30;
      var compte = 0;
      for (var t = debut; t <= fin; t += 15) {
        if (estAujourdhui && t < minMaintenant) continue;
        var op = document.createElement("option");
        var lib = String(Math.floor(t / 60)).padStart(2, "0") + ":" + String(t % 60).padStart(2, "0");
        op.value = lib; op.textContent = lib.replace(":", "h");
        champHeure.appendChild(op);
        compte++;
      }
      if (!compte) { vide.textContent = "Plus de créneau pour ce service"; champHeure.disabled = true; return; }
      vide.textContent = "Choisir une heure";
      champHeure.disabled = false;
      if (precedent && champHeure.querySelector('option[value="' + precedent + '"]')) champHeure.value = precedent;
    }
    champDate.addEventListener("change", majCreneaux);
    radiosService.forEach(function (r) { r.addEventListener("change", majCreneaux); });
    majCreneaux();

    function erreur(nom, message) {
      var bloc = form.querySelector('[data-champ="' + nom + '"]');
      if (!bloc) return;
      var zone = bloc.querySelector(".erreur");
      bloc.classList.toggle("invalide", !!message);
      zone.textContent = message || "";
    }

    function valider() {
      var ok = true;
      var nom = form.elements.nom.value.trim();
      var tel = form.elements.telephone.value.replace(/[\s.\-]/g, "");
      var mail = form.elements.email.value.trim();
      var d = dateChoisie();

      if (nom.length < 2) { erreur("nom", "Indiquez votre nom."); ok = false; } else erreur("nom");
      if (!/^(\+33|0)[1-9]\d{8}$/.test(tel)) { erreur("telephone", "Numéro à 10 chiffres, ex. 06 12 34 56 78."); ok = false; } else erreur("telephone");
      if (mail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) { erreur("email", "Adresse e-mail invalide."); ok = false; } else erreur("email");
      if (!d) { erreur("date", "Choisissez une date."); ok = false; }
      else if (d.getDay() === 1) { erreur("date", "Nous sommes fermés le lundi."); ok = false; }
      else erreur("date");
      if (!serviceChoisi()) { erreur("service", "Midi ou soir ?"); ok = false; } else erreur("service");
      if (!champHeure.value) { erreur("heure", "Choisissez une heure."); ok = false; } else erreur("heure");
      return ok;
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!valider()) {
        var premier = form.querySelector(".invalide input, .invalide select");
        if (premier) premier.focus();
        return;
      }
      var d = dateChoisie();
      var jours = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
      var mois = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
      var recap = jours[d.getDay()] + " " + d.getDate() + " " + mois[d.getMonth()] + " à " + champHeure.value.replace(":", "h") +
        ", " + champCouverts.value + (champCouverts.value === "1" ? " personne" : " personnes");
      document.getElementById("recap-resa").textContent = recap;
      document.getElementById("prenom-resa").textContent = form.elements.nom.value.trim();
      var bloc = form.closest(".formulaire");
      bloc.classList.add("envoye");
      bloc.querySelector(".confirmation").focus();
    });

    var encore = document.getElementById("nouvelle-resa");
    if (encore) encore.addEventListener("click", function () {
      form.reset();
      majCreneaux();
      form.closest(".formulaire").classList.remove("envoye");
      form.elements.nom.focus();
    });
  }

  /* ---------- Galerie + lightbox ---------- */
  var galerie = document.querySelector(".galerie");
  if (galerie) {
    var items = Array.prototype.slice.call(galerie.querySelectorAll("button"));
    var filtres = document.querySelectorAll(".filtres button");
    filtres.forEach(function (b) {
      b.addEventListener("click", function () {
        var cat = b.getAttribute("data-filtre");
        if (b.getAttribute("aria-pressed") === "true") return;
        filtres.forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        function appliquer() {
          var n = 0;
          items.forEach(function (it) {
            it.hidden = !(cat === "tout" || it.getAttribute("data-cat") === cat);
            if (!it.hidden) it.style.setProperty("--i", Math.min(n++, 8));
          });
          galerie.classList.remove("filtrage");
        }
        if (mouvementReduit) { appliquer(); return; }
        galerie.classList.add("filtrage");
        setTimeout(appliquer, 180);
      });
    });

    var lb = document.querySelector(".lightbox");
    var lbImg = lb.querySelector("img");
    var lbLegende = lb.querySelector("figcaption");
    var courant = 0, dernierFocus = null;

    function visibles() { return items.filter(function (it) { return !it.hidden; }); }
    function poser(img) {
      lbImg.src = img.getAttribute("src");
      lbImg.alt = img.alt;
      lbLegende.textContent = img.alt;
    }
    function afficher(i, direct) {
      var liste = visibles();
      courant = (i + liste.length) % liste.length;
      var img = liste[courant].querySelector("img");
      if (direct || mouvementReduit) { poser(img); return; }
      lbImg.classList.add("change");
      setTimeout(function () {
        poser(img);
        lbImg.classList.remove("change");
      }, 160);
    }
    function ouvrir(btn) {
      dernierFocus = btn;
      afficher(visibles().indexOf(btn), true);
      lb.classList.add("ouverte");
      document.body.style.overflow = "hidden";
      lb.querySelector(".lb-fermer").focus();
    }
    function fermer() {
      lb.classList.remove("ouverte");
      document.body.style.overflow = "";
      if (dernierFocus) dernierFocus.focus();
    }
    items.forEach(function (it) { it.addEventListener("click", function () { ouvrir(it); }); });
    lb.querySelector(".lb-fermer").addEventListener("click", fermer);
    lb.querySelector(".lb-prec").addEventListener("click", function () { afficher(courant - 1); });
    lb.querySelector(".lb-suiv").addEventListener("click", function () { afficher(courant + 1); });
    lb.addEventListener("click", function (e) { if (e.target === lb) fermer(); });
    document.addEventListener("keydown", function (e) {
      if (!lb.classList.contains("ouverte")) return;
      if (e.key === "Escape") fermer();
      else if (e.key === "ArrowLeft") afficher(courant - 1);
      else if (e.key === "ArrowRight") afficher(courant + 1);
      else if (e.key === "Tab") {
        var focusables = lb.querySelectorAll("button");
        var premier = focusables[0], dernier = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === premier) { e.preventDefault(); dernier.focus(); }
        else if (!e.shiftKey && document.activeElement === dernier) { e.preventDefault(); premier.focus(); }
      }
    });
    var xDepart = null;
    lb.addEventListener("touchstart", function (e) { xDepart = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener("touchend", function (e) {
      if (xDepart === null) return;
      var dx = e.changedTouches[0].clientX - xDepart;
      if (Math.abs(dx) > 50) afficher(courant + (dx < 0 ? 1 : -1));
      xDepart = null;
    });
  }
})();
