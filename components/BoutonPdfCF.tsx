'use client';

import { PDFDownloadLink } from '@react-pdf/renderer';
import PdfCF from './PdfCF';
import PdfAnnexePF from './PdfAnnexePF';

type Props = {
  donnees: Record<string, string>;
  nomFichier: string;
  /** CFA d'entreprise (PAM OI employeur) : annexe pédagogique et financière au lieu de la convention */
  cfaEntreprise?: boolean;
};

export default function BoutonPdfCF({ donnees, nomFichier, cfaEntreprise }: Props) {
  return (
    <PDFDownloadLink
      document={cfaEntreprise ? <PdfAnnexePF donnees={donnees} /> : <PdfCF donnees={donnees} />}
      fileName={nomFichier}
      style={{
        backgroundColor: '#006B68',
        color: 'white',
        borderRadius: '8px',
        padding: '9px 16px',
        fontSize: '13px',
        fontWeight: '600',
        cursor: 'pointer',
        textDecoration: 'none',
        display: 'inline-block',
      }}
    >
      {({ loading }) => loading ? '⏳ Génération...' : '⬇ Télécharger PDF'}
    </PDFDownloadLink>
  );
}