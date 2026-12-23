# Homepage update
## Paiements simulés — règles
- [x] Appliquer le barème de remboursement à l’annulation, afficher le montant avant de confirmer et délivrer un avis d’annulation (écran + PDF) ; règles serveur vérifiées par un essai annulé, écrans vérifiés avec des données fictives.
## Ajustements de présentation
- [x] Restaurer les cartes mobiles antérieures, sans réintroduire les badges interdits (liste et aperçu carte vérifiés).
- [x] Afficher les prix ordinateur dans une pastille dépolie et rendre « Lire la suite » discret (accueil et résultats vérifiés).
- [x] Supprimer le vert des styles et vérifier les boutons, leurs états et les cartes à l’écran (survol, focus et appui vérifiés ; 94 tests réussis).
## Cartes et photos d’accueil
- [x] Raffiner les cartes : prix sur la photo, type et détails utiles, description courte cliquable avant le lieu (ordinateur seulement, choix confirmé ; accueil et résultats vérifiés).
- [x] Uniformiser le texte compact des cartes, supprimer les badges et préserver la mise en page mobile (vérifié à l’écran).
- [x] Ajouter les noms courts de villes et quartiers dans /admin/lieux, avec repli sur le nom complet ; saisie vérifiée avec un lieu temporaire supprimé, règles couvertes par les tests.
- [x] Ordinateur seulement : défilement d’accueil avec vraies photos de biens publiés et « Ville · quartier » ; mobile et tablette préservés et vérifiés.
## Avis clients
- [x] Ajouter « Nos partenaires » juste après les avis sur ordinateur et téléphone, sans noms ni logos fictifs (vérifié à l’écran).
- [x] Remplacer tous les témoignages fictifs par le bloc vide et vérifier ordinateur/téléphone.
- [x] Envoyer un avis connecté dans la boîte admin existante avec l’objet « Avis » ; vérifier le refus sans connexion (5 contrôles réussis, avis temporaire supprimé).
## Carte depuis la fiche — ordinateur
- [x] Isoler le bien et ses lieux proches, adapter sa vignette et montrer quelques biens similaires séparés.
- [x] Vérifier le retour carte → fiche → liste précédente → écran d’origine, sans modifier le téléphone.
## Médias — ordinateur
- [x] Afficher photos et vidéos en plein écran, avec glissement fluide et boutons existants ; vérifier sans modifier le téléphone.
## Carte des résultats — ordinateur
- [x] Alléger la recherche de zone et supprimer ses compteurs.
- [x] Restaurer une vue de plusieurs biens respectant la recherche ou la ville détectée.
- [x] Conserver le bien ciblé lorsque la souris passe de sa vignette à la carte ; vérifier le retour à la vue générale après sortie.
- [x] Compact selected desktop result dates/filters and use brand-blue detail-button lettering; verify desktop and phone preservation.
- [x] Connect real property view/favorite counters and live owner analytics; verify a real detail visit and favorite counter update.
- [x] Connect per-recipient message read counts and live notification alerts; verify two temporary messages and preserve the other unread conversation, then remove test data.
- [x] Make push settings visible in account/owner menus and isolate the push worker scope.
- [ ] Verify background push delivery on an authorized device (requires browser notification permission and a real receiving device).
- [x] Unify owner workspace access in desktop, mobile and tablet account menus and verify authenticated navigation.
- [x] Refine mobile homepage to match the supplied image while retaining discreet AI, no catalog carousel or reassurance badges, and unchanged desktop/detail pages.
- [x] Simplify mobile homepage: discreet SapSap AI, remove catalog carousel and trust badges, improve featured copy and icon-only pagination.
- [x] Connect mobile compact list and satellite price map, selection preview, discreet filters and consistent navigation.
- [x] Remove visible inventory counts from filters and discovery pages; verify mobile flows and desktop preservation.
- [x] Recreate the new furnished-home reference on desktop and tablet, retaining lower sections without a map.
- [x] Restore animated search suggestions and Burkina destination choices.
- [x] Prioritize detected Burkina city and verify search and layout.
- [x] Restrict homepage suggestions to furnished properties.
- [x] Synchronize hero imagery, soften its background, and refine terracotta destination controls.
- [x] Remove city selectors, repetitive labels, numbers and the separate neighborhood exploration section; verify the result.
- [x] Remove the homepage filter block, rename the section to "Explorez nos demeures", and rewrite the featured-properties subtitle around furnished living; verify in the browser.
- [ ] Replace low-resolution inspiration photos with genuine high-resolution neighborhood images (waiting for user images).
## Calendrier / Paiements / Reçus / Notifications
- [x] Après paiement simulé, ouvrir le reçu seul et proposer PDF/impression ; tests avec reçu synthétique pour préserver les reçus immuables.
- [ ] Envoyer le reçu par email et annoncer cet envoi (bloqué : domaine d’envoi non configuré).
- [x] Synchroniser dates disponibles/fermées et résultats sur tous les appareils, sécuriser la priorité face aux blocages concurrents.
- [x] Après conflit, actualiser les disponibilités et proposer d’autres dates ou logements à la seconde personne, sans attente ni paiement.
- [x] Harmoniser les entrées de réservation ordinateur/tablette avec le téléphone : connexion, prix, fenêtre unique et mêmes étapes ; vérifier les trois écrans.
- [x] Phase 1 — Audit
- [x] Phase 2 — Calendrier (vérif serveur, protection 10 min, règles, tarifs, blocages, vue propriétaire)
- [x] Phase 2b — Filtre par dates dans les résultats + alternatives
- [x] Phase 3 — Paiement Mobile Money simulé
- [x] Phase 4 — Reçus
- [x] Phase 5 — Centre de notifications
- [x] Phase 6 — Intégration + vues admin
- [ ] Envoi réel WhatsApp / SMS / email (en attente d'un service d'envoi et du domaine email)
- [x] Accès collaborateur (someirlande24@gmail.com, adresse corrigée) : publication, validation, suppression de ses biens sous 24 h, contacts propriétaires privés.
- [x] Alerte doublons : même bien posté par des propriétaires différents, décision admin/collaborateur, publication bloquée tant que l'alerte est ouverte.

## Gestion des biens
- [x] Synchroniser le prix à la nuitée du formulaire au séjour, conserver les anciens prix mensuels sans les réinterpréter.
- [x] Référence courte unique, visible propriétaire/admin et discrète sur la fiche publique.
- [x] Ville/quartier : pré-remplir des lieux proches réels, modifiables et supprimables.
- [x] Pré-cocher les équipements de base du meublé en permettant de les retirer.
- [x] Vérifier formulaires, cartes, fiches, prix et références (6 contrôles, annonce temporaire supprimée).

## Lot 1 — Validation et statuts
- [x] Révision obligatoire des créations, modifications et médias ; cinq états et refus motivé.
- [x] Décisions uniques, actualisation des listes et historique privé.
- [x] Vérifier le parcours complet et les protections de publication (7 contrôles, annonce temporaire supprimée).

## Lot 2 — Fiche et identification du bien
- [x] Copier la référence en un clic (propriétaire, validation, admin, fiche publique).
- [x] Rechercher un bien par référence, titre ou quartier dans Biens, Modération et Validation.
- [x] Écran admin « Quartiers et lieux » : quartiers officiels par ville, lieux proches officiels, quartiers saisis avec « Autre ».
- [x] Formulaire : option « Autre » pour le quartier, lieux officiels proposés avant les suggestions automatiques.
- [x] Vérifier le parcours complet (6 contrôles, quartier et lieu temporaires supprimés).

## Lot 4 — Affichage public
- [x] Cartes : titre généré (type, chambres, quartier), quartier et ville, badge « Vérifié », même hauteur, sans description.
- [x] Nom court facultatif (40 caractères) ; description en 3 lignes puis « Lire la suite ».
- [x] Fiche dans l'ordre : photos, titre, lieu, prix, pièces, équipements, lieux proches, description, référence.
- [x] Lien court /b/BN-1024 et partage (WhatsApp, copier le lien).
- [ ] Hero de l'accueil : photos réelles de biens publiés, case admin « Mettre en avant », boutons par ville.
- [ ] Aperçu WhatsApp/Facebook du lien partagé avec titre, prix et photo du bien (image 1200 x 630).

## Lot 6 — Réserver pour quelqu'un d'autre
- [x] « Qui va séjourner ? » (Moi / Une autre personne : nom, téléphone, lien), rappel pièce d'identité avant paiement.
- [x] Le propriétaire et l'admin voient la personne qui séjourne et « Réservé par » ; modification jusqu'à la veille, propriétaire prévenu.
- [ ] Envoyer les informations d'arrivée à la personne qui séjourne (bloqué : aucun service d'envoi SMS/WhatsApp branché).

## Lot 8 — Footer, pages, contact, cookies
- [x] Pied de page en 4 colonnes (blocs dépliants sur téléphone), coordonnées réelles, aucun lien vers une page non publiée.
- [x] Admin « Pages du site » : titre, contenu, brouillon/publiée, date, historique ; pages créées en brouillon sans contenu.
- [x] Page « Remboursement et annulation », liée depuis la fiche et avant le paiement.
- [x] Formulaire de contact avec numéro de demande, boîte admin (nouveau, en cours, traité), alerte, bouton WhatsApp.
- [x] Bandeau cookies à 3 boutons égaux, choix gardé 6 mois ; mentions légales remplies par l'admin.
- [x] Vérifier les trois lots à l'écran (6 contrôles, données de test supprimées).
- [ ] Textes des pages du pied de page (en attente des textes), RCCM, IFU, hébergeur et e-mail de contact (en attente).
- [ ] Brancher le Pixel Meta derrière l'accord « Publicité » (en attente de l'identifiant du Pixel).


## Lot 3 — Chambres ou logement entier
- [x] Mode de location par bien (logement entier, chambres seules, les deux) ; chambres rattachées avec référence #BN-1024-A.
- [x] Propriétaire : chambres (nom, lit, salle de bain, clim/ventilateur, photos, prix), « Dupliquer cette chambre », somme des chambres proposée pour le logement.
- [x] Disponibilités croisées côté serveur (réservations et fermetures) ; validation groupée du logement et de ses chambres.
- [x] Public : « Chambre dans une maison de N chambres », filtre Logement entier / Chambre, liens logement ↔ chambres.
- [ ] Choix du mode et des chambres directement dans le formulaire de création (aujourd'hui : bouton « Chambres » sur le bien, après sa création).

## Lot 5 — Espace propriétaire
- [x] Page « Mon profil hôte » : coordonnées, qualité, numéro Mobile Money, biens par statut, règles par défaut avec confirmation des biens concernés.
- [x] « Règles propres à ce bien » dans le calendrier ; minimum de nuits contrôlé à la réservation ; règles affichées sur la fiche.
- [x] Forfaits à l'heure : activation par l'admin (Utilisateurs), gestion par bien, réservation depuis la fiche, journée bloquée.
- [x] Tableau de bord : À faire, Mes biens (actions rapides), Prochaines arrivées, Ce mois-ci ; navigation en bas sur téléphone.
- [x] Vérifier les deux lots à l'écran avec un compte client de test (7 contrôles, données de test supprimées).
