import {
  CfContext,
  extractDriveFileId,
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
        sourceType: 'single_video',
        totalVideos: 0,
        videos: [],
        errorCode: 'INVALID_URL',
        message: 'වලංගු නොවන වීඩියෝ URL එකකි.',
      },
      400
    );
  }

  try {
    const folderId = extractDriveFolderId(rawUrl);
    if (folderId) {
      const { files, isPrivate } = await inspectDriveFolderMedia(folderId, 'video');
      if (isPrivate) {
        return jsonResponse({
          sourceType: 'drive_folder',
          totalVideos: 0,
          videos: [],
          errorCode: 'DRIVE_PRIVATE_OR_HTML',
          message: 'මෙම Google Drive Folder එක "Anyone with the link" ලෙස Public Share කර නොමැත.',
        });
      }
      const sorted = sortNaturallyByFolderAndName(files);
      const videos = sorted.map((f, idx) => {
        const fileUrl = `https://drive.google.com/file/d/${f.fileId}/view`;
        return {
          index: idx + 1,
          name: f.name,
          folder: f.folder,
          ext: f.ext,
          size: 0,
          streamUrl: `/api/video-proxy?url=${encodeURIComponent(fileUrl)}`,
          previewUrl: `https://drive.google.com/file/d/${f.fileId}/preview`,
          downloadUrl: `https://drive.google.com/uc?export=download&id=${f.fileId}`,
          thumbnailUrl: f.thumbnailUrl,
        };
      });
      return jsonResponse({
        sourceType: 'drive_folder',
        archiveName: 'Google Drive Video Folder',
        totalVideos: videos.length,
        videos,
      });
    }

    if (/youtube\.com|youtu\.be/i.test(rawUrl)) {
      const listMatch = rawUrl.match(/[?&]list=([a-zA-Z0-9_-]+)/);
      const vidMatch = rawUrl.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([a-zA-Z0-9_-]{6,})/);
      const embedSrc = listMatch
        ? `https://www.youtube.com/embed/videoseries?list=${listMatch[1]}`
        : vidMatch
        ? `https://www.youtube.com/embed/${vidMatch[1]}`
        : rawUrl;
      return jsonResponse({
        sourceType: 'youtube',
        totalVideos: 1,
        videos: [
          {
            index: 1,
            name: listMatch ? 'YouTube 60-Lesson Video Playlist' : 'YouTube Video Lesson',
            folder: '',
            ext: 'youtube',
            size: 0,
            streamUrl: '',
            previewUrl: embedSrc,
            thumbnailUrl: vidMatch ? `https://i.ytimg.com/vi/${vidMatch[1]}/hqdefault.jpg` : undefined,
          },
        ],
      });
    }

    const meta = await resolveRemoteMeta(rawUrl);
    const looksLikeZip =
      hasZipSignature(meta.headBytes) ||
      meta.contentType.includes('application/zip') ||
      meta.contentType.includes('application/x-zip') ||
      /\.zip$/i.test(meta.filename);

    if (looksLikeZip) {
      const inspected = await inspectZipViaHttpRange(meta, 'video');
      if (inspected) {
        const videos = inspected.tracks.map((t) => ({
          index: t.index,
          name: t.name,
          folder: t.folder,
          ext: t.ext,
          size: t.size,
          streamUrl: t.streamUrl,
          downloadUrl: `${t.streamUrl}&download=1`,
        }));
        return jsonResponse({
          sourceType: 'zip',
          archiveName: meta.filename || 'Video Pack.zip',
          totalVideos: videos.length,
          videos,
        });
      }
    }

    if (isBytesHtml(meta.headBytes, meta.contentType)) {
      return jsonResponse({
        sourceType: 'single_video',
        totalVideos: 0,
        videos: [],
        errorCode: 'DRIVE_PRIVATE_OR_HTML',
        message: 'මෙම Google Drive ගොනුව "Anyone with the link" ලෙස Public Share කර නොමැත.',
      });
    }

    const driveId = extractDriveFileId(rawUrl);
    const fname = meta.filename || 'Video Lesson.mp4';
    const extDot = fname.lastIndexOf('.');
    const ext = extDot >= 0 ? fname.slice(extDot + 1).toLowerCase() : 'mp4';

    return jsonResponse({
      sourceType: 'single_video',
      archiveName: fname,
      totalVideos: 1,
      videos: [
        {
          index: 1,
          name: fname,
          folder: '',
          ext,
          size: meta.totalSize,
          streamUrl: `/api/video-proxy?url=${encodeURIComponent(rawUrl)}`,
          previewUrl: driveId ? `https://drive.google.com/file/d/${driveId}/preview` : undefined,
          downloadUrl: driveId ? `https://drive.google.com/uc?export=download&id=${driveId}` : rawUrl,
        },
      ],
    });
  } catch {
    return jsonResponse({
      sourceType: 'single_video',
      totalVideos: 0,
      videos: [],
      errorCode: 'FETCH_FAILED',
      message:
        'වීඩියෝ පැකේජය කියවීමේදී දෝෂයක් ඇතිවිය. Google Drive Folder/File එක "Anyone with the link" ලෙස Share කර ඇත්දැයි පරීක්ෂා කරන්න.',
    });
  }
}
