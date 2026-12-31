const FAVICON_BY_HOSTNAME: Record<string, string> = {
  'zenn.dev': '/favicons/zenn.dev.png',
  'note.com': '/favicons/note.com.png',
  'qiita.com': '/favicons/qiita.com.png',
  'speakerdeck.com': '/favicons/speakerdeck.com.png',
  'sre-magazine.net': '/favicons/sre-magazine.net.png',
  'findy-tools.io': '/favicons/findy-tools.io.png',
  'sizu.me': '/favicons/sizu.me.png',
  'cdcon2020.sched.com': '/favicons/cdcon2020.sched.com.png',
};

const DEFAULT_FAVICON = '/favicons/default.svg';

/**
 * Resolve a post URL to a self-hosted favicon so cards never contact an
 * external favicon service. Unknown hosts fall back to a generic globe icon.
 */
export function getHostFaviconUrl(rawUrl: string): string {
  try {
    const { hostname } = new URL(rawUrl);
    return FAVICON_BY_HOSTNAME[hostname] ?? DEFAULT_FAVICON;
  } catch {
    return DEFAULT_FAVICON;
  }
}
