import { Tabs } from 'expo-router';
import React from 'react';
import FishingTabBar from '../../components/FishingTabBar';

// Tab bar order is set by the <Tabs.Screen> order below (profile · map · ranking),
// but the map is the screen users land on first.
export const unstable_settings = {
  initialRouteName: 'index',
};

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <FishingTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: '#0f172a' },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'რუკა' }} />
      <Tabs.Screen name="profile" options={{ title: 'პროფილი' }} />
      <Tabs.Screen name="ranking" options={{ title: 'რანკინგი' }} />
    </Tabs>
  );
}
