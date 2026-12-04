import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { version as packageVersion } from '../package.json';

const DEFAULT_REPO = 'hyperyaso9838-source/Gym-Broski';
const DISMISSED_KEY = '@gymbroski/dismissed-update-version';
const REQUEST_TIMEOUT_MS = 8000;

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

export interface UpdateCheckResult {
  update: UpdateInfo | null;
  /** Installed version the comparison was made against. */
  currentVersion: string;
  /** Human-readable failure reason when the check could not complete. */
  error?: string;
}

export interface UpdateCheckOptions {
  /** Manual checks should still show a release the user tapped "Later" on. */
  ignoreDismissed?: boolean;
}

/**
 * Extracts a clean "major.minor.patch" version from a release tag or string.
 * Handles leading "v"/"V", whitespace, and prefixed tags such as
 * "Gym-Broski-v1.0.2" or "Gym-Broski-v.1.0.3" -> "1.0.2" / "1.0.3".
 */
export function normalizeVersion(value: string): string {
  const raw = String(value ?? '').trim();
  const semver = raw.match(/(\d+)\.(\d+)\.(\d+)/);
  if (semver) return `${semver[1]}.${semver[2]}.${semver[3]}`;
  return raw.replace(/^[vV]\s*/, '').trim();
}

/**
 * Compares numeric semver parts (major, minor, patch). Returns 1 when `a` is
 * newer, -1 when older and 0 when equal. "1.0.2" vs "1.0.1" -> 1.
 */
export function compareVersions(a: string, b: string): number {
  const parts = (value: string): number[] => {
    const [major = '0', minor = '0', patch = '0'] = normalizeVersion(value).split('.');
    return [major, minor, patch].map((part) => {
      const parsed = parseInt(part.replace(/[^0-9].*$/, ''), 10);
      return Number.isFinite(parsed) ? parsed : 0;
    });
  };
  const left = parts(a);
  const right = parts(b);
  for (let i = 0; i < 3; i += 1) {
    if (left[i] > right[i]) return 1;
    if (left[i] < right[i]) return -1;
  }
  return 0;
}

export function currentVersion(): string {
  // `Constants.expoConfig` can be undefined in standalone EAS/APK builds, so
  // the version bundled from package.json is the source of truth.
  const bundled = typeof packageVersion === 'string' ? normalizeVersion(packageVersion) : '';
  const configVersion = Constants.expoConfig?.version as string | undefined;
  return bundled || normalizeVersion(configVersion ?? '') || '1.0.2';
}

/** The last version the user tapped "Later" on, or '' when none. */
export async function getDismissedVersion(): Promise<string> {
  try {
    const stored = await AsyncStorage.getItem(DISMISSED_KEY);
    return stored ? normalizeVersion(stored) : '';
  } catch {
    return '';
  }
}

/** Remembers exactly one dismissed release version. */
export async function setDismissedVersion(version: string): Promise<void> {
  try {
    await AsyncStorage.setItem(DISMISSED_KEY, normalizeVersion(version));
  } catch {
    // Best-effort: failing to persist only means we may re-prompt.
  }
}

export async function clearDismissedVersion(): Promise<void> {
  try {
    await AsyncStorage.removeItem(DISMISSED_KEY);
  } catch {
    // Ignore.
  }
}

class UpdateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UpdateError';
  }
}

/**
 * Fetches the latest release. Throws an {@link UpdateError} with a
 * user-readable message when GitHub cannot be reached or has no release.
 */
async function fetchLatestRelease(repo: string): Promise<Record<string, unknown>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let apiError = 'Could not reach GitHub. Check your connection and try again.';

  try {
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
      if (response.status === 404) {
        apiError = 'No published releases were found yet.';
      } else if (response.status === 403 || response.status === 429) {
        apiError = 'GitHub rate limit reached. Please try again later.';
      } else {
        apiError = `GitHub request failed (${response.status}).`;
      }
    } catch {
      apiError = 'Could not reach GitHub. Check your connection and try again.';
    }

    // Fallback: the public releases page redirects to /releases/tag/<version>,
    // which lets us read the latest tag without the API (e.g. if rate limited).
    try {
      const web = await fetch(`https://github.com/${repo}/releases/latest`, {
        redirect: 'follow',
        cache: 'no-store',
        signal: controller.signal,
      });
      const finalUrl = web.url ?? '';
      const match = finalUrl.match(/\/tag\/([^/?#]+)/);
      if (match) {
        return { tag_name: match[1], html_url: finalUrl, body: '' };
      }
    } catch {
      // Keep the API error below.
    }

    throw new UpdateError(apiError);
  } finally {
    clearTimeout(timer);
  }
}

function pickApkUrl(release: Record<string, unknown>): string {
  const assets = Array.isArray(release.assets) ? release.assets : [];
  const first = assets[0] as Record<string, unknown> | undefined;
  if (first && typeof first.browser_download_url === 'string' && first.browser_download_url) {
    return first.browser_download_url;
  }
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
 * Checks GitHub for a newer release and reports the exact failure reason when
 * something goes wrong. Used by the manual "Check for Updates" action.
 */
export async function checkForUpdateDetailed(
  options: UpdateCheckOptions = {}
): Promise<UpdateCheckResult> {
  const current = currentVersion();
  let lastError = '';

  for (const repo of repoCandidates()) {
    try {
      const release = await fetchLatestRelease(repo);
      const tag = String(release.tag_name ?? '');
      if (!tag) {
        lastError = 'The latest release has no version tag.';
        continue;
      }

      const version = normalizeVersion(tag);
      if (compareVersions(version, current) <= 0) {
        return { update: null, currentVersion: current };
      }

      if (!options.ignoreDismissed) {
        const dismissed = await getDismissedVersion();
        // Only the exact dismissed version is skipped — any newer release shows.
        if (dismissed && compareVersions(version, dismissed) === 0) {
          return { update: null, currentVersion: current };
        }
      }

      return {
        update: {
          version,
          notes: String(release.body ?? '').trim(),
          apkUrl: pickApkUrl(release),
          pageUrl: typeof release.html_url === 'string' ? release.html_url : '',
        },
        currentVersion: current,
      };
    } catch (error) {
      lastError = error instanceof Error ? error.message : 'Could not check for updates.';
    }
  }

  return {
    update: null,
    currentVersion: current,
    error: lastError || 'Could not check for updates.',
  };
}

/**
 * Silent background check used on launch / foreground. Never throws and
 * honours the dismissed-version key. Returns only a newer, un-dismissed update.
 */
export async function checkForUpdate(): Promise<UpdateInfo | null> {
  const result = await checkForUpdateDetailed();
  return result.update;
}
