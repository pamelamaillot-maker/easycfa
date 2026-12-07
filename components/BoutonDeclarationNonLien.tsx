'use client';

import React, { useState } from 'react';
import { pdf } from '@react-pdf/renderer';
import PdfDeclarationNonLien, { type CandidatNonLien } from './PdfDeclarationNonLien';

// Bouton : génère et télécharge la déclaration de non-lien d'un juré
type Props = {
  jureNom: string;
  jurePrenom: string;
  formation: string;       // ex : "TP Secrétaire Comptable (TP-00402m09)"
  dateSession: string;     // ex : "15/12/2026" ou "15/12/2026 au 17/12/2026"
  lieu?: string;
  candidats: CandidatNonLien[];
  style?: React.CSSProperties;
};

export default function BoutonDeclarationNonLien(p: Props) {
  const [enCours, setEnCours] = useState(false);

  async function generer() {
    if (!p.jureNom.trim() || !p.jurePrenom.trim()) {
      alert('Renseignez le nom et le prénom du juré avant de générer la déclaration.');
      return;
    }
    if (p.candidats.length === 0) {
      alert("Aucun candidat dans la session : ajoutez d'abord les candidats (onglet Candidats).");
      return;
    }
    setEnCours(true);
    try {
      const blob = await pdf(
        <PdfDeclarationNonLien
          jureNom={p.jureNom}
          jurePrenom={p.jurePrenom}
          formation={p.formation}
          dateSession={p.dateSession}
          lieu={p.lieu}
          candidats={p.candidats}
        />
      ).toBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Declaration_non_lien_${p.jureNom.toUpperCase().replace(/\s+/g, '_')}_${p.jurePrenom.replace(/\s+/g, '_')}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (e) {
      console.error('[Non-lien] Erreur génération PDF', e);
      alert('Erreur lors de la génération de la déclaration de non-lien.');
    } finally {
      setEnCours(false);
    }
  }

  return (
    <button onClick={generer} disabled={enCours} style={{ ...p.style, opacity: enCours ? 0.6 : 1, cursor: enCours ? 'wait' : 'pointer' }}>
      {enCours ? '⏳ Génération…' : '📄 Générer la déclaration'}
    </button>
  );
}
