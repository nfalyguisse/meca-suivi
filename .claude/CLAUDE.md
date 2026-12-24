# MecaSuivi

SaaS pour petits garages indépendants : carnet d'entretien par véhicule, relances préventives, espace propriétaire. C'est aussi un projet fil rouge destiné à montrer des compétences fullstack puis DevOps.

## Méthode de travail

- Échanger en français, avec des réponses courtes et simples, sans perdre le sens ni la clarté.
- Avancer étape par étape, une seule tâche à la fois.
- Pour chaque fonctionnalité : l'implémenter, la tester (tests automatisés et essai réel), puis la présenter avec la marche à suivre pour que l'utilisateur la teste à son tour.
- Attendre sa validation explicite avant de passer à la tâche suivante.
- Garder un esprit critique : signaler une erreur de conception plutôt que l'appliquer.
- L'utilisateur gère Git lui-même (création du dépôt, commits, envois) : ne pas y toucher sauf demande explicite.
- Quand l'utilisateur donne une nouvelle règle ou prend une décision, proposer la mise à jour des fichiers `.claude`, et attendre son accord avant de les modifier.

## Organisation du code

Monorepo : un seul dépôt Git, dont la racine est `code/meca-suivi/`. Elle contient :

- `meca-suivi-front/` : front Angular 22 (CSR, vitest).
- `meca-suivi-api/` : API NestJS 12 (ESM, vitest, oxlint). Lire son `AGENTS.md` et ses skills avant d'y coder.

## Règles de code

Lire les règles communes avant d'écrire du code. Elles s'appliquent aux deux projets :

- `.claude/rules/solid.md` : principes SOLID.
- `.claude/rules/langue.md` : code et base en anglais, textes affichés en français, glossaire métier.

Chaque projet a aussi ses propres règles, à lire avant d'y coder. Elles complètent les règles communes et priment en cas de contradiction :

- `meca-suivi-front/.claude/rules/` : front Angular.
- `meca-suivi-api/.claude/rules/` : API NestJS.

## Contexte à lire selon la tâche

- `.claude/contexte/metier.md` : règles métier, rôles, relances, cession.
- `.claude/contexte/schema.md` : contraintes de la base et anonymisation des comptes.
- `.claude/contexte/schema.dbml` : tables, colonnes et énumérations.
- `.claude/contexte/decisions.md` : décisions datées, état du projet et points ouverts.

Hors du dépôt, dans `MecaSuivi/` (deux niveaux au-dessus de la racine) : `gemini-resume.md` (pitch et backlog), `mcd.pdf`, `schema-archi-serveur.png`. En cas de contradiction, les fichiers de `.claude/contexte/` priment.

Backlog : base Notion « MécaSuivi - Suivi des tâches » (`collection://4331d26c-ddf8-80a5-a20c-000b7a0909dc`). Lire la tâche concernée avant de l'implémenter ; sauf pour l'US-2.3, les tâches n'y portent pas de numéro d'US.
