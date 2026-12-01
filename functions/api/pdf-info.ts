import {
  CfContext,
  isBytesHtml,
  isSafeExternalUrl,
  jsonResponse,
  resolveRemoteMeta,
} from '../_shared/mediaProxy';

export async function onRequestGet(context: CfContext): Promise<Response> {
  const urlObj = new URL(context.request.url);
  const rawUrl = (urlObj.searchParams.get('url') || '').trim();
  if (!rawUrl || !isSafeExternalUrl(rawUrl)) {
    return jsonResponse({ ok: false, message: 'වලංගු නොවන PDF ලින්ක් එකකි.' }, 400);
  }

  try {
    const meta = await resolveRemoteMeta(rawUrl);
    if (isBytesHtml(meta.headBytes, meta.contentType)) {
      return jsonResponse({
        ok: false,
        errorCode: 'DRIVE_PRIVATE_OR_HTML',
        message:
          'මෙම Google Drive PDF ගොනුව "Anyone with the link" ලෙස Public Share කර ඇත්දැයි පරීක්ෂා කරන්න.',
      });
    }

    return jsonResponse({
      ok: true,
      length: meta.totalSize,
      filename: meta.filename || 'EPS_Book.pdf',
      acceptRanges: meta.acceptRanges,
    });
  } catch {
    return jsonResponse({
      ok: false,
      errorCode: 'PDF_PROBE_FAILED',
      message: 'PDF ගොනුව විවෘත කිරීමට නොහැකි විය.',
    });
  }
}
