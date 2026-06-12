import React, { useEffect, useRef, useState } from 'react';
import { Dimensions, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import FishingGuidePanel from '../../components/FishingGuidePanel';
import { TAB_BAR_HEIGHT } from '../../components/FishingTabBar';
import LakeSheet from '../../components/LakeSheet';
import lakesJson from '../../data/lakesData.json';
import type { Lake } from '../../types/fishing';

const MARKER_ICON = require('../../assets/fishing-area.png');
const MAGNIFIER_ICON = require('../../assets/magnifier.png');

const LAKES = lakesJson as unknown as Lake[];

const SHOW_GUIDE_LABEL = Dimensions.get('window').width >= 360;

const GEORGIA_REGION = {
  latitude: 42.3,
  longitude: 43.4,
  latitudeDelta: 3.5,
  longitudeDelta: 3.5,
};

export default function MapScreen() {
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView>(null);
  const flyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [selectedLake, setSelectedLake] = useState<Lake | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(
    () => () => {
      if (flyTimer.current) clearTimeout(flyTimer.current);
    },
    []
  );

  const handleGuideSelect = (lake: Lake) => {
    setGuideOpen(false);
    mapRef.current?.animateToRegion(
      { ...lake.coordinates, latitudeDelta: 0.35, longitudeDelta: 0.35 },
      900
    );
    if (flyTimer.current) clearTimeout(flyTimer.current);
    flyTimer.current = setTimeout(() => setSelectedLake(lake), 500);
  };

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={GEORGIA_REGION}
        mapPadding={{
          top: 0,
          right: 0,
          bottom: TAB_BAR_HEIGHT + insets.bottom,
          left: 0,
        }}
      >
        {LAKES.map((lake) => (
          <Marker
            key={lake.id}
            coordinate={lake.coordinates}
            anchor={{ x: 0.5, y: 1 }}
            tracksViewChanges={false}
            onPress={() => setSelectedLake(lake)}
          >
            <Image source={MARKER_ICON} style={styles.markerImage} resizeMode="contain" />
          </Marker>
        ))}
      </MapView>

      <Pressable
        style={[styles.guideButton, { top: insets.top + 10 }]}
        onPress={() => setGuideOpen(true)}
        accessibilityLabel="სად ვითევზაო?"
      >
        <Image source={MAGNIFIER_ICON} style={styles.guideIcon} resizeMode="contain" />
        {SHOW_GUIDE_LABEL ? (
          <Text style={styles.guideLabel}>სად ვითევზაო?</Text>
        ) : null}
      </Pressable>

      {guideOpen ? (
        <FishingGuidePanel
          lakes={LAKES}
          onClose={() => setGuideOpen(false)}
          onSelectLake={handleGuideSelect}
        />
      ) : null}

      {selectedLake ? (
        <LakeSheet
          key={selectedLake.id}
          lake={selectedLake}
          onClose={() => setSelectedLake(null)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  markerImage: {
    width: 40,
    height: 40,
  },
  guideButton: {
    position: 'absolute',
    right: 16,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    paddingHorizontal: 13,
    paddingVertical: 9,
    shadowColor: '#0f172a',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 5,
  },
  guideIcon: {
    width: 19,
    height: 19,
  },
  guideLabel: {
    color: '#1e293b',
    fontSize: 13,
    fontWeight: '800',
    marginLeft: 7,
  },
});
