import React, { useEffect, useRef, useState } from 'react';
import { Dimensions, Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import FishingGuidePanel from '../../components/FishingGuidePanel';
import { TAB_BAR_HEIGHT } from '../../components/FishingTabBar';
import LakeSheet from '../../components/LakeSheet';
import lakesJson from '../../data/lakesData.json';
import { TYPE_EMOJI } from '../../lib/labels';
import type { Lake } from '../../types/fishing';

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
            anchor={{ x: 0.5, y: 0.5 }}
            tracksViewChanges={false}
            onPress={() => setSelectedLake(lake)}
          >
            <View style={styles.markerBubble}>
              <Text style={styles.markerEmoji}>{TYPE_EMOJI[lake.type]}</Text>
            </View>
          </Marker>
        ))}
      </MapView>

      <Pressable
        style={[styles.guideButton, { top: insets.top + 10 }]}
        onPress={() => setGuideOpen(true)}
        accessibilityLabel="სად ვითევზაო?"
      >
        <Text style={styles.guideIcon}>🔍</Text>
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
  markerBubble: {
    backgroundColor: '#ffffff',
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#0ea5e9',
    padding: 5,
  },
  markerEmoji: {
    fontSize: 16,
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
    fontSize: 17,
  },
  guideLabel: {
    color: '#1e293b',
    fontSize: 13,
    fontWeight: '800',
    marginLeft: 7,
  },
});
