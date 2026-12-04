import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { UpdatePopup } from './UpdatePopup';
import { UpdateInfo, checkForUpdate, setDismissedVersion } from '@/lib/update';

/**
 * App-wide update gate:
 *  - checks GitHub when the app mounts
 *  - re-checks every time the app returns to the foreground
 *  - remembers the version the user tapped "Later" on, so only that exact
 *    release is skipped (a newer release still prompts)
 */
export function UpdateGate() {
  const [update, setUpdate] = useState<UpdateInfo | null>(null);
  const checking = useRef(false);

  const runCheck = useCallback(async () => {
    if (checking.current) return;
    checking.current = true;
    try {
      const info = await checkForUpdate();
      if (info) setUpdate(info);
    } finally {
      checking.current = false;
    }
  }, []);

  useEffect(() => {
    void runCheck();
    const subscription = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'active') void runCheck();
    });
    return () => subscription.remove();
  }, [runCheck]);

  const dismiss = useCallback(() => {
    if (update) void setDismissedVersion(update.version);
    setUpdate(null);
  }, [update]);

  return <UpdatePopup update={update} onDismiss={dismiss} />;
}
