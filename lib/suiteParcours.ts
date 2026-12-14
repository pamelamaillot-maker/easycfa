// lib/suiteParcours.ts
// Suite de parcours écrite — exigence DEETS 974 :
// pour chaque candidat n'ayant pas obtenu le titre, une suite de parcours est
// formalisée dans le mois suivant les résultats (entretien individuel, CCP restant
// à obtenir, actions de préparation, date de la prochaine session envisagée),
// signée par le candidat et conservée dans son dossier.

import { ccpsDuTP } from './referentielsTP';
import { resultatCandidat, type SessionRegistre, type CandidatRegistre } from './registreExamens';
import { estAnnulee } from './annulationSession';

export interface SuiteParcours {
  dateEntretien?: string;          // ISO
  menePar?: string;
  ccpRestants?: string[];          // codes CCP
  actions?: string[];              // libellés cochés (liste ACTIONS_PREPARATION)
  actionsDetail?: string;          // précisions / autre action
  prochaineSessionId?: string;     // session EasyCFA envisagée
  prochaineSessionLibelle?: string;// ex. « CCP — 21/09/2027 » ou date libre
  observations?: string;
  signeNom?: string;               // copie signée importée
  signeUrl?: string;
  signeChemin?: string;
  dateSignature?: string;          // ISO
}

export const ACTIONS_PREPARATION = [
  'Analyse des résultats avec le formateur référent',
  'Révision ciblée des compétences des CCP restants',
  'Mises en situation d’entraînement (épreuves blanches)',
  'Reprise ou complément du dossier professionnel',
  'Séances d’accompagnement individualisé',
  'Préparation à l’entretien technique / entretien final',
  'Demande d’aménagement des épreuves (situation de handicap)',
];

type CandidatSP = CandidatRegistre & {
  id?: string; nom?: string; prenom?: string;
  dateDeliberation?: string; suiteParcours?: SuiteParcours;
};
type SessionSP = SessionRegistre & { dateResultatsCERES?: string; candidats?: CandidatSP[] };

/** Le candidat est concerné s'il n'a pas obtenu le titre (résultat saisi). */
export function estConcerne(session: SessionSP, cand: CandidatSP): boolean {
  if (estAnnulee(session)) return false;   // session annulée / non validée : pas de résultat
  const r = resultatCandidat(session, cand);
  return r === 'partielle' || r === 'echec' || r === 'absent';
}

function versDate(d?: string): Date | null {
  if (!d) return null;
  const iso = d.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  const fr = d.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (fr) return new Date(Number(fr[3]), Number(fr[2]) - 1, Number(fr[1]));
  return null;
}

/** Date des résultats : délibération du candidat, sinon résultats CERES, sinon fin de session. */
export function dateResultats(session: SessionSP, cand: CandidatSP): Date | null {
  return versDate(cand.dateDeliberation) ?? versDate(session.dateResultatsCERES) ?? versDate(session.dateFin) ?? versDate(session.dateDebut);
}

/** Échéance : 1 mois après les résultats. */
export function echeanceSuite(session: SessionSP, cand: CandidatSP): Date | null {
  const d = dateResultats(session, cand);
  if (!d) return null;
  const e = new Date(d.getFullYear(), d.getMonth() + 1, d.getDate());
  if (e.getDate() !== d.getDate()) e.setDate(0); // 31/01 → 28/02
  return e;
}

export function joursRestants(e: Date | null): number | null {
  if (!e) return null;
  const a = new Date(); a.setHours(0, 0, 0, 0);
  return Math.round((e.getTime() - a.getTime()) / 86400000);
}

export const dateFR = (d: Date | null) => (d ? d.toLocaleDateString('fr-FR') : '');

/** CCP restant à obtenir : CCP du titre non acquis (acquis = cette session + acquis antérieurs connus). */
export function ccpRestantsParDefaut(session: SessionSP, cand: CandidatSP, acquisAnterieurs: string[] = []): string[] {
  const res = cand.resultatsCcp ?? {};
  return ccpsDuTP(session.formation).map(c => c.code).filter(code => res[code] !== 'obtenu' && !acquisAnterieurs.includes(code));
}

/** Alertes de session : suites de parcours non signées. */
export function alertesSuiteParcours(session: SessionSP): string[] {
  const a: string[] = [];
  for (const c of session.candidats ?? []) {
    if (!estConcerne(session, c) || c.suiteParcours?.signeUrl) continue;
    const e = echeanceSuite(session, c);
    const j = joursRestants(e);
    const nom = `${c.prenom ?? ''} ${c.nom ?? ''}`.trim();
    a.push(j !== null && j < 0
      ? `Suite de parcours de ${nom} non signée — échéance dépassée (${dateFR(e)})`
      : `Suite de parcours de ${nom} à formaliser et faire signer avant le ${dateFR(e)}`);
  }
  return a;
}
