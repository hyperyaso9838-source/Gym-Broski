/**
 * Expo config plugin: register a FileProvider for in-app APK installation.
 *
 * `expo-file-system`'s `getContentUriAsync` exposes local files through a
 * provider whose authority is `${applicationId}.FileSystemFileProvider`. On
 * some builds the manifest entry is missing, which throws:
 *
 *   "Couldn't find meta-data for provider with authority
 *    <pkg>.FileSystemFileProvider"
 *
 * This plugin guarantees the provider and its path metadata exist, allowing
 * `<files-path>` (documentDirectory) and `<cache-path>` (cacheDirectory).
 */

const { withAndroidManifest, withDangerousMod } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

const PROVIDER_NAME = 'androidx.core.content.FileProvider';
const AUTHORITY_SUFFIX = '.FileSystemFileProvider';
const PATHS_RESOURCE = '@xml/file_provider_paths';

const FILE_PROVIDER_PATHS_XML = `<?xml version="1.0" encoding="utf-8"?>
<paths xmlns:android="http://schemas.android.com/apk/res/android">
    <files-path name="files" path="." />
    <cache-path name="cache" path="." />
    <external-path name="external" path="." />
    <external-files-path name="external_files" path="." />
    <external-cache-path name="external_cache" path="." />
</paths>
`;

/** Writes res/xml/file_provider_paths.xml into the native project. */
function withFileProviderPaths(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const projectRoot = cfg.modRequest.projectRoot;
      const xmlDir = path.join(
        projectRoot,
        'android',
        'app',
        'src',
        'main',
        'res',
        'xml'
      );
      await fs.promises.mkdir(xmlDir, { recursive: true });
      await fs.promises.writeFile(
        path.join(xmlDir, 'file_provider_paths.xml'),
        FILE_PROVIDER_PATHS_XML,
        'utf8'
      );
      return cfg;
    },
  ]);
}

/** Adds the FileProvider <provider> block to AndroidManifest.xml. */
function withFileProviderManifest(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults;
    const app = manifest.manifest?.application?.[0];
    if (!app) return cfg;

    if (!Array.isArray(app.provider)) app.provider = [];

    const authority = '${applicationId}' + AUTHORITY_SUFFIX;
    const exists = app.provider.some(
      (provider) =>
        provider?.$?.['android:name'] === PROVIDER_NAME ||
        provider?.$?.['android:authorities'] === authority
    );
    if (exists) return cfg;

    app.provider.push({
      $: {
        'android:name': PROVIDER_NAME,
        'android:authorities': authority,
        'android:exported': 'false',
        'android:grantUriPermissions': 'true',
      },
      'meta-data': [
        {
          $: {
            'android:name': 'android.support.FILE_PROVIDER_PATHS',
            'android:resource': PATHS_RESOURCE,
          },
        },
      ],
    });

    return cfg;
  });
}

module.exports = function withApkFileProvider(config) {
  config = withFileProviderPaths(config);
  config = withFileProviderManifest(config);
  return config;
};
