'use client';

// components/BoutonAffichageResultats.tsx
// Génère l'affiche des réussites d'une session d'examen (PDF A4 à imprimer),
// à afficher dans le centre pendant 1 mois à compter de la réception du PV validé par la DEETS.

import React, { useState } from 'react';
import { pdf } from '@react-pdf/renderer';
import PdfAffichageResultats, { type LigneAffichage } from './PdfAffichageResultats';
import { ccpsDuTP } from '../lib/referentielsTP';
import { INTITULES_TP } from '../lib/dispoJures';

type CandidatSession = { nom?: string; prenom?: string; resultatsCcp?: Record<string, string> };

type Props = {
  session: {
    formation: string;
    typeSession?: string;
    ccpVises?: string[];
    numeroCERES?: string;
    dateDebut: string;
    dateFin?: string;
    lieu?: string;
    pvReceptionDeets?: string;
    candidats?: CandidatSession[];
  };
  numeroTP?: string;
  responsable?: string;
  style?: React.CSSProperties;
};

/** 'JJ/MM/AAAA' → même jour le mois suivant (ou dernier jour du mois suivant), au format JJ/MM/AAAA. */
export function plusUnMois(fr: string): string {
  const m = fr.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return '';
  const j = Number(m[1]), mo = Number(m[2]), a = Number(m[3]);
  const annee = mo === 12 ? a + 1 : a;
  const mois = mo === 12 ? 1 : mo + 1;
  const dernier = new Date(annee, mois, 0).getDate();
  const jour = Math.min(j, dernier);
  return `${String(jour).padStart(2, '0')}/${String(mois).padStart(2, '0')}/${annee}`;
}

/** 'AAAA-MM-JJ' ou 'JJ/MM/AAAA' → 'JJ/MM/AAAA' */
function versFR(d?: string): string {
  if (!d) return '';
  const iso = d.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  const fr = d.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  return fr ? `${fr[1].padStart(2, '0')}/${fr[2].padStart(2, '0')}/${fr[3]}` : d;
}

/** Candidats ayant validé le titre ou au moins un CCP lors de la session. */
export function lignesReussite(session: Props['session']): LigneAffichage[] {
  const tous = ccpsDuTP(session.formation);
  const typeSession = session.typeSession ?? 'titre';
  // Session CCP : seuls les CCP visés par cette session comptent (un CCP acquis lors
  // d'une session antérieure ne doit pas apparaître comme réussite de celle-ci).
  const ccps = typeSession === 'titre' ? tous : tous.filter(x => (session.ccpVises ?? []).includes(x.code));
  const res: LigneAffichage[] = [];
  for (const c of session.candidats ?? []) {
    const r = c.resultatsCcp ?? {};
    const obtenus = ccps.filter(x => r[x.code] === 'obtenu');
    if (obtenus.length === 0) continue;
    const titreObtenu = typeSession === 'titre' && tous.length > 0 && obtenus.length === tous.length;
    res.push({
      nom: (c.nom ?? '').trim(),
      prenom: (c.prenom ?? '').trim(),
      titreObtenu,
      ccpObtenus: obtenus.map(x => ({ code: x.code, intitule: x.intitule })),
    });
  }
  return res;
}

export default function BoutonAffichageResultats({ session, numeroTP, responsable, style }: Props) {
  const [enCours, setEnCours] = useState(false);
  const dateRecep = versFR(session.pvReceptionDeets);
  // L'affichage ne peut pas commencer avant le jour où le document est généré :
  // si le PV a été reçu plus tôt, la période d'un mois part d'aujourd'hui (pas d'antidatage).
  const auj = new Date();
  const aujFR = `${String(auj.getDate()).padStart(2, '0')}/${String(auj.getMonth() + 1).padStart(2, '0')}/${auj.getFullYear()}`;
  const versNum = (fr: string) => { const m = fr.match(/^(\d{2})\/(\d{2})\/(\d{4})$/); return m ? Number(m[3] + m[2] + m[1]) : 0; };
  const dateDebutAff = dateRecep && versNum(aujFR) > versNum(dateRecep) ? aujFR : dateRecep;
  const dateFin = plusUnMois(dateDebutAff);
  const lignes = lignesReussite(session);
  const sansResultat = (session.candidats ?? []).filter(c => !Object.values(c.resultatsCcp ?? {}).some(Boolean)).length;

  async function generer() {
    if (!dateRecep || !dateFin) {
      alert('Renseignez d’abord la date de réception des PV validés par la DEETS (bloc « 📥 Réception PV validés par DEETS »).');
      return;
    }
    if (sansResultat > 0 && !confirm(`${sansResultat} candidat(s) n’ont aucun résultat CCP saisi (onglet Candidats). Générer l’affiche quand même ?`)) return;
    setEnCours(true);
    try {
      const blob = await pdf(
        <PdfAffichageResultats
          formationLibelle={INTITULES_TP[session.formation] ?? session.formation}
          numeroTP={numeroTP}
          typeSession={(session.typeSession ?? 'titre') as 'titre' | 'ccp' | 'ccs'}
          numeroCeres={session.numeroCERES}
          dateDebut={session.dateDebut}
          dateFin={session.dateFin}
          lieu={session.lieu}
          dateReceptionPV={dateRecep}
          dateFinAffichage={dateFin}
          dateDebutAffichage={dateDebutAff}
          responsable={responsable}
          lignes={lignes}
          logoSrc="/logo-pamoi.png"
        />
      ).toBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Affichage_resultats_${session.formation}_${session.dateDebut.replace(/\//g, '-')}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (e) {
      console.error('[Affichage résultats] Erreur génération PDF', e);
      alert('Erreur lors de la génération de l’affiche des résultats.');
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div style={{ backgroundColor: dateRecep ? '#fffaf0' : '#fafafa', borderRadius: '8px', padding: '10px 12px', border: `1px solid ${dateRecep ? '#C8A23A' : '#e0e0e0'}` }}>
      <div style={{ fontSize: '12px', fontWeight: 700, color: '#006B68', marginBottom: '4px' }}>📢 Affichage des réussites dans le centre (1 mois)</div>
      <div style={{ fontSize: '11px', color: '#555', marginBottom: '8px' }}>
        {dateRecep
          ? <>À afficher <strong>du {dateRecep} au {dateFin}</strong> — {lignes.length} candidat(s) ayant validé le titre ou un CCP. Seules les réussites sont affichées (règlement général des sessions, point 4.3).</>
          : <>Disponible dès que la date de réception des PV validés par la DEETS est renseignée ci-dessus.</>}
      </div>
      <button onClick={generer} disabled={enCours || !dateRecep}
        style={{ ...style, opacity: enCours || !dateRecep ? 0.5 : 1, cursor: enCours ? 'wait' : !dateRecep ? 'not-allowed' : 'pointer' }}>
        {enCours ? '⏳ Génération…' : '🖨️ Générer l’affiche des résultats (PDF)'}
      </button>
    </div>
  );
}
