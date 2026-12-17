export type AgentScenarioCategory =
  | 'Paiements'
  | 'Applications'
  | 'Livres & ISBN'
  | 'Vendeurs'
  | 'International & Escalade';

export interface AgentHelpScenario {
  id: string;
  code: string;
  category: AgentScenarioCategory;
  priority: 'Critique · < 15 min' | 'Prioritaire · < 1 h' | 'Standard · < 2 h';
  title: string;
  clientSignal: string;
  objective: string;
  verificationSteps: string[];
  escalationRule: string;
  responseTemplate: string;
  whatsappSummary: string;
}

export const SERVICE_AIDE_VIDEO_PATH =
  '/assets/aistudio/Late_night_doom_scrolling_hits_different___peaceful_asthetic__Nostalgia__trending__reels__viral_7744c455.mp4';

export const AGENT_SCENARIO_CATEGORIES: ('Tous' | AgentScenarioCategory)[] = [
  'Tous',
  'Paiements',
  'Applications',
  'Livres & ISBN',
  'Vendeurs',
  'International & Escalade',
];

export const AGENT_HELP_SCENARIOS: AgentHelpScenario[] = [
  {
    id: 'scn-momo-debit',
    code: 'SCN-01',
    category: 'Paiements',
    priority: 'Critique · < 15 min',
    title: 'Mobile Money débité sans reçu ni téléchargement',
    clientSignal:
      '« J’ai envoyé l’argent via M-Pesa / IllicoCash / Airtel / Orange / Afrimoney, le montant a été débité mais mon article reste bloqué. »',
    objective:
      'Confirmer la transaction opérateur, rassurer immédiatement le client et débloquer l’accès en moins de 15 minutes.',
    verificationSteps: [
      'Demander la référence exacte du SMS opérateur, l’heure du transfert et l’adresse e-mail utilisée sur la boutique.',
      'Vérifier que le dépôt a bien été effectué sur le numéro officiel affiché en caisse au nom de HIMARA GROUP · Fabrice MWEPU.',
      'Contrôler la concordance du montant (USD ou équivalent CDF au taux du jour) dans Panneau Admin → Commandes.',
      'Débloquer manuellement la fiche article / le reçu et confirmer la réception du lien au client.',
    ],
    escalationRule:
      'Si la référence opérateur est introuvable après 15 minutes, transmettre la capture SMS au superviseur financier (himaragroup01@gmail.com).',
    responseTemplate:
      'Bonjour {CLIENT}, merci pour votre confiance envers Himara Render. Nous avons bien pris en charge votre paiement Mobile Money concernant « {ARTICLE} » (réf. {REF}). Après vérification sur le compte officiel HIMARA GROUP, votre accès est en cours de validation prioritaire et votre reçu officiel à Code QR vous est transmis immédiatement.',
    whatsappSummary: 'Urgent Paiement Mobile Money — Client: {CLIENT} — Réf: {REF} — Article: {ARTICLE}',
  },
  {
    id: 'scn-card-paypal',
    code: 'SCN-02',
    category: 'Paiements',
    priority: 'Prioritaire · < 1 h',
    title: 'Échec carte Visa / Mastercard ou PayPal depuis l’étranger',
    clientSignal:
      '« Ma carte bancaire ou mon compte PayPal refuse la transaction au moment de régler ma commande. »',
    objective:
      'Identifier le blocage bancaire (3D Secure, plafond, devise) et proposer l’alternative de règlement la plus fluide.',
    verificationSteps: [
      'Demander le message d’erreur exact affiché lors du passage en caisse (3D Secure expiré, fonds, restriction pays).',
      'Proposer au client de re-sélectionner la devise adaptée (USD / EUR) avant de relancer Visa, Mastercard ou PayPal.',
      'Si la carte reste bloquée par sa banque, proposer un transfert Mobile Money diaspora ou PayPal direct avec vérification bénéficiaire.',
      'Confirmer la génération du reçu horodaté dès validation.',
    ],
    escalationRule:
      'En cas de double débit provisoire signalé par la banque, fournir l’attestation d’annulation automatique Himara sous 2 heures.',
    responseTemplate:
      'Bonjour {CLIENT}, certains refus Visa ou Mastercard proviennent d’une validation 3D Secure expirée ou d’un plafond international. Nous vous invitons à vérifier l’alerte de votre application bancaire, à basculer sur PayPal ou à utiliser l’option Mobile Money disponible au tunnel de paiement pour « {ARTICLE} ». Je reste en ligne avec vous jusqu’à la confirmation complète.',
    whatsappSummary: 'Support Carte/PayPal — Client: {CLIENT} — Réf: {REF} — Article: {ARTICLE}',
  },
  {
    id: 'scn-android-sha',
    code: 'SCN-03',
    category: 'Applications',
    priority: 'Prioritaire · < 1 h',
    title: 'Installation APK Android bloquée & contrôle SHA-256',
    clientSignal:
      '« Mon téléphone Android affiche un avertissement de sécurité ou refuse d’ouvrir l’application téléchargée sur Himara App. »',
    objective:
      'Prouver l’intégrité du binaire par empreinte SHA-256 et guider le client étape par étape sans risque.',
    verificationSteps: [
      'Confirmer le modèle du téléphone et la version Android minimale requise sur la fiche de l’application.',
      'Montrer l’empreinte SHA-256 officielle certifiée lors du dépôt développeur sur Himara App.',
      'Guider vers Paramètres → Sécurité → Autoriser l’installation depuis ce navigateur, puis lancer le fichier APK/AAB.',
      'Vérifier que l’espace de stockage libre est au moins 2x supérieur au poids du fichier.',
    ],
    escalationRule:
      'Si l’APK plante au démarrage sur plusieurs appareils, suspendre la version dans Admin et demander au développeur un correctif signé.',
    responseTemplate:
      'Bonjour {CLIENT}, toutes les applications Android publiées sur Himara App sont contrôlées par empreinte numérique SHA-256 avant mise en ligne. Pour finaliser l’installation de « {ARTICLE} », autorisez temporairement votre navigateur dans Paramètres → Applications → Installer des applis inconnues, puis ouvrez le fichier téléchargé. Dites-moi à quelle étape vous êtes si besoin.',
    whatsappSummary: 'Support Installation APK — Client: {CLIENT} — App: {ARTICLE}',
  },
  {
    id: 'scn-ios-appstore',
    code: 'SCN-04',
    category: 'Applications',
    priority: 'Standard · < 2 h',
    title: 'Utilisateur iPhone / iPad ou ordinateur (Windows, macOS, Linux)',
    clientSignal:
      '« Je suis sur iPhone / Mac et je ne trouve pas le bouton pour télécharger le fichier d’installation direct. »',
    objective:
      'Expliquer clairement la politique iOS App Store et orienter vers la bonne plateforme (App Store, PWA Web ou installateur Desktop).',
    verificationSteps: [
      'Vérifier sur la fiche article les plateformes activées (App Store iOS, Web/PWA, Windows EXE/MSI, macOS DMG, Linux DEB).',
      'Expliquer que pour iPhone/iPad, Himara App redirige vers le lien officiel Apple App Store (aucun fichier IPA non signé n’est hébergé).',
      'Si le client utilise un PC ou Mac, lui indiquer la section exacte du téléchargement Bureau ou la version navigateur PWA.',
    ],
    escalationRule:
      'Si le lien App Store indiqué par le développeur retourne une erreur 404, notifier le développeur et masquer le badge iOS.',
    responseTemplate:
      'Bonjour {CLIENT}, conformément aux règles de sécurité Apple, les applications iPhone et iPad s’installent exclusivement via le lien officiel App Store présent sur la fiche de « {ARTICLE} ». Si une version Web/PWA ou ordinateur (Windows/macOS) est disponible, vous pouvez également y accéder immédiatement depuis votre espace téléchargement.',
    whatsappSummary: 'Demande iOS/Desktop — Client: {CLIENT} — App: {ARTICLE}',
  },
  {
    id: 'scn-isbn-publish',
    code: 'SCN-05',
    category: 'Livres & ISBN',
    priority: 'Prioritaire · < 1 h',
    title: 'Publication livre PDF / manuscrit & ISBN gratuit automatique',
    clientSignal:
      '« Je veux publier mon livre, mémoire ou manuscrit sur Himara Kiosque mais je n’ai pas encore de numéro ISBN. »',
    objective:
      'Accompagner l’auteur dans le dépôt de son fichier et confirmer l’attribution automatique et gratuite de l’ISBN-13 (0 $).',
    verificationSteps: [
      'Orienter vers Publier → Himara Kiosque et vérifier la validation préalable du Règlement intérieur.',
      'Confirmer que l’espace d’importation accepte directement son fichier PDF, EPUB, DOCX ou manuscrit numérisé.',
      'Vérifier que l’identifiant ISBN-13 gratuit (0 $) ainsi que la protection HIM-DROITS ont été générés automatiquement dans le formulaire.',
      'Aider l’auteur à choisir entre 15 % (Standard) et 25 % (Accompagnement éditorial Wonder & mise en avant VIP).',
    ],
    escalationRule:
      'Pour un ouvrage universitaire ou institutionnel nécessitant une fiche catalogue sur mesure, activer l’aperçu prioritaire Administrateur.',
    responseTemplate:
      'Bonjour {CLIENT}, sur Himara Kiosque l’attribution d’un identifiant ISBN-13 officiel est entièrement gratuite (0 $) et générée automatiquement dans votre formulaire de publication. Il vous suffit d’importer votre fichier PDF ou manuscrit dans l’espace prévu, de choisir votre formule (15 % ou 25 %) et de valider. Nos équipes valident ensuite sa mise en vitrine.',
    whatsappSummary: 'Accompagnement Auteur ISBN Gratuit — Auteur: {CLIENT} — Titre: {ARTICLE}',
  },
  {
    id: 'scn-book-access',
    code: 'SCN-06',
    category: 'Livres & ISBN',
    priority: 'Prioritaire · < 1 h',
    title: 'Lecture PDF difficile ou suivi d’exemplaire papier Kiosque',
    clientSignal:
      '« Mon livre PDF ne s’ouvre pas sur mon téléphone ou j’attends la livraison de mon exemplaire imprimé. »',
    objective:
      'Garantir la lecture immédiate de l’œuvre numérique ou communiquer un suivi logistique précis pour le format papier.',
    verificationSteps: [
      'Vérifier si la commande concerne la version numérique (PDF/EPUB) ou un tirage papier.',
      'Pour le numérique : contrôler la taille du fichier, proposer un nouveau téléchargement propre et recommander un lecteur PDF à jour.',
      'Pour le papier : relever la ville de destination (Kinshasa, provinces RDC ou international) et confirmer l’adresse téléphonique de livraison.',
    ],
    escalationRule:
      'Tout colis papier dépassant le délai annoncé en RDC ou à l’international doit être signalé au coordinateur logistique sous 2 h.',
    responseTemplate:
      'Bonjour {CLIENT}, votre commande « {ARTICLE} » (réf. {REF}) est bien enregistrée sur Himara Kiosque. Si vous rencontrez un blocage d’ouverture du PDF sur mobile, nous vous réenvoyons un fichier vérifié et compatible avec tous les lecteurs standards ; s’il s’agit d’une édition papier, notre équipe logistique vous confirme le créneau de remise sous peu.',
    whatsappSummary: 'Suivi Lecture/Livraison Livre — Client: {CLIENT} — Réf: {REF} — Titre: {ARTICLE}',
  },
  {
    id: 'scn-seller-shop',
    code: 'SCN-07',
    category: 'Vendeurs',
    priority: 'Prioritaire · < 1 h',
    title: 'Création libre de site / vitrine partenaire & versement des gains (« Mes revenus »)',
    clientSignal:
      '« Comment créer mon propre site web ou boutique en ligne sans blocage et recevoir mes revenus de vente ? »',
    objective:
      'Permettre à tout créateur, entreprise ou organisateur de créer son site ou sa boutique sans obstacle et d’utiliser le grand livre « Mes revenus » + compte de réception vérifié.',
    verificationSteps: [
      'Rappeler que rien n’empêche quiconque de créer son site sur Himara Render : via « Sites Web / Créer mon site » (adresse /#sites/mon-nom) ou via Espace partenaire → Créer ma vitrine.',
      'Configurer le compte de réception dans Espace partenaire → « Mon compte de réception » et le valider par le code de vérification e-mail.',
      'Rappeler la transparence : 93 % nets reversés sur Himara Événement (contrat 7 %), 85 % sur la formule 15 %, ou 75 % sur la formule 25 % VIP, avec grand livre « En attente / Disponible / Déjà retiré ».',
      'Expliquer que les retraits respectent les plafonds et le délai de validation défini par l’administrateur.',
    ],
    escalationRule:
      'En cas de retrait au statut « À vérifier » ou de modification de compte bancaire/Mobile Money sous délai de sécurité, orienter vers le contrôle administrateur.',
    responseTemplate:
      'Bonjour {CLIENT}, tout le monde peut créer librement son site ou sa vitrine sur Himara Render (l\'Okapi du monde) sans barrière : utilisez le créateur « Sites Web » ou l\'Espace partenaire. Pour vos ventes, configurez et vérifiez votre compte de réception dans « Mes revenus » : vous percevez 93 % sur Himara Événement (commission 7 %) ou 85 % sur App\'s/Kiosque (formule 15 %), avec suivi complet de chaque écriture.',
    whatsappSummary: 'Création Site & Revenus Partenaire — Partenaire: {CLIENT} — Projet: {ARTICLE}',
  },
  {
    id: 'scn-intl-lang',
    code: 'SCN-08',
    category: 'International & Escalade',
    priority: 'Standard · < 2 h',
    title: 'Accueil multilingue (RDC & Monde) et accompagnement diaspora',
    clientSignal:
      '« Le client écrit en Lingala, Swahili, Kikongo, Tshiluba, Anglais, Espagnol, Portugais ou Arabe depuis l’étranger. »',
    objective:
      'Offrir un accueil chaleureux dans la langue du client et confirmer l’accessibilité mondiale de toutes les œuvres et apps.',
    verificationSteps: [
      'Identifier la langue préférée du client (4 langues nationales de la RDC + 14 grandes langues internationales prises en charge).',
      'Confirmer que l’achat, le téléchargement et la création de boutique vendeur sont ouverts à tous les pays sans restriction géographique.',
      'Fournir le lien officiel unique de la boutique et proposer le moyen de paiement international adapté (Visa, Mastercard, PayPal ou Mobile Money).',
    ],
    escalationRule:
      'En cas de besoin de traduction certifiée d’une fiche produit stratégique, transférer au pôle éditorial Wonder.',
    responseTemplate:
      'Mbote / Hello / Bonjour {CLIENT} ! Himara Render et ses 4 branches sont ouverts partout dans le monde et accompagnent nos clients et créateurs dans nos langues nationales (Lingala, Swahili, Kikongo, Tshiluba) comme dans les grandes langues internationales. Tous nos articles numériques et vitrines partenaires sont accessibles depuis votre pays via le lien officiel Himara Render.',
    whatsappSummary: 'Support International Multilingue — Client: {CLIENT} — Sujet: {ARTICLE}',
  },
  {
    id: 'scn-vip-dispute',
    code: 'SCN-09',
    category: 'International & Escalade',
    priority: 'Critique · < 15 min',
    title: 'Signalement de plagiat, litige ou demande de remboursement VIP',
    clientSignal:
      '« Je signale un contenu non autorisé / un article défectueux et je demande une intervention immédiate ou un remboursement. »',
    objective:
      'Protéger la propriété intellectuelle et la confiance client par une mise en examen conservatoire et une réponse transparente.',
    verificationSteps: [
      'Recueillir le numéro de commande (réf.), la fiche concernée et toute preuve (certificat ISBN/HIM-DROITS ou capture défaut).',
      'Geler préventivement la diffusion publique si un droit d’auteur ou un binaire corrompu est avéré.',
      'Documenter le cas dans le journal d’audit et escalader immédiatement à l’Administrateur (himaragroup01@gmail.com).',
      'Tenir le client informé dans un délai maximal de 2 heures avec une décision claire (remplacement, avoir ou remboursement).',
    ],
    escalationRule:
      'Escalade obligatoire et immédiate vers l’Administrateur principal avant toute suppression définitive ou remboursement.',
    responseTemplate:
      'Bonjour {CLIENT}, la protection des créateurs et la satisfaction de nos clients sont une priorité absolue chez Himara Group. Votre signalement (réf. {REF}) concernant « {ARTICLE} » a été transmis en procédure prioritaire à notre direction administrative. Une vérification complète est engagée et une réponse définitive vous sera communiquée sous 2 heures maximum.',
    whatsappSummary: 'ESCALADE CRITIQUE — Client: {CLIENT} — Réf: {REF} — Objet: {ARTICLE}',
  },
  {
    id: 'scn-event-7percent',
    code: 'SCN-10',
    category: 'Vendeurs',
    priority: 'Standard · < 2 h',
    title: 'Contrat Himara Événement à 7 % & billetterie QR Code',
    clientSignal:
      '« Quel pourcentage prélève Himara Render sur la vente des billets d’événements ? »',
    objective:
      'Confirmer le contrat officiel Himara Événement à 7 % (93 % reversés à l’organisateur) et présenter le simulateur avant publication.',
    verificationSteps: [
      'Confirmer le taux officiel par défaut de 7 % sur Himara Événement (modèle configurable par l’administrateur).',
      'Montrer le simulateur en direct « Prix de vente / Commission / Vous recevez » directement dans le formulaire de publication.',
      'Rappeler que chaque billet est protégé par Code QR vérifié à l’entrée et génère un reçu horodaté.',
    ],
    escalationRule:
      'Pour un tarif promotionnel temporaire (fenêtre promo) ou une option VIP 25 %, l’administrateur ajuste la règle dans Finance Admin.',
    responseTemplate:
      'Bonjour {CLIENT}, le contrat standard de Himara Événement applique une commission plateforme de 7 % (soit 93 % nets pour l’organisateur hors éventuels frais prestataires configurés). Vous pouvez visualiser votre revenu net exact dès la saisie du prix dans le formulaire de publication.',
    whatsappSummary: 'Info Contrat Événement 7 % — Organisateur: {CLIENT} — Événement: {ARTICLE}',
  },
  {
    id: 'scn-emotions-rgpd',
    code: 'SCN-11',
    category: 'International & Escalade',
    priority: 'Standard · < 2 h',
    title: 'Émotions sur chaque produit, données personnelles (RGPD) & sessions',
    clientSignal:
      '« Comment réagir à un article, gérer mes sessions ouvertes ou exporter/supprimer mes données personnelles ? »',
    objective:
      'Expliquer les 6 émotions produits (et leur réglage Administrateur) ainsi que l’onglet RGPD « Mes données ».',
    verificationSteps: [
      'Indiquer les 6 boutons d’émotion disponibles sous chaque produit sur tout le site (lorsque activés dans le panneau Administrateur).',
      'Pour les données personnelles : orienter vers Mon compte → « Mes données », permettant le téléchargement JSON instantané, la révocation des sessions actives et la demande de suppression avec délai de rétractation.',
    ],
    escalationRule:
      'Pour toute demande de suppression anticipée ou de rectification légale, transmettre à himaragroup01@gmail.com.',
    responseTemplate:
      'Bonjour {CLIENT}, chaque produit de Himara Render dispose des 6 boutons d’émotions (sauf si désactivés depuis le compte administrateur). Concernant votre confidentialité, rendez-vous dans Mon compte → « Mes données » pour exporter vos informations en JSON, fermer vos appareils connectés ou planifier la suppression de votre compte.',
    whatsappSummary: 'Support Émotions & RGPD — Utilisateur: {CLIENT}',
  },
];
