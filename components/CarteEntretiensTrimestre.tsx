'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { chargerApprentis } from '../data/apprentisSupabase';

// ============================================================================
// Tableau de bord — Entretiens de suivi à effectuer (Qualiopi Ind. 11/13/14)
// Règles (identiques au module Entretiens) :
//   • entretien à 6 mois        = début du contrat + 6 mois
//   • entretien 2 mois avant fin = fin du contrat − 2 mois
// Affiche : les entretiens dont la date est dépassée (en orange, en tête) + ceux des 3 prochains mois,
// pour les contrats en cours (non archivés, fin de contrat non dépassée),
// sauf ceux marqués « fait » ou « nonFait ». Un report (dateReport) remplace la date prévue.
// ============================================================================

type Ligne = {
  apprenantId: string;
  nom: string;
  prenom: string;
  formation: string;
  entreprise: string;
  type: '6mois' | '2moisAvantFin';
  echeance: Date;
  reporte: boolean;
};

const LIBELLE_TYPE: Record<Ligne['type'], string> = {
  '6mois': 'Entretien à 6 mois',
  '2moisAvantFin': 'Entretien 2 mois avant la fin',
};

function lireDateSouple(v?: string | null): Date | null {
  if (!v) return null;
  const t = String(v);
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
  return null;
}

function ajouterMois(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth() + n, d.getDate());
}

export default function CarteEntretiensTrimestre() {
  const [lignes, setLignes] = useState<Ligne[]>([]);
  const [chargement, setChargement] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [apprentis, { data: entretiens, error }] = await Promise.all([
          chargerApprentis(),
          supabase.from('entretiens').select('apprenantId, type, statut, datePrevue, dateReport'),
        ]);
        if (error) console.error('[Entretiens trimestre] Lecture entretiens', error.message);

        const auj = new Date(); auj.setHours(0, 0, 0, 0);
        const limite = ajouterMois(auj, 3);
        const res: Ligne[] = [];

        for (const a of apprentis as any[]) {
          if (a.archive || a.statut !== 'En cours') continue;
          const debut = lireDateSouple(a.dateDebutContrat);
          const fin = lireDateSouple(a.dateFinContrat);
          if (!debut || !fin || fin < auj) continue;

          const echeances: { type: Ligne['type']; date: Date }[] = [
            { type: '6mois', date: ajouterMois(debut, 6) },
            { type: '2moisAvantFin', date: ajouterMois(fin, -2) },
          ];
          for (const e of echeances) {
            const ent = (entretiens ?? []).find((x: any) => x.apprenantId === a.id && x.type === e.type);
            // « fait » ou « nonFait » (clôturé avec motif) : rien à prévoir — même règle que la carte « en retard »
            if (ent?.statut === 'fait' || ent?.statut === 'nonFait') continue;
            const report = lireDateSouple(ent?.dateReport);
            const date = report ?? lireDateSouple(ent?.datePrevue) ?? e.date;
            // Date dépassée et entretien non fait : affiché en orange, en tête de liste
            if (date > limite) continue;
            res.push({
              apprenantId: a.id, nom: a.nom ?? '', prenom: a.prenom ?? '', formation: a.formation ?? '',
              entreprise: a.entreprise ?? '', type: e.type, echeance: date, reporte: !!report,
            });
          }
        }
        res.sort((x, y) => x.echeance.getTime() - y.echeance.getTime());
        setLignes(res);
      } catch (e) {
        console.error('[Entretiens trimestre] Erreur', e);
      } finally {
        setChargement(false);
      }
    })();
  }, []);

  const auj = new Date(); auj.setHours(0, 0, 0, 0);
  const enRetard = lignes.filter(l => l.echeance < auj);
  const aVenir = lignes.filter(l => l.echeance >= auj);

  const ligneUI = (l: Ligne, retard: boolean) => (
    <a key={l.apprenantId + l.type} href={`/apprenants/${l.apprenantId}`}
      style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', padding: '7px 10px', borderRadius: '8px', marginBottom: '4px', textDecoration: 'none', backgroundColor: retard ? '#fff4e5' : '#fafafa', border: `1px solid ${retard ? '#ea580c' : '#e0e0e0'}` }}>
      <div>
        <div style={{ fontSize: '12px', fontWeight: 700, color: '#333' }}>{l.prenom} {l.nom} <span style={{ color: '#888', fontWeight: 400 }}>· {l.formation} · {l.entreprise || '—'}</span></div>
        <div style={{ fontSize: '10px', color: '#888' }}>{LIBELLE_TYPE[l.type]}{l.reporte ? ' (reporté)' : ''}</div>
      </div>
      <span style={{ fontSize: '11px', fontWeight: 700, color: retard ? '#ea580c' : '#006B68', whiteSpace: 'nowrap' }}>
        {retard ? '🟠 Prévu le ' : ''}{l.echeance.toLocaleDateString('fr-FR')}
      </span>
    </a>
  );

  return (
    <div style={{ backgroundColor: 'white', borderRadius: '12px', padding: '16px', borderTop: '4px solid #006B68' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '10px' }}>
        <div style={{ fontSize: '14px', fontWeight: 800, color: '#006B68' }}>🗓️ Entretiens de suivi — 3 prochains mois</div>
        <div style={{ fontSize: '11px', color: '#888' }}>{aVenir.length} à venir{enRetard.length ? ` · ` : ''}{enRetard.length ? <span style={{ color: '#ea580c', fontWeight: 700 }}>{enRetard.length} en retard</span> : null}</div>
      </div>
      {chargement ? (
        <div style={{ fontSize: '12px', color: '#888', fontStyle: 'italic' }}>Chargement…</div>
      ) : lignes.length === 0 ? (
        <div style={{ fontSize: '12px', color: '#16a34a', fontWeight: 600 }}>✅ Aucun entretien à prévoir dans les 3 prochains mois.</div>
      ) : (
        <div style={{ maxHeight: '360px', overflowY: 'auto' }}>
          {enRetard.length > 0 && (
            <>
              <div style={{ fontSize: '10px', fontWeight: 700, color: '#ea580c', textTransform: 'uppercase', margin: '2px 0 4px' }}>⚠️ Date dépassée — à faire en priorité</div>
              {enRetard.map(l => ligneUI(l, true))}
            </>
          )}
          {aVenir.length > 0 && (
            <>
              <div style={{ fontSize: '10px', fontWeight: 700, color: '#006B68', textTransform: 'uppercase', margin: '8px 0 4px' }}>À venir</div>
              {aVenir.map(l => ligneUI(l, false))}
            </>
          )}
        </div>
      )}
      <div style={{ fontSize: '10px', color: '#888', marginTop: '8px', fontStyle: 'italic' }}>
        Qualiopi — entretien à 6 mois (début du contrat + 6 mois) et 2 mois avant la fin du contrat. Cliquer pour ouvrir la fiche.
      </div>
    </div>
  );
}
