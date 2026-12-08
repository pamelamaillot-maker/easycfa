'use client';

// app/dispo-jure/[jeton]/page.tsx
// Page PUBLIQUE : réponse d'un juré à une demande de disponibilité.
// Le lien du mail pré-sélectionne la réponse (?r=disponible) mais n'enregistre
// rien tant que le juré n'a pas cliqué sur « Valider » : les antivirus de
// messagerie ouvrent les liens automatiquement.

import { use, useEffect, useState } from 'react';
import { formuleAppel, type ContexteDispo } from '../../../lib/dispoJures';

const C = { primary: '#006B68', or: '#C8A23A', fond: '#EAF4F3', rouge: '#b91c1c', bleu: '#1d4ed8' };

type Choix = 'disponible' | 'autre_date' | 'indisponible';
const CHOIX: string[] = ['disponible', 'autre_date', 'indisponible'];

type Demande = {
  civilite?: string | null; dateProposee?: string | null;
  prenom: string; nom: string; statut: string; commentaire?: string | null;
  contexte: Partial<ContexteDispo>; dateLimite?: string | null; dateReponse?: string | null;
};

function fr(iso?: string | null) {
  const m = (iso ?? '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : (iso ?? '');
}

export default function PageDispoJure({ params }: { params: Promise<{ jeton: string }> }) {
  const { jeton } = use(params);
  const [demande, setDemande] = useState<Demande | null>(null);
  const [chargement, setChargement] = useState(true);
  const [choix, setChoix] = useState<Choix | ''>('');
  const [dateProposee, setDateProposee] = useState('');
  const [commentaire, setCommentaire] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [envoye, setEnvoye] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const r = await fetch(`/api/jures/disponibilites/reponse?jeton=${encodeURIComponent(jeton)}`);
        const j = await r.json();
        if (j.success) {
          setDemande(j.demande);
          setCommentaire(j.demande.commentaire ?? '');
          setDateProposee(j.demande.dateProposee ?? '');
          const pre = new URLSearchParams(window.location.search).get('r');
          if (pre && CHOIX.includes(pre)) setChoix(pre as Choix);
          else if (CHOIX.includes(j.demande.statut)) setChoix(j.demande.statut as Choix);
        }
      } finally { setChargement(false); }
    })();
  }, [jeton]);

  async function valider() {
    if (!choix) { setErreur('Merci d’indiquer votre disponibilité.'); return; }
    if (choix === 'autre_date' && !dateProposee) { setErreur('Merci d’indiquer la date à laquelle vous êtes disponible.'); return; }
    setEnvoi(true); setErreur(null);
    const r = await fetch('/api/jures/disponibilites/reponse', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jeton, statut: choix, commentaire, dateProposee: choix === 'autre_date' ? dateProposee : null }),
    });
    const j = await r.json();
    setEnvoi(false);
    if (j.success) setEnvoye(true); else setErreur(j.error || 'Envoi impossible, merci de réessayer.');
  }

  const cadre: React.CSSProperties = { maxWidth: '560px', margin: '0 auto', backgroundColor: 'white', borderRadius: '12px', boxShadow: '0 4px 20px rgba(0,0,0,.08)', overflow: 'hidden' };
  const page = (contenu: React.ReactNode) => (
    <div style={{ minHeight: '100vh', backgroundColor: C.fond, padding: '24px 14px', fontFamily: 'Arial, sans-serif' }}>
      <div style={cadre}>
        <div style={{ backgroundColor: C.primary, padding: '18px 22px', color: 'white' }}>
          <div style={{ fontSize: '17px', fontWeight: 700 }}>PAM OI Formation</div>
          <div style={{ fontSize: '12px', opacity: .8 }}>Disponibilité — membre du jury</div>
        </div>
        <div style={{ padding: '22px' }}>{contenu}</div>
      </div>
    </div>
  );

  if (chargement) return page(<div style={{ color: C.primary }}>⏳ Chargement…</div>);
  if (!demande) return page(<div>Ce lien n’est pas valide. Merci de contacter <a href="mailto:pedagogie@pamoi.re">pedagogie@pamoi.re</a>.</div>);
  if (demande.statut === 'annule') return page(<div>Cette demande a été annulée : le jury de cette session est constitué. Merci pour votre disponibilité.</div>);
  if (envoye) return page(
    <div style={{ textAlign: 'center' }}>
      <div style={{ fontSize: '34px' }}>{choix === 'disponible' ? '✅' : '🙏'}</div>
      <div style={{ fontSize: '15px', fontWeight: 700, color: C.primary, margin: '8px 0' }}>Merci {formuleAppel(demande.civilite, demande.nom)}, votre réponse est enregistrée.</div>
      <div style={{ fontSize: '13px', color: '#555' }}>
        {choix === 'disponible'
          ? 'Nous reviendrons vers vous pour confirmer votre participation. La convocation officielle vous sera adressée si vous êtes retenu(e).'
          : choix === 'autre_date'
            ? `Nous avons bien noté votre disponibilité le ${fr(dateProposee)} et reviendrons vers vous rapidement.`
            : 'Nous vous remercions et ne manquerons pas de vous solliciter pour une prochaine session.'}
      </div>
      <div style={{ fontSize: '12px', color: '#888', marginTop: '14px' }}>Vous pouvez modifier votre réponse en rouvrant le lien reçu par e-mail.</div>
    </div>
  );

  const c: Partial<ContexteDispo> = demande.contexte ?? {};
  const periode = c.dateFin && c.dateFin !== c.dateDebut ? `du ${c.dateDebut} au ${c.dateFin}` : `le ${c.dateDebut}`;
  const lignes: [string, React.ReactNode][] = [
    ['Titre', `TP ${c.formationLibelle ?? c.formation ?? ''}`],
    ['Épreuves', c.typeSession === 'titre' ? 'Titre professionnel complet' : (c.ccp ?? []).map(x => <div key={x.code}>{x.code} — {x.intitule}</div>)],
    ...(c.datesJury ? [['Date(s) du jury', c.datesJury], ['Période de session', periode]] as [string, string][] : [['Date(s)', periode]] as [string, string][]),
    ['Horaires', c.horaires || 'Précisés dans la convocation'],
    ['Lieu', c.lieu],
    ['Candidats', String(c.nbCandidats ?? '')],
  ];

  const bouton = (val: Choix, texte: string, couleur: string) => (
    <button onClick={() => setChoix(val)} style={{
      flex: '1 1 150px', padding: '14px 10px', borderRadius: '10px', fontSize: '14px', fontWeight: 700, cursor: 'pointer',
      border: `2px solid ${couleur}`, backgroundColor: choix === val ? couleur : 'white', color: choix === val ? 'white' : couleur,
    }}>{texte}</button>
  );

  return page(
    <>
      <p style={{ fontSize: '14px', marginTop: 0 }}>Bonjour {formuleAppel(demande.civilite, demande.nom)},</p>
      <p style={{ fontSize: '13px', color: '#444' }}>Êtes-vous disponible pour siéger au jury de cette session d’examen ?</p>
      <table style={{ width: '100%', borderCollapse: 'collapse', backgroundColor: C.fond, borderRadius: '8px', margin: '12px 0' }}>
        <tbody>
          {lignes.map(([l, v]) => (
            <tr key={l}>
              <td style={{ padding: '6px 10px', fontSize: '12px', color: '#666', verticalAlign: 'top', whiteSpace: 'nowrap' }}>{l}</td>
              <td style={{ padding: '6px 10px', fontSize: '13px', fontWeight: 600 }}>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {demande.dateLimite && <p style={{ fontSize: '12px', color: '#92400e' }}>Réponse souhaitée avant le {fr(demande.dateLimite)}.</p>}
      {demande.dateReponse && <p style={{ fontSize: '12px', color: '#666' }}>Vous avez déjà répondu le {fr(demande.dateReponse)} : vous pouvez modifier votre réponse.</p>}

      <div style={{ display: 'flex', gap: '10px', margin: '16px 0', flexWrap: 'wrap' }}>
        {bouton('disponible', '✅ Je suis disponible', C.primary)}
        {bouton('autre_date', '📅 Disponible à une autre date', C.bleu)}
        {bouton('indisponible', '❌ Pas disponible', C.rouge)}
      </div>

      {choix === 'autre_date' && (
        <div style={{ backgroundColor: '#e8effd', borderRadius: '8px', padding: '10px 12px', marginBottom: '12px' }}>
          <label style={{ fontSize: '12px', color: C.bleu, fontWeight: 700, display: 'block', marginBottom: '4px' }}>Date à laquelle vous êtes disponible *</label>
          <input type="date" value={dateProposee} onChange={e => setDateProposee(e.target.value)}
            style={{ border: '1.5px solid #c7d7f8', borderRadius: '8px', padding: '8px', fontSize: '13px', fontFamily: 'inherit' }} />
          <div style={{ fontSize: '11px', color: '#555', marginTop: '4px' }}>Plusieurs dates possibles ? Précisez-les dans le commentaire.</div>
        </div>
      )}

      <label style={{ fontSize: '12px', color: '#666', display: 'block', marginBottom: '4px' }}>Commentaire (facultatif) — ex. disponible le matin uniquement, autres dates possibles</label>
      <textarea value={commentaire} onChange={e => setCommentaire(e.target.value)} rows={3} maxLength={1000}
        style={{ width: '100%', boxSizing: 'border-box', border: '1.5px solid #e0e0e0', borderRadius: '8px', padding: '8px', fontSize: '13px', fontFamily: 'inherit' }} />

      {erreur && <div style={{ color: C.rouge, fontSize: '12px', marginTop: '8px' }}>{erreur}</div>}
      <button onClick={valider} disabled={envoi || !choix} style={{
        width: '100%', marginTop: '14px', padding: '13px', borderRadius: '10px', border: 'none', fontSize: '14px', fontWeight: 700,
        backgroundColor: C.primary, color: 'white', cursor: envoi || !choix ? 'not-allowed' : 'pointer', opacity: envoi || !choix ? .5 : 1,
      }}>{envoi ? '⏳ Envoi…' : 'Valider ma réponse'}</button>
      <p style={{ fontSize: '11px', color: '#888', marginTop: '14px' }}>
        Cette demande ne vaut pas convocation. Question : <a href="mailto:pedagogie@pamoi.re">pedagogie@pamoi.re</a>
      </p>
    </>
  );
}
