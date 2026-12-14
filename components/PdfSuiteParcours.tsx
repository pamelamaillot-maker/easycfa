import React from 'react';
import { Document, Page, Text, View, Image, StyleSheet } from '@react-pdf/renderer';

// ============================================================================
// Suite de parcours après une session d'examen — candidat n'ayant pas obtenu
// le titre (exigence DEETS 974). Formalisée dans le mois suivant les résultats,
// signée par le candidat et conservée dans son dossier.
// ============================================================================

export type PropsSuiteParcours = {
  candidat: string;                       // Prénom NOM
  formationLibelle: string;
  numeroTP?: string;
  typeSession: string;
  numeroCeres?: string;
  periodeSession: string;                 // « du 21/09/2026 au 25/09/2026 »
  dateResultats: string;
  resultat: string;                       // « Réussite partielle », « Échec », « Absence »
  ccpObtenus: { code: string; intitule: string }[];
  ccpRestants: { code: string; intitule: string }[];
  dateEntretien: string;
  menePar: string;
  actions: string[];
  actionsDetail?: string;
  prochaineSession: string;
  dateLimiteRepresentation?: string;
  observations?: string;
  logoSrc?: string;
};

const VERT = '#006B68';
const OR = '#C8A23A';

const S = StyleSheet.create({
  page: { padding: 32, paddingBottom: 48, fontSize: 9.5, fontFamily: 'Helvetica', color: '#222' },
  entete: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 },
  logo: { width: 52, height: 52, objectFit: 'contain' },
  cfaNom: { fontSize: 10.5, fontFamily: 'Helvetica-Bold', color: VERT, textAlign: 'right' },
  cfaLigne: { fontSize: 8, color: '#555', textAlign: 'right' },
  titre: { fontSize: 15, fontFamily: 'Helvetica-Bold', color: VERT, textAlign: 'center' },
  sousTitre: { fontSize: 8.5, color: '#666', textAlign: 'center', fontStyle: 'italic', marginTop: 3, marginBottom: 8 },
  filet: { borderBottomWidth: 2, borderBottomColor: OR, marginBottom: 9 },
  infoBox: { backgroundColor: '#EAF4F3', borderRadius: 4, padding: 8, marginBottom: 6 },
  infoRow: { flexDirection: 'row', marginBottom: 2 },
  infoLbl: { width: 130, color: '#555' },
  infoVal: { flex: 1, fontFamily: 'Helvetica-Bold', color: VERT },
  section: { fontSize: 10, fontFamily: 'Helvetica-Bold', color: VERT, marginTop: 8, marginBottom: 4, borderBottomWidth: 0.6, borderBottomColor: '#cfe3e1', paddingBottom: 2 },
  ligne: { flexDirection: 'row', marginBottom: 2.5 },
  puce: { width: 10, color: VERT },
  txt: { flex: 1 },
  gras: { fontFamily: 'Helvetica-Bold' },
  vide: { color: '#888', fontStyle: 'italic' },
  cadreTexte: { borderWidth: 0.6, borderColor: '#bbb', borderRadius: 3, padding: 5, minHeight: 28 },
  sigZone: { flexDirection: 'row', gap: 12, marginTop: 12 },
  sigBloc: { flex: 1, borderWidth: 1, borderColor: VERT, borderRadius: 4, padding: 7 },
  sigRole: { fontFamily: 'Helvetica-Bold', color: VERT, fontSize: 9 },
  sigTxt: { fontSize: 8.5, marginTop: 2 },
  sigCadre: { height: 46, borderTopWidth: 0.5, borderTopColor: '#bbb', marginTop: 5 },
  note: { fontSize: 7.8, color: '#666', marginTop: 8 },
  footer: { position: 'absolute', bottom: 20, left: 32, right: 32, borderTopWidth: 1, borderTopColor: OR, paddingTop: 3, fontSize: 7, color: '#888', textAlign: 'center' },
});

const Puces = ({ items, vide }: { items: string[]; vide: string }) => (
  items.length === 0 ? <Text style={S.vide}>{vide}</Text> : (
    <View>{items.map((x, i) => <View key={i} style={S.ligne}><Text style={S.puce}>•</Text><Text style={S.txt}>{x}</Text></View>)}</View>
  )
);

export default function PdfSuiteParcours(p: PropsSuiteParcours) {
  return (
    <Document title={`Suite de parcours — ${p.candidat} — TP ${p.formationLibelle}`}>
      <Page size="A4" style={S.page}>
        <View style={S.entete}>
          {p.logoSrc ? <Image src={p.logoSrc} style={S.logo} /> : <View />}
          <View>
            <Text style={S.cfaNom}>PAM OI Formation</Text>
            <Text style={S.cfaLigne}>Centre de formation d&apos;apprentis — centre agréé titres professionnels</Text>
            <Text style={S.cfaLigne}>1 Chemin Dubuisson — 97436 Saint-Leu</Text>
          </View>
        </View>

        <Text style={S.titre}>SUITE DE PARCOURS APRÈS SESSION D&apos;EXAMEN</Text>
        <Text style={S.sousTitre}>Formalisée dans le mois suivant les résultats — à signer par le candidat et à conserver dans son dossier</Text>
        <View style={S.filet} />

        <View style={S.infoBox}>
          <View style={S.infoRow}><Text style={S.infoLbl}>Candidat(e)</Text><Text style={S.infoVal}>{p.candidat}</Text></View>
          <View style={S.infoRow}><Text style={S.infoLbl}>Titre professionnel</Text><Text style={S.infoVal}>{p.formationLibelle}{p.numeroTP ? ` (${p.numeroTP})` : ''}</Text></View>
          <View style={S.infoRow}><Text style={S.infoLbl}>Session</Text><Text style={S.infoVal}>{p.typeSession} — {p.periodeSession}{p.numeroCeres ? ` — CERES ${p.numeroCeres}` : ''}</Text></View>
          <View style={S.infoRow}><Text style={S.infoLbl}>Résultats du</Text><Text style={S.infoVal}>{p.dateResultats || '—'}</Text></View>
          <View style={S.infoRow}><Text style={S.infoLbl}>Décision</Text><Text style={S.infoVal}>{p.resultat}</Text></View>
        </View>

        <Text style={S.section}>1. Entretien individuel</Text>
        <View style={S.ligne}><Text style={[S.txt]}>Entretien réalisé le <Text style={S.gras}>{p.dateEntretien || '____________'}</Text>, mené par <Text style={S.gras}>{p.menePar || '______________________________'}</Text>.</Text></View>

        <Text style={S.section}>2. Situation au regard du titre</Text>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={[S.gras, { marginBottom: 2 }]}>CCP acquis</Text>
            <Puces items={p.ccpObtenus.map(c => `${c.code} — ${c.intitule}`)} vide="Aucun CCP acquis à ce jour" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[S.gras, { marginBottom: 2, color: '#b45309' }]}>CCP restant à obtenir</Text>
            <Puces items={p.ccpRestants.map(c => `${c.code} — ${c.intitule}`)} vide="Aucun (entretien final à repasser)" />
          </View>
        </View>
        {p.dateLimiteRepresentation ? <Text style={[S.note, { marginTop: 4 }]}>Date limite de représentation indiquée sur le PV : {p.dateLimiteRepresentation}.</Text> : null}

        <Text style={S.section}>3. Actions de préparation convenues</Text>
        <Puces items={p.actions} vide="À définir avec le candidat" />
        {p.actionsDetail ? <View style={[S.cadreTexte, { marginTop: 3 }]}><Text>{p.actionsDetail}</Text></View> : null}

        <Text style={S.section}>4. Prochaine session envisagée</Text>
        <Text><Text style={S.gras}>{p.prochaineSession || '______________________________'}</Text></Text>

        <Text style={S.section}>5. Observations</Text>
        <View style={S.cadreTexte}><Text>{p.observations || ' '}</Text></View>

        <View style={S.sigZone} wrap={false}>
          <View style={S.sigBloc}>
            <Text style={S.sigRole}>Le / la candidat(e)</Text>
            <Text style={S.sigTxt}>{p.candidat}</Text>
            <Text style={S.sigTxt}>Date : ____ / ____ / ________</Text>
            <Text style={[S.sigTxt, { color: '#666' }]}>Mention « Lu et approuvé » et signature :</Text>
            <View style={S.sigCadre} />
          </View>
          <View style={S.sigBloc}>
            <Text style={S.sigRole}>Pour PAM OI Formation</Text>
            <Text style={S.sigTxt}>{p.menePar || 'Nom : ______________________'}</Text>
            <Text style={S.sigTxt}>Date : ____ / ____ / ________</Text>
            <Text style={[S.sigTxt, { color: '#666' }]}>Signature et cachet :</Text>
            <View style={S.sigCadre} />
          </View>
        </View>

        <Text style={S.note}>
          Document établi en deux exemplaires : un pour le candidat, un conservé dans son dossier au CFA. Les CCP acquis le sont
          définitivement ; le candidat peut se présenter aux CCP restants lors d&apos;une prochaine session.
        </Text>

        <Text style={S.footer} fixed>PAM OI Formation — SIRET 881 279 392 00024 — 1 Chemin Dubuisson, 97436 Saint-Leu — pedagogie@pamoi.re</Text>
      </Page>
    </Document>
  );
}
