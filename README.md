# Voltane CRM

Prototype React et TypeScript en français. Utiliser Node 24 et npm. Exécuter `npm ci` puis `npm run dev`. Sans variables Supabase, le serveur de développement démarre en démo locale. Les données fictives restent dans localStorage sous la clé sillage-v1. Utiliser un seul onglet et aucune donnée réelle.

Dans Aujourd’hui, ouvrir une tâche ou ajouter un contact. Depuis la fiche, créer un dossier puis une tâche. Les paramètres permettent de nommer les étapes et de définir une tâche automatique. Les deux dernières étapes correspondent au succès et à l’échec. La devise est un libellé commun sans conversion. Pour le CSV UTF-8, utiliser les colonnes Nom,Email,Téléphone,Étiquette dans cet ordre. Les doublons potentiels par courriel ou, à défaut, nom sont ignorés.

## Vérification

- `npm run lint` analyse les sources.
- `npm run typecheck` vérifie les types.
- `npm test` lance Vitest.
- `npm run test:e2e` lance Playwright en démo sur le port 5182. Installer Chromium avec `npx playwright install chromium` ou définir CHROMIUM_PATH pour un navigateur existant.
- `npm run build` vérifie les types et génère dist. Pour compiler une démo explicite, lancer `VITE_DEMO=true npm run build` sans configuration Supabase.

## Backend expérimental

Appliquer supabase/migrations/001_private.sql à un projet Supabase de test avec Auth par courriel. Définir les deux variables publiques de .env.example dans .env.local avant démarrage ou compilation. Ne jamais exposer de clé privilégiée. Sans configuration valide, la compilation standard affiche une erreur de configuration au lancement.

Chaque compte possède un document JSON privé avec contrôle de révision. Les espaces de ce compte sont filtrés dans le navigateur. Les responsables sont des libellés. Le partage, les rôles, la récupération de compte, les champs personnalisés, les parcours multiples par espace, l’assistant, l’audit complet et la conservation réglementaire restent à développer. Valider Supabase, les politiques d’accès et la charge avant toute mise en production.

## Suivi commercial

- **Contacts** propose de relier les anciens imports. Les nouveaux imports associent automatiquement une fiche sans lien si son étiquette correspond au nom d’une seule organisation active dans le même espace. La comparaison ignore la casse et les espaces extérieurs.
- **Calendrier** affiche les échéances et permet de créer un rendez-vous sous forme de tâche avec heure locale du fuseau de l’espace. Aucun message ni invitation externe ne part.
- **Dossiers → Kanban** permet de déplacer une carte entre étapes ou de sélectionner l’étape au clavier ou sur mobile. Passer en étape gagnée enregistre la date du jour par défaut.
- **Performance** suit les ventes actuellement gagnées par mois de signature et les objectifs mensuels de l’espace. Le pipeline affiche les montants actuels par étape. Une réouverture ou un archivage modifie les totaux. Les ventes sans date sont à compléter. Ces chiffres ne mesurent pas les encaissements.
