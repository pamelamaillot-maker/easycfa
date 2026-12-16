import React from 'react';
import { Document, Page, Text, View, Image, StyleSheet } from '@react-pdf/renderer';

// ============================================================================
// Affichage des résultats d'une session d'examen — Titre professionnel
// Règlement général des sessions d'examen (arrêté du 21 juillet 2016 modifié),
// point 4.3 : dès réception de la copie du procès-verbal signée par le
// représentant territorial (DEETS), le responsable de session affiche la liste
// des candidats ayant validé un titre, un CCS ou un ou des CCP.
// Les candidats n'ayant rien validé ne figurent pas sur l'affiche : leurs
// résultats leur sont notifiés par la DEETS.
// Durée d'affichage retenue : 1 mois à compter de la réception du PV validé
// (demande DEETS 974).
// ============================================================================

export type LigneAffichage = {
  nom: string;
  prenom: string;
  titreObtenu: boolean;
  ccpObtenus: { code: string; intitule: string }[];
};

export type PropsAffichageResultats = {
  formationLibelle: string;     // ex : "Chargé(e) d'Accueil Touristique et de Loisirs"
  numeroTP?: string;            // ex : "TP-01348m02"
  typeSession: 'titre' | 'ccp' | 'ccs';
  numeroCeres?: string;
  dateDebut: string;            // JJ/MM/AAAA
  dateFin?: string;
  lieu?: string;
  dateReceptionPV: string;      // JJ/MM/AAAA
  dateFinAffichage: string;     // JJ/MM/AAAA
  dateDebutAffichage?: string;  // JJ/MM/AAAA — jour où la liste est réellement affichée (défaut : réception du PV)
  responsable?: string;         // Prénom NOM du responsable de session
  lignes: LigneAffichage[];
  logoSrc?: string;
};

const VERT = '#006B68';
const OR = '#C8A23A';

const S = StyleSheet.create({
  page: { padding: 36, paddingBottom: 62, fontSize: 10, fontFamily: 'Helvetica', color: '#222' },
  entete: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  logo: { width: 64, height: 64, objectFit: 'contain' },
  cfaNom: { fontSize: 11, fontFamily: 'Helvetica-Bold', color: VERT, textAlign: 'right' },
  cfaLigne: { fontSize: 8.5, color: '#555', textAlign: 'right' },
  titre: { fontSize: 20, fontFamily: 'Helvetica-Bold', color: VERT, textAlign: 'center', marginTop: 2 },
  sousTitre: { fontSize: 13, fontFamily: 'Helvetica-Bold', color: '#222', textAlign: 'center', marginTop: 6 },
  code: { fontSize: 9.5, color: '#666', textAlign: 'center', marginTop: 2, marginBottom: 10 },
  filet: { borderBottomWidth: 2, borderBottomColor: OR, marginBottom: 12 },
  infoBox: { backgroundColor: '#EAF4F3', borderRadius: 4, padding: 9, marginBottom: 12 },
  infoRow: { flexDirection: 'row', marginBottom: 2.5 },
  infoLbl: { width: 150, color: '#555' },
  infoVal: { flex: 1, fontFamily: 'Helvetica-Bold', color: VERT },
  intro: { fontSize: 10, lineHeight: 1.4, marginBottom: 8, textAlign: 'justify' },
  thead: { flexDirection: 'row', backgroundColor: VERT },
  th: { color: 'white', fontFamily: 'Helvetica-Bold', fontSize: 10, padding: 6 },
  tr: { flexDirection: 'row', borderBottomWidth: 0.5, borderBottomColor: '#ccc', minHeight: 24, alignItems: 'center' },
  trAlt: { backgroundColor: '#f7f7f7' },
  td: { padding: 6, fontSize: 10.5 },
  tdNom: { fontFamily: 'Helvetica-Bold' },
  res: { fontFamily: 'Helvetica-Bold', color: VERT },
  resCcp: { fontSize: 9, color: '#333', marginTop: 1 },
  vide: { padding: 14, textAlign: 'center', color: '#666', fontStyle: 'italic' },
  periode: { marginTop: 14, borderWidth: 1.5, borderColor: OR, borderRadius: 4, padding: 9, textAlign: 'center' },
  periodeTxt: { fontSize: 11, fontFamily: 'Helvetica-Bold', color: '#222' },
  note: { fontSize: 8.5, color: '#555', lineHeight: 1.4, marginTop: 10, textAlign: 'justify' },
  sig: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 16 },
  sigBloc: { width: 230, borderWidth: 1, borderColor: VERT, borderRadius: 4, padding: 8 },
  sigTitre: { fontFamily: 'Helvetica-Bold', color: VERT, fontSize: 9.5, marginBottom: 3 },
  sigTxt: { fontSize: 9, marginBottom: 3 },
  sigCadre: { height: 50, borderTopWidth: 0.5, borderTopColor: '#bbb', marginTop: 4 },
  footer: { position: 'absolute', bottom: 22, left: 36, right: 36, borderTopWidth: 1, borderTopColor: OR, paddingTop: 4, fontSize: 7, color: '#888', textAlign: 'center' },
});

function libelleResultat(l: LigneAffichage, typeSession: PropsAffichageResultats['typeSession']): string {
  if (l.titreObtenu) return 'Titre professionnel obtenu';
  if (typeSession === 'titre') return 'Réussite partielle';
  return l.ccpObtenus.length > 1 ? 'CCP obtenus' : 'CCP obtenu';
}

export default function PdfAffichageResultats(p: PropsAffichageResultats) {
  const lieu = p.lieu || '1 Chemin Dubuisson, 97436 Saint-Leu';
  const periode = p.dateFin && p.dateFin !== p.dateDebut ? `du ${p.dateDebut} au ${p.dateFin}` : `le ${p.dateDebut}`;
  const lignes = [...p.lignes].sort((a, b) =>
    a.nom.localeCompare(b.nom, 'fr') || a.prenom.localeCompare(b.prenom, 'fr'));

  return (
    <Document title={`Affichage des résultats — TP ${p.formationLibelle} — ${p.dateDebut}`}>
      <Page size="A4" style={S.page}>
        <View style={S.entete}>
          {p.logoSrc ? <Image src={p.logoSrc} style={S.logo} /> : <View />}
          <View>
            <Text style={S.cfaNom}>PAM OI Formation</Text>
            <Text style={S.cfaLigne}>Centre agréé — Titres professionnels du ministère chargé de l&apos;emploi</Text>
            <Text style={S.cfaLigne}>1 Chemin Dubuisson — 97436 Saint-Leu</Text>
          </View>
        </View>

        <Text style={S.titre}>RÉSULTATS DE LA SESSION D&apos;EXAMEN</Text>
        <Text style={S.sousTitre}>Titre professionnel {p.formationLibelle}</Text>
        <Text style={S.code}>{p.numeroTP ? `${p.numeroTP} — ` : ''}{p.typeSession === 'titre' ? 'Session titre complet' : p.typeSession === 'ccs' ? 'Session CCS' : 'Session CCP'}</Text>
        <View style={S.filet} />

        <View style={S.infoBox}>
          <View style={S.infoRow}><Text style={S.infoLbl}>Session</Text><Text style={S.infoVal}>{periode}</Text></View>
          {p.numeroCeres ? <View style={S.infoRow}><Text style={S.infoLbl}>N° de session CERES</Text><Text style={S.infoVal}>{p.numeroCeres}</Text></View> : null}
          <View style={S.infoRow}><Text style={S.infoLbl}>Lieu</Text><Text style={S.infoVal}>{lieu}</Text></View>
          <View style={S.infoRow}><Text style={S.infoLbl}>PV validé par la DEETS reçu le</Text><Text style={S.infoVal}>{p.dateReceptionPV}</Text></View>
        </View>

        <Text style={S.intro}>
          Liste des candidats ayant validé le titre professionnel ou un ou plusieurs certificats de compétences
          professionnelles (CCP), établie d&apos;après le procès-verbal de la session validé par la DEETS de La Réunion.
        </Text>

        <View style={S.thead}>
          <Text style={[S.th, { width: '32%' }]}>Nom</Text>
          <Text style={[S.th, { width: '25%' }]}>Prénom</Text>
          <Text style={[S.th, { width: '43%' }]}>Résultat</Text>
        </View>
        {lignes.length === 0 ? (
          <Text style={S.vide}>Aucun candidat n&apos;a validé le titre ou un CCP lors de cette session.</Text>
        ) : lignes.map((l, i) => (
          <View key={i} style={[S.tr, i % 2 === 1 ? S.trAlt : {}]} wrap={false}>
            <Text style={[S.td, S.tdNom, { width: '32%' }]}>{l.nom.toUpperCase()}</Text>
            <Text style={[S.td, { width: '25%' }]}>{l.prenom}</Text>
            <View style={[S.td, { width: '43%' }]}>
              <Text style={S.res}>{libelleResultat(l, p.typeSession)}</Text>
              {!l.titreObtenu && l.ccpObtenus.map(c => (
                <Text key={c.code} style={S.resCcp}>{c.code} — {c.intitule}</Text>
              ))}
            </View>
          </View>
        ))}

        <View style={S.periode} wrap={false}>
          <Text style={S.periodeTxt}>Affiché du {p.dateDebutAffichage || p.dateReceptionPV} au {p.dateFinAffichage} inclus</Text>
        </View>

        <Text style={S.note}>
          Affichage réalisé en application du règlement général des sessions d&apos;examen pour l&apos;obtention du titre
          professionnel du ministère chargé de l&apos;emploi (arrêté du 21 juillet 2016 modifié, point 4.3) : dès réception
          de la copie du procès-verbal signée par la DEETS, le responsable de session affiche la liste des candidats ayant
          validé un titre ou des CCP. Les candidats qui ne figurent pas sur cette liste reçoivent la notification de leurs
          résultats par la DEETS. Seuls le nom, le prénom et le résultat sont affichés ; la liste est retirée à la fin de la
          période d&apos;affichage.
        </Text>

        <View style={S.sig} wrap={false}>
          <View style={S.sigBloc}>
            <Text style={S.sigTitre}>Le responsable de session</Text>
            <Text style={S.sigTxt}>{p.responsable || 'Nom : ______________________________'}</Text>
            <Text style={S.sigTxt}>Date d&apos;affichage : {p.dateDebutAffichage || p.dateReceptionPV}</Text>
            <Text style={S.sigTxt}>Signature et cachet :</Text>
            <View style={S.sigCadre} />
          </View>
        </View>

        <Text style={S.footer} fixed>
          PAM OI Formation — SIRET 881 279 392 00024 — 1 Chemin Dubuisson, 97436 Saint-Leu — pedagogie@pamoi.re
        </Text>
      </Page>
    </Document>
  );
}
