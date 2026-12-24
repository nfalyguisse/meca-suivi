# Règles métier

## Garage et isolation des données

- `garages` = l'entreprise = le tenant. Clients, règles, relances et équipe sont centralisés à ce niveau.
- En MVP, un utilisateur appartient à un seul garage.
- Le véhicule et son historique technique sont partagés entre garages : pas de `garage_id` sur `vehicles`.
- Données privées au garage : fiches client, notes, points de vigilance, règles, relances. Elles ne sont jamais visibles d'un autre garage, du propriétaire ou du lien public.
- V2 : `sites` (simple site rattaché par `garage_id`) et `attachments`. L'idée d'une table `reseau` est abandonnée.

## Rôles

- `GARAGE_ADMIN` : gère l'équipe, les règles et les relances, et a tous les droits atelier. Email et mot de passe.
- `GARAGE_STAFF` : véhicules, clients, kilométrage, interventions. Email et mot de passe.
- Propriétaire : compte global, connexion par Magic Link, sans mot de passe.
- Acheteur potentiel : lecture seule par lien public anonymisé, sans compte.

`customers` (fiche client privée, une par garage) et `owners` (propriétaire, compte global) sont volontairement séparés.

## Carnet et interventions

- Pas de table carnet : le carnet est la liste des interventions du véhicule.
- Une intervention comporte un ou plusieurs types d'entretien.
- Niveaux : `CERTIFIED_PRO` (garage MecaSuivi), `EXTERNAL_PRO` (garage hors plateforme, saisi par le propriétaire), `SELF_MAINTAINED` (fait par le propriétaire).
- Kilométrage obligatoire par intervention. Une valeur inférieure est bloquée ou demande confirmation. Pas de table de relevés kilométriques.
- Alertes atelier des entretiens en retard, par km ou par date : calculées à la volée, non stockées.

## Relances

- Calculées uniquement sur la date (`interval_months`), depuis la dernière intervention du type concerné, quel que soit son niveau de certification. Pas de projection kilométrique.
- `interval_km` sert seulement aux alertes atelier.
- Intervalles par défaut dans `maintenance_types`, surchargés par garage dans `maintenance_rules`.
- `reminders.due_date` est une copie figée. Une relance devient `OBSOLETE` si l'entretien est fait entre-temps.

## Cession (US-5.4)

Un propriétaire peut avoir plusieurs véhicules ; un véhicule a un seul propriétaire actif.

1. Le vendeur déclare la vente.
2. Sa possession est clôturée et ses liens de partage sont révoqués.
3. Les `vehicle_customers` actifs du véhicule sont clôturés dans tous les garages, ce qui arrête les relances.
4. Si l'email de l'acheteur est donné, une ligne `transfers` `PENDING` est créée avec invitation ; l'acceptation ouvre une nouvelle possession.

L'historique est conservé et l'identité du vendeur masquée. Si le vendeur est absent, un garage vérifie la carte grise et invite l'acheteur. Pas de revendication libre par plaque ou VIN.

## Architecture cible

Angular CSR, API REST NestJS et PostgreSQL, en Docker Compose sur un VPS. NGINX est l'entrée unique, Postgres reste sur le réseau interne. Viennent ensuite Prometheus, Loki et Grafana, puis un `pg_dump` externalisé.
