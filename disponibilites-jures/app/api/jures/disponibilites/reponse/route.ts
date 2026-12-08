// app/api/jures/disponibilites/reponse/route.ts
// Route PUBLIQUE (sans connexion) : le juré consulte et répond à une demande
// de disponibilité grâce au jeton reçu par e-mail.
//   GET  ?jeton=...                               → contexte de la demande
//   POST { jeton, statut, commentaire }           → enregistre la réponse
// Seules les informations nécessaires au juré sont renvoyées (ni e-mail, ni autres jurés).

import { NextRequest, NextResponse } from 'next/server';
import { Resend } from 'resend';
import { createClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function admin() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function lire(jeton: string) {
  if (!/^[a-f0-9]{48}$/.test(jeton)) return null;
  const { data } = await admin().from('demandes_dispo_jures').select('*').eq('jeton', jeton).limit(1);
  return data?.[0] ?? null;
}

export async function GET(request: NextRequest) {
  const d = await lire(request.nextUrl.searchParams.get('jeton') || '');
  if (!d) return NextResponse.json({ success: false, error: 'Lien invalide' }, { status: 404 });
  return NextResponse.json({
    success: true,
    demande: {
      prenom: d.prenom, nom: d.nom, statut: d.statut, commentaire: d.commentaire,
      contexte: d.contexte, dateLimite: d.dateLimite, dateReponse: d.dateReponse,
    },
  });
}

export async function POST(request: NextRequest) {
  try {
    const { jeton, statut, commentaire } = await request.json();
    if (statut !== 'disponible' && statut !== 'indisponible') {
      return NextResponse.json({ success: false, error: 'Réponse invalide' }, { status: 400 });
    }
    const d = await lire(String(jeton || ''));
    if (!d) return NextResponse.json({ success: false, error: 'Lien invalide' }, { status: 404 });
    if (d.statut === 'annule') return NextResponse.json({ success: false, error: 'Cette demande a été annulée' }, { status: 410 });

    const com = String(commentaire ?? '').trim().slice(0, 1000) || null;
    const { error } = await admin().from('demandes_dispo_jures')
      .update({ statut, commentaire: com, dateReponse: new Date().toISOString() })
      .eq('id', d.id);
    if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 });

    // Notification à l'équipe pédagogique (sans bloquer la réponse du juré)
    try {
      const c = d.contexte ?? {};
      await new Resend(process.env.RESEND_API_KEY).emails.send({
        from: 'EasyCFA <pedagogie@pamoi.re>',
        to: ['pedagogie@pamoi.re'],
        subject: `[Jury] ${d.prenom} ${d.nom} : ${statut === 'disponible' ? '✅ disponible' : '❌ indisponible'} — TP ${c.formation ?? ''} ${c.dateDebut ?? ''}`,
        text: `${d.prenom} ${d.nom} a répondu « ${statut} » pour la session TP ${c.formationLibelle ?? c.formation ?? ''} du ${c.dateDebut ?? ''}.${com ? `\n\nCommentaire : ${com}` : ''}\n\nSuivi dans EasyCFA > Examens > session > Jurés.`,
      });
    } catch (e) { console.error('[dispo-jures] Notification équipe :', e); }

    return NextResponse.json({ success: true });
  } catch (e: unknown) {
    return NextResponse.json({ success: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
