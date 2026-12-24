# Schéma : contraintes

`schema.dbml` est la référence : traduction anglaise du modèle validé (`mcd.pdf`), complétée par l'anonymisation des comptes. Ce fichier détaille les contraintes que le DBML ne montre qu'en note.

## Anonymisation des comptes

Un compte supprimé (`users` ou `owners`) est anonymisé, jamais effacé : l'historique et l'auteur des interventions sont conservés.

Dans le schéma :

- `anonymized_at` sur `users` et `owners`.
- `interventions.entered_by_*` en RESTRICT.
- `transfers.buyer_email` facultatif, mais obligatoire tant que le transfert est `PENDING`.

Dans l'API :

- Nom, prénom et email remplacés par des valeurs neutres. L'email reste unique et non nul : adresse construite avec l'id, en `.invalid`.
- Connexion impossible : tokens supprimés et, pour `users`, mot de passe invalidé et `active` à false.
- Pour `owners` : liens de partage révoqués et possessions clôturées.
- `transfers.buyer_email` effacé quand le transfert est accepté, expiré ou annulé.
- `customers` n'est pas touché : ces fiches appartiennent au garage, qui traite lui-même les demandes d'effacement.
- Textes libres (descriptions, commentaires) : traitement à définir.

## Clés et unicité

- PK `uuid` partout, sauf `intervention_operations` : (`intervention_id`, `maintenance_type_id`).
- Uniques : `garages.siret`, `users.email`, `vehicles.license_plate` (normalisée AA-123-BB), `vehicles.vin`, `owners.email`, `maintenance_types.code`, `share_links.token`, tous les `token_hash`, `maintenance_rules` (`garage_id`, `maintenance_type_id`).
- Uniques partiels : `ownerships(vehicle_id) WHERE end_date IS NULL` ; `vehicle_customers(customer_id, vehicle_id) WHERE end_date IS NULL`.

## CHECK

- `interventions` : `mileage >= 0`.
- `interventions` : `(certification_level = 'CERTIFIED_PRO') = (garage_id IS NOT NULL)`.
- `interventions` : `(certification_level = 'CERTIFIED_PRO') = (entered_by_user_id IS NOT NULL)`.
- `interventions` : `(certification_level <> 'CERTIFIED_PRO') = (entered_by_owner_id IS NOT NULL)`.
- `maintenance_rules` : au moins un des deux intervalles non nul.
- `transfers` : `status <> 'PENDING' OR buyer_email IS NOT NULL`.
- `refresh_tokens` : exactement un de `user_id` / `owner_id`.

## Clés étrangères

- Facultatives : `interventions.garage_id`, `interventions.entered_by_*`, `reminders.reference_intervention_id`, `reminders.sent_by_user_id`, `transfers.buyer_id`, les deux FK de `refresh_tokens`. Toutes les autres sont obligatoires.
- Suppression : voir les `Ref` du DBML.

## Tokens

Magic Link, refresh et transfert : stocker seulement le hash. `share_links.token` est en clair (lecture seule, contenu anonymisé).
