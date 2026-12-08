# PAGINITY — Audit de sécurité avant installation

*Audit réalisé le 08/12/2026 sur l'état c226079. **Mise à jour du même jour : les 3 points moyens et les 6 points faibles sont corrigés et vérifiés** (voir la section 8). Les précautions d'installation (section 6) restent à faire avec vous.*

---

## 1. En bref

**Aucune faille grave n'a été trouvée.** Un inconnu sur internet ne peut ni entrer dans l'administration, ni lire les secrets, ni modifier un site.

L'audit relève cependant :
- **3 points moyens**, à corriger **avant** la mise en service ;
- **6 points faibles**, à corriger quand c'est pratique ;
- **8 précautions** à prendre **au moment de l'installation**. Ce ne sont pas des erreurs du programme, mais des réglages de la machine.

**Le plus notable :** le garde-fou de l'assistant IA « pages et styles » (qui empêche l'IA d'ajouter du code dangereux dans une page) laisse passer **8 astuces sur 10** que j'ai essayées. Votre validation reste obligatoire, donc rien ne passe sans votre accord. Mais ce filet de sécurité a des trous, et ils sont faciles à boucher.

**Limite de cet audit :** c'est une relecture complète du code, complétée par des tests réels sur cette machine de développement. Ce n'est **pas** un test d'intrusion fait par un spécialiste extérieur, et rien n'a encore été vérifié sur le vrai serveur.

---

## 2. Ce qui a été vérifié

| Domaine | Méthode | Résultat |
|---|---|---|
| Connexion : mot de passe, codes à 6 chiffres, passkeys, codes de secours | lecture du code | ✔ solide |
| Sessions, confirmation d'identité, déconnexion | lecture du code | ✔ solide |
| Installation (code unique), invitations | lecture du code | ✔ (1 point faible) |
| Protection contre les fausses requêtes, en-têtes de sécurité | lecture du code | ✔ solide |
| Adresse IP réelle (limites de tentatives) | lecture du code | ✔ solide |
| Droits par rôle sur les 139 adresses de l'API | analyse automatique (20/11) + relecture | ✔ toutes protégées |
| Fichiers des sites : chemins, liens symboliques, fichiers cachés | lecture du code | ✔ solide |
| Import ZIP et import Git | lecture du code | ✔ solide |
| Médiathèque (images SVG refusées) | lecture du code | ✔ solide |
| Serveur des sites et des aperçus | lecture du code | ✔ solide |
| Formulaires des sites | lecture du code | ⚠ 1 point moyen, 1 faible |
| Fonctions serveur (isolation, délais) | lecture du code | ⚠ 1 point moyen |
| Coffre à secrets, clé maître, sauvegarde chiffrée | lecture du code | ✔ solide |
| Assistant IA « pages et styles » | **10 essais de contournement exécutés** | ⚠ 1 point moyen (8 essais passent) |
| Requêtes vers l'extérieur (contrôle en ligne, notifications) | lecture du code + tests | ✔ solide |
| Composants open source | `npm audit` exécuté aujourd'hui | ⚠ 1 faille faible |
| Scripts d'installation et de mise à jour, service système | lecture | ✔ réglages prudents par défaut |

---

## 3. Points moyens (à corriger avant la mise en service)

### M1. Le garde-fou de l'assistant « pages et styles » a des trous
- **Ce que j'ai fait :** 10 modifications piégées soumises aux vérifications de PAGINITY. Elles étaient refusées si l'IA ajoutait du code dangereux.
- **Résultat :** 2 refusées (`<SCRIPT>` en majuscules, attribut « on… » après un saut de ligne). **8 acceptées** :
  - un attribut de code collé par une barre oblique (`<img src="x"/onerror=…>`) ;
  - un cadre ou un objet qui affiche une page cachée dans l'adresse elle-même (adresses « data: ») ;
  - une redirection automatique vers une telle page ;
  - un dessin SVG animé qui lance du code ;
  - un formulaire qui envoie vers une adresse IP (ex. `//1.2.3.4`) : les adresses IP ne sont pas reconnues comme « un autre site » ;
  - une balise `<base>` qui détourne tous les liens de la page ;
  - « javascript: » écrit en caractères codés.
- **Gravité réelle :** moyenne. Il faut à la fois que l'IA propose ce piège (par erreur ou manipulée) **et** que vous l'acceptiez. Vous voyez toujours l'avant/après. Mais ce garde-fou doit être fiable sans compter sur votre œil.
- **Correction proposée :** remplacer la liste « ce qui est interdit » par une approche plus stricte :
  - refuser toute **nouvelle** balise `iframe`, `object`, `embed`, `base`, `form`, `svg`, `math`, `meta http-equiv` ;
  - refuser tout nouvel attribut `on…`, quel que soit le séparateur ;
  - refuser toute adresse `data:`, `javascript:` (même codée) ou IP ;
  - ajouter les 10 essais ci-dessus aux tests automatiques.
- **Effort :** faible.

### M2. Les formulaires des sites peuvent servir à remplir le disque
- **Constat :** un message peut peser jusqu'à **1,2 Mo** (60 champs de 20 000 caractères). Les envois sont limités à 10 par minute **par adresse IP**, mais sans plafond global.
- **Conséquence :** un robot qui change d'adresse IP pourrait remplir le disque du serveur en quelques heures. Tous les sites s'arrêteraient alors.
- **Correction proposée :**
  - message limité à environ 100 Ko au total ;
  - plafond par site et par jour (par exemple 500 messages), avec une alerte quand il est atteint ;
  - les messages au-delà sont refusés poliment.
- **Effort :** faible.

### M3. Les fonctions des sites n'ont ni taille maximale de requête ni limite de fréquence
- **Constat :** une requête vers une fonction (par exemple la réservation de Coco Nail's) passe sans limite de taille ni de nombre d'appels.
  - Netlify limite la taille à 6 Mo.
  - La fonction de réservation de Coco **envoie des e-mails** : à Coralie, et un accusé de réception à l'adresse saisie par le visiteur.
- **Conséquence :** un robot pourrait faire envoyer des centaines d'e-mails depuis l'adresse de Coralie (risque de blocage par Google), ou envoyer de très grosses requêtes. *Remarque : ce risque existe déjà aujourd'hui chez Netlify ; il n'est pas créé par PAGINITY.*
- **Correction proposée :**
  - taille maximale de 6 Mo, comme Netlify ;
  - limite par adresse IP pour les envois de données vers les fonctions (par exemple 20 par minute), réglable par site ;
  - alerte en cas de dépassement répété.
- **Effort :** faible.

---

## 4. Points faibles (à corriger quand c'est pratique)

| # | Constat | Conséquence | Correction |
|---|---|---|---|
| F1 | Export des messages en tableur : une valeur commençant par une tabulation ou un retour chariot n'est pas neutralisée (`=`, `+`, `-`, `@` le sont déjà) | Une formule piégée pourrait s'exécuter dans un tableur dans de rares cas | Ajouter ces deux caractères à la neutralisation |
| F2 | Le contrôle d'un mot de passe utilise 64 Mo de mémoire, sans limite de contrôles simultanés | Une avalanche de tentatives venant de nombreuses adresses pourrait saturer la mémoire un moment | Au plus 4 contrôles en même temps, les autres attendent |
| F3 | Une invitation ne peut pas être annulée, et ses droits sont appliqués à l'acceptation même si la personne qui l'a envoyée a perdu les siens | Un lien envoyé par erreur reste valable 7 jours | Liste des invitations en cours, bouton « Annuler », droits revérifiés à l'acceptation |
| F4 | Quelqu'un qui volerait une session ouverte d'un compte « passkey seulement » pourrait ajouter un code à 6 chiffres sans confirmation d'identité | Il lui faudrait aussi le mot de passe pour s'en servir : risque faible | Exiger la confirmation d'identité dans ce cas aussi |
| F5 | Faille de gravité faible dans `minimatch` (utilisé par le serveur de fichiers de l'interface) | Pas d'effet connu pour PAGINITY | Mise à jour du composant (correction disponible) |
| F6 | Le fichier des dépendances d'un site pourrait désigner un dossier de la machine | Seul le propriétaire peut modifier ces fichiers : aucun risque venant d'un tiers | Refuser les dépendances « locales » dans `npm ci`, par principe |

---

## 5. Ce qui est solide (vérifié dans le code)

- **Connexion :**
  - mots de passe protégés par Argon2id ;
  - double authentification obligatoire ;
  - un code à 6 chiffres ne sert qu'une fois ;
  - codes de secours à usage unique ;
  - passkeys liées à la vraie adresse de PAGINITY, donc impossibles à hameçonner.
- **Tentatives de connexion :** limitées par adresse IP et par compte. Un inconnu ne peut pas bloquer vos appareils habituels.
- **Sessions :** déconnexion après 30 minutes d'inactivité, durée maximale de 12 heures. Les actions sensibles redemandent une confirmation d'identité, valable 10 minutes.
- **Fausses requêtes venues d'un autre site :** chaque modification exige la bonne origine **et** un jeton secret.
- **Navigateur :** règles d'affichage strictes, interdiction d'afficher l'administration dans un cadre, témoins de session protégés.
- **Droits :**
  - une personne sans rôle sur un site ne sait même pas qu'il existe ;
  - le code exécuté sur le serveur est réservé au propriétaire.
- **Fichiers :**
  - aucun chemin ne peut sortir du dossier du site ;
  - liens symboliques refusés partout (ZIP, Git, fichiers) ;
  - fichiers cachés jamais servis ;
  - images SVG refusées dans la médiathèque.
- **Imports :** Git uniquement en https public, sans exécuter de script.
- **Secrets :** chiffrés (AES-256-GCM), jamais réaffichés, masqués dans les journaux, les alertes et les e-mails.
- **Aperçus :** sur une adresse à part, valables 2 heures, avec des secrets de test seulement, et les formulaires n'envoient rien.
- **Isolation :** en production, Podman est exigé. Les fonctions des sites tournent sans privilège, sur un disque en lecture seule, avec des limites de mémoire. L'étape de préparation tourne sans réseau.
- **Requêtes vers l'extérieur :** jamais vers la machine elle-même ni vers le réseau de la maison, et c'est revérifié à chaque redirection.
- **Réglages par défaut prudents :**
  - le serveur n'écoute que la machine elle-même (127.0.0.1) ;
  - le service système est durci ;
  - les fichiers sont créés lisibles par PAGINITY seul ;
  - aucun mot de passe n'est écrit dans les fichiers de réglage.

---

## 6. Précautions à prendre au moment de l'installation

Ce ne sont pas des erreurs du programme, mais des choix sur la machine, à faire avec vous.

| # | Précaution | Pourquoi |
|---|---|---|
| I1 | **Chiffrer le disque**, avec un déverrouillage automatique par la puce de sécurité du PC (TPM), **à vérifier sur le GEEKOM** | Si le mini PC est volé, sans chiffrement on lit tout : messages des clientes, clé Google, clés OVH. Le déverrouillage par la puce permet de redémarrer seul après une coupure de courant |
| I2 | **Ajouter une protection Cloudflare** devant l'administration (accès réservé à votre adresse e-mail) | Une deuxième porte avant même la page de connexion. Gratuit jusqu'à 50 personnes selon Cloudflare (**à vérifier**) |
| I3 | Acheter le **domaine séparé pour les aperçus** (décision D12) | Pour que les aperçus ne partagent jamais le domaine de l'administration |
| I4 | Vérifier que **Podman** fonctionne réellement en mode sans droits, avec les limites de mémoire | Testé ici seulement en partie (compte rendu de la phase 3) |
| I5 | **Pare-feu** fermé en entrée, aucun port ouvert sur la box, accès à distance par clé (pas de mot de passe) ou pas d'accès du tout | Le tunnel suffit pour joindre les sites |
| I6 | **Mises à jour de sécurité automatiques** de Debian | La machine reste à jour sans y penser |
| I7 | **Codes de secours imprimés**, rangés avec la phrase de sauvegarde | Seul moyen de reprendre la main si vous perdez votre téléphone |
| I8 | **Essai de restauration complète** réussi avant la bascule de Coco Nail's | Une sauvegarde n'existe vraiment qu'une fois qu'on a réussi à la restaurer |

---

## 7. Ce que je propose

1. **Corriger M1, M2 et M3.** Effort faible. Tests automatiques ajoutés, dont les 10 essais de contournement, puis vérification complète.
2. **Corriger F1 à F6** dans la foulée : ce sont de petites modifications.
3. **À l'installation**, appliquer les précautions I1 à I8 ensemble, étape par étape.

Corrections 1 et 2 : **faites le 08/12/2026**, après votre « procède » (section 8).

---

## 8. Corrections appliquées et vérifiées (08/12/2026)

| Point | Correction | Preuve |
|---|---|---|
| M1 | Garde-fou de l'assistant : refus de toute nouvelle balise dangereuse (`iframe`, `object`, `embed`, `base`, `form`, `svg`, `meta http-equiv`…), de tout attribut `on…` quel que soit le séparateur, de `javascript:` même codé, des adresses `data:` autres qu'images et des adresses IP | 14 pièges, dont les 10 de l'audit : **tous refusés** ; les modifications ordinaires restent acceptées (test automatique) |
| M2 | Formulaires : 100 Ko par message, 500 messages par site et par 24 h, puis refus poli et une alerte par jour | Test : message trop long refusé ; 501e message refusé, alerte créée |
| M3 | Fonctions : 6 Mo par requête (même sans taille annoncée), 20 envois par minute et par adresse pour un site, alerte ; la consultation n'est pas limitée | Test : requête trop grosse refusée (deux façons), envois en trop refusés, lecture toujours possible |
| F1 | Export tableur : tabulation et retour chariot neutralisés | Test |
| F2 | Au plus 4 contrôles de mot de passe en même temps | Test : 12 contrôles lancés ensemble, jamais plus de 4 à la fois, tous aboutissent |
| F3 | Invitations listées et annulables (Utilisateurs, Réglages du site) ; droits revérifiés à l'acceptation | Tests : lien annulé inutilisable ; rôle non accordé si la personne qui a invité a perdu ses droits ; on ne peut pas annuler l'invitation d'un autre |
| F4 | Confirmation d'identité pour ajouter des codes à 6 chiffres à un compte déjà protégé | Test |
| F5 | `minimatch` mis à jour | `npm audit` : **0 faille** |
| F6 | Dépendances des sites : registre en https seulement (ni dossier de la machine, ni Git, ni http) | Tests ; dépendances de Coco Nail's toujours acceptées |

**Vérification complète :**
- tests du serveur : **241 sur 241** réussis (24 nouveaux) ;
- **12 parcours dans le navigateur**, 144 contrôles : tous réussis. Un contrôle du parcours « continuité » avait échoué une fois parce qu'il lisait l'écran trop tôt ; il a réussi 3 fois sur 3 en le relançant, et il attend maintenant l'affichage (corrigé dans le test, pas dans le programme) ;
- failles connues dans les composants : **0**.
