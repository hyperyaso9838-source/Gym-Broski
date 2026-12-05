import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ArrowRight, Download, Sparkles, X } from 'lucide-react-native';
import { colors, radius, spacing } from '@/lib/theme';
import { AppText } from './AppText';
import { Button } from './Button';
import { UpdateInfo, currentVersion } from '@/lib/update';
import { downloadAndInstall, DownloadProgress } from '@/lib/apkInstaller';

interface Props {
  update: UpdateInfo | null;
  onDismiss: () => void;
}

export function UpdatePopup({ update, onDismiss }: Props) {
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState<DownloadProgress | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!update) return null;

  const percent = progress?.percent ?? null;
  const progressLabel =
    percent === null
      ? 'Downloading update...'
      : `Downloading update... ${percent}%`;

  const handleUpdate = async () => {
    if (downloading) return;
    setError(null);
    setDownloading(true);
    setProgress({ percent: 0, bytesWritten: 0, bytesTotal: 0 });

    const result = await downloadAndInstall(
      update.apkUrl || update.pageUrl,
      update.pageUrl || update.apkUrl,
      setProgress
    );

    setDownloading(false);

    if (result.ok) {
      // The installer took over; close the modal.
      onDismiss();
      return;
    }
    // Fallback already opened the browser — let the user know and keep the
    // modal so they can retry or close it manually.
    setError(
      result.usedFallback
        ? 'Direct install failed, so the release page was opened in your browser.'
        : result.error ?? 'Update failed. Try again.'
    );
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
            A new version is here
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

          <ScrollView style={styles.notes} contentContainerStyle={styles.notesInner}>
            <AppText variant="small" tone="muted" style={styles.notesText}>
              {update.notes || 'Bug fixes, performance improvements, and new features.'}
            </AppText>
          </ScrollView>

          {downloading ? (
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
            <AppText variant="small" tone="muted" style={styles.errorText}>
              {error}
            </AppText>
          ) : null}

          <Button
            label={downloading ? 'Downloading...' : 'Update Now'}
            onPress={handleUpdate}
            size="lg"
            loading={downloading}
            disabled={downloading}
            icon={<Download size={17} color={colors.onAccent} />}
          />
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
  errorText: { marginBottom: spacing.sm, lineHeight: 18 },
  later: { alignItems: 'center', paddingTop: spacing.sm },
});
