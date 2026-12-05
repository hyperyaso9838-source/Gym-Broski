/**
 * Seamless in-app APK update installation.
 *
 * Downloads a release APK straight into the app cache (with live progress),
 * exposes it through a `content://` URI and hands it to Android's native
 * package installer via an `ACTION_VIEW` intent. The user taps Install/Update
 * without ever leaving the app.
 *
 * Falls back to opening the GitHub release page in the browser only when the
 * direct download cannot be completed.
 */

import { Linking, Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';

const APK_FILENAME = 'gym-broski-update.apk';
const APK_MIME = 'application/vnd.android.package-archive';

export interface DownloadProgress {
  /** 0–100, or null when the server did not report a content length. */
  percent: number | null;
  bytesWritten: number;
  bytesTotal: number;
}

export interface InstallResult {
  ok: boolean;
  /** Set when the direct install path failed and a browser fallback ran. */
  usedFallback?: boolean;
  error?: string;
}

/** Resolves the on-device destination for the downloaded APK. */
export function apkDestination(): string {
  const dir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
  return `${dir ?? ''}${APK_FILENAME}`;
}

/**
 * Downloads the APK with progress reporting. Returns the local file URI.
 * Throws on a failed download so callers can run the browser fallback.
 */
export async function downloadApk(
  url: string,
  onProgress?: (progress: DownloadProgress) => void
): Promise<string> {
  if (!url) throw new Error('No APK download URL was provided.');

  const target = apkDestination();
  // Remove any stale download so a partial file never gets installed.
  await FileSystem.deleteAsync(target, { idempotent: true }).catch(() => {});

  const resumable = FileSystem.createDownloadResumable(url, target, {}, (data) => {
    const total = data.totalBytesExpectedToWrite;
    const written = data.totalBytesWritten;
    const percent =
      total > 0 ? Math.min(100, Math.round((written / total) * 100)) : null;
    onProgress?.({ percent, bytesWritten: written, bytesTotal: total });
  });

  const result = await resumable.downloadAsync();
  if (!result?.uri) throw new Error('The update download did not finish.');
  return result.uri;
}

/**
 * Opens the downloaded APK in Android's package installer. Requires the
 * REQUEST_INSTALL_PACKAGES permission declared in app.json.
 */
export async function installApk(fileUri: string): Promise<void> {
  if (Platform.OS !== 'android') {
    throw new Error('In-app installation is only supported on Android.');
  }
  const contentUri = await FileSystem.getContentUriAsync(fileUri);
  await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
    data: contentUri,
    flags: 1,
    type: APK_MIME,
  });
}

/** Opens the GitHub release page in the browser — last-resort fallback. */
async function openInBrowser(url?: string): Promise<void> {
  if (!url) return;
  try {
    await Linking.openURL(url);
  } catch {
    // Nothing else we can do.
  }
}

/**
 * Full update flow: download with progress, then launch the installer.
 * Falls back to the release page when the direct path fails.
 */
export async function downloadAndInstall(
  apkUrl: string,
  pageUrl: string,
  onProgress?: (progress: DownloadProgress) => void
): Promise<InstallResult> {
  if (Platform.OS !== 'android') {
    await openInBrowser(pageUrl || apkUrl);
    return { ok: false, usedFallback: true, error: 'Automatic install is Android-only.' };
  }

  try {
    const fileUri = await downloadApk(apkUrl, onProgress);
    await installApk(fileUri);
    return { ok: true };
  } catch (error) {
    await openInBrowser(pageUrl || apkUrl);
    return {
      ok: false,
      usedFallback: true,
      error: error instanceof Error ? error.message : 'Update download failed.',
    };
  }
}
