// lib/remunerationApprenti.ts
// Rémunération minimale de l'apprenti — CFA PAM OI Formation
//
// Sources réglementaires (Code du travail) :
//  - D6222-26 / D6222-27 : grille en % du SMIC selon l'âge et l'année d'exécution
//    (moins de 16 ans = tranche 16-17 ans) ; 21 ans et + : % du SMC si plus favorable
//  - D6222-28 / 28-1   : prolongation = taux de la dernière année ;
//    contrat plus court que le cycle = années manquantes réputées accomplies
//  - D6222-29          : nouveau contrat après un contrat ayant conduit au titre →
//    au moins le taux de la dernière année du contrat précédent
//    (même employeur : taux perçu ; autre employeur : taux auquel il pouvait prétendre),
//    sauf si la grille selon l'âge est plus favorable
//  - D6222-30          : majoration de 15 points (3 conditions cumulatives, contrat ≤ 1 an)
//  - D6222-31          : changement de tranche d'âge au 1er jour du mois suivant
//    l'anniversaire des 18, 21 et 26 ans
//
// Toutes les dates sont manipulées en ISO (AAAA-MM-JJ), en UTC pour éviter
// les décalages de fuseau (La Réunion = UTC+4).

import { isoDepuisFR } from './dates';

// ============================================================================
// SMIC mensuel brut 35 h — métropole, DROM (dont La Réunion), hors Mayotte
// ⚠️ À compléter à chaque revalorisation (ajouter une ligne, ne rien supprimer).
// ============================================================================
// `provisoire: true` = montant annoncé, décret non encore publié → à confirmer.
export const HISTORIQUE_SMIC: { depuis: string; mensuel: number; provisoire?: boolean }[] = [
  { depuis: '2024-01-01', mensuel: 1766.92 },
  { depuis: '2024-11-01', mensuel: 1801.80 },
  { depuis: '2026-01-01', mensuel: 1823.03 },
  { depuis: '2026-06-01', mensuel: 1867.02 },
  // +1,6 % annoncé le 09/11/2026 (1 867,02 × 1,016) — remplacer par le montant du décret
  { depuis: '2026-12-01', mensuel: 1896.89, provisoire: true },
];

/** SMIC mensuel brut en vigueur à une date (dernier connu si date future). */
export function smicALaDate(iso: string): { mensuel: number; depuis: string; provisoire?: boolean } {
  const tries = [...HISTORIQUE_SMIC].sort((a, b) => a.depuis.localeCompare(b.depuis));
  let retenu = tries[0];
  for (const s of tries) if (s.depuis <= iso) retenu = s;
  return retenu;
}

// ============================================================================
// GRILLE RÉGLEMENTAIRE (% du SMIC) — [tranche][année 1, 2, 3]
// ============================================================================
export type TrancheAge = 'moins18' | '18a20' | '21a25' | '26plus';

export const GRILLE: Record<TrancheAge, [number, number, number]> = {
  moins18: [27, 39, 55],
  '18a20': [43, 51, 67],
  '21a25': [53, 61, 78],
  '26plus': [100, 100, 100],
};

export const LIBELLE_TRANCHE: Record<TrancheAge, string> = {
  moins18: 'moins de 18 ans',
  '18a20': '18 à 20 ans',
  '21a25': '21 à 25 ans',
  '26plus': '26 ans et plus',
};

// ---------------------------------------------------------------------------
// Outils dates (UTC)
// ---------------------------------------------------------------------------
function d(iso: string): Date { return new Date(`${iso.slice(0, 10)}T00:00:00Z`); }
function iso(dt: Date): string { return dt.toISOString().slice(0, 10); }
function ajouterJours(isoDate: string, n: number): string {
  const x = d(isoDate); x.setUTCDate(x.getUTCDate() + n); return iso(x);
}
function ajouterAns(isoDate: string, n: number): string {
  const x = d(isoDate);
  const jour = x.getUTCDate();
  x.setUTCFullYear(x.getUTCFullYear() + n);
  if (x.getUTCDate() !== jour) x.setUTCDate(0); // 29/02 → 28/02
  return iso(x);
}
function premierDuMoisSuivant(isoDate: string): string {
  const x = d(isoDate);
  return iso(new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 1)));
}
function moisEntre(debut: string, fin: string): number {
  const a = d(debut), b = d(ajouterJours(fin, 1));
  return (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth())
    + (b.getUTCDate() - a.getUTCDate()) / 30;
}

/** Dates de passage de tranche (1er du mois suivant les 18, 21, 26 ans). */
export function datesChangementTranche(dateNaissance: string): { t18: string; t21: string; t26: string } {
  const n = isoDepuisFR(dateNaissance) || dateNaissance;
  return {
    t18: premierDuMoisSuivant(ajouterAns(n, 18)),
    t21: premierDuMoisSuivant(ajouterAns(n, 21)),
    t26: premierDuMoisSuivant(ajouterAns(n, 26)),
  };
}

export function trancheALaDate(dateNaissance: string, isoDate: string): TrancheAge {
  const t = datesChangementTranche(dateNaissance);
  if (isoDate >= t.t26) return '26plus';
  if (isoDate >= t.t21) return '21a25';
  if (isoDate >= t.t18) return '18a20';
  return 'moins18';
}

// ============================================================================
// CALCUL DES PÉRIODES DE RÉMUNÉRATION (format Cerfa : 4 années × 2 périodes)
// ============================================================================
export interface ParametresRemuneration {
  dateNaissance: string;          // ISO ou FR
  dateDebut: string;              // début d'exécution du contrat
  dateFin: string;                // fin du contrat
  /** Année du cycle à laquelle démarre le contrat (D6222-28-1). 1 par défaut. */
  anneeDepart?: number;
  /** SMC mensuel brut applicable (21 ans et +), si supérieur au SMIC. */
  smcMensuel?: number;
  /** Majoration de 15 points (D6222-30). */
  majoration15?: boolean;
  /** Plancher issu du contrat précédent (D6222-29), en % — appliqué si renseigné. */
  plancherTaux?: number;
  /** Durée hebdomadaire (pour proratiser le salaire si < 35 h). */
  heuresHebdo?: number;
  /** SMIC mensuel saisi manuellement (remplace la table, ex. revalorisation pas encore intégrée). */
  smicMensuel?: number;
}

export interface PeriodeRemuneration {
  annee: number;                  // 1 à 4 (ligne du Cerfa)
  anneeCycle: number;             // année d'exécution retenue pour la grille
  du: string;                     // ISO
  au: string;                     // ISO
  taux: number;                   // %
  reference: 'SMIC' | 'SMC';
  tranche: TrancheAge;
  origine: 'grille' | 'plancher contrat précédent';
}

export interface ResultatRemuneration {
  periodes: PeriodeRemuneration[];
  salaireEmbauche: number;        // € brut mensuel
  smicReference: { mensuel: number; depuis: string; provisoire?: boolean; manuel?: boolean };
  alertes: string[];
}

export function calculerRemuneration(p: ParametresRemuneration): ResultatRemuneration {
  const alertes: string[] = [];
  const naissance = isoDepuisFR(p.dateNaissance) || '';
  const debut = isoDepuisFR(p.dateDebut) || '';
  const fin = isoDepuisFR(p.dateFin) || '';
  const smicTable = smicALaDate(debut || new Date().toISOString().slice(0, 10));
  const smic = p.smicMensuel && p.smicMensuel > 0
    ? { mensuel: p.smicMensuel, depuis: smicTable.depuis, manuel: true }
    : smicTable;
  if (!naissance || !debut || !fin || fin < debut) {
    return { periodes: [], salaireEmbauche: 0, smicReference: smic,
      alertes: ['Date de naissance, de début ou de fin de contrat manquante ou incohérente.'] };
  }
  const anneeDepart = Math.max(1, Math.min(4, p.anneeDepart || 1));
  const smcUtile = !!p.smcMensuel && p.smcMensuel > smic.mensuel;
  const t = datesChangementTranche(naissance);
  const bornesAge = [t.t18, t.t21, t.t26];

  const periodes: PeriodeRemuneration[] = [];
  for (let k = 0; k < 4; k++) {
    const debutAnnee = ajouterAns(debut, k);
    if (debutAnnee > fin) break;
    let finAnnee = ajouterJours(ajouterAns(debut, k + 1), -1);
    if (finAnnee > fin) finAnnee = fin;
    const anneeCycle = Math.min(anneeDepart + k, 3); // au-delà : taux de la dernière année (D6222-28)

    // Découpage de l'année aux changements de tranche
    const coupures = bornesAge.filter(b => b > debutAnnee && b <= finAnnee);
    const debuts = [debutAnnee, ...coupures];
    const segments: PeriodeRemuneration[] = debuts.map((du, i) => {
      const au = i < debuts.length - 1 ? ajouterJours(debuts[i + 1], -1) : finAnnee;
      const tranche = trancheALaDate(naissance, du);
      let taux = GRILLE[tranche][anneeCycle - 1] + (p.majoration15 ? 15 : 0);
      let origine: PeriodeRemuneration['origine'] = 'grille';
      if (p.plancherTaux && p.plancherTaux > taux) { taux = p.plancherTaux; origine = 'plancher contrat précédent'; }
      taux = Math.min(100, Math.round(taux * 100) / 100);
      const reference: 'SMIC' | 'SMC' = smcUtile && (tranche === '21a25' || tranche === '26plus') ? 'SMC' : 'SMIC';
      return { annee: k + 1, anneeCycle, du, au, taux, reference, tranche, origine };
    });

    // Fusion des segments identiques (le Cerfa n'offre que 2 périodes par année)
    const fusion: PeriodeRemuneration[] = [];
    for (const s of segments) {
      const prec = fusion[fusion.length - 1];
      if (prec && prec.taux === s.taux && prec.reference === s.reference) prec.au = s.au;
      else fusion.push({ ...s });
    }
    if (fusion.length > 2) alertes.push(`Année ${k + 1} : plus de 2 périodes de taux — seules les 2 premières tiennent sur le Cerfa.`);
    periodes.push(...fusion);
  }
  if (ajouterAns(debut, 4) <= fin) alertes.push('Contrat de plus de 4 ans : le Cerfa ne prévoit que 4 années.');
  if (moisEntre(debut, fin) < 6) alertes.push('Durée inférieure à 6 mois : vérifier la durée minimale du contrat.');

  const premiere = periodes[0];
  const base = premiere?.reference === 'SMC' ? (p.smcMensuel || smic.mensuel) : smic.mensuel;
  const prorata = p.heuresHebdo && p.heuresHebdo > 0 && p.heuresHebdo < 35 ? p.heuresHebdo / 35 : 1;
  const salaireEmbauche = premiere ? Math.round(base * premiere.taux / 100 * prorata * 100) / 100 : 0;
  if (!('manuel' in smic) && smicTable.provisoire) alertes.push(`SMIC de ${smicTable.mensuel.toLocaleString('fr-FR')} € = montant annoncé, à confirmer à la publication du décret.`);
  if (p.heuresHebdo && p.heuresHebdo > 35) alertes.push('Durée > 35 h : les heures supplémentaires ne sont pas incluses dans le salaire à l\'embauche.');

  return { periodes, salaireEmbauche, smicReference: smic, alertes };
}

/** Taux de la dernière période d'un contrat (pour reprendre le plancher D6222-29). */
export function tauxDerniereAnnee(dateNaissance: string, dateDebut: string, dateFin: string, anneeDepart = 1): number | null {
  const r = calculerRemuneration({ dateNaissance, dateDebut, dateFin, anneeDepart });
  return r.periodes.length ? r.periodes[r.periodes.length - 1].taux : null;
}

/** Convertit un salaire brut mensuel perçu en % du SMIC à une date donnée. */
export function tauxDepuisSalaire(salaireBrut: number, isoDate: string): number {
  const smic = smicALaDate(isoDate).mensuel;
  return Math.round(salaireBrut / smic * 10000) / 100;
}

/** Année du cycle de départ (D6222-28-1) : contrat plus court que le cycle. */
export function anneeDepartDepuisDurees(dureeCycleMois: number, dateDebut: string, dateFin: string): number {
  const debut = isoDepuisFR(dateDebut), fin = isoDepuisFR(dateFin);
  if (!dureeCycleMois || !debut || !fin) return 1;
  const ecart = dureeCycleMois - moisEntre(debut, fin);
  return ecart >= 12 ? 1 + Math.floor(ecart / 12) : 1;
}
