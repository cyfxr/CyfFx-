export function parseVideoEmbedUrl(videoType: string, rawUrl: string): {
  kind: 'youtube' | 'vimeo' | 'upload' | 'none';
  embedUrl: string | null;
} {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed || videoType === 'none') {
    return { kind: 'none', embedUrl: null };
  }

  if (videoType === 'upload') {
    if (trimmed.startsWith('/api/media/') || trimmed.startsWith('https://')) {
      return { kind: 'upload', embedUrl: trimmed };
    }
    return { kind: 'none', embedUrl: null };
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { kind: 'none', embedUrl: null };
    }
    const host = parsed.hostname.toLowerCase();

    if (videoType === 'youtube' || host.includes('youtube.com') || host === 'youtu.be') {
      let videoId = '';
      if (host === 'youtu.be') {
        videoId = parsed.pathname.replace(/^\/+/, '').split('/')[0] || '';
      } else if (parsed.pathname.startsWith('/embed/')) {
        videoId = parsed.pathname.replace('/embed/', '').split('/')[0] || '';
      } else if (parsed.pathname.startsWith('/shorts/')) {
        videoId = parsed.pathname.replace('/shorts/', '').split('/')[0] || '';
      } else {
        videoId = parsed.searchParams.get('v') || '';
      }
      if (/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
        return {
          kind: 'youtube',
          embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1`,
        };
      }
    }

    if (videoType === 'vimeo' || host.includes('vimeo.com')) {
      const segments = parsed.pathname.split('/').filter(Boolean);
      const idSegment = segments.reverse().find((seg) => /^\d{5,15}$/.test(seg));
      if (idSegment) {
        return {
          kind: 'vimeo',
          embedUrl: `https://player.vimeo.com/video/${idSegment}?title=0&byline=0&portrait=0`,
        };
      }
    }
  } catch {
    return { kind: 'none', embedUrl: null };
  }

  return { kind: 'none', embedUrl: null };
}

export function sanitizeExternalUrl(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const exp = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, exp);
  return `${value >= 10 || exp === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[exp]}`;
}

export function formatRelativeDate(dateValue: string | Date): string {
  const date = typeof dateValue === 'string' ? new Date(dateValue) : dateValue;
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
