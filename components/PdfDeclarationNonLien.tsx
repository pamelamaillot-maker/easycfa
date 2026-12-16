import React from 'react';
import { Document, Page, Text, View, Image, StyleSheet } from '@react-pdf/renderer';

// ============================================================================
// Déclaration de non-lien — membre du jury (Titre professionnel)
// 1 document par juré, 2 signatures :
//   ① avant la convocation   ② confirmation le jour des épreuves
// ============================================================================

export type CandidatNonLien = { nom: string; prenom: string };

export type PropsDeclarationNonLien = {
  jureNom: string;
  jurePrenom: string;
  formation: string;        // ex : "TP Secrétaire Comptable"
  dateSession: string;      // ex : "15/12/2026" ou "15/12/2026 au 17/12/2026"
  lieu?: string;            // défaut : PAM OI Formation, Saint-Leu
  candidats: CandidatNonLien[];
  logoSrc?: string;
};

const VERT = '#006B68';
const OR = '#C8A23A';

const S = StyleSheet.create({
  page: { padding: 36, paddingBottom: 60, fontSize: 9.5, fontFamily: 'Helvetica', color: '#222' },
  entete: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 },
  logo: { width: 60, height: 60, objectFit: 'contain' },
  cfaNom: { fontSize: 11, fontFamily: 'Helvetica-Bold', color: VERT, textAlign: 'right' },
  cfaLigne: { fontSize: 8.5, color: '#555', textAlign: 'right' },
  titre: { fontSize: 15, fontFamily: 'Helvetica-Bold', color: VERT, textAlign: 'center', marginTop: 4 },
  sousTitre: { fontSize: 9, color: '#666', textAlign: 'center', fontStyle: 'italic', marginTop: 3, marginBottom: 12 },
  filet: { borderBottomWidth: 2, borderBottomColor: OR, marginBottom: 12 },
  infoBox: { backgroundColor: '#EAF4F3', borderRadius: 4, padding: 8, marginBottom: 10 },
  infoRow: { flexDirection: 'row', marginBottom: 2 },
  infoLbl: { width: 110, color: '#555' },
  infoVal: { flex: 1, fontFamily: 'Helvetica-Bold', color: VERT },
  para: { marginBottom: 6, lineHeight: 1.4, textAlign: 'justify' },
  gras: { fontFamily: 'Helvetica-Bold' },
  puce: { flexDirection: 'row', marginBottom: 2, paddingLeft: 8 },
  puceTxt: { flex: 1, lineHeight: 1.35 },
  thead: { flexDirection: 'row', backgroundColor: VERT, marginTop: 6 },
  th: { color: 'white', fontFamily: 'Helvetica-Bold', fontSize: 8.5, padding: 5 },
  tr: { flexDirection: 'row', borderBottomWidth: 0.5, borderBottomColor: '#ccc', minHeight: 20, alignItems: 'center' },
  trAlt: { backgroundColor: '#f7f7f7' },
  td: { padding: 5, fontSize: 9 },
  case: { width: 9, height: 9, borderWidth: 1, borderColor: '#333', marginRight: 4 },
  cellCase: { flexDirection: 'row', alignItems: 'center', padding: 5 },
  ligneVide: { flex: 1, borderBottomWidth: 0.5, borderBottomColor: '#999', height: 9 },
  note: { fontSize: 8, color: '#666', fontStyle: 'italic', marginTop: 6 },
  sigZone: { flexDirection: 'row', gap: 14, marginTop: 14 },
  sigBloc: { flex: 1, borderWidth: 1, borderColor: VERT, borderRadius: 4, padding: 8 },
  sigTitre: { fontFamily: 'Helvetica-Bold', color: VERT, fontSize: 9.5, marginBottom: 3 },
  sigTxt: { fontSize: 8.5, color: '#444', marginBottom: 6, lineHeight: 1.3 },
  sigLigne: { fontSize: 8.5, marginBottom: 4 },
  sigCadre: { height: 45, borderTopWidth: 0.5, borderTopColor: '#bbb', marginTop: 2 },
  footer: { position: 'absolute', bottom: 22, left: 36, right: 36, borderTopWidth: 1, borderTopColor: OR, paddingTop: 4, fontSize: 7, color: '#888', textAlign: 'center' },
});

const LIENS = [
  'lien familial ou personnel (parent, conjoint, ami proche…) ;',
  'lien professionnel : employeur, collègue ou supérieur hiérarchique, actuel ou passé ;',
  "tuteur ou maître d'apprentissage du candidat ;",
  "formateur ou intervenant ayant participé à la formation du candidat ;",
  'tout autre lien susceptible de nuire à mon impartialité.',
];

export default function PdfDeclarationNonLien(p: PropsDeclarationNonLien) {
  const lieu = p.lieu || 'PAM OI Formation — 1 Chemin Dubuisson, 97436 Saint-Leu';
  const nomComplet = `${p.jurePrenom} ${p.jureNom.toUpperCase()}`;

  return (
    <Document title={`Déclaration de non-lien — ${nomComplet}`}>
      <Page size="A4" style={S.page}>
        {/* En-tête */}
        <View style={S.entete}>
          {p.logoSrc ? <Image src={p.logoSrc} style={S.logo} /> : <View />}
          <View>
            <Text style={S.cfaNom}>PAM OI Formation</Text>
            <Text style={S.cfaLigne}>1 Chemin Dubuisson — 97436 Saint-Leu</Text>
            <Text style={S.cfaLigne}>pedagogie@pamoi.re</Text>
          </View>
        </View>

        <Text style={S.titre}>DÉCLARATION DE NON-LIEN AVEC LES CANDIDATS</Text>
        <Text style={S.sousTitre}>Membre du jury — Session d'examen du titre professionnel</Text>
        <View style={S.filet} />

        {/* Infos session */}
        <View style={S.infoBox}>
          <View style={S.infoRow}><Text style={S.infoLbl}>Membre du jury :</Text><Text style={S.infoVal}>{nomComplet}</Text></View>
          <View style={S.infoRow}><Text style={S.infoLbl}>Titre professionnel :</Text><Text style={S.infoVal}>{p.formation}</Text></View>
          <View style={S.infoRow}><Text style={S.infoLbl}>Date(s) de session :</Text><Text style={S.infoVal}>{p.dateSession}</Text></View>
          <View style={S.infoRow}><Text style={S.infoLbl}>Lieu :</Text><Text style={S.infoVal}>{lieu}</Text></View>
        </View>

        {/* Déclaration */}
        <Text style={S.para}>
          Je soussigné(e), <Text style={S.gras}>{nomComplet}</Text>, membre du jury habilité(e) pour le titre professionnel
          mentionné ci-dessus, déclare sur l'honneur avoir pris connaissance de la liste des candidats présentés à cette session
          et m'engage, conformément à mon habilitation et à la charte de déontologie des membres de jury, à ne pas évaluer
          un candidat avec lequel j'ai :
        </Text>
        {LIENS.map((l) => (
          <View key={l} style={S.puce}><Text style={{ width: 8 }}>•</Text><Text style={S.puceTxt}>{l}</Text></View>
        ))}
        <Text style={[S.para, { marginTop: 6 }]}>
          Pour chaque candidat, je coche la case correspondant à ma situation :
        </Text>

        {/* Tableau candidats */}
        <View style={S.thead}>
          <Text style={[S.th, { width: 24 }]}>N°</Text>
          <Text style={[S.th, { width: 190 }]}>Candidat</Text>
          <Text style={[S.th, { width: 80 }]}>Aucun lien</Text>
          <Text style={[S.th, { flex: 1 }]}>Lien (préciser la nature)</Text>
        </View>
        {p.candidats.map((c, i) => (
          <View key={`${c.nom}-${c.prenom}-${i}`} style={[S.tr, i % 2 === 1 ? S.trAlt : {}]} wrap={false}>
            <Text style={[S.td, { width: 24, color: '#888' }]}>{i + 1}</Text>
            <Text style={[S.td, { width: 190, fontFamily: 'Helvetica-Bold' }]}>{c.nom.toUpperCase()} {c.prenom}</Text>
            <View style={[S.cellCase, { width: 80 }]}><View style={S.case} /></View>
            <View style={[S.cellCase, { flex: 1 }]}><View style={S.case} /><View style={S.ligneVide} /></View>
          </View>
        ))}
        <Text style={S.note}>
          En cas de lien avec un candidat, le membre du jury en informe immédiatement le responsable de session
          et ne participe pas à l'évaluation de ce candidat.
        </Text>

        {/* Signatures */}
        <View style={S.sigZone} wrap={false}>
          <View style={S.sigBloc}>
            <Text style={S.sigTitre}>1. Avant la convocation</Text>
            <Text style={S.sigTxt}>Déclaration établie au vu de la liste des candidats transmise par le centre.</Text>
            <Text style={S.sigLigne}>Fait à ____________________, le ___/___/______</Text>
            <Text style={S.sigLigne}>Signature :</Text>
            <View style={S.sigCadre} />
          </View>
          <View style={S.sigBloc}>
            <Text style={S.sigTitre}>2. Le jour des épreuves</Text>
            <Text style={S.sigTxt}>Je confirme ma déclaration après avoir vu les candidats présents à la session.</Text>
            <Text style={S.sigLigne}>À Saint-Leu, le ___/___/______ à ____h____</Text>
            <Text style={S.sigLigne}>Signature :</Text>
            <View style={S.sigCadre} />
          </View>
        </View>

        <Text style={S.footer} fixed>
          Document à conserver dans le dossier de session — Généré avec EasyCFA — PAM GROUPE{'\n'}
          PAM OI Formation – 1 Chemin Dubuisson – 97436 Saint-Leu – NDA : 04973425197 – SIRET : 881 279 392 00016
        </Text>
      </Page>
    </Document>
  );
}
