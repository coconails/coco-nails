# PAGINITY — Document de reprise (09/12/2026)

*À donner au début d'une nouvelle conversation pour reprendre le développement exactement où il s'est arrêté.
Ne contient que ce qui concerne le développement de PAGINITY.*

---

## 1. Le projet en deux phrases

PAGINITY est une plateforme personnelle, installée sur un petit serveur à la maison. Elle remplace Pages CMS (contenus), GitHub (code, historique) et Netlify (hébergement, publication, fonctions, tâches) pour les sites de l'utilisateur. Le premier site à migrer est **Coco Nail's** (coconails72.com), qui doit continuer à fonctionner sans interruption.

L'utilisateur, compagnon de Coralie, n'est pas développeur : tout s'explique **en français simple, étape par étape**.

---

## 2. Où se trouve le travail

| Élément | Valeur |
|---|---|
| Dépôt de travail | `coconails/coco-nails`, branche **`claude/program-architecture-2ghvd6`** (pousser uniquement là) |
| Code de PAGINITY | dossier `paginity/` (serveur `server/`, interface `web/`, parcours navigateur `e2e/`, scripts `scripts/`, service `deploiement/`) |
| Documentation | dossier `docs/` (voir section 8) |
| Site Coco Nail's | dépôt `coconails/coco-nails1`, **en lecture seule**, jamais modifié |
| Dernier enregistrement | `813abff` (audit de sécurité du 08/12/2026, corrections) |

Chaque enregistrement Git se termine par :
```
Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01PFqqk5QKrDBrKchfJPiETG
```

---

## 3. Règles de travail (toujours en vigueur)

1. « Quand j'annonce une liste d'instructions, tu ne modifies rien avant que je dise « procède ». »
2. « Ne me demande jamais de te communiquer des mots de passe, clés API ou secrets : je les saisis moi-même là où il faut. »
3. « Ne prétends jamais avoir testé quelque chose que tu n'as pas réellement testé. » / « N'invente jamais un résultat de test. »
4. Ne pas modifier le design, les couleurs ni le logo sans demande.
5. Aucun service réel pendant les tests sans autorisation. Jamais de vraie réservation, de paiement, de facture, de SMS ou d'e-mail.
6. Ne pas interrompre Coco Nail's. Ne rien déployer sans validation.
7. Éviter les dépendances inutiles.
8. Ne jamais toucher aux réservations, paiements, factures, SMS ni aux données des clientes.
9. Le manuel PDF n'est régénéré que sur demande (`npm run manuel`).
10. Avant chaque enregistrement : `npm run verifier`, les tests du serveur et les parcours concernés. Les résultats sont donnés tels quels, échecs compris.

---

## 4. Comment vérifier (depuis `paginity/`)

| Commande | Rôle | Dernier résultat (08/12/2026) |
|---|---|---|
| `npm run verifier` | types (serveur, tests, interface) et syntaxe des scripts | ✔ |
| `npm run build` | fabrication de l'interface et du serveur | ✔ |
| `npm test` | tests automatiques du serveur (vitest) | ✔ **241 / 241** (38 fichiers) |
| `npm run e2e`, `e2e:phase3`, `e2e:ia`, `e2e:panneau`, `e2e:reunion`, `e2e:banc`, `e2e:continuite`, `e2e:assistant-plus`, `e2e:confort`, `e2e:referencement`, `e2e:search-console`, `e2e:referencement-p1` | 12 parcours dans Chromium | ✔ **144 contrôles**, 0 échec |
| `npm run audit-production` / `npm audit` | failles connues des composants | ✔ **0** |
| `npm run couverture` | part du code couverte par les tests | environ 89 % des lignes (17/11) |
| `npm run manuel` | captures et manuel PDF (seulement sur demande) | refait le 20/11 |

Limites de l'environnement de développement :
- pas de Windows, donc le script d'installation Windows n'a jamais été exécuté ;
- les domaines amazon.fr, geekom.fr, sorank.com, developers.google.com et indexnow.org ne sont pas joignables.

---

## 5. Architecture (résumé)

- **Serveur** :
  - technologies : Node.js 22+, Fastify 5, base `node:sqlite`, TypeScript ;
  - migrations de la base : 1 à **13** (la 13 : `alertes_lues`) ;
  - trois serveurs : administration (8080), aperçus (8081, domaine séparé), sites (8082) ; tous écoutent `127.0.0.1` par défaut.
- **Interface** : React 19, Mantine 9, TanStack Query, Vite.
- **Isolation des fonctions** : Podman sans droits administrateur (obligatoire en production). Sinon, processus Node restreint par le modèle de permissions.
- **Sécurité** :
  - mots de passe Argon2id, au plus 4 calculs simultanés ;
  - double authentification obligatoire (codes, passkeys, codes de secours) ;
  - confirmation d'identité pour les actions sensibles ;
  - jeton anti-falsification et vérification de l'origine ;
  - coffre AES-256-GCM ;
  - droits par site, vérifiés à chaque adresse : contributeur < éditeur < administrateur de site < propriétaire ; le code exécuté sur le serveur est réservé au propriétaire.
- **Dossiers clés du serveur** (`paginity/server/src/`) :
  - `auth/` : connexion ;
  - `http/` : adresses de l'API ;
  - `sites/` : fichiers, médias, import, visites ;
  - `publish/` : publication en 10 étapes ;
  - `functions/` : fonctions, formulaires, planificateur, isolation ;
  - `ia/` : assistant ;
  - `marketing/` : référencement ;
  - `lib/` : sauvegarde, alertes, notifications, requêtes sûres ;
  - `cli/` : outils de secours `paginity-admin`.

Détails : `docs/ARCHITECTURE.md`, `docs/PAGINITY-AI.md`.

---

## 6. Ce qui est construit et vérifié

| Domaine | Contenu |
|---|---|
| Socle (phases 1 et 2) | comptes, invitations (annulables), rôles, double authentification, sites (création, import ZIP/Git/export), contenus `.pages.yml`, médias (SVG refusés), mode code, brouillon commun, aperçu, publication en 10 étapes, versions, retour arrière, export, journal |
| Fonctions (phase 3) | imitation de Netlify Functions v2, secrets production et test, formulaires (100 Ko par message, 500 par jour et par site), planificateur UTC, alertes par e-mail, plafonds anti-robots (6 Mo, 20 envois par minute et par adresse) ; Coco Nail's importé avec ses 8 fonctions (services simulés) |
| Secours | `paginity-admin` (sauvegarde, restauration, changement de clé), `paginity-maj` (mise à jour avec retour arrière), installateur Debian et service systemd (jamais démarrés sur un vrai Debian) |
| Continuité | sauvegarde automatique chiffrée hors machine, non bloquante, avec essai de restauration mensuel ; battement de cœur ; page de secours par site |
| Assistant IA | modèles locaux, Claude, ChatGPT (plafond de dépense 0 par défaut), panneau permanent, réunion d'IA, banc d'essai, questions de précision, annulation, dictée, pages et styles avec avant/après et garde-fou renforcé, diagnostic |
| Confort | notifications sur téléphone, aperçu téléphone, compteur de visites sans cookies, surveillance des failles |
| Référencement | M1 : audit local (règles déterministes). M2 : Search Console en lecture seule et IndexNow. Priorité 1 : règles supplémentaires, contrôle du site en ligne, correction assistée d'un constat, rapport mensuel |
| Logo | « P A G [bouclier] I N I T Y » centré, bouclier et P animés, orbite « Saturne » sur les pages d'accès, icônes et manuel refaits |
| Audits | diagnostic du 17/11 (corrigé), bilan du 20/11, **audit de sécurité du 08/12 (3 points moyens et 6 faibles corrigés)** |

**Jamais testé en réel** (seulement avec des imitations) :
- Google (Search Console, Agenda, Gmail, Sheets, Drive), OVH, SumUp ;
- les modèles d'IA ;
- l'envoi d'e-mails, les notifications sur un vrai téléphone ;
- Safari et l'iPhone ;
- Podman sur le vrai serveur ;
- l'installateur Windows.

---

## 7. Ce qui reste à faire, dans l'ordre

1. **Essai réel sur le PC de l'utilisateur (Windows 11)** — prochaine étape.
   - Script `paginity/scripts/essai-windows.ps1` : il installe WSL et Ubuntu sans toucher à Windows, puis PAGINITY et l'IA locale, et crée le raccourci « Lancer PAGINITY ». Il n'a **jamais été exécuté** sur un vrai Windows.
   - Il faut d'abord connaître la **mémoire vive** et la **place libre sur C:** du PC.
   - Écrire un guide pas à pas, du téléchargement ZIP de la branche jusqu'au premier site d'essai.
2. **Référencement, priorité 2** — en attente de « procède » :
   - opportunités de mots-clés tirées des vraies données Search Console, sans volume inventé ;
   - maillage interne proposé, jamais appliqué seul ;
   - cohérence nom, adresse, téléphone et horaires ;
   - calendrier éditorial léger.

   Viendront ensuite la priorité 3 (visibilité dans les IA, payante et expérimentale) et la priorité 4 (automatisations). Exclus définitivement : échange de liens et publication de masse.
3. **Serveur définitif** — configuration retenue :
   - mini PC Ryzen 7 (8745HS ou 8845HS), **32 Go DDR5 en 2 × 16 Go**, SSD 1 To, Ethernet 2,5 Gb/s, TPM ;
   - onduleur avec port USB (par exemple Eaton 3S) ;
   - 2 disques externes de 2 To ;
   - domaine séparé pour les aperçus.
   Achat **après** l'essai sur le PC actuel.
4. **Phase 4, installation** (Debian, Cloudflare Tunnel), avec les **8 précautions** de l'audit (`docs/AUDIT-SECURITE-2026-12-08.md`, section 6) :
   - chiffrement du disque avec déverrouillage par le TPM ;
   - protection Cloudflare devant l'administration ;
   - domaine d'aperçu ;
   - Podman vérifié ;
   - pare-feu ;
   - mises à jour automatiques ;
   - codes de secours imprimés ;
   - restauration complète réussie.
5. **Phase 5, migration de Coco Nail's** :
   - fonctionnement en parallèle avec Netlify (tâches et paiements actifs d'un seul côté) ;
   - déplacement du DNS seul, puis bascule ;
   - Netlify gardé en secours ;
   - essais avec des **comptes de test** (agenda, copie de la compta, OVH/SumUp en mode test).
6. **Phase 6, plus tard** : éditeur visuel par blocs, publication programmée, invitations par e-mail, statistiques détaillées (M3 : domaine d'origine des visites, sans données personnelles).

**Questions ouvertes** :
- mémoire et disque du PC Windows actuel ;
- modèle de la box internet ;
- restriction par adresse IP des clés OVH ;
- obligations légales liées à l'hébergement à domicile (mentions légales).

---

## 8. Documents de référence (`docs/`)

| Document | Contenu |
|---|---|
| `CAHIER-DES-CHARGES.md` | vision, décisions D1 à D26, sécurité, sauvegarde, risques, plan de migration |
| `ARCHITECTURE.md` | organisation du code, publication en 10 étapes, API |
| `PAGINITY-AI.md` | assistant IA, référencement (M1, M2, priorité 1), corrections de l'audit |
| `GUIDE-PROTOTYPE.md`, `INSTALLATION.md` | essai sur un ordinateur, installation sur le serveur |
| `MANUEL.md`, `MANUEL-PAGINITY.pdf` | manuel d'utilisation illustré |
| `AUDIT-SECURITE-2026-12-08.md` | audit de sécurité, corrections, précautions d'installation |
| `BILAN-PAGINITY-2026-11-20.md` | bilan complet et récapitulatif au 20/11 |
| `COMPTE-RENDU-*.md`, `ANALYSE-COCO-NAILS.md` | comptes rendus des phases, analyse du site de Coco |
