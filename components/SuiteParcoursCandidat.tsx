'use client';

// components/SuiteParcoursCandidat.tsx
// Bloc « Suite de parcours » d'un candidat n'ayant pas obtenu le titre (exigence DEETS 974) :
// saisie de l'entretien, CCP restant à obtenir, actions de préparation, prochaine session,
// génération du PDF à signer, import de la version signée, échéance à 1 mois.

import React, { useState } from 'react';
import { pdf } from '@react-pdf/renderer';
import { supabase } from '../lib/supabaseClient';
import { ccpsDuTP } from '../lib/referentielsTP';
import { INTITULES_TP } from '../lib/dispoJures';
import { resultatCandidat } from '../lib/registreExamens';
import {
  ACTIONS_PREPARATION, ccpRestantsParDefaut, dateFR, dateResultats, echeanceSuite, joursRestants,
  type SuiteParcours,
} from '../lib/suiteParcours';
import PdfSuiteParcours from './PdfSuiteParcours';

const VERT = '#006B68';
const champ: React.CSSProperties = { border: '1.5px solid #e0e0e0', borderRadius: '6px', padding: '5px 7px', fontSize: '11px', width: '100%', boxSizing: 'border-box', backgroundColor: 'white', fontFamily: 'inherit' };
const lbl: React.CSSProperties = { fontSize: '9px', color: '#888', display: 'block', marginBottom: '2px', textTransform: 'uppercase' };
const btn: React.CSSProperties = { backgroundColor: 'white', color: VERT, border: `1.5px solid ${VERT}`, borderRadius: '8px', padding: '5px 10px', fontSize: '11px', fontWeight: 600, cursor: 'pointer' };

type Candidat = {
  id: string; nom?: string; prenom?: string;
  resultatsCcp?: Record<string, string>; entretienFinalSatisfaisant?: boolean; decisionJury?: string;
  dateDeliberation?: string; dateLimiteRepresentation?: string; suiteParcours?: SuiteParcours;
};
type Session = {
  id: string; formation: string; typeSession?: string; ccpVises?: string[]; numeroCERES?: string;
  dateDebut: string; dateFin?: string; dateResultatsCERES?: string;
};

const LIBELLE_RESULTAT: Record<string, string> = {
  partielle: 'Réussite partielle — titre non obtenu',
  echec: 'Échec — titre non obtenu',
  absent: 'Absence — titre non obtenu',
};

function nettoyer(n: string) {
  return n.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9._-]+/g, '_');
}

export default function SuiteParcoursCandidat({
  session, candidat, numeroTP, acquisAnterieurs, sessionsFutures, responsableDefaut, onChange,
}: {
  session: Session;
  candidat: Candidat;
  numeroTP?: string;
  acquisAnterieurs: string[];                       // CCP acquis lors de sessions précédentes
  sessionsFutures: { id: string; libelle: string }[];
  responsableDefaut?: string;
  onChange: (suite: SuiteParcours) => void;
}) {
  const [ouvert, setOuvert] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const sp: SuiteParcours = candidat.suiteParcours ?? {};
  const tous = ccpsDuTP(session.formation);
  const restantsDefaut = ccpRestantsParDefaut(session as never, candidat as never, acquisAnterieurs);
  const restants = sp.ccpRestants ?? restantsDefaut;
  const echeance = echeanceSuite(session as never, candidat as never);
  const jours = joursRestants(echeance);
  const signe = !!sp.signeUrl;
  const resultat = resultatCandidat(session as never, candidat as never);

  const maj = (patch: Partial<SuiteParcours>) => onChange({ ...sp, ccpRestants: restants, ...patch });
  const basculerAction = (a: string) => {
    const set = new Set(sp.actions ?? []);
    if (set.has(a)) set.delete(a); else set.add(a);
    maj({ actions: ACTIONS_PREPARATION.filter(x => set.has(x)) });
  };
  const basculerCcp = (code: string) => {
    const set = new Set(restants);
    if (set.has(code)) set.delete(code); else set.add(code);
    maj({ ccpRestants: tous.map(c => c.code).filter(c => set.has(c)) });
  };

  const couleur = signe ? '#16a34a' : jours !== null && jours < 0 ? '#c53030' : jours !== null && jours <= 7 ? '#c2410c' : '#92400e';

  async function genererPdf() {
    setEnCours(true);
    try {
      const nomCandidat = `${candidat.prenom ?? ''} ${(candidat.nom ?? '').toUpperCase()}`.trim();
      const periode = session.dateFin && session.dateFin !== session.dateDebut ? `du ${session.dateDebut} au ${session.dateFin}` : `le ${session.dateDebut}`;
      const typeSession = (session.typeSession ?? 'titre') === 'titre' ? 'Titre complet' : `Session CCP${(session.ccpVises ?? []).length ? ' — ' + (session.ccpVises ?? []).join(', ') : ''}`;
      const restantsSet = new Set(restants);
      const blob = await pdf(
        <PdfSuiteParcours
          candidat={nomCandidat}
          formationLibelle={INTITULES_TP[session.formation] ?? session.formation}
          numeroTP={numeroTP}
          typeSession={typeSession}
          numeroCeres={session.numeroCERES}
          periodeSession={periode}
          dateResultats={dateFR(dateResultats(session as never, candidat as never))}
          resultat={LIBELLE_RESULTAT[resultat] ?? 'Titre non obtenu'}
          ccpObtenus={tous.filter(c => !restantsSet.has(c.code))}
          ccpRestants={tous.filter(c => restantsSet.has(c.code))}
          dateEntretien={sp.dateEntretien ? new Date(sp.dateEntretien).toLocaleDateString('fr-FR') : ''}
          menePar={sp.menePar ?? responsableDefaut ?? ''}
          actions={sp.actions ?? []}
          actionsDetail={sp.actionsDetail}
          prochaineSession={sp.prochaineSessionLibelle ?? ''}
          dateLimiteRepresentation={candidat.dateLimiteRepresentation ? new Date(candidat.dateLimiteRepresentation).toLocaleDateString('fr-FR') : undefined}
          observations={sp.observations}
          logoSrc="/logo-pamoi.png"
        />
      ).toBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Suite_parcours_${nettoyer(candidat.nom ?? '')}_${nettoyer(candidat.prenom ?? '')}_${session.formation}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (e) {
      console.error('[Suite de parcours] Erreur PDF', e);
      alert('Erreur lors de la génération de la suite de parcours.');
    } finally {
      setEnCours(false);
    }
  }

  async function importerSigne(f: File) {
    const chemin = `${session.id}/suite-parcours/${candidat.id}_${Date.now()}_${nettoyer(f.name)}`;
    const { error } = await supabase.storage.from('examens').upload(chemin, f, { upsert: true });
    if (error) { alert('Erreur : ' + error.message); return; }
    const { data, error: e2 } = await supabase.storage.from('examens').createSignedUrl(chemin, 60 * 60 * 24 * 365);
    if (e2 || !data) { alert('Erreur : ' + (e2?.message ?? 'lien indisponible')); return; }
    maj({ signeNom: f.name, signeUrl: data.signedUrl, signeChemin: chemin, dateSignature: sp.dateSignature ?? new Date().toISOString().slice(0, 10) });
  }

  return (
    <div style={{ marginTop: '10px', padding: '8px 10px', borderRadius: '8px', backgroundColor: signe ? '#e6f4f1' : '#fffaf0', border: `1px solid ${signe ? VERT : '#C8A23A'}` }}>
      <div onClick={() => setOuvert(o => !o)} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', gap: '8px', flexWrap: 'wrap' }}>
        <div style={{ fontSize: '10px', fontWeight: 700, color: VERT, textTransform: 'uppercase' }}>🧭 Suite de parcours (titre non obtenu)</div>
        <div style={{ fontSize: '11px', fontWeight: 700, color: couleur }}>
          {signe ? `✅ Signée le ${sp.dateSignature ? new Date(sp.dateSignature).toLocaleDateString('fr-FR') : '—'}`
            : jours !== null && jours < 0 ? `🔴 Échéance dépassée (${dateFR(echeance)})`
            : `⏳ À faire signer avant le ${dateFR(echeance)}${jours !== null ? ` (J-${jours})` : ''}`}
          <span style={{ marginLeft: '8px', color: '#888', fontWeight: 400 }}>{ouvert ? '▲' : '▼'}</span>
        </div>
      </div>

      {ouvert && (
        <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '150px 1fr', gap: '8px' }}>
            <div>
              <label style={lbl}>Date de l&apos;entretien</label>
              <input type="date" style={champ} value={sp.dateEntretien ?? ''} onChange={e => maj({ dateEntretien: e.target.value })} />
            </div>
            <div>
              <label style={lbl}>Entretien mené par</label>
              <input style={champ} value={sp.menePar ?? ''} placeholder={responsableDefaut || 'Prénom NOM, fonction'} onChange={e => maj({ menePar: e.target.value })} />
            </div>
          </div>

          <div>
            <label style={lbl}>CCP restant à obtenir (pré-coché d&apos;après les résultats)</label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
              {tous.map(c => (
                <label key={c.code} style={{ display: 'flex', gap: '6px', fontSize: '11px', alignItems: 'flex-start', cursor: 'pointer' }}>
                  <input type="checkbox" checked={restants.includes(c.code)} onChange={() => basculerCcp(c.code)} />
                  <span><b style={{ color: VERT }}>{c.code}</b> — {c.intitule}{!restantsDefaut.includes(c.code) && <span style={{ color: '#16a34a' }}> (acquis)</span>}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label style={lbl}>Actions de préparation</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '3px 10px' }}>
              {ACTIONS_PREPARATION.map(a => (
                <label key={a} style={{ display: 'flex', gap: '6px', fontSize: '11px', alignItems: 'flex-start', cursor: 'pointer' }}>
                  <input type="checkbox" checked={(sp.actions ?? []).includes(a)} onChange={() => basculerAction(a)} />{a}
                </label>
              ))}
            </div>
            <textarea style={{ ...champ, marginTop: '5px' }} rows={2} value={sp.actionsDetail ?? ''} placeholder="Précisions, calendrier, autre action…" onChange={e => maj({ actionsDetail: e.target.value })} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <div>
              <label style={lbl}>Prochaine session envisagée</label>
              <select style={champ} value={sp.prochaineSessionId ?? ''} onChange={e => {
                const s = sessionsFutures.find(x => x.id === e.target.value);
                maj({ prochaineSessionId: e.target.value || undefined, prochaineSessionLibelle: s ? s.libelle : '' });
              }}>
                <option value="">— Choisir une session planifiée —</option>
                {sessionsFutures.map(s => <option key={s.id} value={s.id}>{s.libelle}</option>)}
              </select>
            </div>
            <div>
              <label style={lbl}>…ou date / précision libre</label>
              <input style={champ} value={sp.prochaineSessionLibelle ?? ''} placeholder="ex. session CCP de mars 2027" onChange={e => maj({ prochaineSessionLibelle: e.target.value, prochaineSessionId: undefined })} />
            </div>
          </div>

          <div>
            <label style={lbl}>Observations</label>
            <textarea style={champ} rows={2} value={sp.observations ?? ''} onChange={e => maj({ observations: e.target.value })} />
          </div>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            <button onClick={genererPdf} disabled={enCours} style={{ ...btn, opacity: enCours ? 0.6 : 1 }}>{enCours ? '⏳ Génération…' : '📄 Générer le document à signer'}</button>
            <label style={{ ...btn, display: 'inline-block' }}>
              📎 {signe ? 'Remplacer la version signée' : 'Importer la version signée'}
              <input type="file" accept=".pdf,.jpg,.jpeg,.png" style={{ display: 'none' }} onChange={ev => { const f = ev.target.files?.[0]; ev.target.value = ''; if (f) importerSigne(f); }} />
            </label>
            {signe && <a href={sp.signeUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: '11px', color: VERT, fontWeight: 600, textDecoration: 'underline' }}>✅ {sp.signeNom}</a>}
            {signe && (
              <span style={{ display: 'flex', gap: '4px', alignItems: 'center', fontSize: '10px', color: '#666' }}>
                signée le
                <input type="date" style={{ ...champ, width: '130px' }} value={sp.dateSignature ?? ''} onChange={e => maj({ dateSignature: e.target.value })} />
              </span>
            )}
          </div>
          <div style={{ fontSize: '10px', color: '#888' }}>
            À formaliser dans le mois suivant les résultats ({dateFR(dateResultats(session as never, candidat as never))} → {dateFR(echeance)}), signée par le candidat et conservée dans son dossier.
          </div>
        </div>
      )}
    </div>
  );
}
