// lib/dispoJures.ts
// Demandes de disponibilité des jurés pour une session d'examen.
//
// Sélection des jurés éligibles selon les règles DEETS (voir lib/controleJury.ts) :
//  - session TP complet : jurés habilités sur le TP en tête ; les jurés habilités
//    sur un autre TP sont proposés à part (2e juré possible si CCP correspondants) ;
//  - session CCP (rattrapage) : uniquement les jurés habilités sur le TP.
// Une habilitation expirée à la date de la session exclut le juré.

import { isoDepuisFR } from './dates';
import type { Jure } from '../data/juresSupabase';

/** Intitulés complets des titres, utilisés dans les mails aux jurés (précédés de « TP »). */
export const INTITULES_TP: Record<string, string> = {
  SC: 'Secrétaire Comptable',
  GCF: 'Gestionnaire Comptable et Fiscal',
  ARH: 'Assistant(e) en Ressources Humaines',
  AD: 'Assistant(e) de Direction',
  CATL: "Chargé(e) d'Accueil Touristique et de Loisirs",
  EC: 'Employé(e) Commercial(e)',
  CV: 'Conseiller(ère) de Vente',
  FPA: "Formateur(trice) Professionnel(le) d'Adultes",
};

export interface EnvoiDispo {
  date: string;                     // ISO
  type: 'initial' | 'relance';
  sujet: string;
  html: string;                     // copie exacte du mail envoyé
}

export type StatutDispo = 'sollicite' | 'disponible' | 'autre_date' | 'indisponible' | 'annule';

export interface DemandeDispo {
  id: string;
  examenId: string;
  jureId: string;
  civilite?: 'M.' | 'Mme' | null;
  nom: string;
  prenom: string;
  email: string;
  telephone?: string | null;
  statut: StatutDispo;
  commentaire?: string | null;
  dateProposee?: string | null;   // ISO — réponse « disponible à une autre date »
  dateLimite?: string | null;
  dateEnvoi?: string | null;
  dateReponse?: string | null;
  nbRelances: number;
  dateDerniereRelance?: string | null;
  historiqueEnvois?: EnvoiDispo[];
}

export interface ContexteDispo {
  formation: string;
  formationLibelle: string;
  typeSession: 'titre' | 'ccp' | 'ccs';
  ccp: { code: string; intitule: string }[];
  dateDebut: string;      // JJ/MM/AAAA
  dateFin: string;        // JJ/MM/AAAA
  datesJury?: string;     // jour(s) exact(s) de passage devant le jury, si connu(s)
  lieu: string;
  horaires: string;
  nbCandidats: number;
}

export type CategorieEligibilite = 'tp' | 'autre_tp';

export interface JureEligible {
  jure: Jure;
  categorie: CategorieEligibilite;
  titres: string[];          // habilitations retenues
  alerte?: string;           // ex. date d'habilitation non saisie
  sansEmail: boolean;
}

export const LIBELLES_STATUT: Record<StatutDispo, { texte: string; couleur: string; fond: string }> = {
  sollicite:    { texte: '⏳ En attente',   couleur: '#92400e', fond: '#fef6e4' },
  disponible:   { texte: '✅ Disponible',   couleur: '#166534', fond: '#e6f4f1' },
  autre_date:   { texte: '📅 Autre date',   couleur: '#1d4ed8', fond: '#e8effd' },
  indisponible: { texte: '❌ Indisponible', couleur: '#b91c1c', fond: '#fde8e8' },
  annule:       { texte: 'Annulée',         couleur: '#666',    fond: '#f0f0f0' },
};

function isoHab(d?: string | null): string | null {
  if (!d) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(d)) return d.slice(0, 10);
  return isoDepuisFR(d);
}

/**
 * Jurés du répertoire éligibles pour une session, triés :
 * habilités sur le TP d'abord, puis (session titre seulement) habilités sur un autre TP.
 * Dans chaque groupe : ceux qui ont déjà siégé sur ce TP en tête, puis par nom.
 */
export function juresEligibles(
  session: { formation: string; dateDebut: string; typeSession?: string },
  repertoire: Jure[]
): JureEligible[] {
  const titre = session.formation;
  const dateSession = isoDepuisFR(session.dateDebut);
  const parCcp = session.typeSession === 'ccp' || session.typeSession === 'ccs';
  const res: JureEligible[] = [];

  for (const j of repertoire) {
    if (j.archive || j.actif === false) continue;
    const habs = (j.habilitations ?? []).filter(h => {
      const fin = isoHab(h.dateFin);
      return !(fin && dateSession && fin < dateSession);   // expirée à la date de session
    });
    const surTP = habs.find(h => h.titre === titre);
    const sansEmail = !(j.email ?? '').includes('@');

    if (surTP) {
      res.push({
        jure: j, categorie: 'tp', titres: [titre], sansEmail,
        alerte: surTP.dateFin ? undefined : 'Date de fin d’habilitation à vérifier sur CERES',
      });
    } else if (!parCcp && habs.length > 0) {
      res.push({
        jure: j, categorie: 'autre_tp', titres: habs.map(h => h.titre), sansEmail,
        alerte: habs.some(h => !h.dateFin) ? 'Date de fin d’habilitation à vérifier sur CERES' : undefined,
      });
    }
  }

  const aSiege = (j: Jure) => (j.formations ?? []).includes(titre) ? 0 : 1;
  return res.sort((a, b) =>
    (a.categorie === b.categorie ? 0 : a.categorie === 'tp' ? -1 : 1)
    || aSiege(a.jure) - aSiege(b.jure)
    || a.jure.nom.localeCompare(b.jure.nom, 'fr'));
}

/** « Bonjour Monsieur HAMEL » / « Bonjour Madame PICARD » / « Bonjour Madame, Monsieur » */
export function formuleAppel(civilite: string | null | undefined, nom: string): string {
  if (civilite === 'M.') return `Monsieur ${nom}`;
  if (civilite === 'Mme') return `Madame ${nom}`;
  return 'Madame, Monsieur';
}

/** 'AAAA-MM-JJ' → 'JJ/MM/AAAA' */
export function isoVersFR(iso?: string | null): string {
  if (!iso) return '';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}
