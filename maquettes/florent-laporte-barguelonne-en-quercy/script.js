const canvas = document.getElementById('electric-canvas');
const ctx = canvas.getContext('2d');

canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

let particlesArray = [];
const numberOfParticles = 80; // Ajuster pour plus ou moins de densité

// Classe pour créer une particule (électron)
class Particle {
    constructor() {
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.size = Math.random() * 2 + 1;
        // Vitesse de déplacement erratique pour l'effet électrique
        this.speedX = (Math.random() * 3) - 1.5;
        this.speedY = (Math.random() * 3) - 1.5;
    }
    
    update() {
        this.x += this.speedX;
        this.y += this.speedY;

        // Rebond sur les bords
        if (this.x > canvas.width || this.x < 0) this.speedX = -this.speedX;
        if (this.y > canvas.height || this.y < 0) this.speedY = -this.speedY;
    }
    
    draw() {
        ctx.fillStyle = '#00f0ff';
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
    }
}

// Initialisation
function init() {
    particlesArray = [];
    for (let i = 0; i < numberOfParticles; i++) {
        particlesArray.push(new Particle());
    }
}

// Animation et dessin des arcs électriques
function animate() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    for (let i = 0; i < particlesArray.length; i++) {
        particlesArray[i].update();
        particlesArray[i].draw();
        
        // Vérifie la distance avec les autres particules pour tracer les arcs
        for (let j = i; j < particlesArray.length; j++) {
            const dx = particlesArray[i].x - particlesArray[j].x;
            const dy = particlesArray[i].y - particlesArray[j].y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            // Si proches, on dessine une ligne (arc électrique)
            if (distance < 120) {
                ctx.beginPath();
                // L'opacité diminue plus elles s'éloignent
                ctx.strokeStyle = `rgba(0, 240, 255, ${1 - distance/120})`;
                ctx.lineWidth = 1;
                ctx.moveTo(particlesArray[i].x, particlesArray[i].y);
                ctx.lineTo(particlesArray[j].x, particlesArray[j].y);
                ctx.stroke();
            }
        }
    }
    requestAnimationFrame(animate);
}

// Ajustement lors du redimensionnement de la fenêtre
window.addEventListener('resize', () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    init();
});

init();
animate();

// --- Calculateur de Devis Rapide ---

const form = document.getElementById('devis-form');
const selectType = document.getElementById('type-intervention');
const selectLoc = document.getElementById('localisation');
const devisResultat = document.getElementById('devis-resultat');
const prixTotalAffichage = document.querySelector('.prix-total');

// Fonction pour mettre à jour l'estimation
function calculerDevis() {
    // On récupère les valeurs des menus déroulants (elles sont en string, on les passe en nombre)
    const prixBase = Number(selectType.value);
    const fraisDeplacement = Number(selectLoc.value);

    // Si l'utilisateur a choisi un type ET une localisation
    if (selectType.value !== "" && selectLoc.value !== "") {
        
        // Si c'est "Autre" (valeur 0)
        if (prixBase === 0) {
            prixTotalAffichage.textContent = "Sur mesure (frais de déplacement : " + fraisDeplacement + "€)";
        } else {
            // Sinon on additionne
            const total = prixBase + fraisDeplacement;
            prixTotalAffichage.textContent = "À partir de " + total + " €";
        }
        
        // On affiche la boîte de résultat
        devisResultat.classList.remove('hidden');
    }
}

// On écoute les changements sur les menus déroulants
selectType.addEventListener('change', calculerDevis);
selectLoc.addEventListener('change', calculerDevis);

// Empêcher le rechargement de la page lors du clic sur Envoyer
form.addEventListener('submit', (e) => {
    e.preventDefault();
    alert("Demande envoyée ! (Ceci est une démo, le formulaire n'envoie pas vraiment de mail pour l'instant).");
});