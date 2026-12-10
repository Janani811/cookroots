import type { ReportReason, ReportTarget } from './dto/moderation.dto';

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const TARGET_LABEL: Record<ReportTarget, string> = {
  recipe: 'Recipe',
  comment: 'Comment',
  tried_post: '"I made this" post',
  user: 'User',
};

/** Alert to the team that something was reported (sent to REPORTS_EMAIL). */
export function buildReportEmail(report: {
  id: string;
  targetType: ReportTarget;
  targetId: string;
  reason: ReportReason;
  details?: string | null;
  excerpt?: string | null;
  link?: string | null;
}) {
  const subject = `CookRoots report: ${TARGET_LABEL[report.targetType]} (${report.reason})`;
  const rows: [string, string][] = [
    ['What', `${TARGET_LABEL[report.targetType]} ${report.targetId}`],
    ['Reason', report.reason],
    ['Reporter note', report.details || '—'],
    ['Content', report.excerpt || '—'],
    ['Link', report.link || '—'],
    ['Report id', report.id],
  ];
  const text =
    rows.map(([k, v]) => `${k}: ${v}`).join('\n') +
    '\n\nReview it in the content_reports table and update its status.';
  const html =
    `<h2 style="font-family:sans-serif">${escapeHtml(subject)}</h2><table style="font-family:sans-serif;font-size:14px">` +
    rows
      .map(
        ([k, v]) =>
          `<tr><td style="padding:4px 12px 4px 0;color:#78716c;vertical-align:top">${escapeHtml(k)}</td><td style="padding:4px 0">${escapeHtml(v)}</td></tr>`,
      )
      .join('') +
    '</table><p style="font-family:sans-serif;color:#78716c">Review it in the content_reports table and update its status.</p>';
  return { subject, html, text };
}
