# sawda CRM

Prototype React et TypeScript en français. Utiliser Node 24 et npm. Exécuter `npm ci` puis `npm run dev`. Sans variables Supabase, le serveur de développement démarre en démo locale. Les données fictives restent dans localStorage sous la clé sillage-v1. Utiliser un seul onglet et aucune donnée réelle.

Dans Aujourd’hui, ouvrir une tâche ou ajouter un contact. Depuis la fiche, créer un projet puis une tâche. Les paramètres permettent de nommer les étapes et de définir une tâche automatique. Les deux dernières étapes correspondent au succès et à l’échec. La devise est un libellé commun sans conversion. Pour le CSV UTF-8, utiliser les colonnes Nom,Email,Téléphone,Étiquette dans cet ordre. Les doublons potentiels par courriel ou, à défaut, nom sont ignorés.

## Vérification

- `npm run lint` analyse les sources.
- `npm run typecheck` vérifie les types.
- `npm test` lance Vitest.
- `npm run test:e2e` lance Playwright en démo sur le port 5182. Installer Chromium avec `npx playwright install chromium` ou définir CHROMIUM_PATH pour un navigateur existant.
- `npm run build` vérifie les types et génère dist. Pour compiler une démo explicite, lancer `VITE_DEMO=true npm run build` sans configuration Supabase.

## Backend expérimental

Appliquer supabase/migrations/001_private.sql à un projet Supabase de test avec Auth par courriel. Définir les deux variables publiques de .env.example dans .env.local avant démarrage ou compilation. Ne jamais exposer de clé privilégiée. Sans configuration valide, la compilation standard affiche une erreur de configuration au lancement.

Chaque compte possède un document JSON privé avec contrôle de révision. Les espaces de ce compte sont filtrés dans le navigateur. Dans ces espaces privés les responsables restent des libellés. La récupération de compte, les champs personnalisés, les parcours multiples par espace, l’audit complet et la conservation réglementaire restent à développer. Valider Supabase, les politiques d’accès et la charge avant toute mise en production.

## Suivi commercial

- **Contacts** propose de relier les anciens imports. Les nouveaux imports associent automatiquement une fiche sans lien si son étiquette correspond au nom d’une seule organisation active dans le même espace. La comparaison ignore la casse et les espaces extérieurs.
- **Calendrier** affiche les échéances et permet de créer un rendez-vous sous forme de tâche avec heure locale du fuseau de l’espace. Aucun message ni invitation externe ne part.
- **Projets → Kanban** permet de déplacer une carte entre étapes ou de sélectionner l’étape au clavier ou sur mobile. Passer en étape gagnée enregistre la date du jour par défaut.
- **Performance** suit les ventes actuellement gagnées par mois de signature et les objectifs mensuels de l’espace. Le pipeline affiche les montants actuels par étape. Une réouverture ou un archivage modifie les totaux. Les ventes sans date sont à compléter. Ces chiffres ne mesurent pas les encaissements.

## Suivi et notifications

- **Suivi** permet de filtrer les fiches de l’espace actif. Le potentiel mensuel additionne les montants des projets ouverts à échéance dans le mois, sans estimer la probabilité de vente.
- **Synthèse et prochaine action** sur les contacts, organisations et projets reprend jusqu’à dix entrées datées. Les suggestions utilisent des modèles locaux. La validation enregistre un brouillon dans l’historique ou ouvre une tâche à compléter. Aucun courriel ne part.
- **Notifications** dans l’application regroupe les tâches ouvertes et les projets ouverts jusqu’à demain inclus. Les heures de rendez-vous utilisent le fuseau de l’espace. L’état lu est enregistré par échéance et change quand elle passe en retard.
- **Paramètres** permet d’activer les relances des projets ouverts en retard, y compris les anciens. Le contrôle a lieu lors des sauvegardes et à l’ouverture de l’espace, puis chaque minute en dehors des fenêtres de saisie. L’application fermée, le traitement attend la prochaine ouverture. Une tâche déjà créée pour la même date et le même projet ne sera pas recréée, même si elle est terminée ou archivée. Vérifier les oppositions avant de contacter une personne.

## Projets et droits

Appliquer [005_projects.sql](supabase/migrations/005_projects.sql) après les migrations précédentes. Ce script remplace la fonction de la migration 002. Ne pas rejouer 002 seule ensuite. Les projets conservent les identifiants et les liens des anciennes fiches.

Le rôle Développeur reçoit le nom et l’étape de chaque projet non archivé et uniquement ses propres tâches, historique compris. Ne pas inscrire d’informations confidentielles dans ces champs. Les données commerciales des projets, les pièces jointes, le personnel et les paramètres de l’application sont exclus. Les autres rôles conservent leur périmètre de données.

Dans Calendrier, sélectionner plusieurs projets ou « Sans projet ». Dans Paramètres, les préférences personnelles sont enregistrées par compte sur cet appareil. Application regroupe la configuration de l’espace et l’accès à l’abonnement du compte pour les administrateurs.

## Équipes

Sur un projet avec la première migration appliquée, appliquer uniquement [002_teams.sql](supabase/migrations/002_teams.sql) dans Supabase SQL Editor. Sur une installation neuve, appliquer d’abord 001_private.sql. Garder la confirmation d’adresse activée dans Supabase Auth et configurer Site URL avec le domaine de production. Les comptes ont besoin d’une adresse confirmée. Aucune clé serveur dans Vite.

1. Ouvrir **Équipes**, saisir le nom et créer une équipe vide ou cocher la copie de l’espace privé actif. La copie inclut les historiques et les archives et réattribue toutes les fiches au créateur. Elle reste indépendante de l’original.
2. Choisir le rôle et inviter par adresse. Transmettre le code en privé au destinataire après avoir vérifié son identité. Après connexion il le saisit dans **Équipes**. L’invitation interne expire après sept jours. La renouveler remplace la précédente.
3. Dans **Paramètres**, choisir une couleur et un logo puis enregistrer. L’image est redimensionnée dans le navigateur.
4. Retourner dans **Équipes** pour actualiser les données de l’équipe, gérer les membres ou retrouver les espaces privés. Après rechargement du navigateur, sélectionner de nouveau l’équipe. Le serveur vérifie les droits à chaque opération. Les modifications concurrentes sont rejetées. Les notifications lues en équipe sont propres à la session.

Les administrateurs gèrent toute l’équipe sauf leur propre rôle. Les responsables gèrent les fiches et les affectations. Les collaborateurs reçoivent uniquement leurs propres fiches et ne peuvent pas se réaffecter un projet. Pour leur attribuer un projet lié, leur attribuer d’abord les fiches parentes. Les lecteurs peuvent consulter toutes les fiches. Le retrait d’un membre ou son passage en lecture seule transfère ses fiches à l’administrateur qui effectue le changement. Les restrictions d’import et d’export concernent les commandes CSV de l’interface. Tout utilisateur peut copier les données qu’il a le droit de lire.

Les espaces partagés utilisent des documents JSON versionnés et une fonction PostgreSQL contrôlée. Tester sur une équipe fictive avant usage réel. Les données privées restent disponibles sans la migration. Les équipes ne sont pas disponibles en démo hors ligne.

- `npm run test:teams` vérifie la migration deux fois et les permissions PostgreSQL sur PGlite avec cinq identités simulées.
- `npm run test:teams:browser` ajoute deux sessions Chromium avec Auth et transport Supabase simulés et les vraies requêtes SQL locales. Définir CHROMIUM_PATH si nécessaire.

## Authentification et messagerie

Dans Supabase → Authentication → URL Configuration, définir Site URL sur le domaine HTTPS de production et autoriser la même adresse avec son / final dans Redirect URLs. Tester « Mot de passe oublié » depuis cette adresse.

Dans Vercel → projet CRM → Settings → Environment Variables, conserver VITE_SUPABASE_URL et VITE_SUPABASE_PUBLISHABLE_KEY. Ajouter côté serveur, sans préfixe VITE_, les variables des services souhaités puis redéployer.

- SAWDA_USERS contient les adresses des comptes Supabase vérifiés autorisés, séparées par une virgule.
- RESEND_API_KEY et SAWDA_FROM activent l’envoi. Utiliser une adresse sur un domaine vérifié chez Resend. Le destinataire provient de la fiche ou de ses liens. L’historique indique l’acceptation par Resend. Les réponses arrivent à l’adresse du compte connecté. Aucune synchronisation de boîte de réception.

Les services nécessitent la fonction Vercel /api/sawda. La démo fonctionne sans ces services. Les PDF sont générés localement pour une prestation avec numérotation manuelle. Seul un résumé reste dans l’historique. Archiver les fichiers et vérifier les mentions légales. Les statistiques par responsable utilisent les clôtures datées, hors archives. Les pertes antérieures sans date sont exclues.

Pour installer depuis le site HTTPS, utiliser Installer dans Chrome ou Partager puis Sur l’écran d’accueil dans Safari sur iPhone. Hors connexion, seule une page de reprise est disponible.

Tests supplémentaires avec npm run test:services pour les fournisseurs simulés, npm run test:teams:browser pour les équipes et la récupération de compte simulée et npm run test:e2e pour les parcours en démo.

## Devis et facturation


1. Ouvrir un projet actif puis « Devis et facture PDF ». Enregistrer une référence unique par type et par espace. Vérifier le retour dans la fiche après téléchargement pour confirmer la sauvegarde. La devise est verrouillée dès le premier devis ou facture.
2. Choisir « Transformer en facture » sur un devis enregistré. Vérifier les coordonnées, le montant et la date limite proposée à 30 jours. Donner une nouvelle référence. Un devis peut être converti une fois. Les anciens documents restent de simples résumés.
3. Dans Finances, choisir une période d’émission ou une carte pour filtrer les documents. Le taux indique la part encaissée du TTC facturé sur cette sélection de dates, y compris les versements ultérieurs. La recherche filtre la liste uniquement. Les archives restent incluses dans les soldes. Restaurer le projet pour y ajouter un paiement.
4. Enregistrer chaque paiement manuellement après vérification. Il n’y a ni prélèvement bancaire ni annulation automatique. Les notifications internes apparaissent la veille, le jour de l’échéance puis chaque jour de retard jusqu’au règlement. Aucun message n’est envoyé au client.
5. Le calendrier propose une vue hebdomadaire et un filtre sur les tâches avec heure. Un avertissement signale deux rendez-vous au même horaire pour le même responsable.

Les documents et les versements sont enregistrés dans le JSON du projet. Les commandes financières sont réservées dans l’interface aux administrateurs et responsables. Les droits Supabase restent ceux des projets, sans cloisonnement financier distinct. Les membres ayant accès aux données du projet ont également accès à ses documents. Cet outil de suivi ne remplace pas un système de comptabilité certifié.

## Documents et activité

Seules les pièces jointes nécessitent une nouvelle migration. Dans le projet Supabase qui héberge le CRM, ouvrir SQL Editor, créer une requête et exécuter **tout** le contenu de [003_documents.sql](supabase/migrations/003_documents.sql), après la migration des équipes. Vérifier dans Storage que le bucket voltane-v7 est privé. Les politiques existantes sur storage.objects doivent être limitées à leurs propres buckets.

- Dans une fiche, ouvrir Pièces jointes pour ajouter, prévisualiser ou télécharger un PDF, PNG, JPEG ou WebP de 10 Mo maximum. Les fichiers personnels sont réservés au compte et les pièces d’équipe aux administrateurs et responsables. Les fichiers ne sont ni copiés vers une nouvelle équipe ni inclus dans la sauvegarde JSON. En démo les fichiers restent en mémoire jusqu’au rechargement.
- Prospection affiche les contacts, leur dernier échange ou leur date de création et une qualification calculée. Un score de 35 suffit pour Tiède et de 65 pour Chaud. La qualification manuelle est prioritaire. Les oppositions bloquent WhatsApp et les nouvelles relances d’inactivité. Utiliser un numéro international. Le lien WhatsApp transmet le numéro et le brouillon à WhatsApp à son ouverture. Confirmer l’envoi dans WhatsApp puis consigner un Message dans la fiche contact.
- Dans Paramètres, saisir la durée d’inactivité et le seuil des opportunités en devise de l’espace. Les valeurs 0 désactivent ces règles. Le filtre Inactifs utilise 30 jours par défaut. Les tâches sont créées au chargement ou à la mise à jour de l’espace par un responsable ou administrateur. Une seule tâche par contact et date de dernier échange. Aucun envoi en arrière-plan.
- Pilotage compare les montants signés hors archives par année et par mois. Cliquer sur une barre pour choisir le mois. L’administrateur définit les objectifs par responsable. La prévision est indicative. Les affectations et les étapes actuelles déterminent les résultats.
- Dans Paramètres, choisir une couleur d’accent. Depuis Aujourd’hui, choisir Personnaliser ma journée. La réduction du menu sur ordinateur et les blocs visibles sont mémorisés dans le navigateur.
- Activité regroupe les historiques des fiches accessibles. Les changements de champs principaux sont détaillés. Ce journal fonctionnel reste modifiable dans les données CRM. La corbeille rassemble les archives sans suppression définitive. Ouvrir une fiche puis Restaurer. L’administrateur peut sauvegarder le contenu de l’espace en JSON. Ce fichier contient des données personnelles et doit rester confidentiel. Il n’existe pas de réimport JSON automatique.

Les contrôles locaux couvrent les politiques SQL sur des tables de test PGlite, les parcours de démonstration Chromium et les règles métier. Vérifier séparément le service Storage réel après migration.

## Abonnements en mode test

### Installation

1. Déployer la branche principale sur Vercel avec les variables Supabase déjà en place. Conserver les redirections HTTPS et activer la confirmation des adresses e-mail dans Supabase Auth. Ouvrir le site déconnecté pour voir la vitrine. En développement sans Supabase, utiliser `/?welcome` pour ouvrir la vitrine de démonstration.
2. Après la migration des documents, exécuter entièrement [004_launch.sql](supabase/migrations/004_launch.sql) dans Supabase SQL Editor. Les migrations précédentes restent nécessaires pour une installation neuve. Avant cette étape le CRM reste en bêta ouverte si la fonction sawda_status manque. À la première exécution, les comptes déjà confirmés conservent leur accès. Réexécuter la migration ne transforme pas les nouveaux essais en accès permanents.
3. Pour activer le tableau de bord propriétaire, copier **son propre User UID** depuis Authentication → Users. Dans SQL Editor, remplacer le texte entre apostrophes ci-dessous par cet identifiant, puis exécuter la requête. Vérifier qu’une ligne est retournée. Le rôle d’administrateur d’équipe reste indépendant.

```sql
insert into public.sawda_access(account,owner_access)
select id,true from auth.users
where id::text = 'MON_UID_SUPABASE' and email_confirmed_at is not null
on conflict(account) do update set owner_access=true
returning account;
```

Actualiser le site et ouvrir **Paramètres → Application → Abonnement**. Les compteurs agrégés concernent les comptes confirmés. Le revenu mensuel récurrent simulé exclut les renouvellements arrêtés et répartit les tarifs annuels sur douze mois. La démo locale montre des chiffres fictifs.

### Stripe en environnement de test

Les essais ne demandent aucune carte. Pour tester Checkout, ajouter les variables suivantes dans les paramètres Vercel côté serveur puis redéployer. Ne jamais mettre les clés secrètes dans Git, le navigateur, une conversation ou une variable préfixée par VITE_.

- `STRIPE_TEST_KEY` contient exclusivement une clé secrète Stripe de test commençant par sk_test_. Les clés de production sont refusées.
- `SUPABASE_SECRET_KEY` contient la clé secrète serveur Supabase du même projet. Elle autorise l’API à enregistrer les identifiants clients et les statuts vérifiés.
- `SAWDA_SITE_URL` contient l’origine HTTPS de confiance du site, sans chemin ni paramètres.

Dans Abonnement, sélectionner Mensuel ou Annuel puis Tester Stripe. Utiliser uniquement des données de test Stripe. Le navigateur revient au site et une requête serveur vérifie l’abonnement auprès de Stripe. Le serveur fixe le prix en EUR et associe le client au compte connecté. Le retour navigateur seul ne donne aucun droit. La synchronisation est effectuée à la connexion, au retour et toutes les cinq minutes pendant que le CRM est ouvert. Actualiser le statut si nécessaire. Arrêter le renouvellement conserve l’accès jusqu’à l’échéance confirmée.

### Périmètre du test

- Les nouveaux comptes bénéficient de 336 heures après confirmation. L’interface d’abonnement s’affiche à l’expiration et des contrôles PostgreSQL empêchent l’écriture dans private_crm et voltane.teams. Les données restent conservées. Les politiques de lecture, Storage et services externes restent distinctes. Les trois formules donnent les mêmes fonctionnalités pendant le test.
- La vitrine, l’inscription, la connexion, la page d’abonnement et la navigation sont proposées en français, anglais, espagnol, portugais et arabe. Les fiches métier, les e-mails Supabase et certains messages système ne sont pas traduits par ce module.
- Cette version sert aux essais. Aucune collecte de fonds réels. Avant toute commercialisation, prévoir la gestion des événements Stripe en arrière-plan, les contrôles d’accès par formule, les limites d’usage, les obligations fiscales, les mentions légales et la protection des données. Utiliser des exemples fictifs pendant les tests.
- Exécuter `npm run test:launch` pour tester les abonnements simulés et les droits en PostgreSQL, puis `npm run test:teams:browser` et `npm run test:e2e` pour les parcours navigateur.

## Gestion des comptes et des retours

Exécuter [006_owner.sql](supabase/migrations/006_owner.sql) après les migrations 001 à 005. Le script peut être rejoué. Il déplace la fonction d’équipe dans le schéma privé et contrôle les suspensions dans son point d’entrée public. Ne pas réinstaller les anciennes migrations par-dessus. Garder le schéma voltane privé.
Appliquer ensuite [007_owner_cleanup.sql](supabase/migrations/007_owner_cleanup.sql) pour retirer le suivi de campagne du portail sans modifier les comptes.

Pour activer le premier propriétaire, utiliser la requête avec le UID vérifié de la section Abonnements. Ne jamais utiliser un identifiant communiqué par un tiers. Un administrateur d’équipe ne reçoit aucun droit de gestion de la plateforme. Paramètres → Personnel → Espace propriétaire ouvre la liste filtrable et les retours. Les statistiques de facturation restent accessibles dans Application → Abonnement.

- Suspendre bloque le CRM côté serveur, y compris les espaces partagés et les nouveaux accès aux fichiers du CRM. Cette action ne désactive pas le compte Auth, ne révoque pas les fichiers déjà téléchargés et ne résilie pas Stripe. L’interface ouverte actualise le statut toutes les minutes et au retour au premier plan.
- Prolonger ou offrir ajoute 1 à 365 jours à la période restante ou à la date actuelle si l’essai a expiré. L’accès offert donne le CRM complet, sans paiement ni renouvellement. Il est distinct des recettes Stripe. Les changements d’accès sont consignés dans voltane.audit.
- Les visites reposent sur les ouvertures et retours au premier plan après authentification, regroupés par jour UTC. La dernière connexion vient de Supabase Auth. Ces indicateurs ne mesurent ni les clics sur le lien ni le temps de travail.
- Les retours de Paramètres → Personnel sont associés au compte et limités à cinq par heure. Seuls les propriétaires les lisent. Les comptes dont l’essai est terminé peuvent aussi écrire depuis la page d’abonnement. Prévoir une information de confidentialité et une durée de conservation avant diffusion publique.

## Confirmation des inscriptions

Le lien /?confirmation permet de renvoyer le message Supabase Auth pour une inscription en attente. Laisser la confirmation activée. Configurer dans Authentication → Emails → SMTP Settings un fournisseur transactionnel et un expéditeur vérifié pour les utilisateurs externes. Le service d’e-mail commercial du CRM est indépendant. Dans le modèle Confirm signup, conserver un lien vers {{ .ConfirmationURL }}. Régler Site URL et Redirect URLs sur l’origine HTTPS de production avec le slash final. Désactiver la réécriture des liens chez le fournisseur.

En cas d’incident, vérifier Authentication → Users, les journaux Auth et les événements de livraison du fournisseur à l’heure de la demande. Vérifier également les quotas Supabase et le dossier indésirable. Une réponse positive au renvoi ne prouve pas la livraison. Tester avec une adresse externe contrôlée avant diffusion.

En cas de blocage, consulter les journaux Auth du projet et rechercher la requête /signup ou /resend à l’heure de l’échec. AUTH-MAIL indique une erreur d’expédition, EMAIL-REFUSED une restriction du destinataire, AUTH-DB un échec en base et AUTH-500 une erreur serveur non classée. Ne jamais transmettre de jeton, de mot de passe ni de lien de confirmation dans les rapports d’incident.

## Notification des avis par e-mail

Sur Vercel, définir côté serveur RESEND_API_KEY (clé API Resend autorisée à envoyer) et SAWDA_FEEDBACK_TO (adresse du propriétaire), puis redéployer. Sans domaine vérifié, utiliser l’adresse du compte Resend comme destinataire et conserver l’expéditeur par défaut onboarding@resend.dev. Pour un domaine vérifié, définir éventuellement SAWDA_FEEDBACK_FROM. Ces variables ne doivent jamais porter le préfixe VITE_.

Le formulaire passe par /api/feedback. Le serveur vérifie la session, enregistre l’avis avec les droits du compte, puis tente un envoi texte. Le destinataire est configuré par le déployeur. L’adresse de l’auteur est celle déclarée sur le compte, potentiellement non vérifiée si la confirmation est désactivée. Le succès du formulaire confirme l’enregistrement uniquement. Sans configuration ou en cas d’échec, consulter les logs Vercel (feedback) puis les événements Resend. Il n’y a pas de renvoi automatique. Les anciens avis et les écritures directes dans Supabase ne déclenchent pas de notification. Pour tester, envoyer un avis fictif depuis le site déployé et vérifier le CRM et la boîte de réception.

## Planning et collaboration

Après les migrations 001 à 007, exécuter [008_planning.sql](supabase/migrations/008_planning.sql) dans Supabase SQL Editor. Les invitations en attente reçoivent un code. Chaque nouvel envoi renouvelle le code. Communiquer celui-ci directement à la personne invitée via un canal privé fiable. Le délai reste de sept jours. Ne jamais republier les anciens scripts d’équipe seuls après cette migration.

Dans Projets → Gantt, choisir 7, 14 ou 28 jours et sélectionner un projet. Ouvrir une barre puis Modifier pour changer les dates. Les tâches sans projet restent dans Tâches et Calendrier. Un clic sur une période hors écran recentre le planning.

Dans une fiche projet ou tâche, enregistrer une durée manuelle ou démarrer puis arrêter le chronomètre sur le même navigateur. Pour un commentaire partagé, sélectionner un membre autorisé ou le groupe des responsables. Les mentions apparaissent dans Notifications après synchronisation. Elles ne donnent aucun droit supplémentaire. Consulter [la revue technique](AUDIT.md) pour les limites du pilote.

### Confidentialité des équipes

Après 008, appliquer [009_finance.sql](supabase/migrations/009_finance.sql) dans Supabase SQL Editor puis recharger les sessions ouvertes. Seuls les administrateurs et responsables reçoivent les montants, devis, factures, objectifs et seuils financiers. La fonction filtre les événements PDF, les paiements et les modifications contenant « Montant · ». Après une modification par un collaborateur, les événements masqués sont conservés à la fin de l’historique. Éviter les montants dans les textes libres des fiches partagées.

Pour vérifier la récupération, utiliser un compte de test externe. Dans Supabase Authentication, vérifier le SMTP et autoriser l’URL exacte du site avec le slash final. Demander un lien via « Mot de passe oublié ? », ouvrir le dernier e-mail, définir un mot de passe puis tester la reconnexion. Le délai de 60 secondes dans le formulaire complète les quotas du fournisseur. Les tests navigateur simulent le transport des e-mails.

### Vues et relances dans Contacts

La liste affiche la température du contact et le score calculé par Prospection. Le tri par ancienneté utilise la date de création en l’absence d’échange. « Inactifs » reprend le seuil de l’espace ou 30 jours par défaut. « À relancer » propose les contacts sans opposition directe ou héritée et sans tâche ouverte directement liée au contact, parmi les données accessibles au compte.

Une vue conserve la recherche, le responsable, le segment et le tri dans ce navigateur pour le compte, l’espace et le rôle actifs. Les résultats se mettent à jour avec les fiches. Pour sauvegarder une vue sur un ordinateur partagé, éviter les données sensibles dans les recherches.

Cocher jusqu’à 50 contacts affichés, choisir la date puis valider. Chaque tâche reprend le responsable du contact et paraît dans le calendrier. Aucun message n’est envoyé. Les tâches terminées ou archivées libèrent le contact pour une autre relance.

### Automatisations

Dans un espace privé ou comme administrateur d’équipe, ouvrir **Automatisations** puis choisir un modèle. L’aperçu affiche les tâches à créer dès l’activation. Les tâches sont liées à la fiche et attribuées à son responsable. La date d’échéance est calculée en jours calendaires à partir de l’exécution dans le fuseau de l’espace. Aucun e-mail ou SMS n’est envoyé.

| Déclencheur | Fréquence pour une même règle |
| --- | --- |
| Score minimum | Une fois par contact atteignant le seuil, y compris les contacts déjà qualifiés |
| Inactivité | Une fois par date de dernier échange, ou de création si aucun échange |
| Nouveau contact | Une fois par contact créé à partir du jour choisi par le modèle, jour inclus |
| Étape du projet | Une fois par projet et par étape sélectionnée, projets déjà dans cette étape inclus |
| Retard | Une fois par échéance dépassée d’un projet ouvert |

Les règles ignorent les archives et les oppositions directes ou héritées. « Sans tâche ouverte » porte sur les tâches directement liées à la fiche. Les relances historiques des paramètres passent en premier, puis les règles dans leur ordre d’ajout. Au-delà de 100 tâches candidates pour une règle, le lot entier est bloqué. Restreindre la sélection avec une étiquette ou un seuil. Suspendre ou supprimer une règle conserve les tâches déjà créées.

Le moteur tourne dans le navigateur à l’ouverture, à la synchronisation des données et aux enregistrements de l’espace actif par un administrateur ou un responsable. Si personne n’a le CRM ouvert, le prochain passage évalue l’état courant. Une étape intermédiaire déjà quittée peut donc être ignorée. L’historique présente jusqu’à 100 tâches par sélection. Les règles sont enregistrées dans le document de l’espace. Éviter les secrets dans les intitulés, visibles des membres ayant accès aux données correspondantes.

### Client 360°, tickets et prévisions

- Ouvrir un contact ou une organisation pour consulter les actions à venir, les projets, les tickets et la chronologie. La vue parcourt les liens des fiches accessibles, sans traverser les fiches archivées. Le solde des factures des projets liés est réservé aux administrateurs et aux responsables.
- Créer un ticket depuis une fiche ou dans **Tickets**. Renseigner un contact, une organisation ou un projet et une échéance. Chaque ticket est une tâche datée. Les filtres de la liste de support couvrent les tickets ouverts, urgents, en retard et résolus. Une résolution termine la tâche. Choisir un statut ouvert pour reprendre le traitement. Les descriptions sont des entrées dans l’historique de la tâche. Aucun message externe n’est envoyé.
- Les règles d’accès des tâches s’appliquent aux tickets. Les lecteurs consultent les fiches partagées. Les collaborateurs travaillent sur les fiches attribuées. Un développeur peut voir une tâche qui lui est confiée, y compris si elle est issue du support. Le menu Tickets et le pilotage financier lui sont masqués.
- Dans **Pilotage**, sélectionner le mois et éventuellement un responsable. La simulation additionne les ventes signées du mois et les projets ouverts dont l’échéance tombe ce mois-là. La probabilité est le rang de l’étape divisé par le nombre total d’étapes moins un, avec un ajustement de −50 à +50 points, borné entre 0 et 100 %. Les montants pondérés sont arrondis au centime par projet. Cliquer sur un projet pour ouvrir sa fiche. Le simulateur est indicatif et ne modifie aucune vente.

### Marketing et formulaires publics

Exécuter [010_marketing.sql](supabase/migrations/010_marketing.sql) dans Supabase SQL Editor après 009. Aucun secret supplémentaire à configurer. Les campagnes privées sont rattachées au compte et à la position de son espace. Dans une équipe, les administrateurs gèrent les campagnes et la boîte de réception. La suppression du compte créateur supprime aussi les campagnes qu’il possède et les demandes en attente. Un administrateur qui republie un formulaire en reprend la propriété.

1. Dans Marketing, créer une campagne et renseigner le nom de l’organisme, la finalité du formulaire, les conditions de conservation et un contact pour les demandes de confidentialité. Ne pas solliciter de données sensibles. Définir de zéro à cinq tâches avec un délai en jours depuis la validation.
2. Publier puis copier le lien depuis le domaine de production. Vérifier le formulaire dans une fenêtre privée. Le lien expose le titre, le nom de l’organisme et le texte de présentation. Le formulaire ne donne aucun accès aux fiches CRM. Une suspension bloque immédiatement les nouvelles soumissions.
3. Dans Marketing, cliquer sur Actualiser. Les demandes sont à vérifier manuellement, leur adresse e-mail est déclarative. L’accord porte sur la réponse à la demande. Il ne vaut pas inscription à une newsletter. Aucun e-mail n’est expédié par ce module.
4. Valider pour créer un contact ou rattacher la demande à une adresse existante sans écraser ses coordonnées. Vérifier les doublons, les archives et les oppositions avant toute relance. Cocher la planification pour créer les tâches datées du responsable. Les autres automatisations de l’espace restent applicables. Les contacts et tâches validés sont accessibles selon les droits CRM habituels.
5. Le compteur de demandes inclut les demandes retirées. Une même adresse en attente n’est comptée qu’une fois par campagne. Le taux de conversion compare les prospects validés hors clients existants aux contacts de ce groupe associés directement à au moins un projet gagné non archivé, avec date de signature à partir du jour de validation. Un contact n’est compté qu’une fois par campagne. Ce suivi ne prouve pas l’origine d’une vente.

Les protections comprennent une case de consentement obligatoire, un champ piège, une validation côté serveur et des plafonds de 50 demandes en attente reçues dans la dernière heure et 500 au total par formulaire. Prévoir une protection supplémentaire contre le trafic automatisé avant une diffusion à grande échelle. Retirer les demandes inutiles selon la durée de conservation annoncée. La suppression d’une campagne suspendue efface ses demandes en attente, tout en conservant les fiches et tâches validées dans le CRM.
