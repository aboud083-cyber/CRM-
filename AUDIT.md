# sawda CRM · Revue fonctionnelle et technique

## Décision de mise en service

Privilégier un pilote avec données fictives. Avant de traiter de vraies données clients, vérifier l’identité des comptes invités, la récupération de compte et une restauration de sauvegarde. La revue porte sur le dépôt et des données de test locales. Les réglages de production, la délivrabilité et la conformité juridique restent à valider.

## Corrections et contrôles

| Domaine | Constat et résultat |
| --- | --- |
| Invitations | Une adresse saisie sans preuve de possession ne suffit pas pour autoriser l’accès à une équipe. Après la migration 008, le serveur exige aussi un code aléatoire remis par un administrateur. Les tests couvrent son absence, son renouvellement et son acceptation. Les membres existants conservent leurs droits. |
| Droits | La fonction publique conserve le blocage des comptes suspendus. Le développeur voit les noms et étapes des projets et ses propres tâches. Le lecteur ne peut pas écrire. Les tests portent sur des comptes distincts et les pièces jointes. |
| Collaboration | Le développeur peut actualiser son espace. Le CRM vérifie la révision toutes les 30 secondes et au retour au premier plan. La fiche ouverte et les paramètres ne sont pas remplacés automatiquement. Un conflit nécessite une actualisation. Copier toute saisie en cours avant de fermer une fiche. |
| Navigation | Les liens vers des fiches inaccessibles sont masqués. Les projets se consultent en liste, Kanban ou Gantt selon les droits. Les dates inversées sont refusées à la saisie. Les échéances seules apparaissent comme jalons. |
| Temps | Les durées enregistrées sont cumulées par projet sur ses tâches non archivées accessibles. Le chronomètre en cours reste sur le navigateur et reprend au rechargement. Le total est indicatif, les entrées dans le document partagé sont modifiables. |
| Import et export | Parcours d’import, doublons et associations testés localement. Les exports CSV utilisent la protection contre les formules de tableur. Les exports restent confidentiels. |
| Paiement | Tarifs côté serveur et mode test. Le statut des abonnements simulés et les refus pour suspension sont testés. Aucun paiement réel vérifié. |

## Risques à traiter par ordre de priorité

1. **Identité et messagerie.** Le dernier journal de production communiqué mentionne un refus SMTP 535. Vérifier la configuration actuelle puis réaliser une inscription externe et une récupération de mot de passe de bout en bout. Si la confirmation est désactivée, les adresses de compte restent déclaratives. Vérifier les membres existants et ne pas accorder de privilèges sur la seule foi d’un e-mail. Pour les envois commerciaux, garder le service désactivé tant que la liste d’autorisation repose sur des adresses non vérifiées. Vérifier séparément la réception des avis par le propriétaire.
2. **Confidentialité.** Après application de 009_finance.sql, les montants, factures, objectifs et événements financiers sont filtrés dans les réponses des équipes pour les lecteurs, collaborateurs et développeurs. Vérifier la migration en production et recharger les sessions existantes. Les noms, commentaires et autres textes libres restent visibles selon les droits de la fiche.
3. **Continuité.** Tester la restauration dans un projet isolé avec la base et les fichiers Storage. L’export JSON seul ne constitue pas un plan de reprise. Prévoir un traitement des avis dont la notification par e-mail a échoué.
4. **Échelle.** Les enregistrements et actualisations chargent un document JSON par espace. Vérifier les volumes et les conflits avec plusieurs rédacteurs avant généralisation. Les mentions ne déclenchent pas de notification système. Les lectures des notifications d’équipe sont mémorisées pour la session.
5. **Avant commercialisation.** Définir les durées de conservation, la suppression des comptes et les informations RGPD. Préparer la facturation réelle et tester les événements de paiement. La revue ne constitue ni une certification ni un test de production.

## Vérification reproductible

Utiliser Node 24, npm ci et Chromium. Exécuter npm run lint, npm run build, npm test, npm run test:services, npm run test:launch, npm run test:teams:browser et npm run test:e2e. Définir CHROMIUM_PATH si nécessaire. Les tests utilisent une base PostgreSQL locale PGlite et simulent les services distants.
