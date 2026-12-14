'use client';

// components/DemandeDispoJures.tsx
// Demandes de disponibilité des jurés pour une session d'examen :
//  - sélection multiple des jurés éligibles (habilitation valable à la date de session) ;
//  - envoi d'un e-mail individuel par juré, avec lien de réponse ;
//  - suivi des réponses, relance des jurés sans réponse, ajout au jury des disponibles.
// La confirmation des 2 jurés retenus reste manuelle (case « Confirmé » de la session).

import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { cleJure, type Jure as JureDb } from '../data/juresSupabase';
import { juresEligibles, isoVersFR, LIBELLES_STATUT, INTITULES_TP, type DemandeDispo } from '../lib/dispoJures';

function dateHeureFR(iso: string): string {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? iso : d.toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Indian/Reunion' });
}
import type { JureSession } from './SelecteurJure';

const C = { primary: '#006B68', or: '#C8A23A', fond: '#EAF4F3' };
const champ: React.CSSProperties = { border: '1.5px solid #e0e0e0', borderRadius: '8px', padding: '6px 9px', fontSize: '12px', width: '100%', boxSizing: 'border-box', backgroundColor: 'white' };
const btn: React.CSSProperties = { backgroundColor: C.primary, color: 'white', border: 'none', borderRadius: '8px', padding: '6px 12px', fontSize: '11px', fontWeight: 600, cursor: 'pointer' };
const btnLight: React.CSSProperties = { ...btn, backgroundColor: 'white', color: C.primary, border: `1.5px solid ${C.primary}` };

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;

async function jetonSession(): Promise<string | null> {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token ?? null;
}

async function chargerDemandes(examenId: string): Promise<DemandeDispo[]> {
  const t = await jetonSession();
  if (!t) return [];
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/demandes_dispo_jures?select=*&examenId=eq.${encodeURIComponent(examenId)}&order=nom.asc`,
    { headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, Authorization: `Bearer ${t}` } }
  );
  if (!res.ok) { console.error('[DispoJures] Chargement :', res.status, await res.text()); return []; }
  return res.json();
}

type ResultatApi = { success?: boolean; envoyes?: string[]; ignores?: string[]; erreurs?: string[]; error?: string };

async function appelerApi(corps: Record<string, unknown>): Promise<ResultatApi> {
  const t = await jetonSession();
  const res = await fetch('/api/jures/disponibilites', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t ?? ''}` },
    body: JSON.stringify(corps),
  });
  return res.json();
}

function dansSept(): string {
  const d = new Date(); d.setDate(d.getDate() + 7);
  return d.toISOString().slice(0, 10);
}

export default function DemandeDispoJures({
  session,
  formationLibelle,
  repertoire,
  onAjouterJures,
}: {
  session: { id: string; formation: string; dateDebut: string; typeSession?: string; jures: { nom: string; prenom: string }[] };
  formationLibelle: string;
  repertoire: JureDb[];
  onAjouterJures: (jures: JureSession[]) => void;
}) {
  const [demandes, setDemandes] = useState<DemandeDispo[]>([]);
  const [modale, setModale] = useState(false);
  const [coches, setCoches] = useState<Set<string>>(new Set());
  const [horaires, setHoraires] = useState('');
  const [datesJury, setDatesJury] = useState('');
  const [dateLimite, setDateLimite] = useState(dansSept());
  const [enCours, setEnCours] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [mailVu, setMailVu] = useState<{ demande: DemandeDispo; index: number } | null>(null);

  const recharger = useCallback(async () => { setDemandes(await chargerDemandes(session.id)); }, [session.id]);
  useEffect(() => {
    let actif = true;
    chargerDemandes(session.id).then(d => { if (actif) setDemandes(d); });
    return () => { actif = false; };
  }, [session.id]);

  const { formation, dateDebut, typeSession } = session;
  const eligibles = useMemo(() => juresEligibles({ formation, dateDebut, typeSession }, repertoire), [formation, dateDebut, typeSession, repertoire]);
  const demandeDe = (jureId: string) => demandes.find(d => d.jureId === jureId && d.statut !== 'annule');
  const dansJury = (nom: string, prenom: string) => session.jures.some(j => cleJure(j.nom, j.prenom) === cleJure(nom, prenom));
  const selectionnables = eligibles.filter(e => !e.sansEmail && !demandeDe(e.jure.id));
  const actives = demandes.filter(d => d.statut !== 'annule');
  const sansReponse = actives.filter(d => d.statut === 'sollicite');

  function basculer(id: string) {
    setCoches(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  }

  function ouvrir() {
    // Pré-cochés : jurés habilités sur le TP, avec e-mail, pas encore sollicités
    setCoches(new Set(selectionnables.filter(e => e.categorie === 'tp').map(e => e.jure.id)));
    setMessage(null);
    setModale(true);
  }

  function resume(r: ResultatApi, verbe: string) {
    let m = `${r.envoyes?.length ?? 0} e-mail(s) ${verbe}.`;
    if (r.ignores?.length) m += ` Ignorés : ${r.ignores.join(', ')}.`;
    if (r.erreurs?.length) m += ` ❌ ${r.erreurs.join(' · ')}`;
    if (r.error) m += ` ❌ ${r.error}`;
    return m;
  }

  async function envoyer() {
    if (coches.size === 0) return;
    if (!confirm(`Envoyer la demande de disponibilité à ${coches.size} juré(s) depuis pedagogie@pamoi.re ?`)) return;
    setEnCours(true);
    const r = await appelerApi({ action: 'envoyer', examenId: session.id, jureIds: Array.from(coches), dateLimite: dateLimite || null, horaires, datesJury, formationLibelle });
    setEnCours(false);
    setModale(false);
    setMessage(resume(r, 'envoyé(s)'));
    await recharger();
  }

  async function relancer() {
    if (!confirm(`Relancer ${sansReponse.length} juré(s) sans réponse ?`)) return;
    setEnCours(true);
    const r = await appelerApi({ action: 'relancer', demandeIds: sansReponse.map(d => d.id) });
    setEnCours(false);
    setMessage(resume(r, 'de relance envoyé(s)'));
    await recharger();
  }

  async function annuler(d: DemandeDispo) {
    if (!confirm(`Annuler la demande envoyée à ${d.prenom} ${d.nom} ? Son lien de réponse sera désactivé.`)) return;
    await appelerApi({ action: 'annuler', demandeId: d.id });
    await recharger();
  }

  function ajouterAuJury(liste: DemandeDispo[]) {
    const nouveaux = liste.filter(d => !dansJury(d.nom, d.prenom));
    if (nouveaux.length === 0) return;
    const base = new Date().getTime();
    onAjouterJures(nouveaux.map((d, i) => {
      const rep = repertoire.find(r => r.id === d.jureId);
      return {
        id: String(base + i),
        nom: d.nom, prenom: d.prenom,
        telephone: d.telephone ?? rep?.telephone ?? '',
        email: d.email,
        specialite: rep?.specialite ?? '',
        disponible: true,
        mailEnvoye: isoVersFR(d.dateEnvoi),
        confirme: false,
      };
    }));
  }

  const disposHorsJury = actives.filter(d => d.statut === 'disponible' && !dansJury(d.nom, d.prenom));

  return (
    <div style={{ border: `1px solid ${C.fond}`, backgroundColor: '#fbfdfd', borderRadius: '10px', padding: '12px', marginBottom: '10px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ fontSize: '12px', fontWeight: 700, color: C.primary }}>
          📨 Disponibilités des jurés
          {actives.length > 0 && (
            <span style={{ fontWeight: 400, color: '#666', marginLeft: '8px' }}>
              {actives.filter(d => d.statut === 'disponible').length} dispo · {actives.filter(d => d.statut === 'autre_date').length} autre date · {actives.filter(d => d.statut === 'indisponible').length} indispo · {sansReponse.length} en attente
            </span>
          )}
        </div>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {sansReponse.length > 0 && <button onClick={relancer} disabled={enCours} style={btnLight}>🔁 Relancer ({sansReponse.length})</button>}
          {disposHorsJury.length > 0 && <button onClick={() => ajouterAuJury(disposHorsJury)} style={btnLight}>➕ Ajouter les disponibles au jury ({disposHorsJury.length})</button>}
          <button onClick={ouvrir} disabled={enCours} style={btn}>📨 Demander les disponibilités</button>
        </div>
      </div>

      {message && (
        <div style={{ marginTop: '8px', fontSize: '11px', padding: '8px 10px', borderRadius: '8px', backgroundColor: message.includes('❌') ? '#fde8e8' : C.fond }}>
          {message} <button onClick={() => setMessage(null)} style={{ background: 'none', border: 'none', color: '#888', cursor: 'pointer' }}>✕</button>
        </div>
      )}

      {actives.length > 0 && (
        <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
          {actives.map(d => {
            const st = LIBELLES_STATUT[d.statut];
            return (
              <div key={d.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px', padding: '5px 8px', backgroundColor: 'white', borderRadius: '6px', border: '1px solid #eee', flexWrap: 'wrap' }}>
                <span style={{ fontWeight: 600, minWidth: '150px' }}>{d.prenom} {d.nom}</span>
                <span style={{ backgroundColor: st.fond, color: st.couleur, padding: '2px 8px', borderRadius: '10px', fontWeight: 600 }}>{st.texte}</span>
                <span style={{ color: '#888' }}>
                  envoyé le {isoVersFR(d.dateEnvoi)}
                  {d.dateReponse && ` · réponse le ${isoVersFR(d.dateReponse)}`}
                  {d.nbRelances > 0 && ` · ${d.nbRelances} relance(s)`}
                </span>
                {d.statut === 'autre_date' && d.dateProposee && <span style={{ color: '#1d4ed8', fontWeight: 600 }}>📅 propose le {isoVersFR(d.dateProposee)}</span>}
                {d.commentaire && <span style={{ color: '#555', fontStyle: 'italic' }}>« {d.commentaire} »</span>}
                <span style={{ marginLeft: 'auto', display: 'flex', gap: '6px' }}>
                  {(d.statut === 'disponible' || d.statut === 'autre_date') && (dansJury(d.nom, d.prenom)
                    ? <span style={{ color: C.primary, fontWeight: 600 }}>✔ dans le jury</span>
                    : <button onClick={() => ajouterAuJury([d])} style={{ ...btnLight, padding: '2px 8px', fontSize: '10px' }}>➕ Au jury</button>)}
                  {(d.historiqueEnvois?.length ?? 0) > 0 && (
                    <button onClick={() => setMailVu({ demande: d, index: d.historiqueEnvois!.length - 1 })} title="Voir le mail envoyé" style={{ ...btnLight, padding: '2px 8px', fontSize: '10px' }}>👁 Mail{d.historiqueEnvois!.length > 1 ? ` (${d.historiqueEnvois!.length})` : ''}</button>
                  )}
                  <button onClick={() => annuler(d)} title="Annuler la demande" style={{ background: 'none', border: 'none', color: '#e53e3e', cursor: 'pointer', fontSize: '11px' }}>✕</button>
                </span>
              </div>
            );
          })}
        </div>
      )}

      {mailVu && (() => {
        const envois = mailVu.demande.historiqueEnvois ?? [];
        const e = envois[mailVu.index];
        return (
          <div onClick={() => setMailVu(null)} style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
            <div onClick={ev => ev.stopPropagation()} style={{ backgroundColor: 'white', borderRadius: '12px', padding: '20px', width: '700px', maxHeight: '90vh', display: 'flex', flexDirection: 'column', boxShadow: '0 8px 32px rgba(0,0,0,0.2)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <h2 style={{ fontSize: '15px', fontWeight: 700, color: C.primary, margin: 0 }}>👁 Mail envoyé à {mailVu.demande.prenom} {mailVu.demande.nom}</h2>
                <button onClick={() => setMailVu(null)} style={{ background: 'none', border: 'none', fontSize: '16px', cursor: 'pointer', color: '#888' }}>✕</button>
              </div>
              {envois.length > 1 && (
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '8px' }}>
                  {envois.map((x, i) => (
                    <button key={i} onClick={() => setMailVu({ demande: mailVu.demande, index: i })}
                      style={{ ...(i === mailVu.index ? btn : btnLight), padding: '3px 8px', fontSize: '10px' }}>
                      {x.type === 'relance' ? '🔁 Relance' : '📨 Envoi'} du {dateHeureFR(x.date)}
                    </button>
                  ))}
                </div>
              )}
              {e && (
                <>
                  <div style={{ fontSize: '11px', color: '#555', backgroundColor: '#fafafa', borderRadius: '8px', padding: '8px 10px', marginBottom: '8px', lineHeight: 1.6 }}>
                    <b>De :</b> PAM OI Formation &lt;pedagogie@pamoi.re&gt;<br />
                    <b>À :</b> {mailVu.demande.email} — <b>Cci :</b> pedagogie@pamoi.re<br />
                    <b>Envoyé le :</b> {dateHeureFR(e.date)} {e.type === 'relance' ? '(relance)' : ''}<br />
                    <b>Objet :</b> {e.sujet}
                  </div>
                  <iframe title="Mail envoyé" srcDoc={e.html} sandbox="" style={{ flex: 1, minHeight: '420px', border: '1px solid #eee', borderRadius: '8px' }} />
                </>
              )}
            </div>
          </div>
        );
      })()}

      {modale && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ backgroundColor: 'white', borderRadius: '12px', padding: '24px', width: '620px', maxHeight: '88vh', overflowY: 'auto', boxShadow: '0 8px 32px rgba(0,0,0,0.2)' }}>
            <h2 style={{ fontSize: '16px', fontWeight: 700, color: C.primary, margin: '0 0 4px' }}>📨 Demander les disponibilités</h2>
            <div style={{ fontSize: '12px', color: '#666', marginBottom: '14px' }}>
              TP {INTITULES_TP[session.formation] ?? formationLibelle} — {session.dateDebut} — {session.typeSession === 'ccp' ? 'session CCP : seuls les jurés habilités sur le TP sont proposés' : 'session titre'}
            </div>

            <div style={{ marginBottom: '10px' }}>
              <label style={{ fontSize: '10px', color: '#888', textTransform: 'uppercase', display: 'block', marginBottom: '2px' }}>Date(s) exacte(s) du jury — facultatif</label>
              <input style={champ} value={datesJury} onChange={e => setDatesJury(e.target.value)} placeholder={`ex. mercredi 10/03/2027 — sinon la période du ${session.dateDebut} est indiquée`} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '10px', marginBottom: '14px' }}>
              <div>
                <label style={{ fontSize: '10px', color: '#888', textTransform: 'uppercase', display: 'block', marginBottom: '2px' }}>Horaires</label>
                <input style={champ} value={horaires} onChange={e => setHoraires(e.target.value)} placeholder="ex. 8h00 – 16h30 (accueil 7h30)" />
              </div>
              <div>
                <label style={{ fontSize: '10px', color: '#888', textTransform: 'uppercase', display: 'block', marginBottom: '2px' }}>Réponse avant le</label>
                <input type="date" style={champ} value={dateLimite} onChange={e => setDateLimite(e.target.value)} />
              </div>
            </div>

            {eligibles.length === 0 ? (
              <div style={{ padding: '20px', textAlign: 'center', color: '#888', fontStyle: 'italic', fontSize: '12px' }}>
                Aucun juré du répertoire n’a d’habilitation valable pour ce TP à cette date.
              </div>
            ) : (['tp', 'autre_tp'] as const).map(cat => {
              const groupe = eligibles.filter(e => e.categorie === cat);
              if (groupe.length === 0) return null;
              const libres = groupe.filter(e => !e.sansEmail && !demandeDe(e.jure.id));
              const tousCoches = libres.length > 0 && libres.every(e => coches.has(e.jure.id));
              return (
                <div key={cat} style={{ marginBottom: '14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <div style={{ fontSize: '12px', fontWeight: 700, color: cat === 'tp' ? C.primary : '#92400e' }}>
                      {cat === 'tp' ? `Habilités ${session.formation}` : 'Habilités sur un autre TP — 2e juré possible si les CCP correspondent'}
                    </div>
                    {libres.length > 0 && (
                      <button onClick={() => setCoches(prev => {
                        const n = new Set(prev);
                        libres.forEach(e => { if (tousCoches) n.delete(e.jure.id); else n.add(e.jure.id); });
                        return n;
                      })} style={{ background: 'none', border: 'none', color: C.primary, cursor: 'pointer', fontSize: '11px', fontWeight: 600 }}>
                        {tousCoches ? 'Tout décocher' : 'Tout cocher'}
                      </button>
                    )}
                  </div>
                  {groupe.map(e => {
                    const dem = demandeDe(e.jure.id);
                    const bloque = e.sansEmail || !!dem;
                    return (
                      <label key={e.jure.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 8px', borderRadius: '6px', fontSize: '12px', cursor: bloque ? 'default' : 'pointer', opacity: bloque ? 0.6 : 1, backgroundColor: coches.has(e.jure.id) ? C.fond : 'transparent' }}>
                        <input type="checkbox" disabled={bloque} checked={coches.has(e.jure.id)} onChange={() => basculer(e.jure.id)} />
                        <span style={{ fontWeight: 600, minWidth: '150px' }}>{e.jure.prenom} {e.jure.nom}</span>
                        <span style={{ color: '#888', fontSize: '11px' }}>{e.titres.join(', ')}</span>
                        {(e.jure.formations ?? []).includes(session.formation) && <span style={{ fontSize: '10px', color: C.primary }}>déjà siégé</span>}
                        <span style={{ marginLeft: 'auto', fontSize: '10px' }}>
                          {e.sansEmail && <span style={{ color: '#b91c1c' }}>pas d’e-mail</span>}
                          {dem && <span style={{ color: LIBELLES_STATUT[dem.statut].couleur }}>{LIBELLES_STATUT[dem.statut].texte}</span>}
                          {!bloque && e.alerte && <span style={{ color: '#c2410c' }} title={e.alerte}>⚠️ date habilitation</span>}
                        </span>
                      </label>
                    );
                  })}
                </div>
              );
            })}

            <div style={{ fontSize: '11px', color: '#666', backgroundColor: '#fafafa', borderRadius: '8px', padding: '8px 10px' }}>
              Un e-mail individuel par juré (« Bonjour Madame / Monsieur NOM »), depuis pedagogie@pamoi.re : titre, épreuves, date(s), horaires, lieu, nombre de candidats et date limite. Aucun nom de candidat n’est transmis.
            </div>

            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '16px' }}>
              <button onClick={() => setModale(false)} style={btnLight}>Annuler</button>
              <button onClick={envoyer} disabled={enCours || coches.size === 0} style={{ ...btn, opacity: enCours || coches.size === 0 ? 0.5 : 1 }}>
                {enCours ? '⏳ Envoi en cours…' : `📨 Envoyer à ${coches.size} juré(s)`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
