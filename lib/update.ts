import Constants from 'expo-constants';
import { version as packageVersion } from '../package.json';

const DEFAULT_REPO = 'hyperyaso9838-source/Gym-Broski';

function repoCandidates(): string[] {
  const configured = Constants.expoConfig?.extra?.githubRepo as string | undefined;
  const list = configured ? [configured, DEFAULT_REPO] : [DEFAULT_REPO];
  return Array.from(new Set(list.filter(Boolean)));
}

export interface UpdateInfo {
  version: string;
  notes: string;
  apkUrl: string;
  pageUrl: string;
}

function compareVersions(a: string, b: string): number {
  const parse = (value: string) =>
    value
      .replace(/^v/i, '')
      .split(/[.\-+]/)
      .map((part) => parseInt(part, 10))
      .map((part) => (Number.isFinite(part) ? part : 0));
  const left = parse(a);
  const right = parse(b);
  const len = Math.max(left.length, right.length);
  for (let i = 0; i < len; i += 1) {
    const l = left[i] ?? 0;
    const r = right[i] ?? 0;
    if (l > r) return 1;
    if (l < r) return -1;
  }
  return 0;
}

export function currentVersion(): string {
  // `Constants.expoConfig` can be undefined in standalone EAS/APK builds, so
  // the bundled package.json version is the source of truth. Fall back to the
  // Expo config and finally a hard-coded default.
  const bundled = typeof packageVersion === 'string' ? packageVersion.trim() : '';
  const configVersion = Constants.expoConfig?.version as string | undefined;
  return bundled || configVersion || '1.0.2';
}

async function fetchLatestRelease(repo: string): Promise<Record<string, unknown> | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(
      `https://api.github.com/repos/${repo}/releases/latest`,
      {
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': 'Gym-Broski-App',
        },
        cache: 'no-store',
        signal: controller.signal,
      }
    );
    if (response.ok) {
      return (await response.json()) as Record<string, unknown>;
    }
    // Fallback: follow the github.com releases redirect to read the tag.
    const web = await fetch(`https://github.com/${repo}/releases/latest`, {
      redirect: 'follow',
      signal: controller.signal,
    });
    const finalUrl = web.url ?? '';
    const match = finalUrl.match(/\/tag\/([^/?#]+)/);
    if (match) {
      return { tag_name: match[1], html_url: finalUrl, body: '' };
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function pickApkUrl(release: Record<string, unknown>): string {
  const assets = Array.isArray(release.assets) ? release.assets : [];
  for (const asset of assets) {
    const record = asset as Record<string, unknown>;
    const name = String(record.name ?? '').toLowerCase();
    if (name.endsWith('.apk') && typeof record.browser_download_url === 'string') {
      return record.browser_download_url;
    }
  }
  return typeof release.html_url === 'string' ? release.html_url : '';
}

/**
 * Silently checks GitHub for a newer release. Never throws.
 */
export async function checkForUpdate(): Promise<UpdateInfo | null> {
  try {
    for (const repo of repoCandidates()) {
      const release = await fetchLatestRelease(repo);
      if (!release) continue;
      const tag = String(release.tag_name ?? '');
      if (!tag) continue;
      const version = tag.replace(/^v/i, '');
      if (compareVersions(version, currentVersion()) <= 0) return null;
      return {
        version,
        notes: String(release.body ?? '').trim(),
        apkUrl: pickApkUrl(release),
        pageUrl: typeof release.html_url === 'string' ? release.html_url : '',
      };
    }
    return null;
  } catch {
    return null;
  }
}
