'use client';

// components/BoutonDestructionDTE.tsx
// Génère le procès-verbal de destruction des DTE de la session (PDF A4 à imprimer et signer).

import React, { useState } from 'react';
import { pdf } from '@react-pdf/renderer';
import PdfDestructionDTE from './PdfDestructionDTE';
import { INTITULES_TP } from '../lib/dispoJures';

type Props = {
  session: {
    formation: string;
    typeSession?: string;
    ccpVises?: string[];
    numeroCERES?: string;
    dateDebut: string;
    dateFin?: string;
    lieu?: string;
    candidats?: unknown[];
    jures?: { nom?: string; prenom?: string; confirme?: boolean }[];
  };
  numeroTP?: string;
  responsable?: string;
  surveillant?: string;
  style?: React.CSSProperties;
};

export default function BoutonDestructionDTE({ session, numeroTP, responsable, surveillant, style }: Props) {
  const [enCours, setEnCours] = useState(false);

  async function generer() {
    setEnCours(true);
    try {
      const jures = session.jures ?? [];
      const confirmes = jures.filter(j => j.confirme);
      const noms = (confirmes.length ? confirmes : jures).map(j => `${j.prenom ?? ''} ${(j.nom ?? '').toUpperCase()}`.trim()).filter(Boolean);
      const typeSession = (session.typeSession ?? 'titre') === 'titre'
        ? 'Titre complet'
        : `Session CCP${(session.ccpVises ?? []).length ? ' — ' + (session.ccpVises ?? []).join(', ') : ''}`;
      const blob = await pdf(
        <PdfDestructionDTE
          formationLibelle={INTITULES_TP[session.formation] ?? session.formation}
          numeroTP={numeroTP}
          typeSession={typeSession}
          numeroCeres={session.numeroCERES}
          dateDebut={session.dateDebut}
          dateFin={session.dateFin}
          lieu={session.lieu}
          nbCandidats={(session.candidats ?? []).length}
          responsable={responsable}
          jures={noms}
          surveillant={surveillant}
          logoSrc="/logo-pamoi.png"
        />
      ).toBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `PV_destruction_DTE_${session.formation}_${session.dateDebut.replace(/\//g, '-')}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (e) {
      console.error('[PV destruction DTE] Erreur génération PDF', e);
      alert('Erreur lors de la génération du PV de destruction des DTE.');
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div style={{ backgroundColor: '#fafafa', borderRadius: '8px', padding: '10px 12px', border: '1px solid #e0e0e0' }}>
      <div style={{ fontSize: '12px', fontWeight: 700, color: '#006B68', marginBottom: '4px' }}>🗑️ Destruction des DTE en fin de session</div>
      <div style={{ fontSize: '11px', color: '#555', marginBottom: '8px' }}>
        Les DTE utilisés et non utilisés sont détruits dès la fin de la session, sauf les grilles d&apos;évaluation remplies par le jury.
        Imprimez le PV avant la session : il est rempli et signé par le responsable de session et les membres du jury, puis conservé au dossier de session.
      </div>
      <button onClick={generer} disabled={enCours} style={{ ...style, opacity: enCours ? 0.6 : 1, cursor: enCours ? 'wait' : 'pointer' }}>
        {enCours ? '⏳ Génération…' : '📄 Générer le PV de destruction des DTE'}
      </button>
    </div>
  );
}
