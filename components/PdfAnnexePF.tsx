'use client';
// components/PdfAnnexePF.tsx
// Annexe pédagogique et financière — cas du CFA d'ENTREPRISE (PAM OI emploie elle-même l'apprenti).
// Remplace la convention de formation (PdfCF) : une seule partie (le CFA d'entreprise),
// pas de bloc « entreprise », pas de mandat, une seule signature.
// Contenu des articles aligné sur la convention à jour (PdfCF.tsx) — toute évolution
// réglementaire de PdfCF doit être reportée ici.

import { Document, Page, Text, View, Image } from '@react-pdf/renderer';
import PdfCheckBox from './PdfCheckBox';
import { S, FOOTER } from './PdfCF';

type Props = { donnees: Record<string, string> };

const TITRE_DOC = 'Annexe pédagogique et financière – CFA d’entreprise';
const NB_PAGES = 6;
const B = ({ children }: { children?: React.ReactNode }) => <Text style={{ fontFamily: 'Helvetica-Bold' }}>{children}</Text>;

function EnTete({ page }: { page: number }) {
  return (
    <View style={S.header}>
      <Image style={S.logo} src="/logo-pamoi.png" />
      <View>
        <Text style={S.headerTitle}>PAM OI Formation</Text>
        {page === 1 && (
          <>
            <Text style={S.headerRight}>38 B rue des Canneliers – 97436 Saint-Leu</Text>
            <Text style={S.headerRight}>SIRET : 881 279 392 00016 – UAI : 9741871R</Text>
            <Text style={S.headerRight}>NDA : 04973425197 – Qualiopi n° 51971543-3</Text>
            <Text style={S.headerRight}>Tél : 0693 55 64 92 – pamelamaillot@pamoi.re</Text>
          </>
        )}
        <Text style={S.pageLabel}>{TITRE_DOC} – Page {page}/{NB_PAGES}</Text>
      </View>
    </View>
  );
}

function Pied() {
  return (
    <>
      <Text style={S.mention}>Document généré avec EasyCFA — solution éditée par PAM GROUPE</Text>
      <Text style={S.footer}>{FOOTER}</Text>
    </>
  );
}

const montant = (v?: string) => parseFloat(String(v || '0').replace(',', '.').replace(/[^\d.]/g, '')) || 0;

export default function PdfAnnexePF({ donnees: d }: Props) {
  const deuxiemeAnnee = !!d.DATE_DEBUT_DEUXIEME_ANNEE && d.DATE_DEBUT_DEUXIEME_ANNEE.trim() !== '';
  const signataire = d.DIRIGEANT_NOM_COMPLET ? `${d.DIRIGEANT_NOM_COMPLET}` : 'MAILLOT Gaëlle';
  const qualite = d.QUALITE_SIGNATAIRE_ENTREPRISE && d.QUALITE_SIGNATAIRE_ENTREPRISE !== 'Gérant' ? d.QUALITE_SIGNATAIRE_ENTREPRISE : 'Présidente';
  const equipement = montant(d.FRAIS_PREMIER_EQUIPEMENT) > 0;
  // Formation commencée avant le contrat (stagiaire de la formation professionnelle, art. L6222-12-1)
  const fr = (x?: string) => { const m = String(x || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/); return m ? `${m[3]}-${m[2]}-${m[1]}` : ''; };
  const debutForm = fr(d.DATE_DEBUT_FORMATION), debutContrat = fr(d.DATE_DEBUT_CONTRAT);
  let veilleContrat = '';
  if (debutForm && debutContrat && debutForm < debutContrat) {
    const v = new Date(`${debutContrat}T00:00:00Z`); v.setUTCDate(v.getUTCDate() - 1);
    veilleContrat = v.toISOString().slice(0, 10).split('-').reverse().join('/');
  }

  return (
    <Document>
      {/* ===== PAGE 1 — Le CFA d'entreprise ===== */}
      <Page size="A4" style={S.page}>
        <EnTete page={1} />
        <View style={S.titleBlock}>
          <Text style={S.title}>Annexe pédagogique et financière</Text>
          <Text style={S.subtitle}>Formation par apprentissage – CFA d’entreprise</Text>
        </View>

        <Text style={S.legalNote}>
          Au plus tard dans les cinq jours ouvrables qui suivent le début de l'exécution du contrat d'apprentissage, l'employeur transmet le contrat, accompagné de la convention mentionnée à l'article L. 6353-1 et, le cas échéant, de la convention tripartite prévue au troisième alinéa de l'article L. 6222-7-1, à l'opérateur de compétences. Art. D. 6224-1 du Code du travail.
        </Text>

        <Text style={S.sectionBg}>Le CFA d’entreprise</Text>
        <View style={S.box}>
          <View style={S.row}><Text style={S.lbl}>Désignation :</Text><Text style={S.val}>SASU PAM OI</Text></View>
          <View style={S.row}><Text style={S.lbl}>Adresse :</Text><Text style={S.val}>38 B RUE DES CANNELIERS 97436 SAINT-LEU</Text></View>
          <View style={S.row}><Text style={S.lbl}>Numéro Siret :</Text><Text style={S.val}>881 279 392 00016</Text></View>
          <View style={S.row}><Text style={S.lbl}>UAI :</Text><Text style={S.val}>9741871R</Text></View>
          <View style={S.row}><Text style={S.lbl}>IDCC :</Text><Text style={S.val}>{d.IDCC_ENTREPRISE || '1516'} – Organismes de formation</Text></View>
          <View style={S.row}><Text style={S.lbl}>NDA :</Text><Text style={S.val}>04973425197 – Préfecture de région de REUNION</Text></View>
          <View style={S.row}><Text style={S.lbl}>Certification :</Text><Text style={S.val}>QUALIOPI n° 51971543-3</Text></View>
          <View style={S.row}><Text style={S.lbl}>Représentée par :</Text><Text style={S.val}>{signataire}, en qualité de {qualite}</Text></View>
          <View style={S.row}><Text style={S.lbl}>OPCO :</Text><Text style={S.val}>{d.OPCO || 'AKTO'}</Text></View>
        </View>

        <Text style={{ fontSize: 8, fontFamily: 'Helvetica-Bold', marginBottom: 3 }}>Contact opérationnel :</Text>
        <View style={S.row}><Text style={S.lbl}>Nom-Prénom :</Text><Text style={S.val}>MAILLOT Gaëlle</Text></View>
        <View style={S.row}><Text style={S.lbl}>Fonction :</Text><Text style={S.val}>Directrice et référente handicap</Text></View>
        <View style={S.row}><Text style={S.lbl}>Email :</Text><Text style={S.val}>pamelamaillot@pamoi.re</Text></View>
        <View style={S.row}><Text style={S.lbl}>N° de téléphone :</Text><Text style={S.val}>06 93 55 64 92</Text></View>

        <Text style={[S.p, { marginTop: 8 }]}>
          Organisme de formation et employeur de l'apprenti(e), le CFA d'entreprise PAM OI, relevant de l'opérateur de compétences <B>{d.OPCO || 'AKTO'}</B>, établit la présente annexe pédagogique et financière*, en application des dispositions des Livres II et III de la sixième partie du Code du travail.
        </Text>
        <Text style={S.fn}>*Annexe renseignée pour la durée totale de la formation en apprentissage couverte par le contrat d'apprentissage, et pouvant faire l'objet d'avenant(s) modificatif(s).</Text>
        <Pied />
      </Page>

      {/* ===== PAGE 2 — Articles 1 et 2 ===== */}
      <Page size="A4" style={S.page}>
        <EnTete page={2} />
        <Text style={S.articleTitle}>Article 1er : Objet</Text>
        <Text style={S.p}>Le CFA PAM OI organise l'action de formation par apprentissage au sens de l'article L. 6313-6 du Code du travail.</Text>
        <View style={S.box}>
          <Text style={S.p}>• Préparer à l'obtention du titre :</Text>
          <Text style={{ fontSize: 10, fontFamily: 'Helvetica-Bold', color: '#006B68', marginBottom: 4 }}>{d.FORMATION_LIBELLE}</Text>
          <Text style={S.p}>
            Code RNCP : <B>{d.RNCP_CODE}</B>
            {d.CODE_DIPLOME ? <> {'        '}Code diplôme : <B>{d.CODE_DIPLOME}</B></> : null}
          </Text>
          <Text style={S.p}>• Contenu de l'action : cf Programme de formation annexé</Text>
          <Text style={S.p}>• Durée de l'action de formation : cf Planning prévisionnel annexé</Text>
          <Text style={S.p}>Du <B>{d.DATE_DEBUT_FORMATION}</B> au <B>{d.DATE_FIN_FORMATION}</B> pour un volume horaire total de <B>{d.VOLUME_HORAIRE_TOTAL}</B> heures</Text>
          <Text style={S.p}>• Lieu principal de la formation : Centre PAM OI, au 1 Chemin Dubuisson 97436 ST LEU (SIRET 881 279 392 00024)</Text>
          <Text style={S.p}>• Périodes de réalisation en entreprise et en CFA : la formation se déroulera selon un rythme alterné CFA/Entreprise du <B>{d.DATE_DEBUT_CONTRAT}</B> au <B>{d.DATE_FIN_CONTRAT}</B> selon le planning de formation joint en annexe.</Text>
        </View>

        <Text style={S.articleTitle}>Article 2 : Modalités de déroulement, de suivi et d'obtention du diplôme ou du titre</Text>
        <Text style={S.p}>Modalités de déroulement : La formation se déroulera en présentiel mais pourra être également dispensée à distance en cas d'impossibilité de déroulement en présentiel.</Text>
        <Text style={{ fontSize: 8, fontFamily: 'Helvetica-Bold', marginBottom: 3 }}>Moyens prévus : PAM OI dispose de moyens humains et matériels suivants, nécessaires au bon déroulement de la formation :</Text>
        {[
          'Équipe de formateurs spécialisés ;',
          'Alternance d\'apports théoriques, méthodologiques et pratiques ;',
          'Jeux de rôle, situation de problèmes, études de cas tirées de l\'actualité nationale et régionale et faisant référence aux compétences de l\'emploi. Ceux-ci permettant à chaque stagiaire d\'intégrer les connaissances générales, savoir-faire, gestes professionnels et attitudes comportementales adaptées ;',
          'Mise en situation professionnelle en combinant approches théoriques et pratique pour un entraînement tout au long du programme ;',
          'Ateliers et exercices pratiques pour l\'acquisition et l\'ajustement des gestes professionnels ;',
          'Tout au long de l\'apprentissage, des évaluations formatives sont fréquemment réalisées dans le cadre du suivi de progression vers l\'atteinte de l\'objectif et des modalités de contrôle des acquis ;',
          'Intervention par image (télévision-hdmi) ;',
          'Utilisation de l\'outil informatique nécessaire à tout acte administratif, de gestion ou communication moderne (internet) ;',
          'Pédagothèque : outils et contenus pédagogiques récents relatifs à nos domaines d\'intervention en formation notamment secrétariat comptable / ressources humaines / formateur pour adultes.',
        ].map((t, i) => <Text key={i} style={S.bullet}>• {t}</Text>)}
        <Text style={[S.p, { marginTop: 4 }]}>Modalités de suivi : Le CFA contrôle la présence du Bénéficiaire. Un suivi en entreprise et au sein du CFA sera opéré par notre chargé de suivi qualité ; 2 suivis minimums par année de contrat d'apprentissage.</Text>
        <Text style={S.p}>Modalités d'obtention du diplôme ou du titre : Présentation à la session de validation conduisant au titre professionnel.</Text>
        <Pied />
      </Page>

      {/* ===== PAGE 3 — Article 3 ===== */}
      <Page size="A4" style={S.page}>
        <EnTete page={3} />
        <Text style={S.articleTitle}>Article 3 : Bénéficiaire(s) de l'action de formation en apprentissage</Text>
        <View style={S.box}>
          <Text style={S.p}>Nom et prénom(s) : <B>{d.APPRENANT_NOM_COMPLET}</B></Text>
          <Text style={S.p}>Date de début du contrat : <B>{d.DATE_DEBUT_CONTRAT}</B>{'          '}Date de fin du contrat : <B>{d.DATE_FIN_CONTRAT}</B></Text>
          <Text style={[S.p, { fontStyle: 'italic', marginTop: 4 }]}>Quotité de temps de travail si l'apprenti bénéficie d'un temps de travail adapté en raison de la reconnaissance de la qualité de travailleur handicapé et/ou de son inscription sur la liste des sportifs de haut niveau(1) : …………………%</Text>
          <Text style={S.p}>Formation débutée précédemment : <B>{d.FORMATION_DEJA_DEBUTEe}</B></Text>
        </View>
        <Text style={[S.p, { fontStyle: 'italic', fontSize: 7.5 }]}>Lorsque le jeune a commencé sa formation sous un autre statut (ex. stagiaire de la formation professionnelle au titre de l'article L 6222-12-1 – avant la signature du contrat ou au titre de l'article L6231-2 – en cas de rupture de contrat) ou bien lorsque le contrat fait suite à un précédent contrat d'apprentissage.</Text>
        <View style={S.boxGray}>
          <Text style={S.p}>Du : <B>{d.DATE_DEBUT_PRECEDENTE_FORMATION || '…………………'}</B>{'     '}au : <B>{d.DATE_FIN_PRECEDENTE_FORMATION || '…………………'}</B></Text>
          <Text style={S.p}>Statut : Apprenti(e){'          '}Nombre d'heures de formation suivies : <B>{d.NB_HEURES_DEJA_SUIVIES || '…………'}</B></Text>
          <Text style={S.p}>N° DECA : <B>{d.N_DECA || '……………………………………'}</B></Text>
          <Text style={[S.p, { marginTop: 4 }]}>Du : <B>{veilleContrat ? d.DATE_DEBUT_FORMATION : '…………………'}</B>{'     '}au : <B>{veilleContrat || '…………………'}</B></Text>
          <Text style={S.p}>Statut : <B>{veilleContrat ? 'Stagiaire de la formation professionnelle (art. L6222-12-1)' : '…………………'}</B>{'          '}Nombre d'heures de formation suivies : …………………</Text>
        </View>
        <Text style={S.fn}>(1) Liste prévue au premier alinéa de l'article L.221-2 du code du sport.</Text>
        <Pied />
      </Page>

      {/* ===== PAGE 4 — Article 4 ===== */}
      <Page size="A4" style={S.page}>
        <EnTete page={4} />
        <Text style={S.articleTitle}>Article 4 : Dispositions financières</Text>
        <Text style={S.p}>Conformément à l'article L. 6211-1 du code du travail, la gratuité de la formation est garantie à l'apprenti et, le cas échéant, son représentant légal. Dès lors, aucune somme ne peut leur être demandée.</Text>
        <Text style={S.p}>Le financement du contrat d'apprentissage sera fonction de la durée d'exécution du contrat, soit <B>{d.DUREE_FORMATION}</B> du <B>{d.DATE_DEBUT_FINANCEMENT}</B> au <B>{d.DATE_FIN_FINANCEMENT}</B>.</Text>
        <View style={S.box}>
          <Text style={{ fontSize: 8, fontFamily: 'Helvetica-Bold', marginBottom: 4 }}>Niveau de Prise En Charge :</Text>
          <Text style={S.p}><B>{d.RNCP_CODE}</B> pour CCN <B>{d.IDCC_ENTREPRISE || '1516'}</B> des organismes de formation : <B>{d.MONTANT_NPEC}</B>/an</Text>
          <Text style={S.p}>Durée du contrat : <B>{d.DUREE_FORMATION}</B>, du <B>{d.DATE_DEBUT_FINANCEMENT}</B> au <B>{d.DATE_FIN_FINANCEMENT}</B></Text>
          <Text style={S.p}>Durée en jours la première année, du <B>{d.DATE_DEBUT_FINANCEMENT}</B> au <B>{d.DATE_FIN_PREMIERE_ANNEE}</B> : <B>{d.TOTAL_JOURS_PREMIERE_ANNEE}</B> jours</Text>
          {deuxiemeAnnee && (
            <Text style={S.p}>Durée en jours la deuxième année, du <B>{d.DATE_DEBUT_DEUXIEME_ANNEE}</B> au <B>{d.DATE_FIN_FINANCEMENT}</B> : <B>{d.TOTAL_JOURS_DEUXIEME_ANNEE}</B> jours</Text>
          )}
        </View>

        <View style={S.tableHeader}>
          <Text style={[S.tableHeaderCell, { flex: 1.5 }]}>Année</Text>
          <Text style={S.tableHeaderCell}>Prix de la prestation net de taxe (1)</Text>
          <Text style={S.tableHeaderCell}>Montant du niveau de prise en charge OPCO</Text>
          <Text style={S.tableHeaderCell}>Reste à charge éventuel de l’entreprise net de taxe (2)</Text>
        </View>
        <View style={S.tableRow}>
          <Text style={[S.tableCellLeft, { fontFamily: 'Helvetica-Bold' }]}>1ère année de financement</Text>
          <Text style={S.tableCell}>{d.COUT_PEDAGOGIQUE_ANNEE_1}</Text>
          <Text style={S.tableCell}>{d.MONTANT_OPCO_ANNEE_1 || d.COUT_PEDAGOGIQUE_ANNEE_1}</Text>
          <Text style={S.tableCell}>0 €</Text>
        </View>
        {deuxiemeAnnee && (
          <View style={S.tableRow}>
            <Text style={[S.tableCellLeft, { fontFamily: 'Helvetica-Bold' }]}>2ème année de financement</Text>
            <Text style={S.tableCell}>{d.COUT_PEDAGOGIQUE_ANNEE_2}</Text>
            <Text style={S.tableCell}>{d.MONTANT_OPCO_ANNEE_2 || d.COUT_PEDAGOGIQUE_ANNEE_2}</Text>
            <Text style={S.tableCell}>0 €</Text>
          </View>
        )}
        <View style={[S.tableRow, { backgroundColor: '#EAF4F3' }]}>
          <Text style={[S.tableCellLeft, { fontFamily: 'Helvetica-Bold' }]}>Total frais pédagogiques</Text>
          <Text style={[S.tableCell, { fontFamily: 'Helvetica-Bold' }]}>{d.COUT_TOTAL_FRAIS_PEDAGOGIQUES}</Text>
          <Text style={S.tableCell}></Text>
          <Text style={S.tableCell}></Text>
        </View>
        <Text style={[S.p, { marginTop: 5, fontStyle: 'italic', fontSize: 7.5 }]}>Tableau adapté en fonction de la durée du contrat.</Text>
        <Text style={[S.p, { fontStyle: 'italic', fontSize: 7 }]}>N.B. : La 1ère année de financement correspond à la première année d'exécution du contrat d'apprentissage. Dans le cas d'une formation débutée sous statut de stagiaire de la formation professionnelle financée par l'OPCO, la 1ère année de financement correspond au début de la période sous statut de stagiaire de la formation professionnelle.</Text>

        <View style={[S.boxGray, { marginTop: 6 }]}>
          <Text style={S.p}>Montant de la majoration forfaitaire annuelle pour les apprentis bénéficiant de la reconnaissance en qualité de travailleur handicapé(3) : ………………… €</Text>
          <Text style={S.p}>Montant de la modulation annuelle pour l'accompagnement social des apprentis les plus en difficulté résidant dans les territoires ultramarins : ………………… €</Text>
          <Text style={S.p}>Montant de la modulation en cas de formation à distance : ………………… €</Text>
        </View>
        <Text style={S.fn}>(1) Article 261 4, 4° du code général des impôts</Text>
        <Text style={S.fn}>(2) Y compris, le cas échéant, la participation de l'employeur prévue à l'article 192 de la loi n° 2025-127 du 14 février 2025 de finances pour 2025.</Text>
        <Text style={S.fn}>(3) En application de l'article D. 6332-82 du code du travail et/ou du 1° de l'article L.6523-2-3 du code du travail.</Text>
        <Pied />
      </Page>

      {/* ===== PAGE 5 — Article 5 ===== */}
      <Page size="A4" style={S.page}>
        <EnTete page={5} />
        <Text style={S.articleTitle}>Article 5 : Frais annexes – pendant le temps en CFA uniquement</Text>
        <Text style={S.p}>Les frais annexes concernent le temps en CFA uniquement. Lorsqu'ils sont financés par les CFA, l'OPCO prend en charge une partie de ces frais(4).</Text>
        <View style={S.tableHeader}>
          <Text style={[S.tableHeaderCell, { flex: 2 }]}></Text>
          <Text style={S.tableHeaderCell}>Hébergement 6€/nuit</Text>
          <Text style={S.tableHeaderCell}>Restauration 3€/repas</Text>
        </View>
        <View style={S.tableRow}>
          <Text style={[S.tableCellLeft, { flex: 2, fontFamily: 'Helvetica-Bold' }]}>1ère année de financement</Text>
          <Text style={S.tableCell}>Nuitées : ………{'  '}Montant : ……… €</Text>
          <Text style={S.tableCell}>Repas : <B>{d['Nombre_repas_ 1']}</B>{'  '}Montant : <B>{d.FRAIS_ANNEXES_REPAS_ANNEE_1}</B></Text>
        </View>
        {deuxiemeAnnee && (
          <View style={S.tableRow}>
            <Text style={[S.tableCellLeft, { flex: 2, fontFamily: 'Helvetica-Bold' }]}>2ème année de financement</Text>
            <Text style={S.tableCell}>Nuitées : ………{'  '}Montant : ……… €</Text>
            <Text style={S.tableCell}>Repas : <B>{d['Nombre_repas_ 2']}</B>{'  '}Montant : <B>{d.FRAIS_ANNEXES_REPAS_ANNEE_2}</B></Text>
          </View>
        )}
        <View style={[S.boxGray, { marginTop: 8 }]}>
          <Text style={{ fontSize: 8, fontFamily: 'Helvetica-Bold', marginBottom: 4 }}>Premier équipement pédagogique :</Text>
          <View style={{ flexDirection: 'row', gap: 16, marginBottom: 4 }}>
            <PdfCheckBox label="Oui" checked={equipement} />
            <PdfCheckBox label="Non" checked={!equipement} />
          </View>
          <Text style={S.p}>Si oui, montant du forfait pris en charge par l'OPCO : <Text style={{ fontFamily: 'Helvetica-Bold', color: '#006B68' }}>{equipement ? d.FRAIS_PREMIER_EQUIPEMENT : '………………… €'}</Text> net de taxe</Text>
        </View>
        <Text style={S.p}>Le règlement de la formation sera dû à réception de la facture. Les factures des frais de formation ainsi que les certificats de réalisation seront adressés directement à l'OPCO.</Text>
        <View style={[S.boxGray, { marginTop: 6 }]}>
          <Text style={{ fontSize: 8, fontFamily: 'Helvetica-Bold', marginBottom: 4 }}>Frais liés à la mobilité internationale(5) ou à la mobilité vers la métropole des apprentis résidant dans les territoires ultramarins :</Text>
          <View style={{ flexDirection: 'row', gap: 16, marginBottom: 4 }}>
            <PdfCheckBox label="Oui" checked={false} />
            <PdfCheckBox label="Non" checked={true} />
          </View>
          <Text style={S.p}>Si oui, préciser le montant du forfait pris en charge par l'OPCO : ………………… €</Text>
        </View>
        <View style={[S.box, { marginTop: 6 }]}>
          <Text style={{ fontSize: 8.5, fontFamily: 'Helvetica-Bold' }}>Totaux pour les frais annexes : <Text style={{ color: '#006B68' }}>{d.TOTAL_FRAIS_ANNEXES}</Text></Text>
        </View>
        <Text style={S.fn}>(4) En cas de formation délivrée à 100% à distance, il ne peut être facturé de frais d'hébergement et de restauration.</Text>
        <Text style={S.fn}>(5) En application des articles R.6222-68 ou R.6222-60, la convention organisant la mobilité internationale de l'apprenti est transmise à l'opérateur de compétences qui se prononce sur la prise en charge financière.</Text>
        <Pied />
      </Page>

      {/* ===== PAGE 6 — Articles 6 à 9, signature, annexes, RGPD ===== */}
      <Page size="A4" style={S.page}>
        <EnTete page={6} />
        <Text style={S.articleTitle}>Article 6 : Clause suspensive</Text>
        <Text style={S.p}>L'exécution de la présente annexe est soumise au dépôt du contrat par l'opérateur de compétences (l'OPCO) (Art. L 6224-1 du Code du travail) auprès des services du ministre chargé de la formation professionnelle.</Text>
        <Text style={S.articleTitle}>Article 7 : Fin de l'annexe</Text>
        <Text style={S.p}>La présente annexe prend fin :</Text>
        <Text style={S.bullet}>• dès la fin d'exécution du contrat d'apprentissage, à l'échéance mentionnée dans le contrat d'apprentissage ;</Text>
        <Text style={S.bullet}>• en cas de refus de prise en charge par l'OPCO, par effet de la clause suspensive prévue à l'article 6 ;</Text>
        <Text style={S.bullet}>• en cas de rupture anticipée du contrat, à la date d'effet de celle-ci.</Text>
        <Text style={S.articleTitle}>Article 8 : Différends éventuels</Text>
        <Text style={S.p}>Si une contestation ou un différend ne peuvent être réglés à l'amiable, le Tribunal de Saint Denis sera seul compétent pour régler le litige.</Text>
        <Text style={S.articleTitle}>Article 9 : Date d'effet et durée</Text>
        <Text style={S.p}>La présente annexe est applicable pour toute la durée de réalisation de l'action de formation, visée à l'article 1.</Text>

        <View style={S.divider} />
        <Text style={[S.p, { marginBottom: 6 }]}>Fait en double exemplaire*, à <B>{d.LIEU_SIGNATURE_DOC}</B>, le <B>{d.DATE_SIGNATURE_DOC}</B></Text>
        <View style={S.sigZone}>
          <View style={S.sigBlock}>
            <Text style={S.sigLbl}>Pour le CFA d'entreprise : PAM OI</Text>
            <Text style={S.sigLbl}>Nom et qualité du signataire :</Text>
            <Text style={S.sigName}>MAILLOT Gaëlle, Directrice & référente handicap</Text>
            <View style={S.sigLine} />
            <Text style={S.sigNote}>Signature et cachet du CFA d'entreprise</Text>
          </View>
        </View>

        <Text style={[S.fn, { marginTop: 10 }]}>
          * Un exemplaire de ce document doit être adressé à l'OPCO avec le Cerfa{'\n'}
          • Copie : contact@pamoi.re – pedagogie@pamoi.re{'\n'}
          • Dépôt sur l'espace OPCO via l'extranet « mon espace Opco en ligne »
        </Text>
        <View style={[S.boxGray, { marginTop: 6 }]}>
          <Text style={{ fontSize: 7.5, fontFamily: 'Helvetica-Bold', marginBottom: 3 }}>Annexes :</Text>
          <Text style={S.fn}>1 – Programme pédagogique</Text>
          <Text style={S.fn}>2 – Planning de formation</Text>
          <Text style={S.fn}>3 – Information relatives au traitement des données personnelles que l'entreprise doit remettre au bénéficiaire</Text>
        </View>
        <Text style={[S.fn, { marginTop: 6 }]}>
          Conformément à la loi n° 78-17 du 6 janvier 1978 modifiée, relative à l'Informatique, aux Fichiers et aux Libertés, vous disposez d'un droit d'accès et de rectification des données à caractère personnel vous concernant et faisant l'objet de traitements sous la responsabilité de PAM OI. Vous pouvez exercer ce droit en écrivant à contact@pamoi.re – coordonnées sur www.pamoi.re – N° SIRET : 881 279 392 00016 – Code APE : 8559A – N° TVA Intracom. : FR77881279392
        </Text>
        <Pied />
      </Page>
    </Document>
  );
}
