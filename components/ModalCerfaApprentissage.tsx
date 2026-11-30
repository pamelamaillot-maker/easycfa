'use client';
// components/ModalCerfaApprentissage.tsx
// Génération du Cerfa FA13 n° 10103*14 pré-rempli (apprenant + entreprise + formation)
// avec calcul de la rémunération réglementaire, avant envoi pour signature.

import React, { useEffect, useMemo, useState } from 'react';
import { COLORS } from '../lib/constants';
import { formaterDateFR, isoDepuisFR } from '../lib/dates';
import { referentielParSigle } from '../lib/referentielsTP';
import { chercherNpecParRncp, type Npec } from '../data/npecSupabase';
import { enregistrerCerfaGenere } from '../data/entreprisesSupabase';
import { uploaderFichier, cheminStorage } from '../lib/storage';
import {
  LIBELLE_TRANCHE, tauxDerniereAnnee, tauxDepuisSalaire, anneeDepartDepuisDurees, smicALaDate,
} from '../lib/remunerationApprenti';
import {
  CHEMIN_MODELE_CERFA, CODES_TYPE_CONTRAT, CODES_TYPE_EMPLOYEUR_PRIVE, AIDE_TYPE_CONTRAT, AIDE_TYPE_EMPLOYEUR,
  AIDE_SITUATION_AVANT, AIDE_DIPLOMES, AIDE_DERNIERE_CLASSE,
  parametresParDefaut, calculerRemunerationCerfa, construireValeursCerfa, remplirCerfa,
  nomFichierCerfa, plancherPrecedent, sigleFormation, type ParametresCerfa,
} from '../lib/cerfaApprentissage';

interface Props {
  apprenant: any;
  entreprise: any;
  /** Tous les apprentis connus (pour retrouver la fiche du contrat précédent) */
  apprentisTous: any[];
  onFermer: () => void;
  onGenere: () => void;
}

const input: React.CSSProperties = { width: '100%', padding: '7px 9px', border: '1.5px solid #dde', borderRadius: 7, fontSize: 13, boxSizing: 'border-box' };
const label: React.CSSProperties = { fontSize: 11, fontWeight: 600, color: '#666', marginBottom: 3, display: 'block' };
const section: React.CSSProperties = { fontSize: 13, fontWeight: 700, color: COLORS.primary, margin: '18px 0 10px', paddingBottom: 4, borderBottom: `2px solid ${COLORS.background}` };
const grille = (n: number): React.CSSProperties => ({ display: 'grid', gridTemplateColumns: `repeat(${n}, 1fr)`, gap: 10 });

/** Bulle d'aide : survol ou clic sur ⓘ affiche la signification des codes. */
function InfoBulle({ titre, lignes }: { titre: string; lignes: { code: string; texte: string }[] }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <span style={{ position: 'relative', display: 'inline-block', marginLeft: 5 }}
      onMouseEnter={() => setOuvert(true)} onMouseLeave={() => setOuvert(false)}>
      <span role="button" tabIndex={0} aria-label={`Aide : ${titre}`}
        onClick={() => setOuvert(o => !o)}
        style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 15, height: 15, borderRadius: '50%',
          background: COLORS.primary, color: 'white', fontSize: 10, fontWeight: 700, cursor: 'help', lineHeight: 1 }}>i</span>
      {ouvert && (
        <span style={{ position: 'absolute', top: 20, left: -8, zIndex: 20, width: 330, background: 'white',
          border: `1.5px solid ${COLORS.primary}`, borderRadius: 8, boxShadow: '0 6px 18px rgba(0,0,0,.15)',
          padding: '10px 12px', fontSize: 11, fontWeight: 400, color: COLORS.text, textAlign: 'left' }}>
          <span style={{ display: 'block', fontWeight: 700, color: COLORS.primary, marginBottom: 6 }}>{titre}</span>
          {lignes.map(l => (
            <span key={l.code} style={{ display: 'flex', gap: 8, marginBottom: 4 }}>
              <strong style={{ minWidth: 22, color: COLORS.secondary }}>{l.code}</strong><span>{l.texte}</span>
            </span>
          ))}
          <span style={{ display: 'block', marginTop: 6, color: '#999', fontStyle: 'italic' }}>Notice Cerfa n° 51649#09</span>
        </span>
      )}
    </span>
  );
}

export default function ModalCerfaApprentissage({ apprenant, entreprise, apprentisTous, onFermer, onGenere }: Props) {
  const precedent = useMemo(
    () => (apprenant?.contratPrecedent ? apprentisTous.find(x => x.id === apprenant.contratPrecedent) || null : null),
    [apprenant, apprentisTous],
  );
  const sauvegarde = entreprise?.financementsApprenants?.[apprenant.id]?.contratApprentissage?.parametres;
  const [npec, setNpec] = useState<Npec | null>(null);
  const [p, setP] = useState<ParametresCerfa>(() => ({ ...parametresParDefaut({ apprenant, entreprise }, precedent), ...(sauvegarde || {}) }));
  const [enCours, setEnCours] = useState(false);
  const maj = (k: keyof ParametresCerfa, v: any) => setP(prev => ({ ...prev, [k]: v }));

  // NPEC (code diplôme, heures, durée du cycle) + année de départ + plancher calculé
  useEffect(() => {
    (async () => {
      const ref = referentielParSigle(sigleFormation(apprenant.formation));
      const n = ref ? await chercherNpecParRncp(`RNCP${ref.codeRncp}`) : null;
      setNpec(n);
      if (sauvegarde) return; // ne pas écraser une saisie déjà enregistrée
      setP(prev => {
        const suite = { ...prev };
        if (n?.dureeMois) suite.anneeDepart = anneeDepartDepuisDurees(n.dureeMois, prev.dateDebutExecution, prev.dateFinContrat);
        if (precedent && !prev.precedentTaux && apprenant.dateNaissance) {
          const t = tauxDerniereAnnee(apprenant.dateNaissance, precedent.dateDebutContrat, prev.precedentDateFin || precedent.dateFinContrat);
          if (t) suite.precedentTaux = String(t);
        }
        return suite;
      });
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ctx = { apprenant, entreprise, npec };
  const remu = useMemo(() => calculerRemunerationCerfa(ctx, p), [p, npec]); // eslint-disable-line react-hooks/exhaustive-deps
  const plancher = plancherPrecedent(p);

  const manquants = [
    !apprenant.dateNaissance && 'date de naissance de l\'apprenti',
    !entreprise.siret && 'SIRET de l\'entreprise',
    !entreprise.tuteurNom && 'maître d\'apprentissage',
    !p.dateDebutExecution && 'date de début d\'exécution',
    !p.dateFinContrat && 'date de fin du contrat',
    !npec?.codeDiplome && 'code diplôme (référentiel NPEC)',
    !apprenant.dateDebutFormation && 'date de début de formation (fiche apprenant)',
    !apprenant.dateFinFormation && 'date de fin de formation / épreuves (fiche apprenant)',
    !p.situationAvant && 'situation avant le contrat',
  ].filter(Boolean) as string[];

  const convertirSalaire = () => {
    const s = parseFloat(String(p.precedentSalaire).replace(',', '.'));
    const date = isoDepuisFR(p.precedentDateFin) || isoDepuisFR(p.dateDebutExecution) || new Date().toISOString().slice(0, 10);
    if (!isFinite(s) || s <= 0) { alert('Saisissez le dernier salaire brut mensuel perçu.'); return; }
    maj('precedentTaux', String(tauxDepuisSalaire(s, date)));
  };

  const generer = async () => {
    setEnCours(true);
    try {
      const rep = await fetch(CHEMIN_MODELE_CERFA);
      if (!rep.ok) throw new Error(`Modèle Cerfa introuvable (${rep.status})`);
      const octets = await remplirCerfa(await rep.arrayBuffer(), construireValeursCerfa(ctx, p, remu));
      const nom = nomFichierCerfa(apprenant, entreprise);
      const blob = new Blob([octets as BlobPart], { type: 'application/pdf' });

      // Téléchargement local (pour envoi sign.plus)
      const url = URL.createObjectURL(blob);
      const lien = document.createElement('a');
      lien.href = url; lien.download = nom; lien.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);

      // Archivage Storage + statut « en attente de signature »
      const fichier = new File([blob], nom, { type: 'application/pdf' });
      const up = await uploaderFichier(cheminStorage('entreprises', entreprise.id, `cerfa_genere_${apprenant.id}`, nom), fichier);
      const res = await enregistrerCerfaGenere(entreprise.id, apprenant.id, p, up.success ? up.fichier?.url : undefined, nom);
      if (!res.success) alert(`⚠️ PDF généré mais suivi non enregistré : ${res.error}`);
      onGenere();
    } catch (e: any) {
      console.error('[Cerfa] Génération impossible', e);
      alert(`⚠️ Génération impossible : ${e.message || e}`);
    } finally {
      setEnCours(false);
    }
  };

  const champ = (k: keyof ParametresCerfa, lib: string, type = 'text', extra?: React.InputHTMLAttributes<HTMLInputElement>) => (
    <div>
      <label style={label}>{lib}</label>
      <input type={type} style={input} value={String(p[k] ?? '')} onChange={ev => maj(k, ev.target.value)} {...extra} />
    </div>
  );
  const coche = (k: keyof ParametresCerfa, lib: string) => (
    <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, cursor: 'pointer' }}>
      <input type="checkbox" checked={!!p[k]} onChange={ev => maj(k, ev.target.checked)} /> {lib}
    </label>
  );

  const choix = (k: keyof ParametresCerfa, lib: string, codes: { code: string; texte: string }[], titreAide: string) => (
    <div>
      <label style={label}>{lib}<InfoBulle titre={titreAide} lignes={codes} /></label>
      <select style={input} value={String(p[k] ?? '')} onChange={ev => maj(k, ev.target.value)}>
        <option value="">— à choisir —</option>
        {codes.map(c => <option key={c.code} value={c.code}>{c.code} — {c.texte.length > 60 ? c.texte.slice(0, 58) + '…' : c.texte}</option>)}
      </select>
    </div>
  );
  const debutFormFiche = isoDepuisFR(apprenant.dateDebutFormation) || '';
  const formationAvantContrat = !!debutFormFiche && !!p.dateDebutExecution && debutFormFiche < p.dateDebutExecution;

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.45)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div style={{ background: 'white', borderRadius: 14, width: 'min(860px, 100%)', maxHeight: '92vh', overflowY: 'auto', padding: '22px 26px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <h2 style={{ fontSize: 17, fontWeight: 700, color: COLORS.primary, margin: 0 }}>📄 Cerfa contrat d’apprentissage (FA13 n° 10103*14)</h2>
            <div style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 4 }}>
              {apprenant.nom} {apprenant.prenom} — {entreprise.raisonSociale} — {apprenant.formation}
            </div>
          </div>
          <button onClick={onFermer} style={{ border: 'none', background: 'none', fontSize: 20, cursor: 'pointer', color: '#999' }}>✕</button>
        </div>

        {manquants.length > 0 && (
          <div style={{ marginTop: 14, padding: '10px 12px', background: '#fff8e1', border: '1px solid #ffe082', borderRadius: 8, fontSize: 12, color: '#7a5b00' }}>
            ⚠️ À compléter (fiche apprenant / entreprise ou ci-dessous) : {manquants.join(', ')}. Le PDF reste modifiable après génération.
          </div>
        )}

        <div style={section}>Le contrat</div>
        <div style={grille(3)}>
          <div>
            <label style={label}>Type de contrat<InfoBulle titre="Type de contrat" lignes={AIDE_TYPE_CONTRAT} /></label>
            <select style={input} value={p.typeContrat} onChange={ev => maj('typeContrat', ev.target.value)}>
              {CODES_TYPE_CONTRAT.map(c => <option key={c.code} value={c.code}>{c.label}</option>)}
            </select>
          </div>
          <div>
            <label style={label}>Type d’employeur<InfoBulle titre="Type d’employeur (secteur privé)" lignes={AIDE_TYPE_EMPLOYEUR} /></label>
            <select style={input} value={p.typeEmployeur} onChange={ev => maj('typeEmployeur', ev.target.value)}>
              <option value="">— à choisir —</option>
              {CODES_TYPE_EMPLOYEUR_PRIVE.map(c => <option key={c.code} value={c.code}>{c.label}</option>)}
            </select>
          </div>
          {champ('dateConclusion', 'Date de conclusion (signature)', 'date')}
          {champ('dateDebutExecution', 'Début d\'exécution du contrat', 'date')}
          {champ('dateDebutPratique', 'Début formation pratique employeur', 'date')}
          {champ('dateFinContrat', 'Fin du contrat', 'date')}
          {champ('heuresHebdo', 'Durée hebdo — heures', 'number', { min: 1, max: 48 })}
          {champ('minutesHebdo', 'Durée hebdo — minutes', 'text')}
          {champ('caisseRetraite', 'Caisse de retraite complémentaire')}
        </div>
        <div style={{ display: 'flex', gap: 20, marginTop: 10 }}>
          {coche('machinesDangereuses', 'Travail sur machines dangereuses / risques particuliers')}
        </div>

        <div style={section}>Parcours de l’apprenti(e)</div>
        {formationAvantContrat && (
          <div style={{ marginBottom: 10, padding: '8px 12px', borderRadius: 8, background: COLORS.background, fontSize: 12, color: COLORS.primary }}>
            ℹ️ Formation commencée au CFA le <strong>{formaterDateFR(debutFormFiche)}</strong>, avant le début du contrat ({formaterDateFR(p.dateDebutExecution)}) :
            situation avant contrat <strong>7</strong> (stagiaire FP avant contrat) ou <strong>8</strong> (après rupture d’un précédent contrat).
            La date de début de formation en CFA du Cerfa reprend la date de la fiche apprenant.
          </div>
        )}
        <div style={grille(3)}>
          {choix('situationAvant', 'Situation avant ce contrat', AIDE_SITUATION_AVANT, 'Situation avant ce contrat')}
          {choix('dernierDiplomePrepare', 'Dernier diplôme ou titre préparé', AIDE_DIPLOMES, 'Diplômes et titres')}
          {choix('derniereClasse', 'Dernière classe / année suivie', AIDE_DERNIERE_CLASSE, 'Dernière année ou classe suivie')}
          <div style={{ gridColumn: 'span 2' }}>{champ('intituleDernierDiplome', 'Intitulé précis du dernier diplôme ou titre préparé')}</div>
          {choix('diplomePlusEleve', 'Diplôme ou titre le plus élevé obtenu', AIDE_DIPLOMES, 'Diplômes et titres')}
        </div>

        <div style={section}>Contrat d’apprentissage précédent (art. D6222-29)</div>
        {coche('contratPrecedent', 'L\'apprenti(e) a déjà été en contrat d\'apprentissage')}
        {p.contratPrecedent && (
          <>
            <div style={{ ...grille(3), marginTop: 10 }}>
              {champ('precedentDateFin', 'Fin du contrat précédent', 'date')}
              {champ('numeroContratPrecedent', 'N° du contrat précédent (DECA)')}
              <div />
              <div>
                <label style={label}>Dernier salaire brut mensuel perçu (€)</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input style={input} value={p.precedentSalaire} onChange={ev => maj('precedentSalaire', ev.target.value)} placeholder="ex : 1 138,88" />
                  <button type="button" onClick={convertirSalaire} title="Convertir en % du SMIC en vigueur à la fin du contrat précédent"
                    style={{ border: `1.5px solid ${COLORS.primary}`, background: 'white', color: COLORS.primary, borderRadius: 7, padding: '0 10px', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>→ %</button>
                </div>
              </div>
              {champ('precedentTaux', 'Taux de la dernière année (% du SMIC)')}
              <div />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
              {coche('precedentTitreObtenu', 'Le contrat précédent a conduit à l\'obtention du titre / diplôme préparé')}
              {coche('precedentMemeEmployeur', 'Même employeur que le contrat précédent')}
            </div>
            <div style={{ fontSize: 11, color: COLORS.textMuted, marginTop: 6, lineHeight: 1.5 }}>
              {p.precedentMemeEmployeur
                ? 'Même employeur : le plancher est le salaire réellement perçu la dernière année — saisissez-le puis cliquez « → % ».'
                : 'Autre employeur : le plancher est le minimum légal auquel il pouvait prétendre la dernière année'}
              {precedent && ' (pré-calculé depuis la fiche du contrat précédent).'}
              {' '}Le maintien ne s’applique que si le titre a été obtenu, et jamais en dessous de la grille selon l’âge.
              {plancher ? <strong style={{ color: COLORS.primary }}> Plancher appliqué : {plancher} %.</strong> : <span> Aucun plancher appliqué.</span>}
            </div>
          </>
        )}

        <div style={section}>Rémunération</div>
        <div style={grille(3)}>
          <div>
            <label style={label}>Année du cycle au démarrage (D6222-28-1)</label>
            <select style={input} value={p.anneeDepart} onChange={ev => maj('anneeDepart', Number(ev.target.value))}>
              {[1, 2, 3].map(n => <option key={n} value={n}>{n}{n === 1 ? 're' : 'e'} année</option>)}
            </select>
          </div>
          {champ('smicMensuel', `SMIC mensuel brut (vide = ${smicALaDate(p.dateDebutExecution || new Date().toISOString().slice(0, 10)).mensuel.toLocaleString('fr-FR')} €)`)}
          {champ('smcMensuel', 'SMC mensuel brut (si > SMIC, 21 ans et +)')}
          <div style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: 6 }}>
            {coche('majoration15', 'Majoration +15 points (D6222-30)')}
          </div>
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 12, fontSize: 12 }}>
          <thead>
            <tr style={{ background: COLORS.background, color: COLORS.primary }}>
              {['Année', 'Du', 'Au', 'Tranche d\'âge', 'Taux', 'Base', 'Origine'].map(h => <th key={h} style={{ textAlign: 'left', padding: '6px 8px' }}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {remu.periodes.map((r, i) => (
              <tr key={i} style={{ borderBottom: `1px solid ${COLORS.border}` }}>
                <td style={{ padding: '6px 8px' }}>{r.annee}{r.anneeCycle !== r.annee ? ` (grille ${r.anneeCycle}e)` : ''}</td>
                <td style={{ padding: '6px 8px' }}>{formaterDateFR(r.du)}</td>
                <td style={{ padding: '6px 8px' }}>{formaterDateFR(r.au)}</td>
                <td style={{ padding: '6px 8px' }}>{LIBELLE_TRANCHE[r.tranche]}</td>
                <td style={{ padding: '6px 8px', fontWeight: 700 }}>{r.taux} %</td>
                <td style={{ padding: '6px 8px' }}>{r.reference}</td>
                <td style={{ padding: '6px 8px', color: r.origine === 'grille' ? '#888' : COLORS.secondary }}>{r.origine}</td>
              </tr>
            ))}
            {remu.periodes.length === 0 && <tr><td colSpan={7} style={{ padding: 10, color: '#999', fontStyle: 'italic' }}>Renseignez les dates pour calculer la rémunération.</td></tr>}
          </tbody>
        </table>
        <div style={{ marginTop: 8, fontSize: 13 }}>
          Salaire brut mensuel à l’embauche : <strong style={{ color: COLORS.primary }}>{remu.salaireEmbauche.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}</strong>
          <span style={{ fontSize: 11, color: COLORS.textMuted }}> — SMIC {remu.smicReference.mensuel.toLocaleString('fr-FR')} € {remu.smicReference.manuel ? '(saisi manuellement)' : `(en vigueur depuis le ${formaterDateFR(remu.smicReference.depuis)}${remu.smicReference.provisoire ? ', montant annoncé' : ''})`}</span>
        </div>
        {remu.alertes.map((a, i) => <div key={i} style={{ fontSize: 11, color: '#b45309', marginTop: 4 }}>⚠️ {a}</div>)}

        <div style={section}>Compléments</div>
        <div style={grille(3)}>
          {champ('ma1DateNaissance', 'Naissance maître d\'apprentissage', 'date')}
          {champ('ma1Diplome', 'Diplôme le plus élevé du maître')}
          {champ('heuresDistance', 'Dont heures de formation à distance')}
          {champ('faitA', 'Fait à')}
        </div>
        <div style={{ fontSize: 11, color: COLORS.textMuted, marginTop: 8 }}>
          Formation : {npec?.codeDiplome ? `code diplôme ${npec.codeDiplome}, ${npec.nbHeuresFormation} h` : 'référentiel NPEC non trouvé'} — CFA, UAI et SIRET repris de la configuration du CFA.
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 22 }}>
          <button onClick={onFermer} style={{ background: 'white', color: COLORS.primary, border: `1.5px solid ${COLORS.primary}`, borderRadius: 8, padding: '9px 16px', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>Annuler</button>
          <button onClick={generer} disabled={enCours} style={{ background: COLORS.primary, color: 'white', border: 'none', borderRadius: 8, padding: '9px 16px', fontSize: 13, fontWeight: 600, cursor: enCours ? 'wait' : 'pointer', opacity: enCours ? 0.7 : 1 }}>
            {enCours ? 'Génération…' : '📄 Générer le Cerfa pré-rempli'}
          </button>
        </div>
      </div>
    </div>
  );
}
