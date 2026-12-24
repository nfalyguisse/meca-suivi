# Langue

Règle commune au front Angular et à l'API NestJS.

- Code en anglais : fichiers, classes, fonctions, variables, types, routes d'API, tests et commentaires.
- Textes vus par l'utilisateur en français : interface, emails, PDF, messages d'erreur affichés.
- Documentation de `.claude/` en français.
- Base de données en anglais : tables au pluriel, colonnes en `snake_case`, énumérations en `UPPER_SNAKE_CASE`. Les classes restent au singulier.

## Glossaire

Une seule traduction par terme métier. Compléter ce tableau avant d'introduire un nouveau terme. La colonne « Modèle » reprend les noms du MCD d'origine (`mcd.pdf`).

| Modèle | Classe | Table |
| --- | --- | --- |
| garage | `Garage` | `garages` |
| utilisateur | `User` | `users` |
| vehicule | `Vehicle` | `vehicles` |
| fiche_client | `Customer` | `customers` |
| vehicule_fiche_client | `VehicleCustomer` | `vehicle_customers` |
| proprietaire | `Owner` | `owners` |
| possession | `Ownership` | `ownerships` |
| type_entretien | `MaintenanceType` | `maintenance_types` |
| intervention | `Intervention` | `interventions` |
| intervention_operation | `InterventionOperation` | `intervention_operations` |
| point_vigilance | `WatchPoint` | `watch_points` |
| regle_periodicite | `MaintenanceRule` | `maintenance_rules` |
| relance | `Reminder` | `reminders` |
| lien_partage | `ShareLink` | `share_links` |
| transfert | `Transfer` | `transfers` |
| magic_link_token | `MagicLinkToken` | `magic_link_tokens` |
| refresh_token | `RefreshToken` | `refresh_tokens` |
| etablissement (V2) | `Site` | `sites` |
| piece_jointe (V2) | `Attachment` | `attachments` |

`Customer` (fiche privée d'un garage) et `Owner` (compte global du propriétaire) sont deux notions distinctes : ne pas les confondre.

Colonnes dont la traduction n'est pas évidente :

| Modèle | Colonne |
| --- | --- |
| immatriculation | `license_plate` |
| marque | `make` |
| motorisation | `engine` |
| date_mise_en_circulation | `first_registration_date` |
| kilometrage | `mileage` |
| niveau_certification | `certification_level` |
| saisie_par_* | `entered_by_*` |
| opt_out_relances | `reminders_opt_out` |
| delai_relance_jours | `reminder_lead_days` |
| date_echeance | `due_date` |
| cedant / acquereur | `seller` / `buyer` |

Statuts :

| Modèle | Valeur |
| --- | --- |
| A_VALIDER | `PENDING_APPROVAL` |
| ENVOYE | `SENT` |
| RDV_PRIS | `APPOINTMENT_BOOKED` |
| IGNORE | `IGNORED` |
| EN_ATTENTE | `PENDING` |
| ACCEPTE | `ACCEPTED` |
| EXPIRE | `EXPIRED` |
| ANNULE | `CANCELLED` |
