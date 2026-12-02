import React, { useEffect, useState } from 'react';
import { Tabs } from 'expo-router';
import { TabBar } from '@/components/TabBar';
import { UpdatePopup } from '@/components/UpdatePopup';
import { colors } from '@/lib/theme';
import { UpdateInfo, checkForUpdate } from '@/lib/update';

export default function TabLayout() {
  const [update, setUpdate] = useState<UpdateInfo | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const info = await checkForUpdate();
      if (mounted && info) setUpdate(info);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <>
      <Tabs
        tabBar={(props) => <TabBar {...props} />}
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: colors.bg },
        }}
      >
        <Tabs.Screen name="index" options={{ title: 'My Plan' }} />
        <Tabs.Screen name="nutrition" options={{ title: 'Nutrition' }} />
        <Tabs.Screen name="workouts" options={{ title: 'Workouts' }} />
      </Tabs>
      <UpdatePopup update={update} onDismiss={() => setUpdate(null)} />
    </>
  );
}
