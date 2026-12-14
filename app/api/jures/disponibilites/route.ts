// app/api/jures/disponibilites/route.ts
// Demandes de disponibilité des jurés (réservé aux utilisateurs connectés).
//   { action: 'envoyer',  examenId, jureIds, dateLimite, horaires, formationLibelle }
//   { action: 'relancer', demandeIds }
//   { action: 'annuler',  demandeId }
// Un e-mail individuel par juré (jamais de destinataires groupés), depuis pedagogie@pamoi.re.
// Le mail ne mentionne aucun candidat : seulement le nombre de candidats.

import { NextRequest, NextResponse } from 'next/server';
import { Resend } from 'resend';
import { createClient } from '@supabase/supabase-js';
import { libelleCcp } from '../../../../lib/referentielsTP';
import { formuleAppel, INTITULES_TP, type ContexteDispo } from '../../../../lib/dispoJures';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const EXPEDITEUR = 'PAM OI Formation <pedagogie@pamoi.re>';
const REPONDRE_A = 'pedagogie@pamoi.re';

function admin() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

const pause = (ms: number) => new Promise(r => setTimeout(r, ms));

/** Entrée d'historique : copie exacte du mail envoyé, consultable dans EasyCFA. */
function entreeHistorique(type: 'initial' | 'relance', m: { sujet: string; html: string }) {
  return { date: new Date().toISOString(), type, sujet: m.sujet, html: m.html };
}

function echapper(s: string): string {
  return (s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function isoVersFR(iso?: string | null): string {
  const m = (iso ?? '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : (iso ?? '');
}

function construireMail(appel: string, c: ContexteDispo, dateLimite: string | null, lien: string, relance: boolean) {
  const periode = c.dateFin && c.dateFin !== c.dateDebut ? `du ${c.dateDebut} au ${c.dateFin}` : `le ${c.dateDebut}`;
  const epreuves = c.typeSession === 'titre'
    ? 'Titre professionnel complet (tous les CCP)'
    : c.ccp.map(x => `${x.code} — ${x.intitule}`).join('<br>');
  const limite = dateLimite ? isoVersFR(dateLimite) : '';
  const sujet = `${relance ? 'Relance — ' : ''}Disponibilité jury — TP ${c.formationLibelle} — ${c.dateDebut}`;

  const ligne = (l: string, v: string) =>
    `<tr><td style="padding:6px 10px;color:#666;font-size:13px;white-space:nowrap;vertical-align:top">${l}</td><td style="padding:6px 10px;font-size:13px;font-weight:600">${v}</td></tr>`;

  const html = `
<div style="font-family:Arial,sans-serif;color:#1a1a1a;max-width:600px">
  <div style="background:#006B68;padding:20px;border-radius:8px 8px 0 0">
    <h2 style="color:white;margin:0;font-size:16px">PAM OI Formation</h2>
    <p style="color:rgba(255,255,255,.75);margin:4px 0 0;font-size:12px">Demande de disponibilité — membre du jury</p>
  </div>
  <div style="padding:24px;border:1px solid #e0e0e0;border-top:none;border-radius:0 0 8px 8px">
    <p>Bonjour ${echapper(appel)},</p>
    ${relance ? '<p>Nous revenons vers vous au sujet de notre demande ci-dessous, restée sans réponse.</p>' : ''}
    <p>Nous organisons une session d'examen et souhaiterions savoir si vous êtes disponible pour y siéger en tant que membre du jury.</p>
    <table style="border-collapse:collapse;background:#EAF4F3;border-radius:8px;width:100%;margin:14px 0">
      ${ligne('Titre', `TP ${echapper(c.formationLibelle)}`)}
      ${ligne('Épreuves', epreuves)}
      ${c.datesJury ? ligne('Date(s) du jury', echapper(c.datesJury)) + ligne('Période de session', echapper(periode)) : ligne('Date(s)', echapper(periode))}
      ${ligne('Horaires', echapper(c.horaires || 'Précisés dans la convocation'))}
      ${ligne('Lieu', echapper(c.lieu))}
      ${ligne('Candidats', String(c.nbCandidats))}
    </table>
    ${limite ? `<p>Merci de nous répondre <strong>avant le ${limite}</strong>.</p>` : ''}
    <p style="text-align:center;margin:24px 0">
      <a href="${lien}?r=disponible" style="background:#006B68;color:white;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:700;display:inline-block;margin:4px">✅ Je suis disponible</a>
      <a href="${lien}?r=autre_date" style="background:white;color:#1d4ed8;border:1.5px solid #1d4ed8;text-decoration:none;padding:11px 20px;border-radius:8px;font-weight:700;display:inline-block;margin:4px">📅 Disponible à une autre date</a>
      <a href="${lien}?r=indisponible" style="background:white;color:#b91c1c;border:1.5px solid #b91c1c;text-decoration:none;padding:11px 20px;border-radius:8px;font-weight:700;display:inline-block;margin:4px">❌ Je ne suis pas disponible</a>
    </p>
    <p style="font-size:12px;color:#666">Cette demande ne vaut pas convocation : la liste des candidats et la déclaration de non-lien vous seront adressées avec la convocation officielle, une fois le jury constitué.</p>
    <p>Cordialement,<br>L'équipe pédagogique<br>PAM OI Formation — 1 chemin Dubuisson, 97436 Saint-Leu<br>pedagogie@pamoi.re</p>
  </div>
</div>`.trim();

  const texte = `Bonjour ${appel},

${relance ? 'Nous revenons vers vous au sujet de notre demande, restée sans réponse.\n\n' : ''}Nous organisons une session d'examen et souhaiterions savoir si vous êtes disponible pour y siéger en tant que membre du jury.

Titre : TP ${c.formationLibelle}
Épreuves : ${c.typeSession === 'titre' ? 'Titre professionnel complet' : c.ccp.map(x => `${x.code} — ${x.intitule}`).join(' ; ')}
${c.datesJury ? `Date(s) du jury : ${c.datesJury}\nPériode de session : ${periode}` : `Date(s) : ${periode}`}
Horaires : ${c.horaires || 'Précisés dans la convocation'}
Lieu : ${c.lieu}
Candidats : ${c.nbCandidats}
${limite ? `\nMerci de nous répondre avant le ${limite}.\n` : ''}
Pour répondre : ${lien}

Cordialement,
L'équipe pédagogique — PAM OI Formation
pedagogie@pamoi.re`;

  return { sujet, html, texte };
}

export async function POST(request: NextRequest) {
  const sb = admin();
  const jeton = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: user } = jeton ? await sb.auth.getUser(jeton) : { data: { user: null } };
  if (!user?.user) return NextResponse.json({ success: false, error: 'Non connecté' }, { status: 401 });

  const resend = new Resend(process.env.RESEND_API_KEY);
  const origine = request.nextUrl.origin;

  try {
    const corps = await request.json();

    // ── Envoi initial ─────────────────────────────────────────────────────
    if (corps.action === 'envoyer') {
      const examenId = String(corps.examenId || '');
      const jureIds: string[] = Array.isArray(corps.jureIds) ? corps.jureIds.map(String) : [];
      if (!examenId || jureIds.length === 0) return NextResponse.json({ success: false, error: 'Aucun juré sélectionné' }, { status: 400 });

      const { data: exs, error: eEx } = await sb.from('examens').select('*').eq('id', examenId).limit(1);
      const ex = exs?.[0];
      if (eEx || !ex) return NextResponse.json({ success: false, error: 'Session introuvable' }, { status: 404 });

      const typeSession = (ex.typeSession ?? 'titre') as ContexteDispo['typeSession'];
      const contexte: ContexteDispo = {
        formation: ex.formation,
        formationLibelle: INTITULES_TP[ex.formation] ?? String(corps.formationLibelle || ex.formation),
        typeSession,
        ccp: (Array.isArray(ex.ccpVises) ? ex.ccpVises : []).map((code: string) => ({ code, intitule: libelleCcp(ex.formation, code) })),
        dateDebut: ex.dateDebut ?? '',
        dateFin: ex.dateFin ?? '',
        lieu: ex.lieu || '1 chemin Dubuisson, 97436 Saint-Leu',
        horaires: String(corps.horaires || '').trim(),
        datesJury: String(corps.datesJury || '').trim(),
        nbCandidats: Array.isArray(ex.candidats) ? ex.candidats.length : 0,
      };
      const dateLimite: string | null = corps.dateLimite || null;

      const { data: jures } = await sb.from('jures').select('id,civilite,nom,prenom,email,telephone').in('id', jureIds);
      const { data: existantes } = await sb.from('demandes_dispo_jures').select('*').eq('examenId', examenId).in('jureId', jureIds);

      const envoyes: string[] = [];
      const ignores: string[] = [];
      const erreurs: string[] = [];

      for (const j of jures ?? []) {
        const nomComplet = `${j.prenom} ${j.nom}`;
        if (!(j.email ?? '').includes('@')) { ignores.push(`${nomComplet} (pas d'e-mail)`); continue; }
        const ex2 = (existantes ?? []).find(d => d.jureId === j.id);
        if (ex2 && ex2.statut !== 'annule') { ignores.push(`${nomComplet} (déjà sollicité)`); continue; }

        // Création (ou réactivation d'une demande annulée)
        const ligne = {
          examenId, jureId: j.id, civilite: j.civilite ?? null, nom: j.nom, prenom: j.prenom, email: j.email.trim(), telephone: j.telephone ?? null,
          statut: 'sollicite', commentaire: null, dateProposee: null, contexte, dateLimite, dateReponse: null, nbRelances: 0, dateDerniereRelance: null,
        };
        const { data: dems, error: eIns } = ex2
          ? await sb.from('demandes_dispo_jures').update(ligne).eq('id', ex2.id).select()
          : await sb.from('demandes_dispo_jures').insert(ligne).select();
        const dem = dems?.[0];
        if (eIns || !dem) { erreurs.push(`${nomComplet} : ${eIns?.message ?? 'création impossible'}`); continue; }

        const m = construireMail(formuleAppel(j.civilite, j.nom), contexte, dateLimite, `${origine}/dispo-jure/${dem.jeton}`, false);
        const { error: eMail } = await resend.emails.send({
          from: EXPEDITEUR, to: [dem.email], bcc: [REPONDRE_A], replyTo: REPONDRE_A, subject: m.sujet, html: m.html, text: m.texte,
        });
        if (eMail) { erreurs.push(`${nomComplet} : ${eMail.message}`); continue; }
        await sb.from('demandes_dispo_jures')
          .update({ dateEnvoi: new Date().toISOString(), historiqueEnvois: [...(Array.isArray(dem.historiqueEnvois) ? dem.historiqueEnvois : []), entreeHistorique('initial', m)] })
          .eq('id', dem.id);
        envoyes.push(nomComplet);
        await pause(600);   // limite de débit Resend
      }
      return NextResponse.json({ success: erreurs.length === 0, envoyes, ignores, erreurs });
    }

    // ── Relance des jurés sans réponse ───────────────────────────────────
    if (corps.action === 'relancer') {
      const ids: string[] = Array.isArray(corps.demandeIds) ? corps.demandeIds.map(String) : [];
      const { data: dems } = await sb.from('demandes_dispo_jures').select('*').in('id', ids).eq('statut', 'sollicite');
      const envoyes: string[] = [];
      const erreurs: string[] = [];
      for (const d of dems ?? []) {
        const ctx = d.contexte as ContexteDispo;
        const m = construireMail(formuleAppel(d.civilite, d.nom), { ...ctx, formationLibelle: INTITULES_TP[ctx.formation] ?? ctx.formationLibelle }, d.dateLimite, `${origine}/dispo-jure/${d.jeton}`, true);
        const { error } = await resend.emails.send({
          from: EXPEDITEUR, to: [d.email], bcc: [REPONDRE_A], replyTo: REPONDRE_A, subject: m.sujet, html: m.html, text: m.texte,
        });
        if (error) { erreurs.push(`${d.prenom} ${d.nom} : ${error.message}`); continue; }
        await sb.from('demandes_dispo_jures')
          .update({
            nbRelances: (d.nbRelances ?? 0) + 1, dateDerniereRelance: new Date().toISOString(),
            historiqueEnvois: [...(Array.isArray(d.historiqueEnvois) ? d.historiqueEnvois : []), entreeHistorique('relance', m)],
          })
          .eq('id', d.id);
        envoyes.push(`${d.prenom} ${d.nom}`);
        await pause(600);
      }
      return NextResponse.json({ success: erreurs.length === 0, envoyes, ignores: [], erreurs });
    }

    // ── Annulation (le lien du juré devient inactif) ─────────────────────
    if (corps.action === 'annuler') {
      const { error } = await sb.from('demandes_dispo_jures').update({ statut: 'annule' }).eq('id', String(corps.demandeId || ''));
      return NextResponse.json({ success: !error, error: error?.message });
    }

    return NextResponse.json({ success: false, error: 'Action inconnue' }, { status: 400 });
  } catch (e: unknown) {
    console.error('[dispo-jures] Exception :', e);
    return NextResponse.json({ success: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
