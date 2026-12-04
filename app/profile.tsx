import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import {
  ArrowLeft,
  ArrowRight,
  LogOut,
  Pencil,
  RefreshCw,
  RotateCcw,
  Scale,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react-native';
import { useApp } from '@/lib/store';
import { colors, radius, spacing } from '@/lib/theme';
import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import { Segmented } from '@/components/Segmented';
import { ACTIVITY_LABELS } from '@/lib/nutrition';
import { HeightUnit, Unit } from '@/lib/types';
import {
  cmToFeetInches,
  kgToLb,
  lbToKg,
  round,
  titleCase,
  formatNumber,
} from '@/lib/utils';
import { haptic } from '@/lib/haptics';
import { currentVersion, checkForUpdateDetailed, UpdateInfo } from '@/lib/update';
import { UpdatePopup } from '@/components/UpdatePopup';

export default function ProfileScreen() {
  const { data, session, setUnit, setHeightUnit, signOut, resetDemo, updateWeight } = useApp();
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [update, setUpdate] = useState<UpdateInfo | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [weightInput, setWeightInput] = useState(
    data.profile
      ? String(round(data.unit === 'lb' ? kgToLb(data.profile.weightKg) : data.profile.weightKg, 1))
      : ''
  );

  const profile = data.profile;
  const plan = data.plan;

  const initials = (profile?.name ?? session?.name ?? 'A')
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  useEffect(() => {
    if (!data.profile) return;
    setWeightInput(
      String(
        round(
          data.unit === 'lb' ? kgToLb(data.profile.weightKg) : data.profile.weightKg,
          1
        )
      )
    );
  }, [data.unit, data.profile?.weightKg]);

  const handleSignOut = async () => {
    haptic('medium');
    await signOut();
    router.replace('/auth');
  };

  const handleReset = async () => {
    haptic('medium');
    await resetDemo();
    setConfirmReset(false);
  };

  const saveWeight = () => {
    const value = Number(weightInput.replace(',', '.'));
    haptic('light');
    if (!Number.isFinite(value) || value <= 0) return;
    updateWeight(data.unit === 'lb' ? lbToKg(value) : value);
  };

  const checkUpdates = async () => {
    if (checkingUpdate) return;
    haptic('light');
    setCheckingUpdate(true);
    try {
      const result = await checkForUpdateDetailed({ ignoreDismissed: true });
      if (result.update) {
        setUpdate(result.update);
      } else if (result.error) {
        Alert.alert('Update check failed', result.error);
      } else {
        Alert.alert(
          'You are on the latest version',
          `Gym Broski v${result.currentVersion} is up to date.`
        );
      }
    } finally {
      setCheckingUpdate(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={styles.back}
        >
          <ArrowLeft size={20} color={colors.text} />
        </Pressable>
        <AppText variant="h2">Profile</AppText>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.identity}>
          <View style={styles.avatar}>
            <AppText variant="h1" tone="accent" style={styles.avatarText}>
              {initials}
            </AppText>
          </View>
          <View style={styles.identityText}>
            <View style={styles.nameRow}>
              <AppText variant="h1">{profile?.name ?? session?.name}</AppText>
              {session?.isDemo ? (
                <View style={styles.demoPill}>
                  <Sparkles size={11} color={colors.accent} />
                  <AppText variant="caption" tone="accent" style={styles.demoPillText}>
                    Demo
                  </AppText>
                </View>
              ) : null}
            </View>
            <AppText variant="small" tone="muted">
              {session?.email}
            </AppText>
          </View>
        </View>

        {profile && plan ? (
          <>
            <View style={styles.statGrid}>
              <View style={styles.statTile}>
                <AppText variant="caption" tone="faint">
                  BMI
                </AppText>
                <AppText variant="h2" style={styles.statValue}>
                  {plan.bmi}
                </AppText>
                <AppText variant="caption" tone="accent">
                  {plan.bmiCategory}
                </AppText>
              </View>
              <View style={styles.statTile}>
                <AppText variant="caption" tone="faint">
                  Weight
                </AppText>
                <AppText variant="h2" style={styles.statValue}>
                  {round(data.unit === 'lb' ? kgToLb(profile.weightKg) : profile.weightKg, 1)}
                </AppText>
                <AppText variant="caption" tone="faint">
                  {data.unit}
                </AppText>
              </View>
              <View style={styles.statTile}>
                <AppText variant="caption" tone="faint">
                  Height
                </AppText>
                <AppText variant="h2" style={styles.statValue}>
                  {data.heightUnit === 'ft'
                    ? `${cmToFeetInches(profile.heightCm).feet} ft ${
                        cmToFeetInches(profile.heightCm).inches
                      } in`
                    : Math.round(profile.heightCm)}
                </AppText>
                <AppText variant="caption" tone="faint">
                  {data.heightUnit === 'ft' ? 'ft / in' : 'cm'}
                </AppText>
              </View>
              <View style={styles.statTile}>
                <AppText variant="caption" tone="faint">
                  Calories
                </AppText>
                <AppText variant="h2" style={styles.statValue}>
                  {formatNumber(plan.calorieTarget)}
                </AppText>
                <AppText variant="caption" tone="faint">
                  kcal / day
                </AppText>
              </View>
            </View>

            <Card style={styles.detailsCard}>
              <DetailRow label="Goal" value={titleCase(profile.goal)} />
              <DetailRow label="Age" value={`${profile.age}`} />
              <DetailRow label="Activity" value={ACTIVITY_LABELS[profile.activity].split(' — ')[0]} />
              <DetailRow label="Diet" value={titleCase(profile.diet === 'none' ? 'No preference' : profile.diet)} />
              <DetailRow
                label="Allergies"
                value={
                  profile.allergies.length === 0
                    ? 'None'
                    : profile.allergies.map(titleCase).join(', ')
                }
              />
              <DetailRow
                label="Injuries"
                value={
                  profile.injuries.length === 0
                    ? 'None'
                    : profile.injuries.map(titleCase).join(', ')
                }
                last
              />
            </Card>

            <Pressable
              onPress={() => router.push({ pathname: '/onboarding', params: { edit: '1' } })}
              accessibilityRole="button"
              accessibilityLabel="Edit my plan"
              style={styles.editRow}
            >
              <View style={styles.editIcon}>
                <Pencil size={17} color={colors.accent} />
              </View>
              <View style={styles.editText}>
                <AppText variant="body" style={styles.editTitle}>
                  Edit my plan
                </AppText>
                <AppText variant="caption" tone="faint">
                  Recalculate calories and macros, and set your units
                </AppText>
              </View>
              <ArrowRight size={17} color={colors.textFaint} />
            </Pressable>

            <Card style={styles.weightCard}>
              <View style={styles.weightHeader}>
                <View style={styles.weightIcon}>
                  <Scale size={17} color={colors.accent} />
                </View>
                <View style={styles.weightText}>
                  <AppText variant="body" style={styles.preferenceTitle}>
                    Update weight
                  </AppText>
                  <AppText variant="caption" tone="faint">
                    Recalculates BMI, calories, macros, and meals
                  </AppText>
                </View>
              </View>
              <View style={styles.weightRow}>
                <Input
                  label={`Current weight (${data.unit})`}
                  value={weightInput}
                  onChangeText={setWeightInput}
                  keyboardType="decimal-pad"
                  inputMode="decimal"
                  placeholder={data.unit === 'lb' ? '167' : '76'}
                  containerStyle={styles.weightInput}
                />
                <Button
                  label="Save"
                  size="md"
                  fullWidth={false}
                  onPress={saveWeight}
                  style={styles.weightSave}
                />
              </View>
            </Card>
          </>
        ) : null}

        <View style={styles.sectionLabel}>
          <AppText variant="label" tone="muted">
            Preferences
          </AppText>
        </View>
        <Card style={styles.preferenceCard}>
          <View style={styles.preferenceText}>
            <AppText variant="body" style={styles.preferenceTitle}>
              Weight unit
            </AppText>
            <AppText variant="caption" tone="faint">
              Used across the workout logger and history
            </AppText>
          </View>
          <View style={styles.unitWrap}>
            <Segmented<Unit>
              options={[
                { label: 'kg', value: 'kg' },
                { label: 'lb', value: 'lb' },
              ]}
              value={data.unit}
              onChange={(unit) => {
                haptic('light');
                setUnit(unit);
              }}
              style={styles.unitSegmented}
            />
          </View>
        </Card>

        <Card style={styles.preferenceCard}>
          <View style={styles.preferenceText}>
            <AppText variant="body" style={styles.preferenceTitle}>
              Height unit
            </AppText>
            <AppText variant="caption" tone="faint">
              Used for your height inputs and plan edits
            </AppText>
          </View>
          <View style={styles.unitWrap}>
            <Segmented<HeightUnit>
              options={[
                { label: 'cm', value: 'cm' },
                { label: 'ft / in', value: 'ft' },
              ]}
              value={data.heightUnit ?? 'cm'}
              onChange={(unit) => {
                haptic('light');
                setHeightUnit(unit);
              }}
              style={styles.unitSegmented}
            />
          </View>
        </Card>

        <View style={styles.sectionLabel}>
          <AppText variant="label" tone="muted">
            App
          </AppText>
        </View>

        <Pressable
          onPress={checkUpdates}
          disabled={checkingUpdate}
          accessibilityRole="button"
          accessibilityLabel="Check for updates"
          style={styles.editRow}
        >
          <View style={styles.editIcon}>
            <RefreshCw size={17} color={colors.accent} />
          </View>
          <View style={styles.editText}>
            <AppText variant="body" style={styles.editTitle}>
              Check for Updates
            </AppText>
            <AppText variant="caption" tone="faint">
              Installed version v{currentVersion()}
            </AppText>
          </View>
          {checkingUpdate ? (
            <ActivityIndicator size="small" color={colors.accent} />
          ) : (
            <ArrowRight size={17} color={colors.textFaint} />
          )}
        </Pressable>

        <View style={styles.sectionLabel}>
          <AppText variant="label" tone="muted">
            Data & account
          </AppText>
        </View>

        <Card style={styles.infoCard}>
          <View style={styles.infoIcon}>
            <ShieldCheck size={18} color={colors.success} />
          </View>
          <View style={styles.infoText}>
            <AppText variant="small" style={styles.infoTitle}>
              Local-first and private
            </AppText>
            <AppText variant="caption" tone="faint" style={styles.infoBody}>
              Your plan, meals, and workouts are stored on this device and stay
              available offline. Signing out keeps the data with the account.
            </AppText>
          </View>
        </Card>

        {session?.isDemo ? (
          <View style={styles.actionBlock}>
            {confirmReset ? (
              <View style={styles.confirmCard}>
                <AppText variant="small" tone="muted" style={styles.confirmText}>
                  Reset the demo plan, meals, and workout history back to the original
                  sample data?
                </AppText>
                <View style={styles.confirmActions}>
                  <Button
                    label="Cancel"
                    variant="ghost"
                    size="sm"
                    fullWidth={false}
                    onPress={() => setConfirmReset(false)}
                    style={styles.confirmButton}
                  />
                  <Button
                    label="Reset demo"
                    variant="danger"
                    size="sm"
                    fullWidth={false}
                    onPress={handleReset}
                    style={styles.confirmButton}
                  />
                </View>
              </View>
            ) : (
              <Button
                label="Reset demo data"
                variant="secondary"
                onPress={() => setConfirmReset(true)}
                icon={<RotateCcw size={16} color={colors.text} />}
              />
            )}
          </View>
        ) : null}

        {confirmSignOut ? (
          <View style={styles.confirmCard}>
            <AppText variant="small" tone="muted" style={styles.confirmText}>
              Sign out of {session?.email}? You can sign back in with your email and
              password.
            </AppText>
            <View style={styles.confirmActions}>
              <Button
                label="Cancel"
                variant="ghost"
                size="sm"
                fullWidth={false}
                onPress={() => setConfirmSignOut(false)}
                style={styles.confirmButton}
              />
              <Button
                label="Sign out"
                variant="danger"
                size="sm"
                fullWidth={false}
                onPress={handleSignOut}
                style={styles.confirmButton}
              />
            </View>
          </View>
        ) : (
          <Button
            label="Sign out"
            variant="danger"
            onPress={() => setConfirmSignOut(true)}
            icon={<LogOut size={16} color={colors.danger} />}
          />
        )}

        <View style={styles.footer}>
          <View style={styles.footerBrand}>
            <User size={12} color={colors.textFaint} />
            <AppText variant="caption" tone="faint">
              GYM BROSKI · v{currentVersion()}
            </AppText>
          </View>
        </View>
      </ScrollView>
      <UpdatePopup update={update} onDismiss={() => setUpdate(null)} />
    </SafeAreaView>
  );
}

function DetailRow({
  label,
  value,
  last = false,
}: {
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <View style={[styles.detailRow, !last && styles.detailBorder]}>
      <AppText variant="small" tone="muted">
        {label}
      </AppText>
      <AppText variant="small" style={styles.detailValue} numberOfLines={2}>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: 20,
    paddingVertical: spacing.md,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  back: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSpacer: { width: 40 },
  scroll: {
    paddingHorizontal: 20,
    paddingBottom: spacing.xxxl,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    gap: spacing.md,
  },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingVertical: spacing.md,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { letterSpacing: 0.5 },
  identityText: { flex: 1, gap: 3 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  demoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.accentSoft,
    borderRadius: radius.pill,
    paddingVertical: 3,
    paddingHorizontal: 8,
  },
  demoPillText: { fontWeight: '700', fontSize: 10 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  statTile: {
    flexGrow: 1,
    flexBasis: '45%',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: 2,
  },
  statValue: { fontVariant: ['tabular-nums'], fontSize: 21 },
  detailsCard: { gap: 0, paddingVertical: spacing.xs },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.lg,
    paddingVertical: spacing.md,
  },
  detailBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
  detailValue: { flexShrink: 1, textAlign: 'right', fontWeight: '600' },
  editRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.lg,
  },
  editIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editText: { flex: 1, gap: 2 },
  editTitle: { fontWeight: '700' },
  weightCard: { gap: spacing.md },
  weightHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  weightIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weightText: { flex: 1, gap: 2 },
  weightRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  weightInput: { flex: 1 },
  weightSave: { minWidth: 96, marginBottom: 2 },
  sectionLabel: { marginTop: spacing.lg, marginLeft: 2 },
  preferenceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  preferenceText: { flex: 1, gap: 2 },
  preferenceTitle: { fontWeight: '700' },
  unitWrap: { width: 118 },
  unitSegmented: {},
  infoCard: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  infoIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoText: { flex: 1, gap: 2 },
  infoTitle: { fontWeight: '700' },
  infoBody: { lineHeight: 17 },
  actionBlock: { marginTop: spacing.xs },
  confirmCard: {
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: 'rgba(255,97,97,0.25)',
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.md,
  },
  confirmText: { lineHeight: 19 },
  confirmActions: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'flex-end' },
  confirmButton: { flexGrow: 0 },
  footer: { alignItems: 'center', paddingVertical: spacing.xxl },
  footerBrand: { flexDirection: 'row', alignItems: 'center', gap: 5 },
});
