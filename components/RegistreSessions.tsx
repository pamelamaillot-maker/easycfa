'use client';

// components/RegistreSessions.tsx
// Registre annuel des sessions d'examen : tableau à l'écran + export PDF (A4 paysage).

import React, { useMemo, useState } from 'react';
import { pdf } from '@react-pdf/renderer';
import PdfRegistreSessions from './PdfRegistreSessions';
import PdfRegistreArchivage from './PdfRegistreArchivage';
import { construireRegistre, totaux, anneesDisponibles, type SessionRegistre } from '../lib/registreExamens';
import { INTITULES_TP } from '../lib/dispoJures';

const VERT = '#006B68';
const OR = '#C8A23A';
const btn: React.CSSProperties = { backgroundColor: VERT, color: 'white', border: 'none', borderRadius: '8px', padding: '8px 14px', fontSize: '12px', fontWeight: 600, cursor: 'pointer' };
const btnLight: React.CSSProperties = { ...btn, backgroundColor: 'white', color: VERT, border: `1.5px solid ${VERT}` };
const th: React.CSSProperties = { padding: '6px 8px', fontSize: '10px', fontWeight: 700, color: VERT, textAlign: 'left', borderBottom: `2px solid ${VERT}`, whiteSpace: 'nowrap', position: 'sticky', top: 0, backgroundColor: '#e6f0ef' };
const td: React.CSSProperties = { padding: '6px 8px', fontSize: '11px', verticalAlign: 'top', borderBottom: '1px solid #eee' };
const num: React.CSSProperties = { ...td, textAlign: 'center' };
const pc = (t: number | null) => (t === null ? '—' : `${String(t).replace('.', ',')} %`);
const couleurTaux = (t: number | null) => t === null ? '#aaa' : t >= 80 ? '#16a34a' : t >= 50 ? OR : '#e53e3e';

export default function RegistreSessions({
  sessions, formations, responsables, emailUtilisateur, onOuvrirSession, onFermer,
}: {
  sessions: SessionRegistre[];
  formations: Record<string, { label: string; numero: string }>;
  responsables: { id: string; nom: string; prenom: string }[];
  emailUtilisateur?: string;
  onOuvrirSession?: (id: string) => void;
  onFermer: () => void;
}) {
  const annees = useMemo(() => anneesDisponibles(sessions), [sessions]);
  const anneeCourante = String(new Date().getFullYear());
  const [annee, setAnnee] = useState(annees.includes(anneeCourante) ? anneeCourante : annees[0] ?? anneeCourante);
  const [enCours, setEnCours] = useState(false);
  const [enCoursArch, setEnCoursArch] = useState(false);

  const lignes = useMemo(() => construireRegistre(sessions, annee, formations, INTITULES_TP, responsables), [sessions, annee, formations, responsables]);
  const t = useMemo(() => totaux(lignes), [lignes]);

  async function exporter() {
    setEnCours(true);
    try {
      const blob = await pdf(
        <PdfRegistreSessions annee={annee} lignes={lignes} totaux={t}
          genereLe={new Date().toLocaleDateString('fr-FR')} genereParEmail={emailUtilisateur} logoSrc="/logo-pamoi.png" />
      ).toBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Registre_sessions_examen_${annee}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (e) {
      console.error('[Registre] Erreur PDF', e);
      alert('Erreur lors de la génération du registre PDF.');
    } finally {
      setEnCours(false);
    }
  }

  // Registre d'archivage : toutes les années, de la plus ancienne à la plus récente.
  async function exporterArchivage() {
    setEnCoursArch(true);
    try {
      const toutes = [...annees].sort().flatMap(a => construireRegistre(sessions, a, formations, INTITULES_TP, responsables));
      const blob = await pdf(
        <PdfRegistreArchivage lignes={toutes} genereLe={new Date().toLocaleDateString('fr-FR')}
          genereParEmail={emailUtilisateur} logoSrc="/logo-pamoi.png" />
      ).toBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Registre_archivage_sessions_examen.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (e) {
      console.error('[Registre archivage] Erreur PDF', e);
      alert("Erreur lors de la génération du registre d'archivage.");
    } finally {
      setEnCoursArch(false);
    }
  }

  return (
    <div onClick={onFermer} style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
      <div onClick={e => e.stopPropagation()} style={{ backgroundColor: 'white', borderRadius: '12px', padding: '20px', width: 'min(1300px, 96vw)', maxHeight: '92vh', display: 'flex', flexDirection: 'column', boxShadow: '0 8px 32px rgba(0,0,0,0.2)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '12px' }}>
          <div>
            <h2 style={{ fontSize: '17px', fontWeight: 800, color: VERT, margin: 0 }}>📒 Registre des sessions d&apos;examen</h2>
            <div style={{ fontSize: '11px', color: '#888' }}>Sessions par date de début, archivées comprises — contrôle DEETS, Qualiopi et suivi interne</div>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <select value={annee} onChange={e => setAnnee(e.target.value)} style={{ border: '1.5px solid #e0e0e0', borderRadius: '8px', padding: '7px 10px', fontSize: '13px', fontWeight: 700, color: VERT }}>
              {(annees.length ? annees : [anneeCourante]).map(a => <option key={a} value={a}>{a}</option>)}
            </select>
            <button onClick={exporter} disabled={enCours} style={{ ...btn, opacity: enCours ? 0.6 : 1 }}>{enCours ? '⏳ Génération…' : '🖨️ Exporter en PDF'}</button>
            <button onClick={exporterArchivage} disabled={enCoursArch} style={{ ...btnLight, opacity: enCoursArch ? 0.6 : 1 }}>{enCoursArch ? '⏳ Génération…' : "🗄️ Registre d'archivage"}</button>
            <button onClick={onFermer} style={btnLight}>Fermer</button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '8px', marginBottom: '12px' }}>
          {[
            { v: t.sessions, l: t.annulees ? `sessions (+ ${t.annulees} annulée${t.annulees > 1 ? 's' : ''})` : 'sessions' }, { v: t.inscrits, l: 'inscrits' }, { v: t.presents, l: 'présents' },
            { v: t.titres, l: 'titres obtenus' }, { v: t.partielles, l: 'réussites partielles' }, { v: t.echecs, l: 'échecs' },
            { v: pc(t.taux), l: 'taux de réussite', c: couleurTaux(t.taux) },
          ].map((x, i) => (
            <div key={i} style={{ backgroundColor: '#EAF4F3', borderRadius: '8px', padding: '8px', textAlign: 'center' }}>
              <div style={{ fontSize: '18px', fontWeight: 800, color: x.c ?? VERT }}>{x.v}</div>
              <div style={{ fontSize: '10px', color: '#666' }}>{x.l}</div>
            </div>
          ))}
        </div>

        <div style={{ overflow: 'auto', border: '1px solid #eee', borderRadius: '8px' }}>
          <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: '1150px' }}>
            <thead>
              <tr>
                <th style={th}>Titre / session</th><th style={th}>CERES</th><th style={th}>Dates</th><th style={th}>Statut</th>
                <th style={th}>Responsables</th><th style={th}>Jury</th>
                <th style={{ ...th, textAlign: 'center' }}>Insc.</th><th style={{ ...th, textAlign: 'center' }}>Prés.</th>
                <th style={{ ...th, textAlign: 'center' }}>Titre</th><th style={{ ...th, textAlign: 'center' }}>Part.</th>
                <th style={{ ...th, textAlign: 'center' }}>Éch.</th><th style={{ ...th, textAlign: 'center' }}>Abs.</th>
                <th style={{ ...th, textAlign: 'center' }}>Taux</th><th style={th}>Suivi des PV</th>
              </tr>
            </thead>
            <tbody>
              {lignes.length === 0 && (
                <tr><td colSpan={14} style={{ ...td, textAlign: 'center', color: '#888', padding: '20px' }}>Aucune session d&apos;examen en {annee}.</td></tr>
              )}
              {lignes.map((l, i) => (
                <tr key={l.id} onClick={() => onOuvrirSession?.(l.id)} title="Ouvrir la session"
                  style={{ backgroundColor: l.annulee ? '#fdf2f2' : i % 2 ? '#fafafa' : 'white', opacity: l.annulee ? 0.75 : 1, cursor: onOuvrirSession ? 'pointer' : 'default' }}>
                  <td style={td}>
                    <div style={{ fontWeight: 700, color: VERT }}>{l.formation} — {l.formationLibelle}</div>
                    <div style={{ fontSize: '10px', color: '#888' }}>{l.numeroTP} · {l.typeSession}</div>
                  </td>
                  <td style={td}>
                    {l.numeroCeres ? <b>{l.numeroCeres}</b> : <span style={{ color: '#c53030' }}>à saisir</span>}
                    {l.dateCreationCeres && <div style={{ fontSize: '10px', color: '#888' }}>créée le {l.dateCreationCeres}</div>}
                  </td>
                  <td style={{ ...td, whiteSpace: 'nowrap' }}>{l.dateDebut}{l.dateFin && l.dateFin !== l.dateDebut ? <div>→ {l.dateFin}</div> : null}</td>
                  <td style={td}>{l.annulee ? <span style={{ color: '#c53030', fontWeight: 700 }} title={l.libelleAnnulation}>🚫 {l.libelleAnnulation.split(' — ')[0]}</span> : l.statut}{l.annulee && l.libelleAnnulation.includes(' — ') && <div style={{ fontSize: '10px', color: '#7f1d1d' }}>{l.libelleAnnulation.split(' — ').slice(1).join(' — ')}</div>}{l.archive && <div style={{ fontSize: '10px', color: '#888' }}>archivée</div>}</td>
                  <td style={{ ...td, fontSize: '10px' }}>
                    {l.responsable ? <div>R : {l.responsable}</div> : <div style={{ color: '#c53030' }}>Responsable non désigné</div>}
                    {l.suppleant && <div>S : {l.suppleant}</div>}
                    {l.surveillant && <div style={{ color: '#888' }}>Surv. : {l.surveillant}</div>}
                    {l.responsable && !l.saisisCeres && <div style={{ color: '#c53030' }}>non déclaré CERES</div>}
                  </td>
                  <td style={{ ...td, fontSize: '10px' }}>{l.jures.length ? l.jures.map((j, k) => <div key={k}>{j}</div>) : <span style={{ color: '#c53030' }}>—</span>}</td>
                  {l.annulee ? <td colSpan={7} style={{ ...td, textAlign: 'center', color: '#c53030', fontStyle: 'italic' }}>Hors résultats</td> : <>
                  <td style={num}>{l.inscrits}</td><td style={num}>{l.presents}</td>
                  <td style={{ ...num, fontWeight: 700 }}>{l.titres}</td><td style={num}>{l.partielles}</td>
                  <td style={num}>{l.echecs}</td>
                  <td style={num}>{l.absents}{l.nonRenseignes ? <div style={{ fontSize: '9px', color: '#c2410c' }}>{l.nonRenseignes} non saisi(s)</div> : null}</td>
                  <td style={{ ...num, fontWeight: 800, color: couleurTaux(l.taux) }}>{pc(l.taux)}</td></>}
                  <td style={{ ...td, fontSize: '10px', whiteSpace: 'nowrap' }}>
                    <div>Envoi : {l.envoiPV || '—'}</div>
                    <div>PV validé reçu : {l.receptionPV || '—'}</div>
                    {l.receptionPV && <div>Affichage : {l.affichageDu} → {l.affichageAu}</div>}
                    {l.detruitLe ? <div style={{ color: '#888' }}>Détruit le {l.detruitLe}</div>
                      : l.destructionPrevue && <div style={{ color: '#888' }}>Destruction : {l.destructionPrevue}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ fontSize: '10px', color: '#888', marginTop: '8px' }}>
          Taux de réussite = (titres obtenus + réussites partielles) / présents. Session CCP : seuls les CCP visés comptent. Sessions annulées ou non validées par la DEETS : listées pour la traçabilité, hors résultats et hors totaux. Cliquez sur une ligne pour ouvrir la session.
        </div>
      </div>
    </div>
  );
}
