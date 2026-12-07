import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import {
  AlertTriangle,
  ArrowRight,
  Download,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react-native';
import { colors, radius, spacing } from '@/lib/theme';
import { AppText } from './AppText';
import { Button } from './Button';
import { UpdateInfo, currentVersion } from '@/lib/update';
import {
  downloadAndInstall,
  installDownloadedApk,
  openReleasePage,
  openUnknownSourcesSettings,
  DownloadProgress,
} from '@/lib/apkInstaller';

interface Props {
  update: UpdateInfo | null;
  onDismiss: () => void;
}

type Phase = 'idle' | 'downloading' | 'needsPermission' | 'failed';

export function UpdatePopup({ update, onDismiss }: Props) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [progress, setProgress] = useState<DownloadProgress | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!update) return null;

  const releasePage = update.pageUrl || update.apkUrl;
  const percent = progress?.percent ?? null;
  const progressLabel =
    percent === null
      ? 'Downloading update...'
      : `Downloading update... ${percent}%`;

  const startDownload = async () => {
    if (phase === 'downloading') return;
    setError(null);
    setPhase('downloading');
    setProgress({ percent: 0, bytesWritten: 0, bytesTotal: 0 });

    const result = await downloadAndInstall(
      update.apkUrl || update.pageUrl,
      update.pageUrl || update.apkUrl,
      setProgress
    );

    if (result.ok) {
      onDismiss();
      return;
    }
    if (result.needsPermission) {
      setPhase('needsPermission');
      return;
    }
    setError(result.error ?? 'Update failed. Try again.');
    setPhase('failed');
  };

  const allowInstalls = async () => {
    const opened = await openUnknownSourcesSettings();
    if (!opened) {
      setError('Could not open the permission screen. Open Settings > Apps > Gym Broski > Install unknown apps.');
    }
  };

  const retryInstall = async () => {
    setError(null);
    const result = await installDownloadedApk();
    if (result.ok) {
      onDismiss();
      return;
    }
    setPhase('needsPermission');
    setError(result.error ?? 'Still blocked. Allow installs for Gym Broski, then try again.');
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onDismiss}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={styles.badge}>
              <Sparkles size={13} color={colors.accent} />
              <AppText variant="caption" tone="accent" style={styles.badgeText}>
                Update ready
              </AppText>
            </View>
            <Pressable
              onPress={onDismiss}
              accessibilityRole="button"
              accessibilityLabel="Dismiss update notice"
              hitSlop={8}
              style={styles.close}
            >
              <X size={18} color={colors.textMuted} />
            </Pressable>
          </View>

          <AppText variant="h2" style={styles.title}>
            {phase === 'needsPermission' ? 'One more step' : 'A new version is here'}
          </AppText>

          <View style={styles.versionRow}>
            <View style={styles.versionPill}>
              <AppText variant="caption" tone="faint" style={styles.versionLabel}>
                Installed
              </AppText>
              <AppText variant="small" style={styles.versionValue}>
                v{currentVersion()}
              </AppText>
            </View>
            <ArrowRight size={16} color={colors.accent} />
            <View style={[styles.versionPill, styles.versionPillNew]}>
              <AppText variant="caption" tone="accent" style={styles.versionLabel}>
                New
              </AppText>
              <AppText variant="small" tone="accent" style={styles.versionValue}>
                v{update.version}
              </AppText>
            </View>
          </View>

          {phase === 'needsPermission' ? (
            <View style={styles.notice}>
              <ShieldCheck size={18} color={colors.accent} />
              <AppText variant="small" tone="muted" style={styles.noticeText}>
                Android needs permission to install this update. Tap "Allow App
                Installs", turn on installs for Gym Broski, then come back and
                tap "Install Downloaded Update". Your download is kept — no need
                to download again.
              </AppText>
            </View>
          ) : (
            <ScrollView style={styles.notes} contentContainerStyle={styles.notesInner}>
              <AppText variant="small" tone="muted" style={styles.notesText}>
                {update.notes || 'Bug fixes, performance improvements, and new features.'}
              </AppText>
            </ScrollView>
          )}

          {phase === 'downloading' ? (
            <View style={styles.progressWrap}>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${percent ?? 0}%` as `${number}%` },
                  ]}
                />
              </View>
              <AppText variant="small" tone="muted" style={styles.progressLabel}>
                {progressLabel}
              </AppText>
            </View>
          ) : null}

          {error ? (
            <View style={styles.errorRow}>
              <AlertTriangle size={15} color={colors.danger} />
              <AppText variant="small" tone="muted" style={styles.errorText}>
                {error}
              </AppText>
            </View>
          ) : null}

          {phase === 'needsPermission' ? (
            <>
              <Button
                label="Allow App Installs"
                onPress={allowInstalls}
                size="lg"
                icon={<ShieldCheck size={17} color={colors.onAccent} />}
              />
              <Button
                label="Install Downloaded Update"
                onPress={retryInstall}
                size="lg"
                variant="secondary"
                icon={<Download size={17} color={colors.text} />}
              />
            </>
          ) : (
            <Button
              label={phase === 'downloading' ? 'Downloading...' : 'Update Now'}
              onPress={startDownload}
              size="lg"
              loading={phase === 'downloading'}
              disabled={phase === 'downloading'}
              icon={<Download size={17} color={colors.onAccent} />}
            />
          )}

          <Pressable
            onPress={() => {
              void openReleasePage(releasePage);
            }}
            accessibilityRole="link"
            accessibilityLabel="Open release page in browser"
            style={styles.later}
          >
            <AppText variant="small" tone="faint">
              Open release page in browser
            </AppText>
          </Pressable>

          <Pressable
            onPress={onDismiss}
            accessibilityRole="button"
            accessibilityLabel="Later"
            style={styles.later}
          >
            <AppText variant="small" tone="faint">
              Later
            </AppText>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#0D1117',
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    gap: spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.accentSoft,
    borderRadius: radius.pill,
    paddingVertical: 5,
    paddingHorizontal: 11,
  },
  badgeText: { fontWeight: '700', fontSize: 11 },
  close: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.cardAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { marginTop: spacing.xs },
  versionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  versionPill: {
    flex: 1,
    backgroundColor: '#161B22',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    gap: 2,
  },
  versionPillNew: {
    borderColor: 'rgba(255,107,0,0.45)',
  },
  versionLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.6 },
  versionValue: { fontWeight: '800' },
  notes: {
    maxHeight: 220,
    backgroundColor: '#161B22',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: spacing.md,
    marginBottom: spacing.md,
  },
  notesInner: { padding: spacing.md },
  notesText: { lineHeight: 19 },
  notice: {
    flexDirection: 'row',
    gap: spacing.sm,
    backgroundColor: '#161B22',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(255,107,0,0.35)',
    padding: spacing.md,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  noticeText: { flex: 1, lineHeight: 18 },
  progressWrap: { gap: spacing.xs, marginBottom: spacing.sm },
  progressTrack: {
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: '#161B22',
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.accent,
    borderRadius: radius.pill,
  },
  progressLabel: { fontWeight: '600' },
  errorRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  errorText: { flex: 1, lineHeight: 18 },
  later: { alignItems: 'center', paddingTop: spacing.sm },
});
