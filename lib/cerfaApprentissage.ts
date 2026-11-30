// lib/cerfaApprentissage.ts
// Pré-remplissage du Cerfa FA13 n° 10103*14 (contrat d'apprentissage) — CFA PAM OI Formation
//
// Modèle : public/modeles/cerfa_10103_14.pdf (formulaire officiel remplissable).
// Les noms de champs du PDF sont génériques (« Zone de texte 8_15 »…) : la table
// CHAMPS ci-dessous les associe à leur rubrique (relevé par position, nov. 2026).
// Codes : notice n° 51649#09.
// Le PDF reste MODIFIABLE (pas d'aplatissement) : l'entreprise peut corriger avant signature.

import { PDFDocument, PDFName, PDFBool, StandardFonts } from 'pdf-lib';
import { isoDepuisFR } from './dates';
import { getCfaIdentite, estEntrepriseDuCfa } from './cfaConfig';
import { referentielParSigle, REFERENTIELS_TP } from './referentielsTP';
import { calculerRemuneration, type ResultatRemuneration, type PeriodeRemuneration } from './remunerationApprenti';

export const CHEMIN_MODELE_CERFA = '/modeles/cerfa_10103_14.pdf';

// CFA responsable = siège social ; lieu principal de formation = site de Saint-Leu (aussi lieu d'examen).
// La configuration du CFA (cfaConfig) fournit dénomination, UAI et SIRET du siège.
export const SIEGE_CFA = { numero: '38 B', voie: 'rue des Canneliers', complement: '', codePostal: '97436', commune: 'Saint-Leu' };
export const LIEU_FORMATION = {
  denomination: 'PAM OI Formation', siret: '88127939200024',
  numero: '1', voie: 'chemin Dubuisson', complement: '', codePostal: '97436', commune: 'Saint-Leu',
};

// ============================================================================
// TABLE DES CHAMPS (rubrique → nom du champ PDF)
// ============================================================================
type Date3 = [string, string, string]; // jour, mois, année
const T = (n: string) => `Zone de texte ${n}`;
const C = (n: string) => `Case #C3#A0 cocher ${n}`;
const D3 = (a: string, b: string, c: string): Date3 => [T(a), T(b), T(c)];

const CHAMPS = {
  // --- Employeur ---
  modeContractuel: T('8_54'),
  empNom: T('8'), empSiret: T('8_2'), empType: T('8_3'), empSpecifique: T('8_4'),
  empNumero: T('8_14'), empVoie: T('8_13'), empComplement: T('8_8'), empCp: T('8_9'), empCommune: T('8_10'),
  empTelephone: T('8_11'), empCourriel: T('8_12'), empApe: T('8_7'), empEffectif: T('8_5'), empIdcc: T('8_6'),
  // --- Apprenti ---
  appNomNaissance: T('8_15'), appNomUsage: T('8_16'), appPrenom: T('8_17'), appNir: T('8_18'),
  appNaissance: D3('21_7', '21_8', '21_9'), appDepNaissance: T('8_26'), appCommuneNaissance: T('8_27'),
  appNationalite: T('8_33'), appRegimeSocial: T('8_34'),
  appNumero: T('8_19'), appVoie: T('8_20'), appComplement: T('8_21'), appCp: T('8_22'), appCommune: T('8_23'),
  appTelephone: T('8_24'), appCourriel: T('8_25'),
  situationAvant: T('8_28'), dernierDiplomePrepare: T('8_29'), derniereClasse: T('8_30'),
  intituleDernierDiplome: T('8_31'), diplomePlusEleve: T('8_32'),
  // --- Représentant légal ---
  repNom: T('8_35'), repNumero: T('8_37'), repVoie: T('8_36'), repComplement: T('8_38'),
  repCp: T('8_39'), repCommune: T('8_40'), repCourriel: T('8_41'),
  // --- Maîtres d'apprentissage ---
  ma1Nom: T('8_42'), ma1Prenom: T('8_43'), ma1Naissance: D3('21_4', '21_5', '21_6'), ma1Courriel: T('8_44'),
  ma1Emploi: T('8_45'), ma1Diplome: T('8_50'), ma1Niveau: T('8_52'),
  ma2Nom: T('8_46'), ma2Prenom: T('8_47'), ma2Naissance: D3('21', '21_2', '21_3'), ma2Courriel: T('8_48'),
  ma2Emploi: T('8_49'), ma2Diplome: T('8_51'), ma2Niveau: T('8_53'),
  // --- Contrat ---
  typeContrat: T('8_71'), typeDerogation: T('8_70'), numeroContratPrecedent: T('8_55'),
  dateConclusion: D3('21_16', '21_17', '21_18'), dateDebutExecution: D3('21_19', '21_20', '21_21'),
  dateDebutPratique: D3('21_22', '21_23', '21_24'), dateEffetAvenant: D3('21_13', '21_14', '21_15'),
  dateFinContrat: D3('21_10', '21_11', '21_12'), heuresHebdo: T('8_68'), minutesHebdo: T('8_69'),
  salaireEuros: T('8_72'), salaireCentimes: T('21_73'), caisseRetraite: T('21_74'),
  nourritureEuros: T('21_75'), nourritureCentimes: T('21_76'),
  logementEuros: T('21_77'), logementCentimes: T('21_78'), avantageAutre: T('21_79'),
  // --- Formation ---
  diplomeVise: T('8_77'), intitulePrecis: T('8_100'), codeDiplome: T('8_75'), codeRncp: T('8_76'),
  cfaDenomination: T('8_99'), cfaUai: T('8_73'), cfaSiret: T('8_74'),
  cfaNumero: T('8_79'), cfaVoie: T('8_80'), cfaComplement: T('8_81'), cfaCp: T('8_82'), cfaCommune: T('8_78'),
  debutFormationCfa: D3('21_25', '21_26', '21_27'), finEpreuves: D3('21_28', '21_29', '21_30'),
  dureeFormation: T('21_80'), dontDistance: T('8_102'),
  lieuDenomination: T('8_101'), lieuUai: T('8_84'), lieuSiret: T('8_83'),
  lieuNumero: T('8_86'), lieuVoie: T('8_87'), lieuComplement: T('8_88'), lieuCp: T('8_89'), lieuCommune: T('8_85'),
  faitA: T('8_90'),
} as const;

const CASES = {
  employeurPrive: C('1'), employeurPublic: C('2'), publicChomage: C('2_2'),
  sexeM: C('3'), sexeF: C('4'),
  sportifOui: C('5'), sportifNon: C('5_2'),
  rqthOui: C('5_3'), rqthNon: C('5_4'),
  equivJeunesOui: C('5_5'), equivJeunesNon: C('5_6'),
  extensionBoeOui: C('5_7'), extensionBoeNon: C('5_8'),
  projetCreationOui: C('5_9'), projetCreationNon: C('5_10'),
  attestationMaitre: C('6'),
  machinesOui: C('5_13'), machinesNon: C('5_14'),
  cfaEntrepriseOui: C('5_11'), cfaEntrepriseNon: C('5_12'),
  cfaLieuPrincipal: C('7'),
  attestationPieces: C('8'),
} as const;

/** Lignes « Rémunération » : 4 années × 2 périodes (du, au, %, SMIC/SMC). */
const LIGNES_REMU: { du: Date3; au: Date3; taux: string; ref: string }[][] = [
  [{ du: D3('21_81', '21_82', '21_83'), au: D3('21_84', '21_85', '21_86'), taux: T('8_95'), ref: T('8_96') },
   { du: D3('21_87', '21_88', '21_89'), au: D3('21_90', '21_91', '21_92'), taux: T('8_97'), ref: T('8_98') }],
  [{ du: D3('21_37', '21_38', '21_39'), au: D3('21_40', '21_41', '21_42'), taux: T('8_56'), ref: T('8_57') },
   { du: D3('21_43', '21_44', '21_45'), au: D3('21_46', '21_47', '21_48'), taux: T('8_58'), ref: T('8_59') }],
  [{ du: D3('21_49', '21_50', '21_51'), au: D3('21_52', '21_53', '21_54'), taux: T('8_60'), ref: T('8_61') },
   { du: D3('21_55', '21_56', '21_57'), au: D3('21_58', '21_59', '21_60'), taux: T('8_62'), ref: T('8_63') }],
  [{ du: D3('21_61', '21_62', '21_63'), au: D3('21_64', '21_65', '21_66'), taux: T('8_64'), ref: T('8_65') },
   { du: D3('21_67', '21_68', '21_69'), au: D3('21_70', '21_71', '21_72'), taux: T('8_66'), ref: T('8_67') }],
];

export type CleTexte = Exclude<keyof typeof CHAMPS, CleDate>;
export type CleDate = {
  [K in keyof typeof CHAMPS]: (typeof CHAMPS)[K] extends Date3 ? K : never
}[keyof typeof CHAMPS];
export type CleCase = keyof typeof CASES;

/** Valeurs du Cerfa : textes et dates en ISO/FR, cases à cocher. */
export interface ValeursCerfa {
  textes: Partial<Record<CleTexte, string>>;
  dates: Partial<Record<CleDate, string>>;
  cases: Partial<Record<CleCase, boolean>>;
  remuneration: PeriodeRemuneration[];
}

// ============================================================================
// CODES (notice 51649#09)
// ============================================================================
export const CODES_TYPE_CONTRAT = [
  { code: '11', label: "11 — Premier contrat d'apprentissage de l'apprenti" },
  { code: '21', label: '21 — Nouveau contrat, précédent terminé chez le même employeur' },
  { code: '22', label: '22 — Nouveau contrat, précédent terminé chez un autre employeur' },
  { code: '23', label: '23 — Nouveau contrat, précédent contrat rompu' },
];

export const CODES_TYPE_EMPLOYEUR_PRIVE = [
  { code: '11', label: '11 — Inscrite au répertoire des métiers' },
  { code: '12', label: '12 — Inscrite uniquement au RCS' },
  { code: '13', label: '13 — Salariés relevant de la MSA' },
  { code: '14', label: '14 — Profession libérale' },
  { code: '15', label: '15 — Association' },
  { code: '16', label: '16 — Autre employeur privé' },
];

/** Textes des bulles d'aide (notice 51649#09). */
export const AIDE_TYPE_EMPLOYEUR = [
  { code: '11', texte: 'Entreprise inscrite au répertoire des métiers (artisan) ou au registre des entreprises Alsace-Moselle' },
  { code: '12', texte: 'Entreprise inscrite uniquement au registre du commerce et des sociétés (RCS)' },
  { code: '13', texte: 'Entreprise dont les salariés relèvent de la mutualité sociale agricole (MSA)' },
  { code: '14', texte: 'Profession libérale' },
  { code: '15', texte: 'Association' },
  { code: '16', texte: 'Autre employeur privé' },
];

export const AIDE_TYPE_CONTRAT = [
  { code: '11', texte: 'Premier contrat d’apprentissage de l’apprenti' },
  { code: '21', texte: 'Nouveau contrat : l’apprenti a terminé son précédent contrat chez le même employeur' },
  { code: '22', texte: 'Nouveau contrat : l’apprenti a terminé son précédent contrat chez un autre employeur' },
  { code: '23', texte: 'Nouveau contrat : le précédent contrat de l’apprenti a été rompu' },
];

export const AIDE_SITUATION_AVANT = [
  { code: '1', texte: 'Scolaire' },
  { code: '2', texte: 'Prépa apprentissage' },
  { code: '3', texte: 'Étudiant' },
  { code: '4', texte: 'Contrat d’apprentissage' },
  { code: '5', texte: 'Contrat de professionnalisation' },
  { code: '6', texte: 'Contrat aidé' },
  { code: '7', texte: 'En formation au CFA sous statut de stagiaire de la formation professionnelle, avant conclusion d’un contrat d’apprentissage (art. L6222-12-1)' },
  { code: '8', texte: 'En formation au CFA sans contrat, sous statut de stagiaire de la formation professionnelle, à la suite d’une rupture d’un précédent contrat (art. L6231-2, 5°)' },
  { code: '9', texte: 'Autres situations sous statut de stagiaire de la formation professionnelle' },
  { code: '10', texte: 'Salarié' },
  { code: '11', texte: 'Personne à la recherche d’un emploi (inscrite ou non à France Travail)' },
  { code: '12', texte: 'Inactif' },
];

export const AIDE_DIPLOMES = [
  { code: '80', texte: 'Doctorat' }, { code: '73', texte: 'Master' }, { code: '75', texte: 'Diplôme d’ingénieur' },
  { code: '76', texte: 'Diplôme d’école de commerce' }, { code: '79', texte: 'Autre diplôme ou titre bac+5 ou plus' },
  { code: '62', texte: 'Licence professionnelle' }, { code: '63', texte: 'Licence générale' }, { code: '64', texte: 'BUT' },
  { code: '69', texte: 'Autre diplôme ou titre bac+3 ou 4' },
  { code: '54', texte: 'BTS' }, { code: '55', texte: 'DUT' }, { code: '58', texte: 'Autre diplôme ou titre bac+2 (ex. TP niveau 5)' },
  { code: '41', texte: 'Baccalauréat professionnel' }, { code: '42', texte: 'Baccalauréat général' },
  { code: '43', texte: 'Baccalauréat technologique' }, { code: '44', texte: 'Diplôme de spécialisation professionnelle' },
  { code: '49', texte: 'Autre diplôme ou titre niveau bac (ex. TP niveau 4)' },
  { code: '33', texte: 'CAP' }, { code: '34', texte: 'BEP' }, { code: '35', texte: 'Certificat de spécialisation (ex-MC)' },
  { code: '38', texte: 'Autre diplôme ou titre niveau CAP/BEP (ex. TP niveau 3)' },
  { code: '25', texte: 'Diplôme national du Brevet' }, { code: '26', texte: 'Certificat de formation générale' },
  { code: '13', texte: 'Aucun diplôme ni titre professionnel' },
];

export const AIDE_DERNIERE_CLASSE = [
  { code: '01', texte: 'A suivi la dernière année du cycle et a obtenu le diplôme ou titre' },
  { code: '11', texte: 'A suivi la 1re année du cycle et l’a validée (examens réussis, année non diplômante)' },
  { code: '12', texte: 'A suivi la 1re année du cycle sans la valider (échec, interruption ou abandon)' },
  { code: '21', texte: 'A suivi la 2e année du cycle et l’a validée (année non diplômante)' },
  { code: '22', texte: 'A suivi la 2e année du cycle sans la valider' },
  { code: '31', texte: 'A suivi la 3e année du cycle et l’a validée (cycle adapté)' },
  { code: '32', texte: 'A suivi la 3e année du cycle sans la valider' },
  { code: '40', texte: 'A achevé le 1er cycle de l’enseignement secondaire (collège)' },
  { code: '41', texte: 'A interrompu ses études en classe de 3e' },
  { code: '42', texte: 'A interrompu ses études en classe de 4e' },
];

/** Code diplôme (notice) déduit d'un libellé libre : « Bac Pro Commerce » → 41. Vide si ambigu. */
export function codeDiplomeDepuisLibelle(libelle?: string): string {
  const t = String(libelle || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  if (!t) return '';
  if (/^\d{2}$/.test(t)) return t;
  const tp = REFERENTIELS_TP.find(r => new RegExp(`\\b(tp|titre pro\\w*)\\s*${r.sigle.toLowerCase()}\\b`).test(t) || t.includes(r.intitule.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()));
  if (tp) return codeDiplomeViseDepuisNiveau(tp.niveau);
  const regles: [RegExp, string][] = [
    [/doctorat/, '80'], [/master/, '73'], [/ingenieur/, '75'], [/licence pro/, '62'], [/licence/, '63'], [/\bbut\b/, '64'],
    [/\bbts\b/, '54'], [/\bdut\b/, '55'], [/bac\s*pro/, '41'], [/bac\w*\s*(techno|stmg|sti2d|st2s|stl|std2a)/, '43'],
    [/bac\w*\s*(general|\bs\b|\bes\b|\bl\b)/, '42'], [/\bcap\b/, '33'], [/\bbep\b/, '34'],
    [/brevet|\bdnb\b/, '25'], [/aucun/, '13'],
  ];
  return regles.find(([re]) => re.test(t))?.[1] || '';
}

/** Diplôme visé selon le niveau du titre professionnel. */
export function codeDiplomeViseDepuisNiveau(niveau?: number): string {
  if (niveau === 3) return '38';  // Autre diplôme ou titre de niveau CAP/BEP
  if (niveau === 4) return '49';  // Autre diplôme ou titre de niveau bac
  if (niveau === 5) return '58';  // Autre diplôme ou titre de niveau bac+2
  if (niveau === 6) return '69';  // Autre diplôme ou titre de niveau bac+3 ou 4
  return '';
}

const DIPLOME_EASYCFA_VERS_CERFA: Record<string, string> = {
  'Brevet des collèges': '25', CAP: '33', BEP: '34', BTS: '54', MASTER: '73',
  'TP SC': '49', 'TP CATL': '49', 'TP AD': '58', 'TP ARH': '58', 'TP GCF': '58',
};

function typeEmployeurDepuisForme(forme?: string): string {
  if (!forme) return '';
  if (forme === 'Association') return '15';
  if (['EURL', 'SARL', 'SAS', 'SASU', 'SA', 'SNC', 'EIRL'].includes(forme)) return '12';
  return '';
}

// ============================================================================
// OUTILS
// ============================================================================
/** « 12 bis rue des Lilas » → { numero: '12 bis', voie: 'rue des Lilas' } */
export function decouperAdresse(adresse?: string): { numero: string; voie: string } {
  const a = String(adresse || '').trim();
  const m = a.match(/^(\d+\s*(?:bis|ter|quater|[A-Z](?![a-zà-ÿ]))?)\s*,?\s+(.*)$/i);
  return m ? { numero: m[1].trim(), voie: m[2].trim() } : { numero: '', voie: a };
}

/** Le Cerfa (Helvetica WinAnsi) ne supporte pas tous les caractères. */
function nettoyer(v: string): string {
  return String(v ?? '')
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/ | /g, ' ')
    .replace(/[^\x20-\x7E -ÿ€œŒ]/g, '');
}

export function sigleFormation(formation?: string): string {
  const f = String(formation || '').trim();
  if (!f) return '';
  const direct = REFERENTIELS_TP.find(r => r.sigle.toUpperCase() === f.toUpperCase());
  if (direct) return direct.sigle;
  const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const parIntitule = REFERENTIELS_TP.find(r => norm(f).includes(norm(r.intitule)) || norm(r.intitule).includes(norm(f)));
  if (parIntitule) return parIntitule.sigle;
  const parSigle = REFERENTIELS_TP.find(r => new RegExp(`\\b${r.sigle}\\b`, 'i').test(f));
  return parSigle?.sigle || '';
}

function estMineurALaDate(dateNaissance?: string, isoDate?: string): boolean {
  const n = isoDepuisFR(dateNaissance || ''), dt = isoDepuisFR(isoDate || '');
  if (!n || !dt) return false;
  const [y, m, d] = n.split('-').map(Number);
  const majorite = `${y + 18}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return dt < majorite;
}

// ============================================================================
// PARAMÈTRES SAISIS DANS LA MODALE (stockés dans contratApprentissage.parametres)
// ============================================================================
export interface ParametresCerfa {
  typeContrat: string;
  typeEmployeur: string;
  dateConclusion: string;
  dateDebutExecution: string;
  dateDebutPratique: string;
  dateFinContrat: string;
  heuresHebdo: string;
  minutesHebdo: string;
  anneeDepart: number;
  smcMensuel: string;
  /** SMIC mensuel brut de référence (vide = table HISTORIQUE_SMIC) */
  smicMensuel: string;
  majoration15: boolean;
  caisseRetraite: string;
  machinesDangereuses: boolean;
  heuresDistance: string;
  // Contrat précédent (D6222-29)
  contratPrecedent: boolean;
  precedentMemeEmployeur: boolean;
  precedentTitreObtenu: boolean;
  precedentTaux: string;          // % du SMIC de la dernière année
  precedentSalaire: string;       // € brut mensuel perçu (facultatif)
  precedentDateFin: string;
  numeroContratPrecedent: string;
  // Parcours de l'apprenti (codes notice 51649#09)
  situationAvant: string;
  dernierDiplomePrepare: string;
  derniereClasse: string;
  intituleDernierDiplome: string;
  diplomePlusEleve: string;
  // Maître d'apprentissage n°1 (compléments absents de la fiche entreprise)
  ma1DateNaissance: string;
  ma1Diplome: string;
  faitA: string;
}

export interface ContexteCerfa {
  apprenant: any;
  entreprise: any;
  npec?: { codeDiplome?: string; nbHeuresFormation?: number; dureeMois?: number } | null;
}

/** Paramètres par défaut proposés à l'ouverture de la modale. */
export function parametresParDefaut(ctx: ContexteCerfa, precedent?: any | null): ParametresCerfa {
  const a = ctx.apprenant || {}, e = ctx.entreprise || {};
  const situation = String(a.situationAvant || '').trim();
  const codeSituationFiche = (situation.match(/^\d+/) || [''])[0];
  // Formation commencée au CFA avant le contrat (date de la fiche apprenant)
  const debutForm = isoDepuisFR(a.dateDebutFormation) || '';
  const debutContrat = isoDepuisFR(a.dateDebutContrat) || '';
  const formationAvantContrat = !!debutForm && !!debutContrat && debutForm < debutContrat;
  const aEuContrat = situation.startsWith('4') || !!a.contratPrecedent || !!precedent;
  const finPrec = precedent ? (isoDepuisFR(precedent.dateRuptureEffective || precedent.dateRupture || precedent.dateFinContrat) || '') : '';
  const rompu = !!precedent && (precedent.statut === 'Rupture' || !!precedent.dateRupture || !!precedent.dateRuptureEffective);
  const norm = (x?: string) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const memeEmployeur = !!precedent && (
    (!!e.id && precedent.entrepriseId === e.id) ||
    (!!precedent.entreprise && norm(precedent.entreprise) === norm(e.raisonSociale))
  );
  const typeContrat = !aEuContrat ? '11' : rompu ? '23' : memeEmployeur ? '21' : '22';
  // Notice 51649#09 : 7 = stagiaire FP avant le contrat (L6222-12-1) ;
  // 8 = stagiaire FP sans contrat après rupture d'un précédent contrat (L6231-2, 5°).
  const situationAvant = formationAvantContrat
    ? (rompu || a.statut === 'Rupture' || codeSituationFiche === '8' ? '8' : '7')
    : codeSituationFiche;
  const classeFiche = String(a.derniereClasse || '').trim();
  return {
    situationAvant,
    dernierDiplomePrepare: codeDiplomeDepuisLibelle(a.intituleDernierDiplome) || codeDiplomeDepuisLibelle(a.dernierDiplome) || DIPLOME_EASYCFA_VERS_CERFA[a.dernierDiplome] || '',
    derniereClasse: /^\d{2}$/.test(classeFiche) ? classeFiche : (a.anneeObtention ? '01' : ''),
    intituleDernierDiplome: a.intituleDernierDiplome || '',
    diplomePlusEleve: codeDiplomeDepuisLibelle(a.intituleDernierDiplome) || DIPLOME_EASYCFA_VERS_CERFA[a.dernierDiplome] || codeDiplomeDepuisLibelle(a.dernierDiplome) || '',
    typeContrat,
    typeEmployeur: typeEmployeurDepuisForme(e.formeJuridique),
    dateConclusion: '',
    dateDebutExecution: isoDepuisFR(a.dateDebutContrat) || '',
    dateDebutPratique: isoDepuisFR(a.dateDebutContrat) || '',
    dateFinContrat: isoDepuisFR(a.dateFinContrat) || '',
    heuresHebdo: '35', minutesHebdo: '00',
    anneeDepart: 1,
    smcMensuel: '',
    smicMensuel: '',
    majoration15: false,
    caisseRetraite: '',
    machinesDangereuses: false,
    heuresDistance: '',
    contratPrecedent: aEuContrat,
    precedentMemeEmployeur: memeEmployeur,
    precedentTitreObtenu: false,
    precedentTaux: '',
    precedentSalaire: '',
    precedentDateFin: finPrec,
    numeroContratPrecedent: precedent?.numeroDeca || '',
    ma1DateNaissance: '',
    ma1Diplome: '',
    faitA: 'Saint-Leu',
  };
}

/** Plancher D6222-29 retenu (en %) — uniquement si le contrat précédent a conduit au titre. */
export function plancherPrecedent(p: ParametresCerfa): number | undefined {
  if (!p.contratPrecedent || !p.precedentTitreObtenu) return undefined;
  const taux = parseFloat(String(p.precedentTaux).replace(',', '.'));
  return isFinite(taux) && taux > 0 ? taux : undefined;
}

export function calculerRemunerationCerfa(ctx: ContexteCerfa, p: ParametresCerfa): ResultatRemuneration {
  const smc = parseFloat(String(p.smcMensuel).replace(',', '.'));
  const smic = parseFloat(String(p.smicMensuel ?? '').replace(/\s/g, '').replace(',', '.'));
  return calculerRemuneration({
    dateNaissance: ctx.apprenant?.dateNaissance || '',
    dateDebut: p.dateDebutExecution,
    dateFin: p.dateFinContrat,
    anneeDepart: p.anneeDepart,
    smcMensuel: isFinite(smc) ? smc : undefined,
    smicMensuel: isFinite(smic) && smic > 0 ? smic : undefined,
    majoration15: p.majoration15,
    plancherTaux: plancherPrecedent(p),
    heuresHebdo: parseFloat(p.heuresHebdo) || 35,
  });
}

// ============================================================================
// ASSEMBLAGE DES VALEURS
// ============================================================================
export function construireValeursCerfa(ctx: ContexteCerfa, p: ParametresCerfa, remu: ResultatRemuneration): ValeursCerfa {
  const a = ctx.apprenant || {}, e = ctx.entreprise || {};
  const cfa = getCfaIdentite();
  const sigle = sigleFormation(a.formation);
  const ref = sigle ? referentielParSigle(sigle) : undefined;
  const adrE = decouperAdresse(e.adresse);
  const adrA = decouperAdresse(a.adresse);
  const adrR = decouperAdresse(a.representantAdresse);
  const mineur = estMineurALaDate(a.dateNaissance, p.dateDebutExecution);
  const publique = ['Collectivite', 'Etablissement public'].includes(e.formeJuridique);
  const rqth = String(a.rqth || '').toUpperCase();
  const sexe = String(a.sexe || a.civilite || '').toUpperCase();
  const [eur, cts] = remu.salaireEmbauche.toFixed(2).split('.');
  const cfaEntreprise = cfa.cfaEntreprise === 'Oui' || estEntrepriseDuCfa(e.siret);

  const textes: ValeursCerfa['textes'] = {
    modeContractuel: '1',
    empNom: e.raisonSociale, empSiret: String(e.siret || '').replace(/\s/g, ''),
    empType: p.typeEmployeur, empSpecifique: '0',
    empNumero: adrE.numero, empVoie: adrE.voie, empCp: e.codePostal, empCommune: e.ville,
    empTelephone: e.telephone, empCourriel: e.email, empApe: e.codeApe, empEffectif: e.effectif, empIdcc: e.idcc,

    appNomNaissance: String(a.nom || '').toUpperCase(), appPrenom: a.prenom,
    appNir: String(a.nir || '').replace(/\s/g, ''),
    appDepNaissance: a.departementNaissance, appCommuneNaissance: a.lieuNaissance,
    appNationalite: /fran/i.test(a.nationalite || '') ? '1' : '',
    appRegimeSocial: String(e.regimeProtectionSociale) === '20' ? '1' : '2',
    appNumero: adrA.numero, appVoie: adrA.voie, appCp: a.codePostal, appCommune: a.ville,
    appTelephone: a.telephone, appCourriel: a.email,
    situationAvant: p.situationAvant,
    dernierDiplomePrepare: p.dernierDiplomePrepare,
    derniereClasse: p.derniereClasse,
    intituleDernierDiplome: p.intituleDernierDiplome,
    diplomePlusEleve: p.diplomePlusEleve,

    ma1Nom: String(e.tuteurNom || '').toUpperCase(), ma1Prenom: e.tuteurPrenom, ma1Courriel: e.tuteurEmail,
    ma1Emploi: e.tuteurFonction, ma1Niveau: e.tuteurNiveauDiplome, ma1Diplome: p.ma1Diplome,

    typeContrat: p.typeContrat,
    numeroContratPrecedent: p.contratPrecedent ? p.numeroContratPrecedent : '',
    heuresHebdo: p.heuresHebdo, minutesHebdo: p.minutesHebdo,
    salaireEuros: remu.salaireEmbauche ? eur : '', salaireCentimes: remu.salaireEmbauche ? cts : '',
    caisseRetraite: p.caisseRetraite,

    diplomeVise: codeDiplomeViseDepuisNiveau(ref?.niveau),
    intitulePrecis: ref ? `Titre professionnel ${ref.intitule}` : a.formation,
    codeDiplome: ctx.npec?.codeDiplome || '',
    codeRncp: ref ? `RNCP${ref.codeRncp}` : '',
    cfaDenomination: cfa.denominationUsuelle, cfaUai: cfa.uai, cfaSiret: cfa.siret,
    cfaNumero: SIEGE_CFA.numero, cfaVoie: SIEGE_CFA.voie, cfaComplement: SIEGE_CFA.complement,
    cfaCp: SIEGE_CFA.codePostal, cfaCommune: SIEGE_CFA.commune,
    lieuDenomination: LIEU_FORMATION.denomination, lieuUai: cfa.uai, lieuSiret: LIEU_FORMATION.siret,
    lieuNumero: LIEU_FORMATION.numero, lieuVoie: LIEU_FORMATION.voie, lieuComplement: LIEU_FORMATION.complement,
    lieuCp: LIEU_FORMATION.codePostal, lieuCommune: LIEU_FORMATION.commune,
    dureeFormation: ctx.npec?.nbHeuresFormation ? String(ctx.npec.nbHeuresFormation) : '',
    dontDistance: p.heuresDistance,
    faitA: p.faitA,
  };
  if (mineur) {
    Object.assign(textes, {
      repNom: [String(a.representantNom || '').toUpperCase(), a.representantPrenom].filter(Boolean).join(' '),
      repNumero: adrR.numero, repVoie: adrR.voie, repCp: a.representantCodePostal,
      repCommune: a.representantVille, repCourriel: a.representantEmail,
    });
  }

  const dates: ValeursCerfa['dates'] = {
    appNaissance: a.dateNaissance,
    ma1Naissance: p.ma1DateNaissance,
    dateConclusion: p.dateConclusion,
    dateDebutExecution: p.dateDebutExecution,
    dateDebutPratique: p.dateDebutPratique,
    dateFinContrat: p.dateFinContrat,
    debutFormationCfa: a.dateDebutFormation,
    finEpreuves: a.dateFinFormation,
  };

  const cases: ValeursCerfa['cases'] = {
    employeurPrive: !publique, employeurPublic: publique,
    sexeM: sexe === 'M' || sexe === 'MASCULIN' || sexe === 'MONSIEUR',
    sexeF: sexe === 'F' || sexe === 'FÉMININ' || sexe === 'FEMININ' || sexe === 'MADAME',
    sportifOui: String(a.sportifHautNiveau || '').toUpperCase() === 'OUI',
    sportifNon: String(a.sportifHautNiveau || '').toUpperCase() !== 'OUI',
    rqthOui: rqth === 'OUI', rqthNon: rqth === 'NON',
    projetCreationNon: true,
    machinesOui: p.machinesDangereuses, machinesNon: !p.machinesDangereuses,
    // PAM OI employeur de l'apprenti → CFA d'entreprise
    cfaEntrepriseOui: cfaEntreprise, cfaEntrepriseNon: !cfaEntreprise,
    cfaLieuPrincipal: false, // le lieu principal (00024) diffère du siège (00016)
  };

  return { textes, dates, cases, remuneration: remu.periodes };
}

// ============================================================================
// REMPLISSAGE DU PDF
// ============================================================================
export async function remplirCerfa(modele: ArrayBuffer, v: ValeursCerfa): Promise<Uint8Array> {
  const pdf = await PDFDocument.load(modele);
  const form = pdf.getForm();

  const ecrire = (nom: string, valeur?: string | number | null) => {
    if (valeur === undefined || valeur === null || valeur === '') return;
    try {
      const champ = form.getTextField(nom);
      let texte = nettoyer(String(valeur));
      const max = champ.getMaxLength();
      if (max && texte.length > max) texte = texte.slice(0, max);
      champ.setText(texte);
    } catch (err) {
      console.warn(`[Cerfa] Champ introuvable ou illisible : ${nom}`, err);
    }
  };
  const ecrireDate = (champs: Date3, valeur?: string) => {
    const isoDate = isoDepuisFR(valeur || '');
    if (!isoDate) return;
    const [y, m, d] = isoDate.split('-');
    ecrire(champs[0], d); ecrire(champs[1], m); ecrire(champs[2], y);
  };

  (Object.keys(v.textes) as CleTexte[]).forEach(k => ecrire(CHAMPS[k] as string, v.textes[k]));
  (Object.keys(v.dates) as CleDate[]).forEach(k => ecrireDate(CHAMPS[k] as Date3, v.dates[k]));
  (Object.keys(v.cases) as CleCase[]).forEach(k => {
    if (!v.cases[k]) return;
    try { form.getCheckBox(CASES[k]).check(); } catch (err) { console.warn(`[Cerfa] Case introuvable : ${CASES[k]}`, err); }
  });

  // Rémunération : max 2 périodes par année, 4 années
  const parAnnee = new Map<number, PeriodeRemuneration[]>();
  v.remuneration.forEach(p => parAnnee.set(p.annee, [...(parAnnee.get(p.annee) || []), p]));
  parAnnee.forEach((periodes, annee) => {
    periodes.slice(0, 2).forEach((p, i) => {
      const ligne = LIGNES_REMU[annee - 1]?.[i];
      if (!ligne) return;
      ecrireDate(ligne.du, p.du);
      ecrireDate(ligne.au, p.au);
      ecrire(ligne.taux, String(p.taux).replace('.', ','));
      ecrire(ligne.ref, p.reference);
    });
  });

  // Apparences générées en Helvetica ; le formulaire reste modifiable
  const police = await pdf.embedFont(StandardFonts.Helvetica);
  form.updateFieldAppearances(police);
  form.acroForm.dict.set(PDFName.of('NeedAppearances'), PDFBool.True);
  return pdf.save();
}

/** Nom de fichier : Cerfa_Apprentissage_NOM_Prenom_ENTREPRISE.pdf */
export function nomFichierCerfa(apprenant: any, entreprise: any): string {
  const propre = (s: string) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '');
  return `Cerfa_Apprentissage_${propre(String(apprenant?.nom || '').toUpperCase())}_${propre(apprenant?.prenom)}_${propre(entreprise?.raisonSociale)}.pdf`;
}
