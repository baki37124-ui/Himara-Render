import type { LegalPageContent } from '../types/himara';

export const HIMARA_OFFICIAL_EMBLEM_PATH = '/assets/aistudio/1795844495881_241050f6.jpg';

export const OFFICIAL_LEGAL_CHECKBOX_LABEL =
  "J'ai lu et accepté le règlement intérieur et contrat de l'infrastructure Himara Render";

export const LEGAL_CHARTER_VERSION = 'v5.0 · 15 décembre 2026';

export const HIMARA_GROUP_ENTITY_NOTICE =
  "Himara Render (« l'Okapi du monde ») est l’infrastructure numérique et marchande officielle unifiée de Himara Group, fondée et dirigée par Fabrice Mwepu. Elle intègre et gouverne directement quatre branches officielles : Himara App's, Himara Kiosque, Himara Événement et Himara Emplois.";

export type CanonicalBranchKey = 'render' | 'app' | 'kiosque' | 'evenement' | 'emplois';

export interface BranchRegulationSpec {
  branchId: CanonicalBranchKey;
  branchName: string;
  route: 'render-home' | 'render-apps' | 'kiosque-branch' | 'event-branch' | 'jobs';
  hashPath: string;
  contractSlug: string;
  badgeTitle: string;
  tagline: string;
  regulationSummary: string;
  receiptHeader: string;
  receiptGuarantee: string;
  receiptFooterClause: string;
}

export const BRANCH_REGULATION_SPECS: Record<CanonicalBranchKey, BranchRegulationSpec> = {
  render: {
    branchId: 'render',
    branchName: 'Himara Render',
    route: 'render-home',
    hashPath: '#render',
    contractSlug: 'reglement-interieur',
    badgeTitle: 'INFRASTRUCTURE CENTRALE · HIMARA RENDER',
    tagline: 'Domaines, E-mails pro, Sites web, Hébergement isolé SSL, VVIP Promax & Gouvernance unifiée.',
    regulationSummary:
      "Le Règlement intérieur général de Himara Render régit l’ensemble des domaines, sites, espaces clients, paiements et quatre branches rattachées, sans aucune exception, sous contrôle cryptographique SHA-256 et validation par case à cocher.",
    receiptHeader: 'REÇU OFFICIEL INFRASTRUCTURE · HIMARA RENDER',
    receiptGuarantee:
      'Garantie Infrastructure Himara Render : livraison traçable, sceau QR vérifiable 24h/24 et conformité OHADA / RDC.',
    receiptFooterClause:
      'Document émis sous le Règlement intérieur général de l’infrastructure Himara Render (Himara Group · Fabrice Mwepu).',
  },
  app: {
    branchId: 'app',
    branchName: "Himara App's",
    route: 'render-apps',
    hashPath: '#apps',
    contractSlug: 'contrat-partenariat-app',
    badgeTitle: "BRANCHE OFFICIELLE HIMARA RENDER · HIMARA APP'S",
    tagline: 'Applications Android (APK/AAB), Web/PWA, Windows, macOS, Linux & liens officiels App Store.',
    regulationSummary:
      "Chaque logiciel déposé sur Himara App's dépend directement de Himara Render : empreinte cryptographique SHA-256 vérifiée, zéro malware, lien App Store obligatoire pour iOS et formule transparente 15 % Standard / 25 % VIP.",
    receiptHeader: "REÇU & LICENCE SHA-256 · HIMARA APP'S (HIMARA RENDER)",
    receiptGuarantee:
      'Garantie Logicielle : licence d’utilisation personnelle certifiée, contrôle SHA-256 authentique et mise à jour sécurisée.',
    receiptFooterClause:
      "Soumis au Règlement général Himara Render et au Contrat de partenariat Himara App's (empreinte SHA-256 & règle Apple iOS).",
  },
  kiosque: {
    branchId: 'kiosque',
    branchName: 'Himara Kiosque',
    route: 'kiosque-branch',
    hashPath: '#kiosque',
    contractSlug: 'contrat-partenariat-kiosque',
    badgeTitle: 'BRANCHE OFFICIELLE HIMARA RENDER · HIMARA KIOSQUE',
    tagline: 'Livres numériques & imprimés, mémoires, musiques, films, œuvres d’art et éditions certifiées.',
    regulationSummary:
      "Chaque œuvre publiée sur Himara Kiosque dépend directement de Himara Render : attribution gratuite (0 $) d’un identifiant ISBN-13 et du certificat anti-plagiat HIM-DROITS, respect de la Convention de Berne et rémunération créateur 85 % ou 75 %.",
    receiptHeader: 'REÇU ÉDITORIAL & CERTIFICAT HIM-DROITS · HIMARA KIOSQUE (HIMARA RENDER)',
    receiptGuarantee:
      'Garantie Éditoriale : accès immédiat au fichier certifié ISBN-13 / HIM-DROITS, remplacement gratuit si fichier endommagé.',
    receiptFooterClause:
      'Soumis au Règlement général Himara Render et au Contrat de partenariat Himara Kiosque (ISBN-13 gratuit & protection HIM-DROITS).',
  },
  evenement: {
    branchId: 'evenement',
    branchName: 'Himara Événement',
    route: 'event-branch',
    hashPath: '#evenement',
    contractSlug: 'contrat-partenariat-evenement',
    badgeTitle: 'BRANCHE OFFICIELLE HIMARA RENDER · HIMARA ÉVÉNEMENT',
    tagline: 'Conférences, concerts, salons, formations, galas & billetterie officielle QR Code (HIM-EVT).',
    regulationSummary:
      "Chaque billetterie sur Himara Événement dépend directement de Himara Render : code officiel HIM-EVT attribué gratuitement (0 $), commission plateforme 7 % (93 % nets organisateur), contrôle QR anti-falsification à l’entrée et protection remboursement en cas d’annulation.",
    receiptHeader: 'BILLET OFFICIEL QR & CODE HIM-EVT · HIMARA ÉVÉNEMENT (HIMARA RENDER)',
    receiptGuarantee:
      'Garantie Billetterie : titre d’accès nominatif infalsifiable vérifiable par scan QR Code au contrôle d’entrée.',
    receiptFooterClause:
      'Soumis au Règlement général Himara Render et au Contrat de partenariat Himara Événement (commission 7 %, contrôle HIM-EVT & protection participants).',
  },
  emplois: {
    branchId: 'emplois',
    branchName: 'Himara Emplois',
    route: 'jobs',
    hashPath: '#emplois',
    contractSlug: 'contrat-partenariat-emplois',
    badgeTitle: 'BRANCHE OFFICIELLE HIMARA RENDER · HIMARA EMPLOIS',
    tagline: 'Recrutement éthique, offres d’emploi vérifiées, candidatures PDF & ZÉRO frais exigés (0 $).',
    regulationSummary:
      "Himara Emplois dépend directement de Himara Render : gratuité absolue (0 $) pour les candidats, interdiction stricte de tout frais de dossier ou d’inscription, protection confidentielle des CV/diplômes et conformité au Code du Travail (RDC / OIT).",
    receiptHeader: 'ACCUSÉ OFFICIEL RECRUTEMENT (0 $) · HIMARA EMPLOIS (HIMARA RENDER)',
    receiptGuarantee:
      'Garantie Travail Éthique : 0 $ de frais demandés au candidat · sanction automatique contre toute offre frauduleuse.',
    receiptFooterClause:
      'Soumis au Règlement général Himara Render et au Contrat de partenariat Himara Emplois (Code du Travail RDC / OIT & gratuité 0 $).',
  },
};

export function getBranchRegulationSpec(branch?: string): BranchRegulationSpec {
  const b = String(branch || '').toLowerCase().trim();
  if (b === 'app' || b.includes('app')) return BRANCH_REGULATION_SPECS.app;
  if (b === 'kiosque' || b.includes('kiosque')) return BRANCH_REGULATION_SPECS.kiosque;
  if (b === 'evenement' || b.includes('evenement') || b.includes('événement') || b === 'event') {
    return BRANCH_REGULATION_SPECS.evenement;
  }
  if (b === 'emplois' || b === 'jobs' || b.includes('emploi')) {
    return BRANCH_REGULATION_SPECS.emplois;
  }
  return BRANCH_REGULATION_SPECS.render;
}

export const CHARTER_LEGAL_PAGES: LegalPageContent[] = [
  {
    slug: 'reglement-interieur',
    title: 'Règlement intérieur général (Infrastructure Himara Render)',
    version: LEGAL_CHARTER_VERSION,
    updatedAt: '15/12/2026',
    requireAcceptanceBeforeContract: true,
    sections: [
      {
        heading: 'Préambule — Présentation de l’infrastructure Himara Render & Himara Group',
        body: "Himara Render (« L’Okapi du Monde ») est l’infrastructure officielle unifiée de Himara Group, créée et dirigée par Fabrice Mwepu. Elle rassemble les services cloud (Domaines, E-mails pro, Sites web, Hébergement SSL) et gouverne directement quatre branches opérationnelles au service du public congolais et international : (1) Himara App's, dédiée aux applications mobiles, bureautiques et web ; (2) Himara Kiosque, dédiée aux livres numériques et imprimés, mémoires, musiques, films, œuvres d’art et articles éditoriaux ; (3) Himara Événement, dédiée à l’organisation, la promotion et la billetterie sécurisée par Code QR ; et (4) Himara Emplois, dédiée à la publication d’offres d’emploi et aux candidatures sans frais.",
      },
      {
        heading: 'Article 1 — Caractère universel et dépendance directe des quatre branches',
        body: "Les branches Himara App's, Himara Kiosque, Himara Événement et Himara Emplois dépendent directement de l’infrastructure Himara Render. Le présent Règlement intérieur général s’applique pleinement et sans aucune exception à toute personne physique ou morale qui visite, consulte, achète, vend, publie, recrute, postule ou collabore sur Himara Render et ses quatre branches.",
      },
      {
        heading: 'Article 2 — Valeur de signature électronique par case à cocher',
        body: "Conformément à la législation congolaise sur le commerce électronique (Loi n° 20/017 relative aux télécommunications et aux technologies de l’information et de la communication), aux Actes Uniformes de l’OHADA et à la Loi type de la CNUDCI sur les signatures électroniques, la signature manuscrite est remplacée par la case à cocher placée à côté de la mention : « J'ai lu et accepté le règlement intérieur et contrat de l'infrastructure Himara Render ». Cocher cette case vaut consentement libre, éclairé, signature juridique pleine et engagement contractuel opposable.",
      },
      {
        heading: 'Article 3 — Conformité aux lois nationales (RDC / OHADA) et internationales',
        body: "Toute activité exercée sur Himara Render et ses branches doit respecter scrupuleusement les lois de la République démocratique du Congo, le droit commercial général de l’OHADA, ainsi que les conventions internationales applicables : protection du consommateur, loyauté des transactions, propriété intellectuelle (Convention de Berne et traités de l’OMPI), protection des données personnelles, lutte contre le blanchiment de capitaux, droit du travail (Code du Travail congolais et conventions de l’OIT) et protection absolue des mineurs.",
      },
      {
        heading: 'Article 4 — Interdictions formelles et tolérance zéro',
        body: "Sont strictement interdits sur Himara Render et l’ensemble des quatre branches : (a) la publication d’œuvres piratées, plagiées ou contrefaites ; (b) la mise en ligne de logiciels malveillants, virus, logiciels espions ou fichiers non conformes à leur empreinte SHA-256 ; (c) les fausses offres d’emploi ou toute exigence illégale de frais d’inscription, de dossier ou de recrutement auprès des candidats ; (d) les escroqueries, faux justificatifs de paiement, usurpations d’identité ou collectes de codes secrets (PIN, OTP, mots de passe) ; (e) tout contenu haineux, diffamatoire, violent, pornographique ou illicite.",
      },
      {
        heading: 'Article 5 — Transparence financière, reçus PDF et Code QR officiel',
        body: "Avant toute confirmation de paiement sur Himara Render, le nom exact du bénéficiaire officiel (HIMARA GROUP · Fabrice MWEPU ou Portail Marchand agréé) est affiché clairement. Aucun collaborateur ni aucune intelligence artificielle de Himara Group n’est autorisé à demander votre code PIN Mobile Money, OTP bancaire ou mot de passe. Chaque opération génère un reçu ou accusé officiel traçable, téléchargeable en PDF et muni d’un Code QR infalsifiable propre à sa branche (Himara Render, Himara App's, Himara Kiosque, Himara Événement ou Himara Emplois).",
      },
      {
        heading: 'Article 6 — Surveillance et sanction automatique par nos intelligences artificielles',
        body: "L’ensemble des intelligences artificielles officielles de Himara Render (King, Wonder, Boss, Mr Kwiti Messagerie, Mr Kwiti Assistance, Mr Kwiti Innovation) veille à l’application stricte du présent Règlement intérieur général et de tous les contrats de branche. Toute tentative de contournement, de fraude, d’escroquerie ou de violation des lois entraîne immédiatement le blocage de l’action ou du contenu, la notification de l’article violé, l’enregistrement horodaté au registre d’audit SHA-256 et la sanction soumise au contrôle souverain de l’Administrateur.",
      },
      {
        heading: 'Article 7 — Autorité de modération, droit applicable et règlement des litiges',
        body: "L’Administrateur fondateur de Himara Group dispose d’un pouvoir permanent de contrôle manuel, de réglage de l’infrastructure, de suspension et de retrait de tout contenu ou compte non conforme. En cas de différend, les parties privilégient une résolution amiable via le Centre d’aide ou par écrit à himaragroup01@gmail.com. À défaut d’accord amiable sous trente (30) jours, le litige relève du droit congolais, des Actes Uniformes OHADA et des juridictions compétentes de Kinshasa (RD Congo).",
      },
    ],
  },
  {
    slug: 'contrat-achat-vente',
    title: "Contrat général d'Achat, de Services & de Vente (Himara Render)",
    version: LEGAL_CHARTER_VERSION,
    updatedAt: '15/12/2026',
    requireAcceptanceBeforeContract: true,
    sections: [
      {
        heading: 'Article 1 — Objet et entité contractante',
        body: "Le présent Contrat régit toute opération d’achat de services numériques, de licences applicatives, d’ouvrages éditoriaux ou de billets événementiels réalisée sur l’infrastructure Himara Render (et ses branches App's, Kiosque, Événement), entre un Acheteur et un Créateur / Partenaire.",
      },
      {
        heading: 'Article 2 — Formation du contrat et consentement par case à cocher',
        body: "Avant toute validation de commande ou de paiement, l’Acheteur doit impérativement cocher la case : « J'ai lu et accepté le règlement intérieur et contrat de l'infrastructure Himara Render ». Cette validation vaut signature électronique irrévocable.",
      },
      {
        heading: 'Article 3 — Obligations du Vendeur lors de la mise en ligne',
        body: "Le Vendeur ou Partenaire garantit qu’il détient tous les droits de propriété ou de commercialisation sur les biens numériques, logiciels, œuvres ou billets proposés, et s’engage à afficher des prix sincères et une description fidèle.",
      },
      {
        heading: 'Article 4 — Paiement, reçu officiel PDF + QR et livraison',
        body: "Le paiement s’effectue exclusivement par les canaux officiels connectés au serveur (M-Pesa, IllicoCash, Airtel Money, Orange Money, Afrimoney, Visa, Mastercard ou PayPal). Dès la validation gratuite ou la confirmation du règlement, l’Acheteur obtient son Reçu officiel téléchargeable en format PDF avec Code QR vérifiable.",
      },
      {
        heading: 'Article 5 — Protection du consommateur, garantie de conformité et remboursement',
        body: "Tout fichier endommagé, lien rompu, billet annulé ou article matériellement non conforme ouvre droit à un remplacement sans frais ou à un remboursement intégral dans un délai maximal de sept (7) jours ouvrés suivant la réclamation auprès du support officiel (himaragroup01@gmail.com).",
      },
      {
        heading: 'Article 6 — Répartition des ventes, commissions et reversements',
        body: "Sur chaque vente valablement encaissée, la part nette revenant au Créateur / Partenaire est de 85 % en formule Standard (15 % de frais d’infrastructure) ou de 75 % en formule Accompagnement VIP (25 % incluant mise en avant prioritaire Mweputite VVIP Promax). Retraits dès 20 $ sous 24h ouvrées vers Mobile Money (+243…).",
      },
      {
        heading: 'Article 7 — Sanctions automatiques en cas de fraude',
        body: "Toute transmission de fausse référence de transfert, contrefaçon ou non-livraison délibérée est automatiquement bloquée par le serveur Himara Render et ses IA de contrôle.",
      },
    ],
  },
  {
    slug: 'contrat-partenariat-app',
    title: "Contrat de partenariat — Branche Himara App's (sous Himara Render)",
    version: LEGAL_CHARTER_VERSION,
    updatedAt: '15/12/2026',
    requireAcceptanceBeforeContract: true,
    sections: [
      {
        heading: 'Article 1 — Rattachement direct à Himara Render et objet',
        body: "La branche Himara App's dépend directement de l’infrastructure Himara Render (Himara Group). Le présent Contrat fixe les règles de publication, vérification cryptographique, distribution et rémunération des applications Android (APK/AAB), Windows, macOS, Linux et Web/PWA.",
      },
      {
        heading: 'Article 2 — Sécurité logicielle, empreinte SHA-256 et règle Apple iOS',
        body: "Le Partenaire s’engage à ne déposer que des logiciels sains, exempts de virus ou logiciels espions. Chaque binaire déposé est accompagné de son empreinte SHA-256 vérifiée. Pour iPhone et iPad (iOS), aucun fichier IPA n’est hébergé : seul le lien officiel App Store et le Bundle ID vérifiable sont autorisés.",
      },
      {
        heading: 'Article 3 — Propriété intellectuelle et licence utilisateur',
        body: "Le Partenaire demeure seul propriétaire du code source et de la marque. Il accorde à Himara Render un mandat non exclusif de distribution via Himara App's et à chaque acheteur une licence personnelle d’utilisation accompagnée d’un reçu PDF + QR.",
      },
      {
        heading: 'Article 4 — Conditions financières et Accusé de réception PDF + QR',
        body: "L’hébergement de la fiche et le contrôle SHA-256 initial sont gratuits (0 $). Le Partenaire choisit la commission 15 % (85 % nets) ou 25 % (75 % nets + visibilité VIP). Chaque soumission génère immédiatement un Accusé de réception officiel PDF + Code QR.",
      },
      {
        heading: 'Article 5 — Modération, conformité IA et sanctions automatiques',
        body: "L’assistant Boss et les serveurs Himara Render contrôlent les permissions déclarées et l’intégrité SHA-256. Toute altération malveillante entraîne le retrait immédiat du logiciel et la sanction automatique du compte.",
      },
    ],
  },
  {
    slug: 'contrat-partenariat-kiosque',
    title: 'Contrat de partenariat — Branche Himara Kiosque (sous Himara Render)',
    version: LEGAL_CHARTER_VERSION,
    updatedAt: '15/12/2026',
    requireAcceptanceBeforeContract: true,
    sections: [
      {
        heading: 'Article 1 — Rattachement direct à Himara Render et objet éditorial',
        body: "La branche Himara Kiosque dépend directement de l’infrastructure Himara Render (Himara Group). Elle permet aux auteurs, chercheurs, éditeurs, artistes et libraires de diffuser et vendre livres numériques (PDF/EPUB), ouvrages imprimés, mémoires, thèses, musiques, films et œuvres d’art.",
      },
      {
        heading: 'Article 2 — Originalité, anti-plagiat et attribution gratuite ISBN-13 / HIM-DROITS',
        body: "Le Partenaire certifie sur l’honneur être l’auteur légitime ou titulaire des droits de l’œuvre (Ordonnance-loi n° 86-033 et Convention de Berne). Himara Render attribue gratuitement (0 $) un identifiant ISBN-13 et un certificat anti-plagiat HIM-DROITS. Tout plagiat est sanctionné automatiquement et retiré sans préavis.",
      },
      {
        heading: 'Article 3 — Droits patrimoniaux, visibilité et vitrines partenaires',
        body: "Le Partenaire conserve l’intégralité de ses droits d’auteur et peut ouvrir gratuitement sa vitrine partenaire sur Himara Render (lien #boutique/<slug>). Il perçoit 85 % du prix net (commission 15 %) ou 75 % (commission 25 % avec promotion VIP et rotation Mweputite VVIP Promax).",
      },
      {
        heading: 'Article 4 — Accusé de réception PDF + QR et signature par case à cocher',
        body: "Le consentement au présent Contrat et au Règlement intérieur général Himara Render est matérialisé par la case à cocher obligatoire. Chaque dépôt d’œuvre génère un Accusé de réception PDF muni d’un Code QR officiel Himara Kiosque.",
      },
    ],
  },
  {
    slug: 'contrat-partenariat-emplois',
    title: 'Contrat de partenariat — Branche Himara Emplois (sous Himara Render)',
    version: LEGAL_CHARTER_VERSION,
    updatedAt: '15/12/2026',
    requireAcceptanceBeforeContract: true,
    sections: [
      {
        heading: 'Article 1 — Rattachement direct à Himara Render et objet recrutement',
        body: "La branche Himara Emplois dépend directement de l’infrastructure Himara Render (Himara Group). Elle encadre toute publication d’offre d’emploi, de stage ou de mission et tout dépôt de candidature sur la plateforme.",
      },
      {
        heading: 'Article 2 — Conformité au Code du Travail et gratuité absolue (0 $) pour les candidats',
        body: "Conformément au Code du Travail de la RD Congo et aux conventions fondamentales de l’OIT, toute offre publiée doit être réelle, licite et non discriminatoire. Il est strictement interdit d’exiger aux candidats le moindre paiement, frais de dossier, frais de formation préalable ou dépôt d’argent. Toute infraction entraîne une sanction automatique immédiate.",
      },
      {
        heading: 'Article 3 — Protection des données personnelles des candidats',
        body: "Les CV, diplômes, lettres de motivation et vidéos reçus via Himara Emplois sont strictement confidentiels. Le Recruteur s’engage à ne les utiliser que pour l’évaluation du poste publié.",
      },
      {
        heading: 'Article 4 — Accusé de réception officiel PDF + QR et signature électronique',
        body: "Avant toute publication d’offre ou dépôt de candidature, la case à cocher vaut signature électronique obligatoire. L’employeur (réf. ACC-EMP) comme le candidat (réf. CAND) reçoivent immédiatement un Accusé de réception officiel vérifiable par Code QR et téléchargeable en PDF.",
      },
    ],
  },
  {
    slug: 'contrat-partenariat-evenement',
    title: 'Contrat de partenariat — Branche Himara Événement (sous Himara Render)',
    version: LEGAL_CHARTER_VERSION,
    updatedAt: '15/12/2026',
    requireAcceptanceBeforeContract: true,
    sections: [
      {
        heading: 'Article 1 — Rattachement direct à Himara Render et objet événementiel',
        body: "La branche Himara Événement dépend directement de l’infrastructure Himara Render (Himara Group). Elle permet aux promoteurs culturels, conférenciers, formateurs, entreprises et institutions de publier des événements et d’émettre des billets officiels QR Code (référence HIM-EVT).",
      },
      {
        heading: 'Article 2 — Sécurité publique, autorisations légales et sincérité de la billetterie',
        body: "Le Partenaire Organisateur assume l’entière responsabilité des autorisations administratives, sécuritaires et sanitaires du lieu d’accueil. Il garantit la véracité des dates, horaires, intervenants, capacités d’accueil et tarifs (Gratuit, Standard, VIP, VVIP).",
      },
      {
        heading: 'Article 3 — Report, annulation et remboursement des participants',
        body: "En cas de report ou d’annulation d’un événement, le Partenaire s’engage à en informer sans délai Himara Render et les détenteurs de billets, et à assurer le remboursement intégral des acheteurs de bonne foi.",
      },
      {
        heading: 'Article 4 — Reversements (commission 7 %), billets QR et Accusé de réception PDF',
        body: "Les recettes nettes de billetterie (93 % nets reversés à l’organisateur après déduction de la commission plateforme de 7 % du contrat Événement, ou option VIP si sélectionnée) sont créditées dans l’espace « Mes revenus » puis versées sur le compte de réception vérifié. Chaque billet et chaque publication produit un document officiel vérifiable par Code QR. (Modèle contractuel et comptable à faire relire par un avocat ou expert-comptable avant déploiement commercial à grande échelle.)",
      },
    ],
  },
  {
    slug: 'mentions-legales',
    title: 'Mentions légales — Himara Render & Himara Group',
    version: LEGAL_CHARTER_VERSION,
    updatedAt: '15/12/2026',
    requireAcceptanceBeforeContract: false,
    sections: [
      {
        heading: 'Identité de l’infrastructure et du Groupe',
        body: "Himara Render (« l'Okapi du monde ») est l’infrastructure officielle de Himara Group, fondée et dirigée par Fabrice Mwepu en République démocratique du Congo avec rayonnement international. Elle intègre directement quatre branches : Himara App's, Himara Kiosque, Himara Événement et Himara Emplois. (Mentions types à valider par un conseil juridique.)",
      },
      {
        heading: 'Coordonnées officielles et support',
        body: "Portail principal : adresse active de Himara Render · Courriel administratif : himaragroup01@gmail.com · Support & Mobile Money officiel : affichés dynamiquement depuis la configuration sécurisée du serveur.",
      },
    ],
  },
  {
    slug: 'conditions-utilisation',
    title: "Conditions d'utilisation (Himara Render & Branches)",
    version: LEGAL_CHARTER_VERSION,
    updatedAt: '15/12/2026',
    requireAcceptanceBeforeContract: true,
    sections: [
      {
        heading: 'Portée de l’infrastructure et des quatre branches',
        body: "L’accès et l’usage de Himara Render et de ses branches directes (Himara App's, Himara Kiosque, Himara Événement et Himara Emplois) impliquent le respect permanent du Règlement intérieur général et des lois applicables.",
      },
      {
        heading: 'Accès aux téléchargements, licences et billets',
        body: "Toute commande validée débloque l’accès personnel aux produits, licences, reçus PDF + QR et billets QR Code. Toute cession illicite, revente non autorisée ou falsification de document est sanctionnée automatiquement.",
      },
    ],
  },
  {
    slug: 'confidentialite',
    title: 'Politique de confidentialité et protection des données',
    version: LEGAL_CHARTER_VERSION,
    updatedAt: '15/12/2026',
    requireAcceptanceBeforeContract: false,
    sections: [
      {
        heading: '1. Collecte loyale et données traitées (Web & APK Android)',
        body: "Himara Render ne collecte que les informations nécessaires au fonctionnement du service et de ses branches App's, Kiosque, Événement et Emplois : identité et coordonnées fournies lors de l’inscription ou d’une commande, historique des achats, reçus PDF/QR et billets, candidatures Himara Emplois, ainsi que les demandes transmises à Mr Kwiti.",
      },
      {
        heading: '2. Permissions Android et sécurité des échanges HTTPS',
        body: "L’application Android utilise uniquement les autorisations réseau (INTERNET et ACCESS_NETWORK_STATE) afin de communiquer en HTTPS chiffré (TLS) avec le serveur de production. Aucune clé API secrète, aucun suivi publicitaire tiers et aucune collecte cachée en arrière-plan ne sont présents dans l’APK.",
      },
      {
        heading: '3. Conservation, sous-traitants techniques et droits d’effacement',
        body: "Les données sont hébergées sur l’infrastructure serveur et base PostgreSQL / Firestore dédiée de Himara Group. Tout utilisateur peut demander l’accès, la rectification ou la suppression définitive de son compte via himaragroup01@gmail.com.",
      },
    ],
  },
  {
    slug: 'remboursement',
    title: 'Politique de remboursement',
    version: LEGAL_CHARTER_VERSION,
    updatedAt: '15/12/2026',
    requireAcceptanceBeforeContract: false,
    sections: [
      {
        heading: 'Garantie acheteur et délai de traitement',
        body: "Tout article défectueux, fichier inaccessible, double débit ou événement annulé donne droit à un remplacement immédiat ou un remboursement intégral via le moyen de paiement utilisé, sur simple signalement accompagné du Reçu officiel PDF + Code QR.",
      },
    ],
  },
  {
    slug: 'droits-auteur',
    title: "Droits d'auteur & Certificats HIM-DROITS",
    version: LEGAL_CHARTER_VERSION,
    updatedAt: '15/12/2026',
    requireAcceptanceBeforeContract: true,
    sections: [
      {
        heading: 'Protection internationale et anti-plagiat',
        body: "Toutes les créations publiées sur Himara Render (Himara Kiosque & Himara App's) sont protégées par les lois nationales et la Convention de Berne. Chaque ouvrage ou article Kiosque reçoit gratuitement un ISBN-13 Himara et une référence HIM-DROITS.",
      },
    ],
  },
  {
    slug: 'securite-applications',
    title: 'Sécurité des applications & SHA-256',
    version: LEGAL_CHARTER_VERSION,
    updatedAt: '15/12/2026',
    requireAcceptanceBeforeContract: true,
    sections: [
      {
        heading: 'Contrôle cryptographique et règle Apple iOS',
        body: "Tout binaire Android (APK/AAB) ou ordinateur (EXE/MSI/DMG/DEB) publié sur Himara App's fait l’objet d’une empreinte SHA-256 vérifiée. Pour iPhone et iPad, seul le lien officiel App Store est autorisé.",
      },
    ],
  },
  {
    slug: 'commissions-retraits',
    title: 'Commissions et retraits partenaires',
    version: LEGAL_CHARTER_VERSION,
    updatedAt: '15/12/2026',
    requireAcceptanceBeforeContract: true,
    sections: [
      {
        heading: 'Formules 15 % Standard et 25 % VIP',
        body: "Les partenaires choisissent librement entre 15 % (85 % nets reversés) et 25 % (75 % nets reversés avec promotion VIP). Les retraits sont disponibles dès 20 $ sous 24h ouvrées vers Mobile Money (+243…).",
      },
    ],
  },
  {
    slug: 'cookies',
    title: 'Politique relative aux cookies et stockage local',
    version: LEGAL_CHARTER_VERSION,
    updatedAt: '15/12/2026',
    requireAcceptanceBeforeContract: false,
    sections: [
      {
        heading: 'Usage technique exclusif',
        body: "Le stockage local du navigateur sert uniquement à conserver votre panier, vos brouillons, vos reçus et vos préférences de langue ou de devise sans pistage publicitaire tiers.",
      },
    ],
  },
];
