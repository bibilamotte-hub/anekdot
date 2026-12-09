# Publier Anekdot sur l'App Store

L'app est prête à être emballée en vraie app iOS avec **Capacitor** : le même code que le site, plus des fonctions natives (vibrations, rappels quotidiens, feuille de partage iOS pour les vidéos et images). Les nouvelles anecdotes arrivent dans l'app installée sans repasser par la validation d'Apple : l'app télécharge `data/anecdotes.json` depuis le site publié à chaque lancement (ce sont des données, pas du code, donc c'est autorisé).

## 1. Ce qu'il te faut (une seule fois)

| Quoi | Où | Prix |
|---|---|---|
| **Xcode** | App Store du Mac (≈ 10 Go) | gratuit |
| **Node.js LTS** | https://nodejs.org (installeur .pkg) | gratuit |
| **Compte Apple Developer** | https://developer.apple.com/programs/ | 99 $/an |

Après l'installation de Xcode, ouvre-le une fois pour accepter la licence et installer les composants iOS.

## 2. Créer le projet iOS (une seule fois)

Dans le Terminal :

```bash
cd ~/Desktop/Projets/Autres/Anekdot
npm install
npm run ios:init
```

Ça crée le dossier `ios/`, génère l'icône et l'écran de lancement à partir de `assets/`, et copie l'app dans le projet Xcode.

## 3. Ouvrir, signer, tester

```bash
npm run ios
```

Xcode s'ouvre. Puis :

1. Clique sur **App** (en haut à gauche) → onglet **Signing & Capabilities** → **Team** : choisis ton compte développeur.
2. **Bundle Identifier** : `com.anekdot.facts` est proposé. Change-le si Apple dit qu'il est déjà pris (par ex. `com.tonnom.anekdot`), et mets la même valeur dans `capacitor.config.json` (`appId`).
3. Onglet **General** → **Supported Destinations** : garde seulement **iPhone** (sinon Apple exige aussi des captures iPad).
4. Onglet **Info** → ajoute la clé `ITSAppUsesNonExemptEncryption` = `NO` (évite la question sur le chiffrement à chaque envoi).
5. Branche ton iPhone, choisis-le en haut, clique ▶︎. Teste : onboarding, narration, quiz, vidéo → Partager, rappel quotidien.

Après chaque modification du code : `npm run ios` puis ▶︎.

## 4. Envoyer à Apple

1. Dans Xcode : menu **Product → Archive**.
2. Dans la fenêtre Organizer : **Distribute App → App Store Connect → Upload**.
3. Sur https://appstoreconnect.apple.com → **Apps → +** → New App (plateforme iOS, nom, langue principale English, le même Bundle ID).
4. Remplis la fiche (section 5), ajoute le build envoyé, puis **Submit for Review**. Compte en général 24 à 48 h.

> Pour faire tester des amis avant la sortie : onglet **TestFlight** dans App Store Connect.

## 5. La fiche App Store (à copier-coller)

**Name** (30 car. max, doit être unique sur l'App Store ; si « Anekdot » est pris : « Anekdot: Daily Facts ») :
```
Anekdot: Daily Facts
```

**Subtitle** (30 car.) :
```
Swipe. Learn. Remember.
```

**Promotional text** (170 car.) :
```
New facts every few days. Watch narrated mini-videos, beat your quiz score, travel 4,500 years in the Time Machine and keep your streak alive.
```

**Description** :
```
Get smarter in 5 minutes a day.

Anekdot is a vertical feed made only of short, surprising and TRUE stories about history, geopolitics, science, space, nature, the human body, inventions and culture. Every fact is sourced and links to its reference.

SWIPE THROUGH FACTS
• Narrated mini-videos with animated captions, or photo carousels you swipe
• A smart feed that learns what you love and never repeats itself
• Follow channels: Chronos (history), Atlas (geopolitics), Eureka (science), Orbit (space), Wild (nature), Pulse (body), Workshop (inventions), Muse (culture)

PLAY
• Daily 5: five hand-picked facts every day
• Quick quiz and channel quizzes, with combos and best scores
• Pop quizzes right in your feed about what you just watched
• "Knew it?": swipe cards to test what you already know
• Time Machine: scroll through 4,500 years of history
• Listen mode: hands-free, like a podcast, with a sleep timer

PROGRESS
• XP, levels and 27 badges
• Daily goal, streaks and an activity heatmap
• Daily reminder (optional)

CREATE & SHARE
• Turn any fact into a 9:16 video with music, a story image or a square post, ready for TikTok, Instagram or WhatsApp
• Save your favourites, write notes, post your own facts

PRIVATE BY DESIGN
No account. No ads. No tracking. Your progress stays on your device.
```

**Keywords** (100 car., séparés par des virgules, sans espaces) :
```
facts,trivia,history,science,learn,quiz,daily,did you know,knowledge,curiosity,space,geography
```

**Category** : Primary **Education**, Secondary **Reference**.

**Support URL** : `https://bibilamotte-hub.github.io/anekdot/support.html`
**Privacy Policy URL** : `https://bibilamotte-hub.github.io/anekdot/privacy.html`
**Marketing URL** (optionnel) : `https://bibilamotte-hub.github.io/anekdot/`

**App Privacy** (questionnaire) : réponds **« Data Not Collected »**. L'app n'a ni compte, ni analytics, ni pub ; tout reste sur l'appareil.

**Age Rating** : réponds honnêtement au questionnaire. Quelques anecdotes évoquent des guerres, des exécutions ou des épidémies dans un cadre historique. Coche « Infrequent/Mild » pour *Realistic Violence* et *Medical/Treatment Information* : l'app sera classée 9+. Mets « None » partout ailleurs. Le contenu créé par l'utilisateur reste sur son appareil et n'est pas partagé avec d'autres.

**Screenshots** : obligatoires pour l'iPhone 6,9" (1320 × 2868) ou 6,7" (1290 × 2796). Lance l'app dans le simulateur **iPhone 16 Pro Max** (Xcode → ▶︎ avec ce simulateur), puis ⌘S pour capturer. Montre dans l'ordre : le fil, le Play hub, un quiz, le Time Machine, l'export vidéo, le profil avec badges.

**Notes for the reviewer** (App Review Information → Notes) :
```
Anekdot is an educational app: a feed of short sourced facts. No account is needed.
Native features: haptic feedback, daily local notification reminders (Profile > Daily habit), iOS share sheet for generated videos and images (Share > Video / Story image), offline reading, text-to-speech narration (tap the speaker icon).
Fact content (JSON data, no code) is refreshed from our website so new facts appear between app updates.
```

## 6. Points de vigilance

- **Guideline 4.2 (fonctionnalités minimales)** : Apple refuse les apps qui ne sont qu'un site emballé. Anekdot a de vraies fonctions natives (rappels, vibrations, partage de fichiers, mode hors ligne, narration) ; mentionne-les dans la note ci-dessus.
- **Photos Wikipedia** : seules les images sous licence libre sont utilisées. Le crédit (auteur et licence) de chaque photo s'affiche dans *Read*, et une page *Credits & licences* est dans le profil.
- **Mises à jour** : le contenu (anecdotes) se met à jour tout seul. Pour une nouvelle version du code (`app.js`, `js/`…) : `npm run ios`, augmente le numéro de version dans Xcode (General → Version), puis Archive et Upload.
- **Android (Google Play)** : `npm run android:init` puis `npm run android` (il faut installer Android Studio). Le compte Google Play Console coûte 25 $ une fois.
