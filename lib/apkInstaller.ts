/**
 * Universal in-app APK update installation for Android.
 *
 * Works across OEM skins (Samsung One UI, Xiaomi MIUI/HyperOS, Realme/Oppo
 * ColorOS, Vivo FuntouchOS, OnePlus OxygenOS, Motorola, Pixel) and Android 8
 * through 15+.
 *
 * The APK is downloaded into the app's document directory (persisting across
 * app restarts so a failed install can be retried without re-downloading),
 * exposed through a `content://` URI and handed to the system package
 * installer. Two intents are tried in order because some OEMs / newer Android
 * versions restrict `INSTALL_PACKAGE`:
 *
 *   1. `android.intent.action.INSTALL_PACKAGE`  (classic installer)
 *   2. `android.intent.action.VIEW` with the APK MIME type (Android 14/15,
 *      Samsung, Pixel)
 *
 * We never silently bounce the user to a browser. If both intents fail the
 * downloaded APK stays on disk and the UI offers the per-app "install unknown
 * apps" settings deep link plus a retry, with the release page as a manual
 * last resort.
 */

import { Linking, Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Application from 'expo-application';
import * as Sharing from 'expo-sharing';
import Constants from 'expo-constants';

const APK_FILENAME = 'gym-broski-update.apk';
const APK_MIME = 'application/vnd.android.package-archive';

/** FLAG_GRANT_READ_URI_PERMISSION | FLAG_ACTIVITY_NEW_TASK */
const INSTALL_FLAGS = 268435457;

export interface DownloadProgress {
  /** 0–100, or null when the server did not report a content length. */
  percent: number | null;
  bytesWritten: number;
  bytesTotal: number;
}

export interface InstallResult {
  /** True when the system installer was launched successfully. */
  ok: boolean;
  /**
   * True when the APK was downloaded but the installer intent was blocked
   * (typically the "install unknown apps" permission is off). The file is
   * kept on disk so the user can retry after granting the permission.
   */
  needsPermission?: boolean;
  /** True when the download itself failed. */
  downloadFailed?: boolean;
  error?: string;
}

/** Resolves the on-device destination for the downloaded APK. */
export function apkDestination(): string {
  const dir = FileSystem.documentDirectory ?? FileSystem.cacheDirectory;
  return `${dir ?? ''}${APK_FILENAME}`;
}

/** The installed app's package id, for the per-app settings deep link. */
export function appPackageId(): string {
  const fromApplication = Application.applicationId;
  if (fromApplication) return fromApplication;
  const fromConfig = (
    Constants.expoConfig as { android?: { package?: string } } | undefined
  )?.android?.package;
  return fromConfig ?? '';
}

/**
 * Downloads the APK with progress reporting. Deletes any stale file first so
 * disk space isn't wasted and an old build is never re-installed. Returns the
 * local file URI.
 */
export async function downloadApk(
  url: string,
  onProgress?: (progress: DownloadProgress) => void
): Promise<string> {
  if (!url) throw new Error('No APK download URL was provided.');

  const target = apkDestination();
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
 * Launches the system package installer for an already-downloaded APK using a
 * universal multi-step intent chain. Throws only when every intent fails, so
 * the caller can prompt for the install-unknown-apps permission.
 */
export async function installApk(fileUri: string): Promise<void> {
  if (Platform.OS !== 'android') {
    throw new Error('In-app installation is only supported on Android.');
  }

  let contentUri: string;
  try {
    contentUri = await FileSystem.getContentUriAsync(fileUri);
  } catch (error) {
    // FileProvider authority missing / not configured — fall back to sharing.
    const shared = await shareApk(fileUri);
    if (shared) return;
    throw error;
  }

  const attempts: { action: string; params: IntentLauncher.IntentLauncherParams }[] = [
    {
      // Classic installer path — works on most OEMs and older Android.
      action: 'android.intent.action.INSTALL_PACKAGE',
      params: { data: contentUri, flags: INSTALL_FLAGS },
    },
    {
      // Modern path — Android 14/15, Samsung One UI and Pixel restrict the
      // legacy INSTALL_PACKAGE action, so open the APK directly instead.
      action: 'android.intent.action.VIEW',
      params: { data: contentUri, flags: INSTALL_FLAGS, type: APK_MIME },
    },
  ];

  let lastError: unknown = null;
  for (const attempt of attempts) {
    try {
      await IntentLauncher.startActivityAsync(attempt.action, attempt.params);
      return;
    } catch (error) {
      lastError = error;
    }
  }

  // Both intents were blocked (often a missing FileProvider or a restricted
  // OEM installer). Offer the APK through the system share sheet, which routes
  // to a package installer or file manager without needing our provider.
  const shared = await shareApk(fileUri);
  if (shared) return;

  throw lastError instanceof Error
    ? lastError
    : new Error('The system installer could not be opened.');
}

/**
 * Automatic secondary fallback: hand the APK to `expo-sharing`, which uses its
 * own FileProvider so installation still works when ours is unavailable.
 * Returns true when the share sheet opened.
 */
async function shareApk(fileUri: string): Promise<boolean> {
  try {
    const available = await Sharing.isAvailableAsync();
    if (!available) return false;
    await Sharing.shareAsync(fileUri, {
      mimeType: APK_MIME,
      UTI: 'public.data',
      dialogTitle: 'Install Gym Broski update',
    });
    return true;
  } catch {
    return false;
  }
}

/** True when a downloaded update APK already exists on disk. */
export async function hasDownloadedApk(): Promise<boolean> {
  try {
    const info = await FileSystem.getInfoAsync(apkDestination());
    return Boolean(info.exists);
  } catch {
    return false;
  }
}

/**
 * Re-launches the installer for the APK already on disk — used after the user
 * grants the install-unknown-apps permission, without re-downloading.
 */
export async function installDownloadedApk(): Promise<InstallResult> {
  const target = apkDestination();
  const exists = await hasDownloadedApk();
  if (!exists) {
    return { ok: false, downloadFailed: true, error: 'No downloaded update found.' };
  }
  try {
    await installApk(target);
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      needsPermission: true,
      error: error instanceof Error ? error.message : 'Could not open the installer.',
    };
  }
}

/**
 * Opens the exact per-app "install unknown apps" screen. Falls back to the
 * global security settings when an OEM blocks the package-specific deep link.
 * Returns true when some settings screen opened.
 */
export async function openUnknownSourcesSettings(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;

  const pkg = appPackageId();
  if (pkg) {
    try {
      await IntentLauncher.startActivityAsync(
        'android.settings.MANAGE_UNKNOWN_APP_SOURCES',
        { data: `package:${pkg}` }
      );
      return true;
    } catch {
      // Some OEMs (MIUI/ColorOS/FuntouchOS) block the package deep link.
    }
  }

  try {
    await IntentLauncher.startActivityAsync('android.settings.SECURITY_SETTINGS');
    return true;
  } catch {
    return false;
  }
}

/** Opens the GitHub release page in the browser — manual last resort only. */
export async function openReleasePage(url?: string): Promise<void> {
  if (!url) return;
  try {
    await Linking.openURL(url);
  } catch {
    // Nothing else we can do.
  }
}

/**
 * Full update flow: download with progress, then launch the installer.
 *
 * On a blocked install the APK is left on disk and `needsPermission` is set so
 * the UI can prompt for the permission and offer a no-re-download retry.
 */
export async function downloadAndInstall(
  apkUrl: string,
  pageUrl: string,
  onProgress?: (progress: DownloadProgress) => void
): Promise<InstallResult> {
  if (Platform.OS !== 'android') {
    return {
      ok: false,
      error: 'Automatic install is only available on Android. Use the release page.',
    };
  }

  let fileUri: string;
  try {
    fileUri = await downloadApk(apkUrl, onProgress);
  } catch (error) {
    return {
      ok: false,
      downloadFailed: true,
      error: error instanceof Error ? error.message : 'Update download failed.',
    };
  }

  try {
    await installApk(fileUri);
    return { ok: true };
  } catch (error) {
    // Keep the downloaded APK — the user can retry after granting permission.
    return {
      ok: false,
      needsPermission: true,
      error: error instanceof Error ? error.message : 'Could not open the installer.',
    };
  }
}
