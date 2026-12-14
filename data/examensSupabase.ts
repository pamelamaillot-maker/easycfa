// data/examensSupabase.ts
// CRUD Supabase pour les examens (TP, VAE, etc.)
// Migration depuis localStorage → Supabase (Phase de fiabilisation)

import { supabase } from '../lib/supabaseClient';

// ────────────────────────────────────────────────────────────────
// TYPE EXAMEN (aligné sur la structure localStorage existante)
// ────────────────────────────────────────────────────────────────

export type Jure = {
  id: string;
  nom: string;
  prenom: string;
  telephone?: string;
  email?: string;
  specialite?: string;
  disponible?: boolean;
  mailEnvoye?: string;
  confirme?: boolean;

  // Convocation signée retournée par le juré (accusé de réception)
  convocationNom?: string;
  convocationUrl?: string;
  convocationChemin?: string;
  convocationEnvoyeeLe?: string;   // JJ/MM/AAAA
};

export type ResultatsCandidat = {
  MSP?: string;
  ET?: string;
  QAP?: string;
  EF?: string;
  [key: string]: string | undefined;
};

// Rattachement au CFA — base des taux ventilés (jamais agrégés)
export type TypeCandidature = 'apprentissage' | 'formation_continue' | 'vae' | 'libre';

// Voie d'accès telle qu'elle figure sur le PV officiel
export type VoieAcces = 'formation' | 'vae' | 'equivalence';

export type EtatCcpCandidat = 'obtenu' | 'non_obtenu' | 'non_presente';

// Vocabulaire du PV général : Absence / Réussite / Réussite partielle / Échec
export type DecisionJury = 'reussite' | 'reussite_partielle' | 'echec' | 'absence';

export type Candidat = {
  id: string;
  nom: string;
  prenom: string;
  entreprise?: string;
  dpFourni?: boolean;
  ecfFourni?: boolean;
  convocationEnvoyee?: string;
  resultats?: ResultatsCandidat;

  // Rattachement au dossier apprenant (indispensable au livret de certification)
  apprenantId?: string;

  // Catégorie de prestation : les taux se calculent SÉPARÉMENT par catégorie.
  // Ne jamais agréger apprentissage / formation continue / VAE / libre.
  typeCandidature?: TypeCandidature;

  // Résultats au grain CCP, ex. { CCP1: 'obtenu', CCP2: 'non_obtenu' }
  resultatsCcp?: Record<string, EtatCcpCandidat>;

  // Identifiant candidat figurant sur le PV (ex. 2616810)
  identifiantCandidat?: string;

  // Voie d'accès portée au PV — distincte de typeCandidature
  voieAcces?: VoieAcces;

  // Numéros de CCP attribués par la DEETS, ex. { CCP1: 'CP-003179' }
  // Références UNIQUES et PÉRENNES : reprises telles quelles aux sessions suivantes.
  numerosCcp?: Record<string, string>;

  decisionJury?: DecisionJury;
  dateDeliberation?: string;            // ISO AAAA-MM-JJ
  dateLimiteRepresentation?: string;    // ISO, délai d'un an après délibération
  entretienFinalSatisfaisant?: boolean; // mention finale du PV individuel
  numeroLivretCertification?: string;

  // PV individuel signé — preuve des résultats CCP portés à cette fiche
  pvIndividuelNom?: string;
  pvIndividuelUrl?: string;
  pvIndividuelChemin?: string;
};

export type Examen = {
  id: string;
  formation: string;
  sessionFormationId?: string;
  dateDebut?: string;
  dateFin?: string;
  lieu?: string;
  statut?: string;

  // Responsable
  responsableNom?: string;
  responsablePrenom?: string;
  responsableTel?: string;
  responsableEmail?: string;
  // Désignation DEETS (table responsables_session)
  responsableTitulaireId?: string | null;
  responsableSuppleantId?: string | null;
  surveillantId?: string | null;
  responsablesSaisisCeres?: boolean;
  annulee?: boolean;
  typeAnnulation?: string | null;
  motifAnnulation?: string | null;
  dateAnnulation?: string | null;
  checklist?: Record<string, any>;     // checklist réglementaire (points manuels + photo ouverture des plis)

  // CERES
  dateCreationCERES?: string;
  numeroCERES?: string;

  // DTE & Jury
  dateCmdDTE?: string;
  dateReceptionDTE?: string;
  dateCmdJury?: string;

  // Convocations
  dateEnvoiConvocations?: string;
  affichageReglement?: boolean;
  affichagePlanning?: boolean;
  affichageConditions?: boolean;

  // PV
  dateResultatsCERES?: string;
  pvImporte?: string;          // obsolète — PV vierge, non utilisé
  pvSigne?: string;
  pvSigneUrl?: string;
  pvSigneChemin?: string;
  pvDeetsUrl?: string;
  pvDeetsChemin?: string;
  pvEnvoiDemarche?: string;
  pvCourrierReco?: string;
  pvReceptionDeets?: string;
  pvDeets?: string;

  // Émargements
  emargementJures?: string;
  emargementsCandidats?: Record<string, any>;

  // Type de session — réf. arrêté du 22 décembre 2015
  typeSession?: 'titre' | 'ccp' | 'ccs';
  ccpVises?: string[];              // vide = tous les CCP du TP
  avecEntretienFinal?: boolean;     // obligatoire au dernier CCP d'un parcours

  // Archivage explicite — jamais déduit du statut
  archive?: boolean;

  // Conservation — destruction 5 ans après réception des PV validés DEETS
  dateDestructionDossier?: string;   // dossier papier détruit le
  dateSuppressionFichiers?: string;  // fichiers Storage supprimés le

  // Sous-données
  jures?: Jure[];
  candidats?: Candidat[];

  // Audit
  dateCreation?: string;
  dateModification?: string;
};

// ────────────────────────────────────────────────────────────────
// HELPER — Fetch direct via REST (workaround SDK Supabase)
// ────────────────────────────────────────────────────────────────

async function getAuthHeaders(): Promise<HeadersInit | null> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return null;
  return {
    apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    Authorization: `Bearer ${session.access_token}`,
    'Content-Type': 'application/json',
    Prefer: 'return=representation',
  };
}

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;

// ────────────────────────────────────────────────────────────────
// CRUD
// ────────────────────────────────────────────────────────────────

/** Charge tous les examens, triés par dateDebut décroissante */
export async function chargerExamens(): Promise<Examen[]> {
  const headers = await getAuthHeaders();
  if (!headers) {
    console.warn('[examensSupabase] Pas de session, retour [].');
    return [];
  }
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/examens?select=*&order=dateDebut.desc`,
      { headers },
    );
    if (!res.ok) {
      console.error('[examensSupabase] Erreur chargement :', res.status, await res.text());
      return [];
    }
    const data = await res.json();
    return data as Examen[];
  } catch (e) {
    console.error('[examensSupabase] Exception chargement :', e);
    return [];
  }
}

/** Crée un nouvel examen */
export async function creerExamen(examen: Examen): Promise<{ success: boolean; error?: string }> {
  const headers = await getAuthHeaders();
  if (!headers) return { success: false, error: 'Non authentifié' };

  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/examens`, {
      method: 'POST',
      headers,
      body: JSON.stringify(examen),
    });
    if (!res.ok) {
      const errText = await res.text();
      console.error('[examensSupabase] Erreur création :', res.status, errText);
      return { success: false, error: errText };
    }
    return { success: true };
  } catch (e: any) {
    console.error('[examensSupabase] Exception création :', e);
    return { success: false, error: e?.message || String(e) };
  }
}

/** Met à jour un examen existant (upsert : crée si n'existe pas) */
export async function modifierExamen(examen: Examen): Promise<{ success: boolean; error?: string }> {
  const headers = await getAuthHeaders();
  if (!headers) return { success: false, error: 'Non authentifié' };

  try {
    const examenPatch = {
      ...examen,
      dateModification: new Date().toISOString(),
    };
    // On utilise PATCH avec filter on=id pour mettre à jour
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/examens?id=eq.${encodeURIComponent(examen.id)}`,
      {
        method: 'PATCH',
        headers,
        body: JSON.stringify(examenPatch),
      },
    );
    if (!res.ok) {
      const errText = await res.text();
      console.error('[examensSupabase] Erreur modification :', res.status, errText);
      return { success: false, error: errText };
    }
    return { success: true };
  } catch (e: any) {
    console.error('[examensSupabase] Exception modification :', e);
    return { success: false, error: e?.message || String(e) };
  }
}

/** Upsert : crée si nouvel id, ou met à jour si existe */
export async function sauvegarderExamen(examen: Examen): Promise<{ success: boolean; error?: string }> {
  const headers = await getAuthHeaders();
  if (!headers) return { success: false, error: 'Non authentifié' };

  try {
    const examenPatch = {
      ...examen,
      dateModification: new Date().toISOString(),
    };
    const res = await fetch(`${SUPABASE_URL}/rest/v1/examens`, {
      method: 'POST',
      headers: {
        ...headers,
        Prefer: 'resolution=merge-duplicates,return=representation',
      },
      body: JSON.stringify(examenPatch),
    });
    if (!res.ok) {
      const errText = await res.text();
      console.error('[examensSupabase] Erreur sauvegarde :', res.status, errText);
      return { success: false, error: errText };
    }
    return { success: true };
  } catch (e: any) {
    console.error('[examensSupabase] Exception sauvegarde :', e);
    return { success: false, error: e?.message || String(e) };
  }
}

/** Supprime un examen */
export async function supprimerExamen(id: string): Promise<{ success: boolean; error?: string }> {
  const headers = await getAuthHeaders();
  if (!headers) return { success: false, error: 'Non authentifié' };

  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/examens?id=eq.${encodeURIComponent(id)}`,
      { method: 'DELETE', headers },
    );
    if (!res.ok) {
      const errText = await res.text();
      console.error('[examensSupabase] Erreur suppression :', res.status, errText);
      return { success: false, error: errText };
    }
    return { success: true };
  } catch (e: any) {
    console.error('[examensSupabase] Exception suppression :', e);
    return { success: false, error: e?.message || String(e) };
  }
}
// ────────────────────────────────────────────────────────────────
// UPLOAD PIÈCES D'EXAMEN (bucket "examens")
// Même mécanisme que uploaderPdfAgrement : bucket privé, URL signée 1 an.
// ────────────────────────────────────────────────────────────────

function nettoyerNomFichier(nom: string): string {
  return nom
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_');
}

export type ResultatUpload = {
  success: boolean;
  error?: string;
  chemin?: string;
  nom?: string;
  url?: string;
};

/**
 * Pièce rattachée à la session : PV général signé, PV DEETS, émargements.
 * @param type identifiant court du document, ex. 'pvSigne'
 */
export async function uploaderPieceExamen(
  examenId: string,
  type: string,
  file: File,
): Promise<ResultatUpload> {
  try {
    const chemin = `${examenId}/${type}_${Date.now()}_${nettoyerNomFichier(file.name)}`;
    const { error: upErr } = await supabase.storage.from('examens').upload(chemin, file, { upsert: true });
    if (upErr) {
      console.error('[examensSupabase] Erreur upload pièce :', upErr);
      return { success: false, error: upErr.message };
    }
    const { data: signed, error: signErr } = await supabase.storage
      .from('examens').createSignedUrl(chemin, 60 * 60 * 24 * 365);
    if (signErr) {
      console.error('[examensSupabase] Erreur URL signée :', signErr);
      return { success: false, error: signErr.message };
    }
    return { success: true, chemin, nom: file.name, url: signed.signedUrl };
  } catch (e: any) {
    console.error('[examensSupabase] Exception upload pièce :', e);
    return { success: false, error: e?.message || String(e) };
  }
}

/**
 * PV individuel d'un candidat — preuve des résultats CCP portés à sa fiche.
 */
export async function uploaderPvIndividuel(
  examenId: string,
  candidatId: string,
  file: File,
): Promise<ResultatUpload> {
  try {
    const chemin = `${examenId}/pv-individuels/${candidatId}_${Date.now()}_${nettoyerNomFichier(file.name)}`;
    const { error: upErr } = await supabase.storage.from('examens').upload(chemin, file, { upsert: true });
    if (upErr) {
      console.error('[examensSupabase] Erreur upload PV individuel :', upErr);
      return { success: false, error: upErr.message };
    }
    const { data: signed, error: signErr } = await supabase.storage
      .from('examens').createSignedUrl(chemin, 60 * 60 * 24 * 365);
    if (signErr) {
      console.error('[examensSupabase] Erreur URL signée :', signErr);
      return { success: false, error: signErr.message };
    }
    return { success: true, chemin, nom: file.name, url: signed.signedUrl };
  } catch (e: any) {
    console.error('[examensSupabase] Exception upload PV individuel :', e);
    return { success: false, error: e?.message || String(e) };
  }
}
/**
 * Convocation signée retournée par un membre du jury.
 * L'accusé de réception n'est pas imposé par les textes, mais il établit
 * que le juré a été informé de ses obligations — notamment celle de signaler
 * tout lien avec un candidat. Pièce utile en cas de contestation.
 */
export async function uploaderConvocationJure(
  examenId: string,
  jureIndex: number,
  file: File,
): Promise<ResultatUpload> {
  try {
    const chemin = `${examenId}/convocations-jury/jure${jureIndex}_${Date.now()}_${nettoyerNomFichier(file.name)}`;
    const { error: upErr } = await supabase.storage.from('examens').upload(chemin, file, { upsert: true });
    if (upErr) {
      console.error('[examensSupabase] Erreur upload convocation juré :', upErr);
      return { success: false, error: upErr.message };
    }
    const { data: signed, error: signErr } = await supabase.storage
      .from('examens').createSignedUrl(chemin, 60 * 60 * 24 * 365);
    if (signErr) {
      console.error('[examensSupabase] Erreur URL signée :', signErr);
      return { success: false, error: signErr.message };
    }
    return { success: true, chemin, nom: file.name, url: signed.signedUrl };
  } catch (e: any) {
    console.error('[examensSupabase] Exception upload convocation juré :', e);
    return { success: false, error: e?.message || String(e) };
  }
}
/**
 * Convocation signée retournée par un candidat.
 * L'accusé de réception établit que le candidat a été informé de la date,
 * du lieu et des documents à apporter — utile en cas d'absence contestée.
 */
export async function uploaderConvocationCandidat(
  examenId: string,
  candidatId: string,
  file: File,
): Promise<ResultatUpload> {
  try {
    const chemin = `${examenId}/convocations-candidats/${candidatId}_${Date.now()}_${nettoyerNomFichier(file.name)}`;
    const { error: upErr } = await supabase.storage.from('examens').upload(chemin, file, { upsert: true });
    if (upErr) {
      console.error('[examensSupabase] Erreur upload convocation candidat :', upErr);
      return { success: false, error: upErr.message };
    }
    const { data: signed, error: signErr } = await supabase.storage
      .from('examens').createSignedUrl(chemin, 60 * 60 * 24 * 365);
    if (signErr) {
      console.error('[examensSupabase] Erreur URL signée :', signErr);
      return { success: false, error: signErr.message };
    }
    return { success: true, chemin, nom: file.name, url: signed.signedUrl };
  } catch (e: any) {
    console.error('[examensSupabase] Exception upload convocation candidat :', e);
    return { success: false, error: e?.message || String(e) };
  }
}

// ────────────────────────────────────────────────────────────────
// CONSERVATION — suppression des fichiers d'une session
// Efface tout le dossier {examenId}/ du bucket examens, sous-dossiers
// compris (pv-individuels, convocations-jury, convocations-candidats).
// ────────────────────────────────────────────────────────────────

export async function supprimerFichiersExamen(
  examenId: string,
): Promise<{ success: boolean; nombre: number; error?: string }> {
  try {
    const chemins: string[] = [];
    async function parcourir(dossier: string) {
      const { data, error } = await supabase.storage.from('examens').list(dossier, { limit: 1000 });
      if (error) throw error;
      for (const o of data ?? []) {
        const chemin = `${dossier}/${o.name}`;
        if (o.id === null) await parcourir(chemin); // sous-dossier
        else chemins.push(chemin);
      }
    }
    await parcourir(examenId);
    for (let i = 0; i < chemins.length; i += 100) {
      const { error } = await supabase.storage.from('examens').remove(chemins.slice(i, i + 100));
      if (error) throw error;
    }
    return { success: true, nombre: chemins.length };
  } catch (e: any) {
    console.error('[examensSupabase] Erreur suppression fichiers session :', e);
    return { success: false, nombre: 0, error: e?.message || String(e) };
  }
}
