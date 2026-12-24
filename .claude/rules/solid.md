# Principes SOLID

Règle commune au front Angular et à l'API NestJS.

## S : responsabilité unique

Une classe, un composant ou une fonction n'a qu'une seule raison de changer.

- API : le contrôleur traite la requête HTTP, le service porte la règle métier, l'accès aux données est isolé.
- Front : le composant gère l'affichage et les interactions ; les appels HTTP et la logique partagée vont dans des services.

## O : ouvert à l'extension, fermé à la modification

Ajouter un cas ne doit pas obliger à retoucher du code qui fonctionne déjà. Quand une même condition sur un type se répète à plusieurs endroits, la remplacer par une correspondance ou une implémentation par cas.

Exemple : ajouter un canal d'envoi de relance (SMS en V2) ne modifie pas le calcul des échéances.

## L : substitution de Liskov

Une implémentation peut remplacer une autre sans surprendre le code appelant : mêmes entrées acceptées, mêmes garanties en sortie, mêmes erreurs prévues. Préférer la composition à l'héritage.

## I : ségrégation des interfaces

Des interfaces petites et ciblées. Un code ne dépend pas de méthodes ou de champs qu'il n'utilise pas.

Exemple : la vue publique d'un véhicule a son propre type, sans aucun champ privé du garage.

## D : inversion des dépendances

La logique métier ne dépend pas directement d'un détail technique (fournisseur d'emails, stockage, horloge). Elle dépend d'une abstraction, fournie par l'injection de dépendances d'Angular ou de NestJS. Ne pas instancier un service avec `new` dans un autre service.

## Mesure

SOLID sert à garder un code lisible, testable et facile à faire évoluer, pas à multiplier les fichiers. Créer une abstraction quand elle répond à un besoin réel : plusieurs implémentations, dépendance externe à isoler ou test impossible autrement. Pas d'interface « au cas où » pour une classe unique.
