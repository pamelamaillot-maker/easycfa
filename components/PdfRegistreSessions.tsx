import React from 'react';
import { Document, Page, Text, View, Image, StyleSheet } from '@react-pdf/renderer';
import type { LigneRegistre, TotauxRegistre } from '../lib/registreExamens';

// ============================================================================
// Registre annuel des sessions d'examen — PDF A4 paysage
// Une ligne par session : identification CERES, responsables et jury,
// candidats et résultats, suivi des PV (envoi, réception, affichage, destruction).
// ============================================================================

const VERT = '#006B68';
const OR = '#C8A23A';

const S = StyleSheet.create({
  page: { paddingTop: 26, paddingHorizontal: 22, paddingBottom: 40, fontSize: 7, fontFamily: 'Helvetica', color: '#222' },
  entete: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  logo: { width: 40, height: 40, objectFit: 'contain' },
  titre: { fontSize: 14, fontFamily: 'Helvetica-Bold', color: VERT },
  sousTitre: { fontSize: 8, color: '#666', marginTop: 2 },
  cfa: { fontSize: 8, color: '#555', textAlign: 'right' },
  filet: { borderBottomWidth: 1.5, borderBottomColor: OR, marginBottom: 6 },
  synthese: { flexDirection: 'row', gap: 6, marginBottom: 6 },
  stat: { flex: 1, backgroundColor: '#EAF4F3', borderRadius: 3, padding: 4, alignItems: 'center' },
  statVal: { fontSize: 11, fontFamily: 'Helvetica-Bold', color: VERT },
  statLbl: { fontSize: 6.5, color: '#555', marginTop: 1 },
  groupe: { flexDirection: 'row' },
  grp: { color: 'white', fontFamily: 'Helvetica-Bold', fontSize: 7, padding: 3, textAlign: 'center', borderRightWidth: 0.5, borderRightColor: 'white' },
  thead: { flexDirection: 'row', backgroundColor: '#e6f0ef' },
  th: { fontFamily: 'Helvetica-Bold', fontSize: 6.5, color: VERT, padding: 3, borderRightWidth: 0.5, borderRightColor: '#c9dcda' },
  tr: { flexDirection: 'row', borderBottomWidth: 0.5, borderBottomColor: '#ccc' },
  trAlt: { backgroundColor: '#f8f8f8' },
  td: { padding: 3, fontSize: 6.8, borderRightWidth: 0.5, borderRightColor: '#e2e2e2', lineHeight: 1.25 },
  b: { fontFamily: 'Helvetica-Bold' },
  gris: { color: '#777' },
  rouge: { color: '#c53030' },
  num: { textAlign: 'center' },
  totaux: { flexDirection: 'row', backgroundColor: '#EAF4F3', borderTopWidth: 1, borderTopColor: VERT },
  note: { fontSize: 6.5, color: '#555', marginTop: 6, lineHeight: 1.35 },
  footer: { position: 'absolute', bottom: 16, left: 22, right: 22, flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 0.8, borderTopColor: OR, paddingTop: 3, fontSize: 6.5, color: '#888' },
});

// Largeurs des colonnes (somme = 100 %)
const W = {
  session: '15%', ceres: '7%', dates: '8%', statut: '5%',
  resp: '12%', jury: '10%',
  insc: '3.5%', pres: '3.5%', titre: '3.5%', part: '3.5%', echec: '3.5%', abs: '3.5%', taux: '4%',
  pv: '18.5%',
};
const GROUPES = [
  { l: 'Identification', w: 35, c: VERT },
  { l: 'Responsables et jury', w: 22, c: '#2f7f7b' },
  { l: 'Candidats et résultats', w: 25, c: OR },
  { l: 'Suivi des PV', w: 18.5, c: '#5b6b6a' },
];

const pc = (t: number | null) => (t === null ? '—' : `${String(t).replace('.', ',')} %`);

export type PropsRegistre = {
  annee: string;
  lignes: LigneRegistre[];
  totaux: TotauxRegistre;
  genereLe: string;
  genereParEmail?: string;
  logoSrc?: string;
};

export default function PdfRegistreSessions({ annee, lignes, totaux: t, genereLe, genereParEmail, logoSrc }: PropsRegistre) {
  return (
    <Document title={`Registre des sessions d'examen ${annee} — PAM OI Formation`}>
      <Page size="A4" orientation="landscape" style={S.page}>
        <View style={S.entete} fixed>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {logoSrc ? <Image src={logoSrc} style={S.logo} /> : null}
            <View>
              <Text style={S.titre}>Registre des sessions d&apos;examen — {annee}</Text>
              <Text style={S.sousTitre}>Titres professionnels du ministère chargé de l&apos;emploi — sessions par date de début, archivées comprises</Text>
            </View>
          </View>
          <View>
            <Text style={[S.cfa, S.b, { color: VERT }]}>PAM OI Formation — centre agréé</Text>
            <Text style={S.cfa}>1 Chemin Dubuisson, 97436 Saint-Leu</Text>
          </View>
        </View>
        <View style={S.filet} fixed />

        <View style={S.synthese}>
          {[
            { v: t.sessions, l: t.annulees ? `sessions (+ ${t.annulees} annulée${t.annulees > 1 ? 's' : ''})` : 'sessions' }, { v: t.inscrits, l: 'candidats inscrits' }, { v: t.presents, l: 'présents' },
            { v: t.titres, l: 'titres obtenus' }, { v: t.partielles, l: 'réussites partielles' }, { v: t.echecs, l: 'échecs' },
            { v: pc(t.taux), l: 'taux de réussite' },
          ].map((x, i) => (
            <View key={i} style={S.stat}><Text style={S.statVal}>{x.v}</Text><Text style={S.statLbl}>{x.l}</Text></View>
          ))}
        </View>

        <View style={S.groupe} fixed>
          {GROUPES.map(g => <Text key={g.l} style={[S.grp, { width: `${g.w}%`, backgroundColor: g.c }]}>{g.l}</Text>)}
        </View>
        <View style={S.thead} fixed>
          <Text style={[S.th, { width: W.session }]}>Titre / type de session</Text>
          <Text style={[S.th, { width: W.ceres }]}>N° CERES (créée le)</Text>
          <Text style={[S.th, { width: W.dates }]}>Dates</Text>
          <Text style={[S.th, { width: W.statut }]}>Statut</Text>
          <Text style={[S.th, { width: W.resp }]}>Responsable / suppléant / surveillant</Text>
          <Text style={[S.th, { width: W.jury }]}>Jury</Text>
          <Text style={[S.th, S.num, { width: W.insc }]}>Insc.</Text>
          <Text style={[S.th, S.num, { width: W.pres }]}>Prés.</Text>
          <Text style={[S.th, S.num, { width: W.titre }]}>Titre</Text>
          <Text style={[S.th, S.num, { width: W.part }]}>Part.</Text>
          <Text style={[S.th, S.num, { width: W.echec }]}>Éch.</Text>
          <Text style={[S.th, S.num, { width: W.abs }]}>Abs.</Text>
          <Text style={[S.th, S.num, { width: W.taux }]}>Taux</Text>
          <Text style={[S.th, { width: W.pv }]}>Envoi / réception PV / affichage / destruction</Text>
        </View>

        {lignes.length === 0 ? (
          <Text style={{ padding: 12, textAlign: 'center', color: '#777' }}>Aucune session d&apos;examen en {annee}.</Text>
        ) : lignes.map((l, i) => (
          <View key={l.id} style={[S.tr, i % 2 ? S.trAlt : {}, l.annulee ? { backgroundColor: '#fdf2f2' } : {}]} wrap={false}>
            <View style={[S.td, { width: W.session }]}>
              <Text style={S.b}>{l.formation} — {l.formationLibelle}</Text>
              <Text style={S.gris}>{l.numeroTP}{l.numeroTP ? ' · ' : ''}{l.typeSession}</Text>
            </View>
            <View style={[S.td, { width: W.ceres }]}>
              <Text style={l.numeroCeres ? S.b : S.rouge}>{l.numeroCeres || 'à saisir'}</Text>
              {l.dateCreationCeres ? <Text style={S.gris}>{l.dateCreationCeres}</Text> : null}
            </View>
            <View style={[S.td, { width: W.dates }]}>
              <Text>{l.dateDebut}</Text>
              {l.dateFin && l.dateFin !== l.dateDebut ? <Text>au {l.dateFin}</Text> : null}
            </View>
            <View style={[S.td, { width: W.statut }]}>
              {l.annulee ? <Text style={[S.rouge, S.b]}>{l.libelleAnnulation.split(' — ')[0]}</Text> : <Text>{l.statut}</Text>}
              {l.archive ? <Text style={S.gris}>archivée</Text> : null}
            </View>
            <View style={[S.td, { width: W.resp }]}>
              <Text>{l.responsable ? `R : ${l.responsable}` : ''}</Text>
              {l.suppleant ? <Text>S : {l.suppleant}</Text> : null}
              {l.surveillant ? <Text style={S.gris}>Surv. : {l.surveillant}</Text> : null}
              {!l.responsable ? <Text style={S.rouge}>Responsable non désigné</Text> : null}
              {l.responsable && !l.saisisCeres ? <Text style={S.rouge}>non déclaré CERES</Text> : null}
            </View>
            <View style={[S.td, { width: W.jury }]}>
              {l.jures.length ? l.jures.map((j, k) => <Text key={k}>{j}</Text>) : <Text style={S.rouge}>—</Text>}
            </View>
            {l.annulee ? (
              <Text style={[S.td, S.rouge, { width: '25%', textAlign: 'center' }]}>Hors résultats{l.libelleAnnulation.includes(' — ') ? `\n${l.libelleAnnulation.split(' — ').slice(1).join(' — ')}` : ''}</Text>
            ) : (<>
            <Text style={[S.td, S.num, { width: W.insc }]}>{l.inscrits}</Text>
            <Text style={[S.td, S.num, { width: W.pres }]}>{l.presents}</Text>
            <Text style={[S.td, S.num, S.b, { width: W.titre }]}>{l.titres}</Text>
            <Text style={[S.td, S.num, { width: W.part }]}>{l.partielles}</Text>
            <Text style={[S.td, S.num, { width: W.echec }]}>{l.echecs}</Text>
            <Text style={[S.td, S.num, { width: W.abs }]}>{l.absents}{l.nonRenseignes ? `\n(${l.nonRenseignes} n.s.)` : ''}</Text>
            <Text style={[S.td, S.num, S.b, { width: W.taux }]}>{pc(l.taux)}</Text>
            </>)}
            <View style={[S.td, { width: W.pv, borderRightWidth: 0 }]}>
              <Text>Envoi : {l.envoiPV || '—'}</Text>
              <Text>PV validé reçu : {l.receptionPV || '—'}</Text>
              {l.receptionPV ? <Text>Affichage : du {l.affichageDu} au {l.affichageAu}</Text> : null}
              {l.detruitLe ? <Text style={S.gris}>Dossier détruit le {l.detruitLe}</Text>
                : l.destructionPrevue ? <Text style={S.gris}>Destruction prévue : {l.destructionPrevue}</Text> : null}
            </View>
          </View>
        ))}

        {lignes.length > 0 && (
          <View style={S.totaux} wrap={false}>
            <Text style={[S.td, S.b, { width: '57%' }]}>Total {annee} — {t.sessions} session(s) comptée(s){t.annulees ? ` (${t.annulees} annulée(s) / non validée(s) exclue(s))` : ''}</Text>
            <Text style={[S.td, S.num, S.b, { width: W.insc }]}>{t.inscrits}</Text>
            <Text style={[S.td, S.num, S.b, { width: W.pres }]}>{t.presents}</Text>
            <Text style={[S.td, S.num, S.b, { width: W.titre }]}>{t.titres}</Text>
            <Text style={[S.td, S.num, S.b, { width: W.part }]}>{t.partielles}</Text>
            <Text style={[S.td, S.num, S.b, { width: W.echec }]}>{t.echecs}</Text>
            <Text style={[S.td, S.num, S.b, { width: W.abs }]}>{t.absents}</Text>
            <Text style={[S.td, S.num, S.b, { width: W.taux }]}>{pc(t.taux)}</Text>
            <Text style={[S.td, { width: W.pv, borderRightWidth: 0 }]} />
          </View>
        )}

        <Text style={S.note}>
          Résultats déduits des CCP saisis dans EasyCFA. Session titre complet : titre obtenu lorsque tous les CCP sont acquis et
          l&apos;entretien final satisfaisant. Session CCP : seuls les CCP visés par la session sont pris en compte. Taux de réussite =
          (titres obtenus + réussites partielles) / candidats présents ; les absents en sont exclus ; n.s. = résultat non saisi.
          Jury : jurés confirmés (ou prévus, mention « non confirmé »). Affichage des réussites pendant 1 mois à compter de la
          réception du PV validé ; dossiers d&apos;examen détruits 5 ans après cette réception. Sessions annulées ou non validées par la DEETS :
          listées pour la traçabilité, exclues des résultats et des totaux.
        </Text>

        <View style={S.footer} fixed>
          <Text>PAM OI Formation — registre généré le {genereLe}{genereParEmail ? ` par ${genereParEmail}` : ''} depuis EasyCFA</Text>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} / ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
