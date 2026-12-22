<div align="center">

# 🐇 CHEZ FLORENCE

**Vente & réservation de lapins en ligne** · Stock temps réel · Notification WhatsApp automatique

[![Site](https://img.shields.io/badge/Site-chez--florence.vercel.app-C2723D?style=for-the-badge)](https://chez-florence.vercel.app/)
[![AKATech](https://img.shields.io/badge/AKATech-akatech.vercel.app-0A0A0A?style=for-the-badge)](https://akatech.vercel.app/)

![Next.js](https://img.shields.io/badge/Next.js-14-000000?style=flat-square&logo=next.js&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-partiel-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Express](https://img.shields.io/badge/Express.js-API_REST-000000?style=flat-square&logo=express)
![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?style=flat-square&logo=prisma)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-336791?style=flat-square&logo=postgresql&logoColor=white)
![GSAP](https://img.shields.io/badge/GSAP-ScrollTrigger-88CE02?style=flat-square)
![Cloudinary](https://img.shields.io/badge/Cloudinary-CDN_média-3448C5?style=flat-square&logo=cloudinary&logoColor=white)
![Vercel](https://img.shields.io/badge/Déployé-Vercel-000?style=flat-square&logo=vercel)

</div>

---

CHEZ FLORENCE est une application web complète permettant de présenter des races de lapins, gérer les stocks, recevoir des réservations en ligne et administrer facilement le catalogue depuis un tableau de bord sécurisé. Élevage basé à Azaguié Gare (Côte d'Ivoire) — vente et livraison encadrée sur la région d'Abidjan, commande finalisée par WhatsApp.

## Sommaire

- [Fonctionnalités](#-fonctionnalités)
- [Stack technique](#-stack-technique)
- [Architecture](#-architecture)
- [Installation](#-installation)
- [Variables d'environnement](#️-variables-denvironnement)
- [Développement](#️-développement)
- [Commandes utiles](#-commandes-utiles)
- [Fonctionnement](#-fonctionnement)
- [Progressive Web App](#-progressive-web-app)
- [Déploiement](#️-déploiement)
- [Animations & Effets Marquants](#-animations--effets-marquants)
- [Design system](#-design-system)
- [Captures d'écran](#-captures-décran)
- [Sécurité](#-sécurité)
- [Roadmap](#️-roadmap)
- [Auteur](#-auteur)

---

## ✨ Fonctionnalités

### Pour les visiteurs

- Présentation des différentes races
- Galerie photos et vidéos
- Consultation des fiches détaillées
- Réservation en ligne
- Sélection de la quantité
- Ouverture automatique d'une conversation WhatsApp
- Site responsive
- Progressive Web App (PWA)

### Pour l'administrateur

- Authentification sécurisée
- Gestion des races
- Gestion des réservations
- Gestion du stock
- Notifications email
- Tableau de bord
- Statistiques de ventes
- Onglet **Analytics** (visiteurs, provenance, pays/villes, boutons touchés, parcours de réservation)

---

# 🛠 Stack technique

| Couche | Technologies |
|---|---|
| **Frontend** | Next.js 14 (App Router), React 18, TypeScript partiel |
| **Animations** | GSAP 3 (ScrollTrigger, SplitText), Framer Motion, OGL (WebGL — galerie circulaire) |
| **Cartographie** | Mapbox GL JS v3 (itinéraire réel via Directions API, `cooperativeGestures` activé) |
| **Backend** | Express.js (Node.js), REST API |
| **Base de données** | Prisma ORM — SQLite en dev, PostgreSQL (Neon) en prod |
| **Médias** | Cloudinary (CDN + optimisation auto format/qualité — photos lapins et médias statiques du site) |
| **Emails** | Resend (notifications admin) |
| **Admin** | Recharts (graphiques dashboard), react-hot-toast |
| **Contact client** | WhatsApp (lien pré-rempli) |

---

# 📁 Architecture

```text
rabbit-shop/
├── api/
│   ├── prisma/                  # Schéma + migrations
│   ├── scripts/                 # Scripts ponctuels (fix data prod, upload médias Cloudinary…)
│   └── src/
│       ├── config/               # env.js — variables d'environnement centralisées
│       ├── services/              # cloudinary.service.js, etc.
│       └── ...
├── web/
│   ├── app/                      # App Router — pages, layout, metadata SEO
│   │   └── admin/                # Dashboard admin (protégé par mot de passe)
│   ├── components/                # ~60 composants (sections homepage, admin, UI partagée)
│   ├── public/
│   │   └── IMAGES/               # Médias sources — miroir exact sur Cloudinary (voir Design system)
│   └── lib/                       # seo.js, status.js, cloudinary.js — helpers centralisés
├── uploads/                       # Fallback local legacy pré-Cloudinary (dev uniquement)
└── .env / .env.production        # Jamais versionnés (voir Sécurité)
```

---

# 🚀 Installation

```bash
git clone <repository>

cd rabbit-shop

cd api
npm install

cd ../web
npm install
```

---

# ⚙️ Variables d'environnement

Le projet utilise :

- `.env`
- `.env.production`
- `web/.env.local`

⚠️ Les clés API ne doivent jamais être versionnées sur GitHub.

---

# 🗄️ Développement

Depuis le dossier `api` :

```bash
npm run db:setup
```

Puis lancer :

```bash
cd api
npm run dev

# Frontend
cd web
npm run dev
```

---

# 📦 Commandes utiles

```bash
npm run db:generate
npm run db:push
npm run db:seed
npm run db:studio
```

---

# 🛒 Fonctionnement

Chaque fiche représente une race disponible en plusieurs exemplaires.

Le client :

1. choisit une quantité ;
2. réserve en ligne ;
3. le stock est mis à jour automatiquement ;
4. l'administrateur reçoit une notification email ;
5. WhatsApp s'ouvre avec un message pré-rempli.

En cas d'annulation, le stock est automatiquement restauré.

---

# 📱 Progressive Web App

- Installation sur Android
- Installation sur iPhone
- Installation sur Windows
- Installation sur macOS

---

# ☁️ Déploiement

| Service | Plateforme |
|----------|------------|
| Frontend | Vercel |
| Backend | Render |
| Base de données | Neon PostgreSQL |

---

## 🧩Librairies

### Librairies Utilitaires (`/lib`)

#### `cloudinary.js`
Convertit les chemins locaux de type `/IMAGES/xxx.webp` en URLs Cloudinary CDN avec optimisation automatique (`f_auto`, `q_auto`). Miroir exact de l'arborescence locale — aucun mapping manuel requis.

```ts
import { cld } from '@/lib/cloudinary'
cld('/IMAGES/eleveur-soin.jpg', { width: 800 })
// → https://res.cloudinary.com/.../image/upload/f_auto,q_auto,w_800/...
```

#### `chezFlorenceLetters.ts`
Deux exports :
- **`CHEZ_FLORENCE_LETTER_IMAGES`** : mapping lettre → image dédiée pour l'effet de survol par lettre (ex: `C` → `C.webp`, `H` → `H.webp`).
- **`CHEZ_FLORENCE_IMAGE_POOL`** : pool de ~60 images (loader bunnies + curseurs projetil) pour l'effet image aléatoire au survol des titres.

#### `numberHoverImages.ts`
Pools d'images "chiffre" (`IMAGES/num/`) pour l'effet de survol des numéros de section. Chaque chiffre a plusieurs variantes (ex: `7`, `77`, `777777`, `77777777`) — une est tirée au hasard à chaque survol via `wireDigitHoverImages`.

#### `hoverImageChars.ts`
Utilitaire vanilla JS, indépendant du framework. Trois fonctions :
- **`wireHoverImageChars`** : affiche une image flottante près du caractère le plus proche du curseur, choisie aléatoirement dans un pool (effet "teeeextoooo_prooo").
- **`wireLetterDedicatedHoverImages`** : image fixe dédiée par lettre (ex: `F` → image du `F`), posée par-dessus le caractère sans bouger la mise en page.
- **`wireDigitHoverImages`** : variante chiffre → pool dédié avec rotation aléatoire à chaque tirage.

#### `useTilt3D.ts`
Hook React qui applique un effet 3D tilt (`rotateX`/`rotateY`) au survol des éléments `[data-tilt]`. Utilise la délégation d'événements (couvre les éléments ajoutés dynamiquement). Gère le `scale` de base via `data-base-scale` pour préserver les styles CSS existants.

#### `useGsapLenis.ts`
Orchestrateur central de toute l'animation scroll de la home :
- Initialisation **Lenis** (smooth scroll) avec paramètres adaptés desktop/mobile.
- Reveal générique `.reveal-text` (fade + translateY au scroll).
- Parallax images `.project-item img`.
- Thème dynamique 2 couleurs (`maroon`/`rust`) via `data-theme` sur les sections.
- Titres "élastiques" `.elastic-title` (GSAP SplitText + `elastic.out`).
- Wiring des effets de survol image (`wireHoverImageChars`, `wireDigitHoverImages`).
- Recalcul des ScrollTrigger après chargement des polices.

#### `viewportMetrics.ts`
Calcule et met en cache les métriques viewport (`vw`, `vh`, `dvh`, `isMobile`). Expose les variables CSS `--nav-vw`, `--nav-vh`, `--nav-dvh` sur `:root`.


# 🎬 Animations & Effets Marquants

Le site repose sur une expérience cinématique scroll-driven et interactive. Voici les effets clés, implémentés avec **GSAP** (ScrollTrigger, SplitText), **Framer Motion** et **OGL/WebGL**.

---

## 1. Loader Cinématique — "Gravité"

**Fichier :** `Loader.tsx`

Séquence d'introduction en 3 phases, jouée une fois par session :

- **Phase 1 — Préchargement** : Titre "Chez / Florence" avec reveal caractère par caractère (stagger random) + compteur `000 → 100` animé. Glissement vers le haut à la fin.
- **Phase 2 — Gravité** : 4 bandes-rideaux se déploient en rebond (`bounce.out`). 5 lapins (images) tombent depuis le haut de l'écran (`y: -50vh`) et atterrissent en rebond élastique (`elastic.out(1, 0.5)`) aux 4 coins + centre. Logo qui apparaît en élastique. Pause, puis sortie en scale ×3 + rotation 180° + fade.
- **Phase 3 — Révélation** : Le loader remonte via `clip-path` pour révéler le Hero.

---

## 2. Hero — Vortex 3×3 (Desktop)

**Fichier :** `HeroSection.tsx` (+ `HeroParallax.tsx` pour le parallax souris du fond)

- **Grille 3×3** de photos de lapins qui effectue un **vortex** au scroll :
  - `pin` sur toute la section, `scrub: 0.8`
  - La grille passe de `scale: 1` à `scale: 0.4` + `rotation: 180°`
  - Les images internes tournent en sens inverse (`rotation: -180°`) + zoom inverse (`scale: 1.25 → 1`)
- **Titre élastique** : "FLORENCE" en `SplitText` (caractères) avec reveal `elastic.out(0.75, 0.3)`
- **Contenu central** qui apparaît en fade-in une fois le vortex terminé
- **Parallax souris** sur le fond (`.jellyfish-bg`) : décalage `x`/`y` proportionnel à la position du curseur, `gsap.to(..., { duration: 1, ease: 'power2.out' })`
- **Indicateur de scroll** : `heroScrollCue` (`@keyframes`, `home-cinematic.css`)
- **Mobile** : slides vidéo WebM plein écran avec crossfade automatique

---

## 3. Curseur Personnalisé

**Fichier :** `CustomCursor.tsx`

- Curseur custom qui **remplace le curseur natif** sur desktop (`pointer: fine`)
- **Suivi fluide** avec `gsap.quickTo` (duration 0.7s, `power4.out`)
- **Distortion dynamique** selon la vitesse de la souris :
  - `skewX` proportionnel au déplacement horizontal
  - `scaleX` / `scaleY` selon la vélocité (étirement/compression)
  - `rotate` lié au delta X
- **Modes hover** :
  - `.hover-target` : grossissement + couleur orange
  - `.hover-view` : même effet + libellé "VOIR" injecté via `::after`

---

## 4. Galerie Circulaire WebGL ⚠️ non utilisée actuellement

**Fichier :** `CircularGallery.tsx` — n'est plus importé nulle part ; remplacée sur "En Vedette" par la galerie actuelle (voir **22. KineticMarqueeGallery**). Conservé ci-dessous à titre de référence technique.

- **Moteur WebGL** (OGL) avec rendu canvas transparent
- **Courbe 3D** : les images suivent une trajectoire courbée configurable (`bend`) avec rotation Z automatique selon la position X
- **Défilement inertiel** : molette, drag tactile/souris, et flèches clavier
- **Boucle infinie** : les items se repositionnent automatiquement (`extra` offset)
- **Snap** : alignement automatique sur l'item le plus proche après l'arrêt
- **Détection de l'item actif** : callback `onActiveIndexChange` selon la proximité du centre
- **Clic** : détection du plan cliqué en coordonnées monde + navigation vers la fiche
- **Boutons** : `next()` / `prev()` exposés via `useImperativeHandle`

---

## 5. Rainbow Text Reveal

**Fichier :** `RainbowText.tsx`

- Reveal **lettre par lettre** synchronisé au scroll (ou immédiat pour le Hero)
- Chaque lettre traverse 3 états :
  1. **Fantôme** : couleur de la marque à 22% d'opacité
  2. **Flash arc-en-ciel** : une des 6 teintes vives (`#FF0055`, `#FF9900`, etc.)
  3. **Couleur finale** : teinte de marque pleine opacité
- **Halo pulsant** : `text-shadow` qui pulse pendant le passage arc-en-ciel
- Répartition temporelle : chaque mot occupe `1/N` de la timeline, ses lettres se partagent cette tranche

---

## 6. Micro-interaction Hover — V-FADE-X

**Fichier :** `HoverFadeText.tsx`

- Survol d'un lien/bouton : le texte **glisse vers la droite** et s'efface caractère par caractère (`SplitText`)
- **Copie identique** arrive de la gauche en même temps
- Au `mouseleave` : le timeline joue en `reverse()` pour un aller-retour symétrique
- Les deux copies sont `aria-hidden`, le libellé accessible vit sur le wrapper

---

## 7. Bouton Magnétique

**Fichier :** `MagneticButton.tsx`

- Le bouton **suit le curseur** dans la zone de son wrapper (force configurable, défaut 0.45)
- Déplacement fluide avec `gsap.to` (`power2.out`, 0.3s)
- Au `mouseleave` : retour à la position d'origine avec **ressort élastique** (`elastic.out(1, 0.3)`, 0.8s)
- Appliqué au CTA WhatsApp du footer

---

## 8. Bouton Contact Morphing

**Fichier :** `ContactMorphButton.tsx`

- **Même mécanique de ressort** que le footer (`STIFFNESS: 0.18`, `FRICTION: 0.65`)
- **État fermé** : bouton "Nous contacter" (210×56px)
- **État ouvert** : le bouton se réduit en rond (56×56px) et se positionne dans le coin du panneau de formulaire qui se déploie (360×480px)
- **Suivi magnétique** actif uniquement à l'état fermé (ne concurrence pas le morph)
- Fermeture au clic extérieur, envoi du formulaire via la même API que la page Contact

---

## 9. Section CTA (No. 07) — photo plein cadre

**Fichier :** `CtaSection.tsx` · styles `.cta-*` dans `home-cinematic.css`

- **Photo d'un lapin de l'élevage en arrière-plan** : `public/IMAGES/cta-lapin.webp` (desktop) et `cta-lapin-mobile.webp` (recadrage portrait calé sur la tête du lapin), via `<picture>`. Le haut de la section reste « fenêtre » sur le lapin (`--cta-window`), le texte démarre dessous ; la photo se fond dans le fond de page par un `mask-image` (pas de couleur en dur).
- **Un seul bouton principal** (« Choisir mon lapin » → `/rabbits`) + un secours WhatsApp, et trois assurances (réponse sous 24 h, retrait à Azaguié Gare, livraison encadrée).
- **Mouvement** (GSAP, uniquement si `prefers-reduced-motion: no-preference`) : parallaxe lente de la photo (`yPercent` + `scale`, scrub) et entrée échelonnée du contenu. Transform/opacity seulement.
- Pour changer la photo : remplacer les deux fichiers `.webp` en gardant les noms (ou adapter les `src` du composant).

---

## 10. Section "Pour Qui" — Blob Éclosion ⚠️ non utilisée actuellement

**Fichier :** `PourQuiSection.tsx` — non importé dans les routes actuelles (`/about` et `/contact` sont aujourd'hui de simples redirections). Conservé ci-dessous à titre de référence technique.

- 3 cartes plein écran avec image de fond
- **Effet d'éclosion** : l'image apparaît via `clip-path: circle(0% → 130%)` depuis le centre de la carte, avec délai stagger entre les 3 cartes
- Overlay dégradé pour la lisibilité du texte
- Texte qui apparaît en `fade + translateY` après l'éclosion de l'image

---

## 11. TrustMarquee — Bandes Sticker

**Fichier :** `TrustMarquee.tsx` + `TrustMarquee.css`

- **3 bandes en flux normal** (pas de `position: absolute` → pas de chevauchement)
- Chaque bande est **légèrement inclinée** en 2D (`rotate: -2.2deg`, `+2deg`, `-1.4deg`) avec ombre portée
- **Défilement infini** CSS (`translateX(-50%)`) en sens alterné (gauche / droite / gauche)
- **Pause au survol** de chaque bande
- Contenu : disponibilités, tarifs, zones de livraison

---

## 12. Navigation — CardNav (Desktop)

**Fichier :** `Navbar.tsx`

- **Carte dépliable** sous le header flottant
- Ouverture : expansion de hauteur avec `gsap.timeline` (`power3.inOut`) + stagger des 3 cartes internes (`power3.out`)
- Fermeture : reverse de la timeline
- Fond glassmorphism (`backdrop-filter: blur`) avec bordure caramel

---

## 13. Navigation — StaggeredMenu (Mobile)

**Fichier :** `Navbar.tsx`

- **Overlay plein écran** qui glisse depuis la droite (`xPercent: 100 → 0`)
- **Rideaux de pré-couche** : 2 bandes de couleur qui balaient l'écran avant l'apparition du panel
- **Stagger sur les items** : chaque lien arrive avec `yPercent: 130 → 0` + `rotate: 8° → 0°`, stagger 0.06s
- **Icône hamburger** : rotation de 0° à 225° avec morphing du texte "Menu → Fermer"

---

## 14. Témoignages — Carousel Auto

**Fichier :** `TestimonialsSection.tsx`

- Défilement automatique toutes les 5 secondes
- **Pause au survol** (`mouseenter/mouseleave`)
- Transition de carte avec classe CSS `is-active`
- Dots de navigation cliquables

---

## 15. Marquee Scroll-Velocity

**Fichier :** `MarqueeBanner.tsx`

- Bande de texte qui défile en boucle infinie (GSAP `xPercent: -50`)
- **TimeScale dynamique** : la vitesse s'accélère ou s'inverse selon la vélocité du scroll sur la section `#histoire`
  - `timeScale = velocity / 150 + 1`
- Lissage fluide avec `gsap.to(tween, { duration: 0.2 })`

---

## 16. Révélation de Texte — "reveal-text"

**Fichiers :** `HistoireSection.tsx`, `MissionSection.tsx`, etc.

- Classe CSS utilitaire `.reveal-text` appliquée sur les blocs de texte
- Apparition au scroll via `ScrollTrigger` (configuré dans `useGsapLenis.ts`)
- Effet de **montée progressive** avec opacité

---

## 17. Animations Framer Motion

**Fichier :** `Logo.tsx` — seul composant Framer Motion encore utilisé. `AboutSection.tsx`, `ContactSection.tsx`, `TopCollectionSection.tsx` existent dans `components/` avec le même genre de pattern (`whileInView`/`whileHover`) mais ne sont importés nulle part actuellement.

- **Logo** : animation d'entrée spring (`stiffness: 200, damping: 15`) + hover (`rotate: 4°, scale: 1.06`)
- Pattern des fichiers non utilisés, pour référence : entrées `whileInView` avec `initial={{ opacity: 0, y: 30 }}` → `animate` avec stagger, cartes en `whileHover={{ x: 4 }}` avec spring physique

---

## 18. RéserveButton — Morphing Expansion

**Fichier :** `ReserveButton.tsx`

- **Même moteur de ressort** que ContactMorphButton (`STIFFNESS: 0.18`, `FRICTION: 0.65`)
- Clic 1 : expansion du panneau (hauteur + opacité) révélant le sélecteur de quantité et les champs d'identité
- Clic 2 : validation et envoi de la réservation
- Re-mesure automatique de la hauteur cible si le contenu change (ex. message "Stock max atteint")



## 19. ArrowButton

Bouton flèche réutilisable, port du style `.cf-card-link-arrow` / `.cf-mobile-item-arrow`. Supporte les liens internes (`<Link>`) et externes (`<a>`). Variantes `solid`, `block`. Intègre `<HoverFadeText />` pour l'effet de fondu au survol.

## 20. LetterHoverTitle

Titre où chaque lettre a sa propre image dédiée au survol (port de `reveal_hover_image_par_lettre.html`). La boîte s'élargit et la lettre laisse place à l'image. Supporte le retour à la ligne forcé par mot (`words` prop). Géré en CSS pur + survol souris/tactile.

## 21. BunnyFountain
Fontaine de lapins animés (port de `footer_animated_bunnies.html`). Particules d'images de lapins projetées depuis le bas du footer en arc parabolique, avec rotation et fade. 16 particules par défaut, respecte `prefers-reduced-motion`. Couche de fond décorative (`pointer-events: none`).

## 22. KineticMarqueeGallery (desktop)
Galerie cinématique "Nos Lapins" — **desktop uniquement** (`≥ 901px`). Sur mobile, `LapinsFeaturedSection` bascule vers un slider dédié (voir **23. Slider mobile "En Vedette"**). Avec :
- **Marquee horizontal** en arrière-plan (texte du nom du lapin en stroke transparent).
- **Parallaxe verticale** sur le bloc infos + image, scrub lissé (`scrub: 1`, léger temps de retard pour un rendu "huilé") — **2 couches indépendantes** pour la profondeur : le bloc entier (`data-speed`) + l'image qui dérive et se recadre (`scale: 1.12 → 1`) à sa propre vitesse.
- **Image** au centre avec hover zoom + bouton "Commander" en bas à droite.
- **Overlay "Épuisé"** en grayscale si `unavailable === true`.

Props : `items: KineticItem[]` (`image`, `slug`, `name`, `price`, `breed?`, `weight?`, `stock`, `unavailable`).

---

## 23. Slider mobile "En Vedette" — Auto-slide

**Fichier :** `LapinsFeaturedSection.tsx`

Sur mobile (`< 901px`), la galerie "En Vedette" n'utilise pas `KineticMarqueeGallery` mais un slider horizontal natif dédié (`.lapins-mobile-track`, `scroll-snap-type: x mandatory`) :

- **Auto-slide** : avance toutes les 3.5s, boucle au premier lapin une fois la fin atteinte (pas de simple `scrollBy` qui se contenterait de clamp en fin de liste) ; minuteur tenu dans une ref au niveau du composant (pas une variable locale à l'effet), pour ne jamais avoir deux intervalles actifs en parallèle même si l'effet se relance sans cleanup entre-temps
- **Pause au toucher** : `touchstart`/`pointerdown` coupent l'auto-slide, reprise après 4s d'inactivité
- **`prefers-reduced-motion`** : auto-slide désactivé d'office, navigation manuelle uniquement
- **Flèches manuelles** : icônes `ChevronLeft`/`ChevronRight` (lucide-react), `scrollBy` en `behavior: 'smooth'` — en flux normal sous le slider, centrées (corrige un `position: absolute` hérité qui les affichait hors de la section)

---

## 24. Numéros de section — Ghost + survol par chiffre

**Fichiers :** `SectionHead.tsx`, `home-cinematic.css`, `hover-effects.css`, `lib/numberHoverImages.ts`, `lib/hoverImageChars.ts` (`wireDigitHoverImages` — voir Librairies)

- **Style "ghost"** : `.editorial-head__num` en `color: transparent` + `-webkit-text-stroke`, couleur du contour asservie à `--current-text-rgb` (suit le thème rust/ink ↔ maroon/paper de la section au scroll, comme `--current-text`)
- **Survol par chiffre** : chaque caractère (`SplitText`) affiche une image flottante tirée au hasard dans son propre pool (`public/IMAGES/num`, ex. `7` → `7` / `77` / `777777` / `77777777`), avec une légère rotation aléatoire à chaque tirage pour qu'un même chiffre survolé plusieurs fois ne se répète jamais à l'identique
- **Contour renforcé au survol** : `-webkit-text-stroke-color` s'intensifie sous le curseur pour accompagner l'image flottante

---

## 25. GarantiesSection — Scroll horizontal épinglé (mobile)

**Fichier :** `GarantiesSection.tsx`

- **Mobile uniquement** (`gsap.matchMedia('(max-width: 768px)')`) : la section se **pin** (`ScrollTrigger`, `pin: true`) et les garanties défilent **horizontalement** pendant que l'utilisateur scrolle verticalement (`scrub: 1`)
- **Desktop** : pas de pin — simple reveal de chaque `.garantie-row` (`autoAlpha` + `y: 40 → 0`, `power3.out`) au passage
- **Fin de course** : distance = largeur de la piste − largeur *visible du wrapper* (et non `window.innerWidth`, qui ignorait la marge de 24 px de la section), et la dernière carte n'a pas de `margin-right`. La carte 04 finit entière, avec la même marge à droite qu'à gauche au départ.

---

# 🎨 Design system

Variables CSS principales (`web/app/globals.css`) :

```css
:root {
  --paper:      #F3E9DA;  /* texte clair / fond papier */
  --maroon:     #3A2F22;  /* fond marron unique — home, footer, admin */
  --rust:       #C2723D;
  --caramel:    #B8834A;  /* accent principal */
  --card:       #3A2F22;
  --border:     #050505;
  --muted:      #B8834A;

  --admin-green: #7fb069; /* succès admin — distinct de l'accent sitewide */
  --panel:       #17130e; /* fond cartes stats dashboard */
}
```

> `--green`, `--lime`, `--dark` sont des **alias historiques** (respectivement `--caramel`, `--rust`, `--ink`) conservés pour ne rien casser dans la quarantaine de fichiers qui les référencent encore (Navbar.css, RabbitCard, admin…) — même couleur, deux noms.

**Typographies** (chargées via `next/font/google`, zéro CDN externe) :

| Variable | Police | Usage |
|---|---|---|
| `--font-display` | Syne (400–800) | Titres de section, nav, boutons — partout |
| `--font-body` | Space Grotesk (300–600) | Texte courant |
| `--font-mono` / `--font-label` | JetBrains Mono | Petits libellés en capitales |
| `--font-pixel` | Silkscreen (400/700) | Accent ponctuel — titre Hero, écran admin — jamais la typo sitewide |

**Médias** : tout le dossier `web/public/IMAGES` est répliqué sur Cloudinary à l'identique (même arborescence, mêmes noms de fichiers) — voir `web/lib/cloudinary.js` et `api/scripts/upload-images-to-cloudinary.js`. Format et qualité sont optimisés automatiquement (`f_auto,q_auto`) à la livraison.

---

# 📸 Captures d'écran

**Espace Admin — Dashboard**

![Dashboard admin](screenshots/admin-dashboard.png)
![Dashboard admin](screenshots/admin-dashboard1.png)

**Espace Admin — Connexion**

![Connexion admin](screenshots/admin-login.png)

**PreLoader — Chargement de la page**

![Chargement](screenshots/PreLoader.png)
![section hero](screenshots/hero.png)
![navigation](screenshots/nav.png)

**catalogue — les lapins**

![les lapins](screenshots/catalogue.gif)

**Footer — Pied de page**

![Pied de page](screenshots/footer.gif)


```text
screenshots/
├── admin-dashboard.png   
├── admin-login.png       
├── PreLoader.png
├── catalogue.gif
└── Footer.gif
```

---

# 🔒 Sécurité

- Variables d'environnement protégées (`.env`, `.env.production`, `web/.env.local` — jamais versionnées, voir `.gitignore`)
- Séparation stricte clé publique / clé secrète : le frontend n'expose que des identifiants publics (ex. `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`), jamais une clé API tierce (Cloudinary, Resend…) directement dans le bundle client
- Validation des données (formulaires, réservations)
- Prisma ORM (requêtes paramétrées — pas de SQL brut)
- Cloudinary (upload/stockage médias, hors accès direct au filesystem serveur)
- Dashboard admin protégé par mot de passe + `noindex` explicite (double barrière avec `robots.txt`)
- API REST

---

# 🗺️ Roadmap

- [ ] Gestion avancée des photos
- [ ] Authentification multi-utilisateurs
- [ ] Paiement en ligne
- [ ] Tableau de bord analytique
- [ ] Recherche avancée
- [ ] Pagination du catalogue

---

#  Auteur

<div align="center">

Développé par **AKATech Studio.**

[![akaTech](https://img.shields.io/badge/akaTech-akatech.vercel.app-FF5500?style=flat-square)](https://akatech.vercel.app/)
[![WhatsApp](https://img.shields.io/badge/WhatsApp-%2B225_01_42_50_77_50-25D366?style=flat-square&logo=whatsapp)](https://wa.me/2250142507750)

</div>


## Tarification

- **Prix du kilo fixe : 6 000 FCFA.** Source de vérité serveur : `api/src/lib/pricing.js` ; miroir d'affichage : `web/lib/pricing.ts`.
- **Règle commerciale (décembre 2026) :** un lapin vaut **15 000 FCFA** (`PRICE_REFERENCE`) ; on peut le réduire jusqu'à **10 000 FCFA** (`PRICE_FLOOR`), **jamais en dessous**. Constantes dans `web/lib/pricing.ts` et `api/src/lib/pricing.js` (un test vérifie qu'elles sont identiques).
- **Admin :** le **prix de chaque lapin est saisi à la main** (FCFA, par lapin ; pré-rempli à 15 000 pour une nouvelle fiche) — il n'est **plus déduit du poids**. Le poids est facultatif, purement informatif. L'API refuse (400) un prix manquant ou **inférieur à 10 000**, et arrondit à l'entier. Pas de plafond. Les fiches déjà en base gardent leur ancien prix tant qu'on ne les modifie pas.
- **Offres de la landing** (`PROMO_OFFERS`, déduites des deux constantes) : lapin jeune **15 000 → 10 000** ; prix resto (5 lapins) **75 000 → 50 000** (10 000 par lapin au plus bas). Ticker, FAQ, CGV et JSON-LD suivent automatiquement.
- **Affiche « grille tarifaire »** (refaite le 20 déc. 2026 avec les prix ci-dessus) : `web/public/IMAGES/affiche-grille-tarifaire-pc.webp` (1672×941) et `-mobile.webp` (941×1672), affichées par `PosterSection` (accueil) et en version portrait sur `/tarifs`. ⚠️ **Ce sont des images** : si `PRICE_REFERENCE`, `PRICE_FLOOR` ou les offres changent, les refaire (mêmes noms) **et** monter `POSTER_VERSION` dans `web/lib/pricing.ts` (sinon les navigateurs gardent l'ancienne en cache). Le texte alternatif (`PRICE_POSTER_ALT`) suit lui automatiquement les prix.
- ⚠️ Le **tarif au kilo** ci-dessous est **obsolète** : plus aucune page publique ne l'affiche (simulateur et grille masqués). Ne pas réactiver tel quel.
- **Formats** (prix selon le poids, remise sur le total) : À l'unité (remise 0 FCFA), Duo (−1 000 FCFA), Lot restaurateur (−3 500 FCFA).
- **Changer le tarif sans toucher au code :** `PRICE_PER_KG` (Render) et `NEXT_PUBLIC_PRICE_PER_KG` (Vercel), avec la même valeur.
- **`npm run prices:sync` est désactivé** (il écraserait les prix saisis à la main) : il affiche un message et ne modifie rien.
- **Tests :** `cd api && npm test`.
- **Balance 3D :** `web/lib/scale3d.ts` (three.js, version figée 0.170.0). Chargée à la demande quand le simulateur approche de l'écran ; sans WebGL (ou si le chargement échoue), le cadran SVG reste affiché. Le lapin est tiré au hasard dans `RABBIT_PROJECTILE_FILES` (`web/lib/rabbitProjectiles.ts`) et sa taille suit la racine cubique du poids.

---

## Analytics maison (onglet « Analytics » du back-office)

Port de l'analytique du site de Meera. **Uniquement pour les visiteurs qui ont cliqué « Accepter »** dans le bandeau cookies.

**Ce qui est enregistré :** zone approximative (pays, région, ville — **jamais l'IP**), type d'appareil, navigateur, provenance (Google, Instagram, WhatsApp, lien direct, lien `?utm_source=`…), pages vues, boutons touchés, temps actif, et le parcours *fiche lapin vue → réservation ouverte → réservation envoyée*. **Jamais** : nom, téléphone, contenu de formulaire, lien avec une réservation. Détail purgé après 90 jours (purge automatique, une fois par jour).

**Chemin d'une mesure :** navigateur → `POST /api/track` (route Next sur Vercel : vérifie l'origine et le cookie de consentement, lit la géolocalisation approximative dans les en-têtes Vercel, classe l'appareil/la provenance) → `POST /api/analytics/collect` (API Render, protégée par un secret partagé + limitation de débit) → tables `VisitorSession` / `VisitorEvent`.

**Mise en route (une seule fois) :**

1. Générer un secret : `openssl rand -hex 32`.
2. Le mettre dans **`TRACK_SHARED_SECRET`** sur **Render ET sur Vercel** (même valeur ; sans lui la collecte est refusée en production).
3. Les deux tables sont **créées automatiquement** à chaque déploiement de l'API — voir *Migration automatique des tables (Neon)* ci-dessous. Tant qu'elles n'existent pas, l'onglet Analytics affiche un message explicite.
4. Facultatif : `NEXT_PUBLIC_ANALYTICS_ENABLED=0` (Vercel) coupe toute la collecte.
5. L'alerte email « 🐇 Nouvelle visite » utilise la config email existante (`ADMIN_EMAIL`, Resend) ; plafond de 40 alertes par jour.

**Boutons suivis :** attribut `data-track="…"` (ou prop `track` d'`ArrowButton`) avec une valeur de la liste fermée `web/lib/analytics/events.ts` (miroir `api/src/lib/analytics.js`, vérifié par `npm test`). Pour suivre un nouveau bouton : ajouter l'identifiant **dans les deux listes** + son libellé dans `TARGET_LABELS`.

**Consentement :** choix gardé en localStorage **et** dans le cookie `lapinou_consent` (lu côté serveur). La page `/confidentialite` permet de retirer son consentement ; le retrait (ou le refus) efface les données déjà enregistrées pour ce navigateur.

---

## Migration automatique des tables (Neon, deux URL) — ADDITIVE uniquement

> ⛔ **Ne jamais lancer `prisma db push` (ni `--accept-data-loss`) sur la base de production.** La base Neon contient aussi les tables d'une autre application (`orders`, `users`, `restaurants`, `token_blacklist_*`…). `db push` aligne *toute* la base sur le schéma de Rabbit : le 21/12/2026 il voulait les **supprimer** (Prisma a refusé sans `--accept-data-loss`, rien n'a été perdu). La production ne passe donc plus par `db push`.

À chaque déploiement de l'API, `api/scripts/db-migrate.js` applique les fichiers `api/prisma/sql/*.sql` : du SQL **idempotent qui ne fait que créer ce qui manque** (`CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`…). Il tourne dans le `postinstall` de `npm install`, donc **rien à recopier dans la Build Command Render** (relié en Blueprint ou non).

| Variable (Render) | Rôle |
|---|---|
| `DATABASE_URL` | URL Neon **avec pooler** (hôte `…-pooler…`) — l'API au quotidien. |
| `DIRECT_URL` | **La même base** (même nom), URL **sans pooler** (hôte sans `-pooler`) — la migration seulement. ⚠️ Pas une autre base. |
| `RUN_DB_PUSH` | `1` = appliquer les migrations au déploiement ; `0` ou supprimée = coupé. (Nom hérité de l'ancien `db push`, conservé.) |
| `NODE_ENV` | `production` (dans `render.yaml`). |

**Garde-fous :**
- **Additif seulement** : un fichier SQL contenant `DROP`, `TRUNCATE`, `DELETE FROM`, `UPDATE … SET`, `RENAME`, `ALTER COLUMN`, `INSERT`, `GRANT`… est **refusé avant toute exécution** (`lintSql`, testé).
- **Garde « bonne base »** : chaque fichier commence par vérifier que la table `"Rabbit"` existe. Si `DIRECT_URL` vise une autre base, rien n'est créé et le déploiement échoue avec un message clair.
- Pooler sans `DIRECT_URL` (ou `DIRECT_URL` vers le pooler) → échec explicite plutôt que migration via PgBouncer. Si `DATABASE_URL` est déjà l'URL directe, elle sert de repli.
- Aucun identifiant dans les journaux (seulement l'hôte). Inactif en local (`NODE_ENV` ≠ `production`).
- Pas dans `web/vercel.json` : Vercel n'a pas les URL de la base, et un build de prévisualisation toucherait la prod.

**Filet de sécurité au démarrage de l'API** (`api/src/services/schema-bootstrap.service.js`) : à chaque démarrage en production, l'API applique elle-même ces mêmes fichiers SQL additifs avec sa `DATABASE_URL` — **sans dépendre** de `RUN_DB_PUSH`, de `DIRECT_URL`, de la Build Command ni du Blueprint. Les tables analytics existent donc dès que la nouvelle version de l'API tourne, même si la migration du déploiement n'a pas eu lieu. Mêmes garanties : SQL contrôlé (`lintSql`), idempotent, refus si la table `"Rabbit"` est absente (mauvaise base), une relance après une courte pause si deux instances démarrent en même temps, et **jamais bloquant** (en cas d'échec l'API démarre quand même). Cherche `[schema]` dans les journaux Render : `✓ Tables à jour` = OK ; `✗ Base inattendue` = `DATABASE_URL` ne vise pas la base de Rabbit. Désactivation : `STARTUP_MIGRATE=0`.

**Ajouter une table/colonne plus tard :** créer `api/prisma/sql/002_xxx.sql` (additif, idempotent, même garde `to_regclass('"Rabbit"')`) **et** modifier le schéma Prisma ; `npm test` vérifie que les deux restent identiques (colonnes, types, défauts, index, clé étrangère). Les fichiers sont rejoués à chaque déploiement : ils doivent donc pouvoir tourner 100 fois sans effet.

**Tout premier démarrage d'une base VIDE** (nouvelle base dédiée) : un `prisma db push --schema=prisma/schema.production.prisma` à la main, une seule fois, est sans danger — jamais sur une base qui contient autre chose.

**À la main (secours) :** `cd api && DATABASE_URL=… DIRECT_URL=… npm run db:push:prod` (même migrateur additif ; le script racine `npm run db:push:prod` y renvoie aussi).

**Recommandation :** donner à Rabbit sa **propre base Neon** (ou un schéma Postgres dédié) plutôt que de partager celle d'une autre appli.
