// lib/registreExamens.ts
// Registre annuel des sessions d'examen (titres professionnels).
// Usages : contrôle DEETS (traçabilité CERES, responsables, jury, PV),
// Qualiopi / bilan annuel (présents, réussites), suivi interne.
//
// Résultats par session :
//  - session titre complet : décision déduite des CCP et de l'entretien final
//    (même règle que lib/tauxReussite.ts) ;
//  - session CCP : seuls les CCP visés par la session comptent. Un CCP acquis
//    lors d'une session antérieure n'est pas une réussite de cette session.
// Taux de réussite du registre : (titres obtenus + réussites partielles) / présents.
// La DEETS compte la réussite partielle comme une réussite.

import { ccpsDuTP } from './referentielsTP';
import { deduireDecisionJury, type EtatCcp } from './tauxReussite';
import { echeanceDestruction } from './conservationExamens';
import { estAnnulee, libelleAnnulation } from './annulationSession';

export type ResultatCandidat = 'titre' | 'partielle' | 'echec' | 'absent' | 'non_renseigne';

export interface LigneRegistre {
  id: string;
  annee: string;
  formation: string;
  formationLibelle: string;
  numeroTP: string;
  typeSession: string;            // 'Titre complet' | 'CCP2'…
  numeroCeres: string;
  dateCreationCeres: string;
  dateDebut: string;
  dateFin: string;
  lieu: string;
  statut: string;
  archive: boolean;
  annulee: boolean;               // annulée / non validée : hors totaux
  libelleAnnulation: string;
  responsable: string;
  suppleant: string;
  surveillant: string;
  saisisCeres: boolean;
  jures: string[];                // jurés confirmés, sinon jurés prévus avec mention
  inscrits: number;
  presents: number;
  titres: number;
  partielles: number;
  echecs: number;
  absents: number;
  nonRenseignes: number;
  taux: number | null;            // (titres + partielles) / présents, en %
  envoiPV: string;
  receptionPV: string;
  affichageDu: string;
  affichageAu: string;
  destructionPrevue: string;
  detruitLe: string;
}

export interface TotauxRegistre {
  sessions: number;               // sessions comptant dans les résultats
  annulees: number;
  inscrits: number;
  presents: number;
  titres: number;
  partielles: number;
  echecs: number;
  absents: number;
  nonRenseignes: number;
  taux: number | null;
}

type Personne = { id: string; nom: string; prenom: string };

/** Champs d'une candidature lus par le registre. */
export interface CandidatRegistre {
  resultatsCcp?: Record<string, string>;
  entretienFinalSatisfaisant?: boolean;
  decisionJury?: string;
}

/** Champs d'une session d'examen lus par le registre. */
export interface SessionRegistre {
  id: string;
  formation: string;
  typeSession?: string;
  ccpVises?: string[];
  numeroCERES?: string;
  dateCreationCERES?: string;
  dateDebut?: string;
  dateFin?: string;
  lieu?: string;
  statut?: string;
  archive?: boolean;
  responsableTitulaireId?: string | null;
  responsableSuppleantId?: string | null;
  surveillantId?: string | null;
  responsableNom?: string;
  responsablePrenom?: string;
  responsablesSaisisCeres?: boolean;
  jures?: { nom?: string; prenom?: string; confirme?: boolean }[];
  candidats?: CandidatRegistre[];
  pvEnvoiDemarche?: string;
  pvCourrierReco?: string;
  pvReceptionDeets?: string;
  dateDestructionDossier?: string | null;
  annulee?: boolean;
  typeAnnulation?: string | null;
  motifAnnulation?: string | null;
  dateAnnulation?: string | null;
}

export function anneeSession(dateFr?: string): string {
  const p = (dateFr ?? '').split('/');
  if (p.length !== 3) return '';
  return p[2].length === 2 ? '20' + p[2] : p[2].slice(0, 4);
}

function fr(d?: string | null): string {
  if (!d) return '';
  const iso = d.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  const m = d.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  return m ? `${m[1].padStart(2, '0')}/${m[2].padStart(2, '0')}/${m[3]}` : d;
}

function plusUnMois(dateFr: string): string {
  const m = dateFr.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return '';
  const j = Number(m[1]), mo = Number(m[2]), a = Number(m[3]);
  const annee = mo === 12 ? a + 1 : a, mois = mo === 12 ? 1 : mo + 1;
  const jour = Math.min(j, new Date(annee, mois, 0).getDate());
  return `${String(jour).padStart(2, '0')}/${String(mois).padStart(2, '0')}/${annee}`;
}

/** Résultat d'un candidat pour CETTE session. */
export function resultatCandidat(session: SessionRegistre, cand: CandidatRegistre): ResultatCandidat {
  const type = session.typeSession ?? 'titre';
  const res: Record<string, string> = cand.resultatsCcp ?? {};
  if (type === 'titre') {
    const d = deduireDecisionJury(session.formation, res as Record<string, EtatCcp>, cand.entretienFinalSatisfaisant, undefined)
      ?? (cand.decisionJury as string | undefined) ?? null;
    if (d === 'reussite') return 'titre';
    if (d === 'reussite_partielle') return 'partielle';
    if (d === 'echec') return 'echec';
    if (d === 'absence') return 'absent';
    return 'non_renseigne';
  }
  // Session CCP : périmètre = CCP visés
  const vises: string[] = (session.ccpVises ?? []).length ? (session.ccpVises ?? []) : ccpsDuTP(session.formation).map(c => c.code);
  const etats = vises.map(c => res[c]).filter(Boolean);
  if (etats.length === 0) return 'non_renseigne';
  if (etats.every(e => e === 'non_presente')) return 'absent';
  if (!vises.some(c => res[c] === 'obtenu')) return 'echec';
  // Tous les CCP du titre désormais acquis + entretien final satisfaisant : titre obtenu
  const tous = ccpsDuTP(session.formation).map(c => c.code);
  if (tous.length > 0 && tous.every(c => res[c] === 'obtenu') && cand.entretienFinalSatisfaisant) return 'titre';
  return 'partielle';
}

export function construireRegistre(
  sessions: SessionRegistre[],
  annee: string,
  formations: Record<string, { label: string; numero: string }>,
  intitules: Record<string, string>,
  responsables: Personne[],
): LigneRegistre[] {
  const nom = (id?: string | null) => { const r = responsables.find(x => x.id === id); return r ? `${r.prenom} ${r.nom}` : ''; };
  const tri = (d?: string) => { const [j, m, a] = (d ?? '').split('/'); return `${a ?? ''}${m ?? ''}${j ?? ''}`; };

  return sessions
    .filter(s => anneeSession(s.dateDebut) === annee)
    .sort((a, b) => tri(a.dateDebut).localeCompare(tri(b.dateDebut)) || String(a.formation).localeCompare(String(b.formation)))
    .map(s => {
      const cands = s.candidats ?? [];
      let titres = 0, partielles = 0, echecs = 0, absents = 0, nonRenseignes = 0;
      for (const c of cands) {
        const r = resultatCandidat(s, c);
        if (r === 'titre') titres++;
        else if (r === 'partielle') partielles++;
        else if (r === 'echec') echecs++;
        else if (r === 'absent') absents++;
        else nonRenseignes++;
      }
      const presents = titres + partielles + echecs;
      const jures = s.jures ?? [];
      const confirmes = jures.filter(j => j.confirme);
      const receptionPV = fr(s.pvReceptionDeets);
      const destr = echeanceDestruction(s.pvReceptionDeets);
      const cfg = formations[s.formation];
      return {
        id: s.id,
        annee,
        formation: s.formation,
        formationLibelle: intitules[s.formation] ?? cfg?.label ?? s.formation,
        numeroTP: cfg?.numero ?? '',
        typeSession: (s.typeSession ?? 'titre') === 'titre' ? 'Titre complet' : `Session CCP${(s.ccpVises ?? []).length ? ' — ' + (s.ccpVises ?? []).join(', ') : ''}`,
        numeroCeres: s.numeroCERES ?? '',
        dateCreationCeres: fr(s.dateCreationCERES),
        dateDebut: fr(s.dateDebut),
        dateFin: fr(s.dateFin),
        lieu: s.lieu ?? '',
        statut: s.statut ?? '',
        archive: !!s.archive,
        annulee: estAnnulee(s),
        libelleAnnulation: estAnnulee(s) ? libelleAnnulation(s) + (s.dateAnnulation ? ` (${s.dateAnnulation})` : '') : '',
        // Seule la désignation officielle compte : l'ancienne saisie libre (responsableNom)
        // n'est plus reprise, elle faisait apparaître des responsables non désignés.
        responsable: nom(s.responsableTitulaireId),
        suppleant: nom(s.responsableSuppleantId),
        surveillant: nom(s.surveillantId),
        saisisCeres: !!s.responsablesSaisisCeres,
        jures: confirmes.length
          ? confirmes.map(j => `${j.prenom ?? ''} ${j.nom ?? ''}`.trim())
          : jures.map(j => `${j.prenom ?? ''} ${j.nom ?? ''}`.trim() + ' (non confirmé)'),
        inscrits: cands.length, presents, titres, partielles, echecs, absents, nonRenseignes,
        taux: !estAnnulee(s) && presents > 0 ? Math.round(((titres + partielles) / presents) * 1000) / 10 : null,
        envoiPV: fr(s.pvEnvoiDemarche || s.pvCourrierReco),
        receptionPV,
        affichageDu: receptionPV,
        affichageAu: receptionPV ? plusUnMois(receptionPV) : '',
        destructionPrevue: destr ? destr.toLocaleDateString('fr-FR') : '',
        detruitLe: fr(s.dateDestructionDossier),
      };
    });
}

export function totaux(toutes: LigneRegistre[]): TotauxRegistre {
  const lignes = toutes.filter(l => !l.annulee);
  const t = lignes.reduce((a, l) => ({
    sessions: a.sessions + 1, annulees: 0, inscrits: a.inscrits + l.inscrits, presents: a.presents + l.presents,
    titres: a.titres + l.titres, partielles: a.partielles + l.partielles, echecs: a.echecs + l.echecs,
    absents: a.absents + l.absents, nonRenseignes: a.nonRenseignes + l.nonRenseignes, taux: null as number | null,
  }), { sessions: 0, annulees: 0, inscrits: 0, presents: 0, titres: 0, partielles: 0, echecs: 0, absents: 0, nonRenseignes: 0, taux: null as number | null });
  t.annulees = toutes.length - lignes.length;
  t.taux = t.presents > 0 ? Math.round(((t.titres + t.partielles) / t.presents) * 1000) / 10 : null;
  return t;
}

export function anneesDisponibles(sessions: SessionRegistre[]): string[] {
  return [...new Set(sessions.map(s => anneeSession(s.dateDebut)).filter(Boolean))].sort().reverse();
}
