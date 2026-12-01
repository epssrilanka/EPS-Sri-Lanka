import {
  CfContext,
  extractDriveFolderId,
  hasZipSignature,
  inspectDriveFolderMedia,
  inspectZipViaHttpRange,
  isBytesHtml,
  isSafeExternalUrl,
  jsonResponse,
  resolveRemoteMeta,
  sortNaturallyByFolderAndName,
} from '../_shared/mediaProxy';

export async function onRequestGet(context: CfContext): Promise<Response> {
  const urlObj = new URL(context.request.url);
  const rawUrl = (urlObj.searchParams.get('url') || '').trim();
  if (!rawUrl || !isSafeExternalUrl(rawUrl)) {
    return jsonResponse(
      {
        isZip: false,
        errorCode: 'INVALID_URL',
        message: 'වලංගු නොවන URL එකකි.',
      },
      400
    );
  }

  try {
    const folderId = extractDriveFolderId(rawUrl);
    if (folderId) {
      const { files, isPrivate } = await inspectDriveFolderMedia(folderId, 'audio');
      if (isPrivate) {
        return jsonResponse({
          isZip: false,
          errorCode: 'DRIVE_PRIVATE_OR_HTML',
          message: 'මෙම Google Drive Folder එක "Anyone with the link" ලෙස Public Share කර නොමැත.',
        });
      }
      const sorted = sortNaturallyByFolderAndName(files);
      const tracks = sorted.map((f, idx) => {
        const fileUrl = `https://drive.google.com/file/d/${f.fileId}/view`;
        return {
          index: idx + 1,
          name: f.name,
          folder: f.folder,
          path: f.fileId,
          ext: f.ext,
          size: 0,
          streamUrl: `/api/audio-proxy?url=${encodeURIComponent(fileUrl)}`,
        };
      });
      return jsonResponse({
        isZip: tracks.length > 0,
        sourceType: 'drive_folder',
        archiveName: 'Google Drive Audio Folder',
        totalTracks: tracks.length,
        tracks,
      });
    }

    const meta = await resolveRemoteMeta(rawUrl);
    const looksLikeZip =
      hasZipSignature(meta.headBytes) ||
      meta.contentType.includes('application/zip') ||
      meta.contentType.includes('application/x-zip') ||
      /\.zip$/i.test(meta.filename);

    if (!looksLikeZip) {
      if (isBytesHtml(meta.headBytes, meta.contentType)) {
        const htmlPreview = new TextDecoder()
          .decode(meta.headBytes.subarray(0, Math.min(meta.headBytes.length, 8192)))
          .toLowerCase();
        const isPrivate =
          htmlPreview.includes('accounts.google.com') ||
          htmlPreview.includes('request access') ||
          htmlPreview.includes('sign in') ||
          htmlPreview.includes('quota');
        return jsonResponse({
          isZip: false,
          errorCode: isPrivate ? 'DRIVE_PRIVATE_OR_HTML' : 'HTML_NOT_ARCHIVE',
          message: isPrivate
            ? 'මෙම Google Drive ගොනුව "Anyone with the link" ලෙස Public Share කර නොමැත හෝ Quota සීමාවට පැමිණ ඇත.'
            : 'මෙම ලින්ක් එක සෘජු ZIP ගොනුවක් වෙත යොමු නොවේ.',
        });
      }

      const isSingleMedia =
        meta.statusCode >= 200 &&
        meta.statusCode < 300 &&
        (meta.contentType.startsWith('audio/') ||
          meta.contentType.startsWith('video/') ||
          /\.(mp3|wav|ogg|m4a|aac|flac|mp4|webm|mov)$/i.test(meta.filename));

      return jsonResponse({
        isZip: false,
        totalTracks: 0,
        tracks: [],
        ...(isSingleMedia
          ? {}
          : {
              errorCode: 'ARCHIVE_FETCH_RETRY',
              message:
                'Google Drive වෙතින් ZIP ගොනුව කියවීමේදී තාවකාලික බාධාවක් ඇතිවිය. කරුණාකර "නැවත උත්සාහ" ඔබන්න.',
            }),
      });
    }

    const inspected = await inspectZipViaHttpRange(meta, 'audio');
    if (!inspected) {
      return jsonResponse({
        isZip: false,
        errorCode: 'ARCHIVE_FETCH_RETRY',
        message: 'ZIP ගොනුව කියවීමේදී තාවකාලික බාධාවක් ඇතිවිය. කරුණාකර "නැවත උත්සාහ" ඔබන්න.',
      });
    }

    return jsonResponse({
      isZip: true,
      archiveName: meta.filename || 'Listening Audio Pack.zip',
      totalTracks: inspected.tracks.length,
      tracks: inspected.tracks,
    });
  } catch {
    return jsonResponse({
      isZip: false,
      errorCode: 'FETCH_FAILED',
      message:
        'ZIP ගොනුව කියවීමේදී දෝෂයක් ඇතිවිය. Google Drive ගොනුව "Anyone with the link" ලෙස Share කර ඇත්දැයි පරීක්ෂා කරන්න.',
    });
  }
}
