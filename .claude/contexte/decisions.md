# Décisions et état du projet

## Journal

### 23/12/2026

- Cadrage métier et modèle de données validés.
- Suppression de compte : les données sont anonymisées, pas effacées, pour ne pas perdre l'historique accumulé. Remplace l'idée d'assouplir le CHECK sur l'auteur d'une intervention. Intégré au schéma, détail dans `schema.md`.
- Monorepo : un seul dépôt GitHub pour les deux projets, avec deux dossiers, `meca-suivi-front/` et `meca-suivi-api/`, sous la racine `code/meca-suivi/`.
- L'utilisateur crée le dépôt et gère Git lui-même, à la main.
- Le code et la base de données sont en anglais. Tables au pluriel, car `user` est un mot réservé de PostgreSQL. Règles de code communes dans `.claude/rules/`.
- Le contexte du projet est tenu à jour dans `.claude/`, à la racine du dépôt.

### 24/12/2026

- Dépôt unique créé par l'utilisateur, avec un `.gitignore` commun à la racine.

## État du code au 24/12/2026

- Front et API : squelettes générés, aucun code métier.
- Dépôt unique en place, branche `main`.
- Ni ORM, ni base, ni `docker-compose.yml`.

## Points ouverts

- Monorepo : npm workspaces ou non.
- CI/CD, proposition à valider : un job par projet, déclenché selon les dossiers modifiés, et une image Docker par projet.
- ORM et outil de migration.
- Fournisseur d'emails (Magic Link, relances) et solution HTTPS.
- Isolation : une ligne `reminders` du garage A pourrait viser un `customers` du garage B. FK composites avec `garage_id`, ou contrôle dans l'API.
- Un seul client actif par véhicule dans un garage : non garanti par le schéma, contrôle prévu dans l'API.
- Invitation par le garage quand le vendeur est absent : aucune table ne la porte, car `transfers.seller_id` est obligatoire. Que faire de la possession encore active du vendeur ?
- Anonymisation : données personnelles éventuelles dans les textes libres.
- Notion, création du garage : la tâche mentionne un logo, absent du schéma.
- Notion, association d'un propriétaire : la tâche parle de consentement alors que le schéma a un `reminders_opt_out`, et n'intègre pas la séparation fiche client / propriétaire.
- Notion, US-1.4 : les notes techniques V2 proposées n'ont pas été ajoutées.
