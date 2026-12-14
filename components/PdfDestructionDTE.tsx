import React from 'react';
import { Document, Page, Text, View, Image, StyleSheet } from '@react-pdf/renderer';

// ============================================================================
// Procès-verbal de destruction des dossiers techniques d'évaluation (DTE)
// en fin de session d'examen — signé par le responsable de session et le jury.
//
// Repères :
//  - les DTE « Candidat » et « Jury » sont confidentiels et conservés sous pli
//    scellé jusqu'au début de la session ;
//  - les DTE sont destinés à une unique session : utilisés ou non, ils sont
//    détruits dès la fin de la session, à l'exception des grilles d'évaluation
//    remplies par le jury (sources : DREETS IDF, webinaire du 03/07/2025 ;
//    responsabledesession.fr, « Le résultat et le suivi ») ;
//  - les fiches individuelles d'évaluation et la copie des PV sont conservées
//    au moins 5 ans ; le dossier professionnel est restitué au candidat.
// ============================================================================

export type PropsDestructionDTE = {
  formationLibelle: string;
  numeroTP?: string;
  typeSession: string;          // 'Titre complet' | 'Session CCP — CCP2'
  numeroCeres?: string;
  dateDebut: string;
  dateFin?: string;
  lieu?: string;
  nbCandidats: number;
  responsable?: string;
  jures: string[];              // Prénom NOM — au moins 2 blocs de signature sont prévus
  surveillant?: string;
  logoSrc?: string;
};

const VERT = '#006B68';
const OR = '#C8A23A';

const S = StyleSheet.create({
  page: { padding: 28, paddingBottom: 44, fontSize: 8.8, fontFamily: 'Helvetica', color: '#222' },
  entete: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 },
  logo: { width: 46, height: 46, objectFit: 'contain' },
  cfaNom: { fontSize: 10.5, fontFamily: 'Helvetica-Bold', color: VERT, textAlign: 'right' },
  cfaLigne: { fontSize: 8, color: '#555', textAlign: 'right' },
  titre: { fontSize: 14, fontFamily: 'Helvetica-Bold', color: VERT, textAlign: 'center' },
  sousTitre: { fontSize: 8.5, color: '#666', textAlign: 'center', fontStyle: 'italic', marginTop: 2, marginBottom: 8 },
  filet: { borderBottomWidth: 2, borderBottomColor: OR, marginBottom: 9 },
  infoBox: { backgroundColor: '#EAF4F3', borderRadius: 4, padding: 7, marginBottom: 8 },
  infoRow: { flexDirection: 'row', marginBottom: 2 },
  infoLbl: { width: 120, color: '#555' },
  infoVal: { flex: 1, fontFamily: 'Helvetica-Bold', color: VERT },
  section: { fontSize: 9.5, fontFamily: 'Helvetica-Bold', color: VERT, marginTop: 6, marginBottom: 3 },
  para: { marginBottom: 4 },
  ligneSaisie: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: 5 },
  trait: { borderBottomWidth: 0.6, borderBottomColor: '#888', height: 10, marginHorizontal: 4 },
  thead: { flexDirection: 'row', backgroundColor: VERT },
  th: { color: 'white', fontFamily: 'Helvetica-Bold', fontSize: 8, padding: 4, textAlign: 'center' },
  tr: { flexDirection: 'row', borderBottomWidth: 0.5, borderBottomColor: '#ccc', minHeight: 16, alignItems: 'center' },
  trAlt: { backgroundColor: '#f7f7f7' },
  td: { padding: 3, fontSize: 8.5 },
  tdCase: { padding: 3, alignItems: 'center', justifyContent: 'center' },
  cellVide: { width: 34, height: 11, borderBottomWidth: 0.6, borderBottomColor: '#999' },
  caseRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 3 },
  case: { width: 8, height: 8, borderWidth: 0.9, borderColor: '#333', marginRight: 5 },
  sigZone: { flexDirection: 'row', gap: 6, marginTop: 6 },
  sigBloc: { flex: 1, borderWidth: 1, borderColor: VERT, borderRadius: 4, padding: 6 },
  sigRole: { fontFamily: 'Helvetica-Bold', color: VERT, fontSize: 8.5 },
  sigNom: { fontSize: 8.5, marginTop: 2, minHeight: 11 },
  sigCadre: { height: 42, borderTopWidth: 0.5, borderTopColor: '#bbb', marginTop: 4 },
  footer: { position: 'absolute', bottom: 20, left: 32, right: 32, borderTopWidth: 1, borderTopColor: OR, paddingTop: 3, fontSize: 6.8, color: '#888', textAlign: 'center' },
});

const Case = ({ children }: { children: React.ReactNode }) => (
  <View style={S.caseRow}><View style={S.case} /><Text>{children}</Text></View>
);

const DOCUMENTS = [
  'DTE « Candidat » (exemplaires)',
  'DTE « Jury » (exemplaires)',
  'DTE « Organisateur »',
  'Productions et travaux réalisés par les candidats pendant les épreuves',
  'Brouillons et feuilles de notes',
  'Supports numériques des épreuves (fichiers, impressions)',
];

export default function PdfDestructionDTE(p: PropsDestructionDTE) {
  const periode = p.dateFin && p.dateFin !== p.dateDebut ? `du ${p.dateDebut} au ${p.dateFin}` : `le ${p.dateDebut}`;
  const jures = p.jures.length >= 2 ? p.jures : [...p.jures, ...Array(2 - p.jures.length).fill('')];
  const signataires = [
    { role: 'Le responsable de session', nom: p.responsable ?? '' },
    ...jures.map((j, i) => ({ role: `Membre du jury ${i + 1}`, nom: j })),
    ...(p.surveillant ? [{ role: 'Surveillant(e) — témoin', nom: p.surveillant }] : []),
  ];

  return (
    <Document title={`PV de destruction des DTE — TP ${p.formationLibelle} — ${p.dateDebut}`}>
      <Page size="A4" style={S.page}>
        <View style={S.entete}>
          {p.logoSrc ? <Image src={p.logoSrc} style={S.logo} /> : <View />}
          <View>
            <Text style={S.cfaNom}>PAM OI Formation</Text>
            <Text style={S.cfaLigne}>Centre agréé — Titres professionnels du ministère chargé de l&apos;emploi</Text>
            <Text style={S.cfaLigne}>1 Chemin Dubuisson — 97436 Saint-Leu</Text>
          </View>
        </View>

        <Text style={S.titre}>PROCÈS-VERBAL DE DESTRUCTION</Text>
        <Text style={S.titre}>DES DOSSIERS TECHNIQUES D&apos;ÉVALUATION (DTE)</Text>
        <Text style={S.sousTitre}>Établi en fin de session d&apos;examen, en présence du responsable de session et des membres du jury</Text>
        <View style={S.filet} />

        <View style={S.infoBox}>
          <View style={S.infoRow}><Text style={S.infoLbl}>Titre professionnel</Text><Text style={S.infoVal}>{p.formationLibelle}{p.numeroTP ? ` (${p.numeroTP})` : ''}</Text></View>
          <View style={S.infoRow}><Text style={S.infoLbl}>Type de session</Text><Text style={S.infoVal}>{p.typeSession}</Text></View>
          <View style={S.infoRow}><Text style={S.infoLbl}>N° de session CERES</Text><Text style={S.infoVal}>{p.numeroCeres || '________________'}</Text></View>
          <View style={S.infoRow}><Text style={S.infoLbl}>Session</Text><Text style={S.infoVal}>{periode}</Text></View>
          <View style={S.infoRow}><Text style={S.infoLbl}>Lieu</Text><Text style={S.infoVal}>{p.lieu || '1 Chemin Dubuisson, 97436 Saint-Leu'}</Text></View>
          <View style={S.infoRow}><Text style={S.infoLbl}>Candidats convoqués</Text><Text style={S.infoVal}>{p.nbCandidats}</Text></View>
        </View>

        <View style={S.ligneSaisie}>
          <Text>Destruction effectuée le</Text><View style={[S.trait, { width: 90 }]} />
          <Text>à</Text><View style={[S.trait, { width: 30 }]} /><Text>h</Text><View style={[S.trait, { width: 30 }]} />
          <Text>, à l&apos;issue de l&apos;entretien final du dernier candidat.</Text>
        </View>

        <Text style={S.section}>1. Documents détruits</Text>
        <View style={S.thead}>
          <Text style={[S.th, { width: '52%', textAlign: 'left' }]}>Document</Text>
          <Text style={[S.th, { width: '12%' }]}>Reçus</Text>
          <Text style={[S.th, { width: '12%' }]}>Utilisés</Text>
          <Text style={[S.th, { width: '12%' }]}>Non utilisés</Text>
          <Text style={[S.th, { width: '12%' }]}>Détruits</Text>
        </View>
        {DOCUMENTS.map((d, i) => (
          <View key={d} style={[S.tr, i % 2 ? S.trAlt : {}]}>
            <Text style={[S.td, { width: '52%' }]}>{d}</Text>
            {[0, 1, 2, 3].map(k => <View key={k} style={[S.tdCase, { width: '12%' }]}><View style={S.cellVide} /></View>)}
          </View>
        ))}
        <View style={{ marginTop: 5 }}>
          <Text style={{ marginBottom: 3 }}>Mode de destruction :</Text>
          <View style={{ flexDirection: 'row', gap: 18 }}>
            <Case>Broyeur / déchiqueteuse</Case>
            <Case>Fichiers supprimés des postes et supports</Case>
            <Case>Autre : ______________________</Case>
          </View>
        </View>

        <Text style={S.section}>2. Documents conservés ou restitués (non détruits)</Text>
        <Case>Grilles d&apos;évaluation et fiches individuelles remplies par le jury — conservées au dossier de session (5 ans)</Case>
        <Case>Procès-verbal général et procès-verbaux individuels signés — originaux transmis à la DEETS, copie conservée (5 ans)</Case>
        <Case>Feuilles d&apos;émargement des candidats et du jury — conservées au dossier de session</Case>
        <Case>Dossiers professionnels (DP) restitués aux candidats</Case>
        <View style={S.caseRow}>
          <View style={S.case} /><Text>Fiche d&apos;anomalie DTE transmise le ______________  </Text>
          <View style={[S.case, { marginLeft: 10 }]} /><Text>Sans objet (aucune anomalie)</Text>
        </View>

        <Text style={S.section}>3. Attestation</Text>
        <Text style={S.para}>
          Les soussignés attestent que les plis d&apos;examen ont été ouverts le jour de la session, que les documents listés au
          point 1, utilisés ou non, ont été détruits en leur présence à l&apos;issue de la session, de façon à en garantir la
          confidentialité, et qu&apos;aucune copie n&apos;en a été conservée.
        </Text>
        <Text style={S.para}>Observations : ____________________________________________________________________________________________</Text>

        <View style={S.sigZone} wrap={false}>
          {signataires.map((s, i) => (
            <View key={i} style={S.sigBloc}>
              <Text style={S.sigRole}>{s.role}</Text>
              <Text style={S.sigNom}>{s.nom || 'Nom : ____________________'}</Text>
              <Text style={{ fontSize: 7.5, color: '#666', marginTop: 2 }}>Signature :</Text>
              <View style={S.sigCadre} />
            </View>
          ))}
        </View>

        <Text style={S.footer} fixed>
          PAM OI Formation — SIRET 881 279 392 00024 — 1 Chemin Dubuisson, 97436 Saint-Leu — PV à conserver au dossier de session (5 ans)
        </Text>
      </Page>
    </Document>
  );
}
