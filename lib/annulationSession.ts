// lib/annulationSession.ts
// Sessions d'examen annulées ou non validées par la DEETS.
// Elles restent visibles (traçabilité, contrôle DEETS) mais ne comptent dans
// aucun résultat : registre, taux de réussite, affichage des réussites,
// suites de parcours, alertes.

export type TypeAnnulation = 'annulee_deets' | 'non_validee_deets' | 'annulee_centre';

export const LIBELLES_ANNULATION: Record<TypeAnnulation, string> = {
  annulee_deets: 'Annulée par la DEETS',
  non_validee_deets: 'Non validée par la DEETS',
  annulee_centre: 'Annulée par le centre',
};

export interface ChampsAnnulation {
  annulee?: boolean;
  typeAnnulation?: string | null;
  motifAnnulation?: string | null;
  dateAnnulation?: string | null;
}

export const estAnnulee = (s?: ChampsAnnulation | null): boolean => !!s?.annulee;

/** « Non validée par la DEETS — Juré non habilité sur le titre » */
export function libelleAnnulation(s: ChampsAnnulation): string {
  const type = LIBELLES_ANNULATION[s.typeAnnulation as TypeAnnulation] ?? 'Annulée';
  return s.motifAnnulation ? `${type} — ${s.motifAnnulation}` : type;
}
