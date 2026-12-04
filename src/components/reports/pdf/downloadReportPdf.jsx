import { Font, pdf } from '@react-pdf/renderer';
import ReportPdf from './ReportPdf';
import { reportPdfFilename } from './reportPdfData';

Font.register({
  family: 'SonaReportSans',
  fonts: [
    { src: `${import.meta.env.BASE_URL}fonts/SonaReportSans-Regular.ttf` },
    { src: `${import.meta.env.BASE_URL}fonts/SonaReportSans-Bold.ttf`, fontWeight: 700 },
  ],
});
const graphemes = new Intl.Segmenter('ko', { granularity: 'grapheme' });
Font.registerHyphenationCallback((word, fallback) => {
  if (word.length <= 20) return /\p{Script=Hangul}/u.test(word) ? [word] : fallback(word);
  const parts = Array.from(graphemes.segment(word), ({ segment }) => segment);
  const chunks = [];
  for (let index = 0; index < parts.length; index += 16) {
    chunks.push({ string: parts.slice(index, index + 16).join(''), hyphen: null });
  }
  return chunks;
});

export async function downloadReportPdf(report, printedAt) {
  const blob = await pdf(<ReportPdf report={report} printedAt={printedAt} />).toBlob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = reportPdfFilename(report, printedAt);
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
