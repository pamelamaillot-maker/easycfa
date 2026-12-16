import React from 'react';
import { Document, Page, Text, View, Image, StyleSheet } from '@react-pdf/renderer';
import type { LigneRegistre } from '../lib/registreExamens';

// ============================================================================
// Registre d'archivage des dossiers de session d'examen — PDF A4 paysage
// Toutes les sessions depuis la première, quelle que soit l'année.
// Pour chaque session : date de réception du PV validé par la DEETS, pièces
// conservées, date de destruction prévue (5 ans après cette réception),
// date de destruction effective et visa.
// ============================================================================

const VERT = '#006B68';
const OR = '#C8A23A';

const S = StyleSheet.create({
  page: { paddingTop: 26, paddingHorizontal: 24, paddingBottom: 40, fontSize: 7.5, fontFamily: 'Helvetica', color: '#222' },
  entete: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  logo: { width: 40, height: 40, objectFit: 'contain' },
  titre: { fontSize: 14, fontFamily: 'Helvetica-Bold', color: VERT },
  sousTitre: { fontSize: 8, color: '#666', marginTop: 2 },
  cfa: { fontSize: 8, color: '#555', textAlign: 'right' },
  filet: { borderBottomWidth: 1.5, borderBottomColor: OR, marginBottom: 6 },
  regle: { backgroundColor: '#EAF4F3', padding: 6, borderRadius: 3, marginBottom: 6, fontSize: 7.5, lineHeight: 1.35 },
  thead: { flexDirection: 'row', backgroundColor: VERT },
  th: { fontFamily: 'Helvetica-Bold', fontSize: 7, color: 'white', padding: 4, borderRightWidth: 0.5, borderRightColor: 'white' },
  tr: { flexDirection: 'row', borderBottomWidth: 0.5, borderBottomColor: '#ccc', minHeight: 24 },
  trAlt: { backgroundColor: '#f8f8f8' },
  td: { padding: 4, fontSize: 7.2, borderRightWidth: 0.5, borderRightColor: '#e2e2e2', lineHeight: 1.3 },
  b: { fontFamily: 'Helvetica-Bold' },
  gris: { color: '#777' },
  rouge: { color: '#c53030' },
  footer: { position: 'absolute', bottom: 16, left: 24, right: 24, flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 0.8, borderTopColor: OR, paddingTop: 3, fontSize: 6.5, color: '#888' },
});

const W = { session: '20%', ceres: '8%', dates: '10%', pv: '9%', pieces: '22%', prevue: '9%', faite: '10%', visa: '12%' };

export type PropsArchivage = {
  lignes: LigneRegistre[];
  genereLe: string;
  genereParEmail?: string;
  logoSrc?: string;
};

export default function PdfRegistreArchivage({ lignes, genereLe, genereParEmail, logoSrc }: PropsArchivage) {
  return (
    <Document title="Registre d'archivage des sessions d'examen" author="PAM OI Formation">
      <Page size="A4" orientation="landscape" style={S.page}>
        <View style={S.entete} fixed>
          <View>
            <Text style={S.titre}>Registre d&apos;archivage des dossiers de session d&apos;examen</Text>
            <Text style={S.sousTitre}>Titres professionnels du ministère chargé de l&apos;emploi — toutes sessions, par date de début</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View>
              <Text style={S.cfa}>PAM OI Formation — centre agréé</Text>
              <Text style={S.cfa}>1 Chemin Dubuisson, 97436 Saint-Leu</Text>
            </View>
            {logoSrc ? <Image style={S.logo} src={logoSrc} /> : null}
          </View>
        </View>
        <View style={S.filet} fixed />

        <View style={S.regle}>
          <Text>
            <Text style={S.b}>Règle de conservation : </Text>
            le dossier de chaque session est conservé 5 ans à compter de la réception du procès-verbal validé par la DEETS, puis détruit.
            Sont conservés : feuilles d&apos;émargement des candidats et du jury, copies du PV général et des PV individuels, grilles d&apos;évaluation,
            attestation de PV validé, PV de destruction des DTE. Les DTE, travaux des candidats et brouillons sont détruits à l&apos;issue de chaque session.
          </Text>
        </View>

        <View style={S.thead} fixed>
          <Text style={[S.th, { width: W.session }]}>Titre / type de session</Text>
          <Text style={[S.th, { width: W.ceres }]}>N° CERES</Text>
          <Text style={[S.th, { width: W.dates }]}>Dates de session</Text>
          <Text style={[S.th, { width: W.pv }]}>PV validé reçu le</Text>
          <Text style={[S.th, { width: W.pieces }]}>Pièces conservées / observations</Text>
          <Text style={[S.th, { width: W.prevue }]}>Destruction prévue le</Text>
          <Text style={[S.th, { width: W.faite }]}>Détruit le</Text>
          <Text style={[S.th, { width: W.visa, borderRightWidth: 0 }]}>Visa</Text>
        </View>

        {lignes.map((l, i) => (
          <View key={i} style={[S.tr, i % 2 ? S.trAlt : {}]} wrap={false}>
            <View style={[S.td, { width: W.session }]}>
              <Text style={S.b}>{l.formationLibelle}</Text>
              <Text style={S.gris}>{l.numeroTP} · {l.typeSession}</Text>
            </View>
            <Text style={[S.td, { width: W.ceres }]}>{l.numeroCeres || '—'}</Text>
            <Text style={[S.td, { width: W.dates }]}>{l.dateDebut}{'\n'}au {l.dateFin}</Text>
            <Text style={[S.td, { width: W.pv }]}>{l.receptionPV || '—'}</Text>
            <View style={[S.td, { width: W.pieces }]}>
              {l.annulee
                ? <Text style={S.rouge}>{l.libelleAnnulation || 'Session annulée / non validée'} — dossier conservé pour traçabilité</Text>
                : l.receptionPV
                  ? <Text>Dossier de session complet (émargements, PV, grilles)</Text>
                  : <Text style={S.gris}>En attente du PV validé</Text>}
            </View>
            <Text style={[S.td, { width: W.prevue }, S.b]}>{l.destructionPrevue || '—'}</Text>
            <Text style={[S.td, { width: W.faite }]}>{l.detruitLe || ''}</Text>
            <Text style={[S.td, { width: W.visa, borderRightWidth: 0 }]}> </Text>
          </View>
        ))}

        <View style={S.footer} fixed>
          <Text>PAM OI Formation — SIRET 881 279 392 00024 — registre généré le {genereLe}{genereParEmail ? ` par ${genereParEmail}` : ''} depuis EasyCFA</Text>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} / ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
