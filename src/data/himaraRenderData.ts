import type { PageRoute } from '../types/himara';

export interface RenderServiceHighlight {
  id: string;
  route: Extract<
    PageRoute,
    | 'render-domains'
    | 'render-email'
    | 'render-sites'
    | 'render-hosting'
    | 'render-security'
    | 'render-pricing'
  >;
  indexLabel: string;
  menuLabel: string;
  title: string;
  summary: string;
  deliverables: string[];
  phaseNote: string;
}

export interface RenderSiteTemplatePreview {
  id: string;
  name: string;
  audience: string;
  exampleSlug: string;
  sections: string[];
  description: string;
}

export interface RenderDomainExtensionSpec {
  tld: string;
  category: string;
  usage: string;
}

export const RENDER_SUPPORTED_EXTENSIONS: RenderDomainExtensionSpec[] = [
  {
    tld: '.com',
    category: 'International',
    usage: 'Entreprises commerciales, boutiques et projets internationaux.',
  },
  {
    tld: '.org',
    category: 'Institutions',
    usage: 'Églises, associations, écoles et fondations.',
  },
  {
    tld: '.net',
    category: 'Réseaux & Tech',
    usage: 'Plateformes numériques, éditeurs et infrastructures en ligne.',
  },
  {
    tld: '.cd',
    category: 'National (RD Congo)',
    usage: 'Identité numérique locale officielle en République Démocratique du Congo.',
  },
  {
    tld: '.shop',
    category: 'E-commerce',
    usage: 'Vitrines marchandes et catalogues en ligne.',
  },
  {
    tld: '.io',
    category: 'Applications & SaaS',
    usage: 'Studios logiciels, portails web et services numériques.',
  },
  {
    tld: '.africa',
    category: 'Continental',
    usage: 'Marques et initiatives panafricaines.',
  },
];

export const RENDER_SITE_TEMPLATES: RenderSiteTemplatePreview[] = [
  {
    id: 'boutique',
    name: 'Boutique',
    audience: 'Commerces et créateurs',
    exampleSlug: '/sites/ma-boutique',
    description:
      'Catalogue produit structuré, présentation des articles, fiche détaillée et bouton de commande relié à votre espace.',
    sections: ['Bannière vitrine', 'Grille catalogue', 'Fiche produit', 'Coordonnées et livraison'],
  },
  {
    id: 'portfolio',
    name: 'Portfolio',
    audience: 'Indépendants, photographes et studios',
    exampleSlug: '/sites/mon-studio',
    description:
      'Mise en scène épurée de vos réalisations, biographie professionnelle et formulaire de prise de contact direct.',
    sections: ['Présentation visuelle', 'Galerie de projets', 'Compétences', 'Contact direct'],
  },
  {
    id: 'eglise',
    name: 'Église',
    audience: 'Paroisses, ministères et communautés',
    exampleSlug: '/sites/eglise-graces',
    description:
      'Horaires des cultes, annonces communautaires, enseignements audio/vidéo et informations d’accueil.',
    sections: ['Mot d’accueil', 'Agenda des rencontres', 'Médiathèque', 'Adresse et contact'],
  },
  {
    id: 'entreprise',
    name: 'Entreprise',
    audience: 'PME, cabinets et sociétés de services',
    exampleSlug: '/sites/groupe-services',
    description:
      'Architecture institutionnelle claire pour présenter vos pôles d’activité, votre équipe et vos demandes de devis.',
    sections: ['À propos', 'Services détaillés', 'Équipe dirigeante', 'Demande de devis'],
  },
  {
    id: 'restaurant',
    name: 'Restaurant',
    audience: 'Restaurants, cafés et traiteurs',
    exampleSlug: '/sites/saveurs-maison',
    description:
      'Carte des plats organisée par catégories, horaires d’ouverture, localisation et réservation de table.',
    sections: ['Menu du jour & carte', 'Galerie culinaire', 'Horaires', 'Réservation'],
  },
  {
    id: 'ecole',
    name: 'École',
    audience: 'Écoles, instituts et centres de formation',
    exampleSlug: '/sites/academie-lumiere',
    description:
      'Présentation des filières, calendrier académique, conditions d’inscription et portail d’information aux parents.',
    sections: ['Programmes & cycles', 'Admissions', 'Calendrier scolaire', 'Secrétariat'],
  },
  {
    id: 'evenement',
    name: 'Événement',
    audience: 'Conférences, concerts et forums',
    exampleSlug: '/sites/forum-annuel',
    description:
      'Programme horaire, liste des intervenants, lieu d’accueil et informations d’accès pour vos participants.',
    sections: ['Compte rendu & thème', 'Intervenants', 'Programme horaire', 'Accès & billets'],
  },
];

export const RENDER_SERVICES: RenderServiceHighlight[] = [
  {
    id: 'domains',
    route: 'render-domains',
    indexLabel: '01',
    menuLabel: 'Domaines',
    title: 'Noms de domaine professionnels',
    summary:
      'Choisissez l’adresse exacte de votre organisation (.com, .org, .net, .cd, .shop, .io) avec gestion DNS centralisée et vérification manuelle transparente en Phase 1.',
    deliverables: [
      'Validation instantanée du format et des extensions prises en charge',
      'Configuration des enregistrements DNS (A, CNAME, MX, TXT) par l’équipe',
      'Protection de la propriété et suivi des échéances dans votre espace client',
      'Passage prévu sur l’API ResellerClub côté serveur en Phase 2',
    ],
    phaseNote:
      'Phase 1 : aucune fausse disponibilité affichée ; chaque domaine demandé est vérifié manuellement avant commande.',
  },
  {
    id: 'email',
    route: 'render-email',
    indexLabel: '02',
    menuLabel: 'E-mail',
    title: 'Messagerie professionnelle sur votre domaine',
    summary:
      'Communiquez avec des adresses nominatives et de service (contact@, direction@, support@) adossées à votre propre nom de domaine.',
    deliverables: [
      'Création de boîtes rattachées à votre domaine officiel',
      'Authentification SPF, DKIM et DMARC préparée pour limiter les classements en spam',
      'Accès Webmail sécurisé et configuration IMAP/SMTP sur ordinateur et téléphone',
      'Gestion des alias et redirections depuis l’administration',
    ],
    phaseNote:
      'Phase 1 : attribution et paramétrage validés avec votre commande de domaine ou d’hébergement.',
  },
  {
    id: 'sites',
    route: 'render-sites',
    indexLabel: '03',
    menuLabel: 'Sites',
    title: 'Créateur de sites & modèles métiers',
    summary:
      'Concevez votre présence en ligne à partir de 7 modèles dédiés, personnalisez les blocs, prévisualisez et publiez sur /sites/nom ou votre domaine.',
    deliverables: [
      '7 modèles : Boutique, Portfolio, Église, Entreprise, Restaurant, École, Événement',
      'Aperçu ordinateur et téléphone avec adaptation automatique des sections',
      'Publication structurée sur une adresse /sites/nom hébergée sur une application unique',
      'Mise en avant des publications et sites validés dans Mweputite VVIP Promax',
    ],
    phaseNote:
      'Relié directement à votre Espace Client isolé et à la vitrine rotative Mweputite VVIP Promax.',
  },
  {
    id: 'hosting',
    route: 'render-hosting',
    indexLabel: '04',
    menuLabel: 'Hébergement',
    title: 'Hébergement multi-sites isolé et évolutif',
    summary:
      'Une architecture unifiée conçue pour servir des milliers de sites sur /sites/nom et sur domaines personnalisés tout en isolant les données de chaque client.',
    deliverables: [
      'Une seule application centrale capable de router des milliers d’espaces publiés',
      'Isolation stricte des données et médias par identifiant client sous Firebase Firestore',
      'Compatibilité ordinateur et téléphone sans configuration serveur de votre part',
      'Sauvegardes régulières des contenus et suivi d’état transparent sur /status',
    ],
    phaseNote:
      'Infrastructure reliée à votre Espace Client Firebase isolé et pilotée par l’Administrateur.',
  },
  {
    id: 'security',
    route: 'render-security',
    indexLabel: '05',
    menuLabel: 'Sécurité',
    title: 'Certificats SSL, isolation et protection anti-abus',
    summary:
      'Protégez l’accès à vos pages et vos échanges grâce au chiffrement HTTPS, aux règles strictes d’accès par client et à la limitation de requêtes.',
    deliverables: [
      'Chiffrement HTTPS / SSL activé sur les accès web et applicatifs',
      'Séparation stricte des collections et données privées par propriétaire sous Firestore',
      'Protection anti-spam et limitation de requêtes par utilisateur et par adresse IP',
      'Contrôle souverain et validation humaine avec suspension possible en cas d’abus',
    ],
    phaseNote:
      'Règles strictes Firebase Auth & Firestore actives, anti-spam activé et contrôle administrateur 2FA permanent.',
  },
];

export const RENDER_HONEST_PRICING_ITEMS = [
  {
    id: 'tarif-domaine',
    title: 'Nom de domaine annuel',
    scope: 'Enregistrement ou renouvellement (.com, .org, .net, .cd, .shop, .io, .africa)',
    pricingStatus: 'Tarif officiel validé par l’Administrateur selon extension (Phase 1)',
    details:
      'Le montant exact dépend de l’extension choisie et des frais réels du bureau d’enregistrement. Aucun tarif fictif ou estimatif n’est affiché sans validation de l’Administrateur.',
  },
  {
    id: 'tarif-email',
    title: 'Boîtes e-mail professionnelles',
    scope: 'Adresses personnalisées sur votre domaine avec SPF, DKIM et DMARC',
    pricingStatus: 'Tarif officiel validé par l’Administrateur selon le volume de boîtes',
    details:
      'Facturation définie selon le nombre de boîtes souhaitées et l’espace de stockage retenu lors de votre demande.',
  },
  {
    id: 'tarif-sites',
    title: 'Créateur de sites & publication /sites/nom',
    scope: 'Accès aux 7 modèles, aperçu et hébergement sur plateforme unique',
    pricingStatus: 'Barème officiel administrateur (aucun faux tarif affiché)',
    details:
      'Les publications et sites validés par l’administrateur bénéficient d’une mise en lumière dans Mweputite VVIP Promax et dans les carrousels en défilement.',
  },
  {
    id: 'tarif-hebergement-ssl',
    title: 'Hébergement & certificat SSL/TLS',
    scope: 'Mise en ligne sécurisée HTTPS, sauvegardes et raccordement domaine',
    pricingStatus: 'Inclus sur devis officiel administrateur · suivi d’échéances dans votre Espace Client',
    details:
      'Suivi complet des échéances, domaines et sauvegardes JSON directement depuis votre Espace Client isolé.',
  },
];

export interface DomainSyntaxEvaluation {
  valid: boolean;
  normalized: string;
  label: string;
  extension: string;
  errorMessage?: string;
}

export function evaluateDomainInput(rawInput: string, fallbackExtension = '.com'): DomainSyntaxEvaluation {
  const cleaned = rawInput
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split('/')[0]
    .split('?')[0]
    .trim();

  if (!cleaned) {
    return {
      valid: false,
      normalized: '',
      label: '',
      extension: fallbackExtension,
      errorMessage: 'Veuillez saisir un nom de domaine (exemple : monentreprise ou monentreprise.com).',
    };
  }

  if (/\s/.test(cleaned)) {
    return {
      valid: false,
      normalized: cleaned,
      label: '',
      extension: fallbackExtension,
      errorMessage: 'Un nom de domaine ne peut pas contenir d’espaces.',
    };
  }

  const withExtension = cleaned.includes('.') ? cleaned : `${cleaned}${fallbackExtension}`;
  const parts = withExtension.split('.');

  if (parts.length < 2) {
    return {
      valid: false,
      normalized: withExtension,
      label: cleaned,
      extension: fallbackExtension,
      errorMessage: 'Ajoutez une extension valide comme .com, .org, .net ou .cd.',
    };
  }

  const extension = `.${parts.slice(1).join('.')}`;
  const label = parts[0];

  const validLabelRegex = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
  const validTldRegex = /^(\.[a-z]{2,12}){1,2}$/;

  if (!validLabelRegex.test(label)) {
    return {
      valid: false,
      normalized: withExtension,
      label,
      extension,
      errorMessage:
        'Utilisez uniquement des lettres sans accents, des chiffres et des tirets (sans tiret au début ni à la fin).',
    };
  }

  if (!validTldRegex.test(extension)) {
    return {
      valid: false,
      normalized: withExtension,
      label,
      extension,
      errorMessage: 'L’extension saisie n’est pas reconnue (exemples : .com, .org, .net, .cd).',
    };
  }

  return {
    valid: true,
    normalized: withExtension,
    label,
    extension,
  };
}
