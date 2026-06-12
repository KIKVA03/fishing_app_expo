import { Tabs } from 'expo-router';
import React from 'react';
import FishingTabBar from '../../components/FishingTabBar';

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <FishingTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: '#0f172a' },
      }}
    >
      <Tabs.Screen name="profile" options={{ title: 'პროფილი' }} />
      <Tabs.Screen name="index" options={{ title: 'რუკა' }} />
      <Tabs.Screen name="ranking" options={{ title: 'რანკინგი' }} />
    </Tabs>
  );
}
