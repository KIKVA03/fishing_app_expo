import { LinearGradient } from 'expo-linear-gradient';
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

function LakeMarker({ lake, onPress }: { lake: Lake; onPress: () => void }) {
  // Android (Google Maps) snapshots the marker view immediately. If we freeze it
  // before the PNG decodes, the pin renders blank — so keep tracking changes
  // until the image loads, then stop for performance.
  const [tracksChanges, setTracksChanges] = useState(true);
  return (
    <Marker
      coordinate={lake.coordinates}
      anchor={{ x: 0.5, y: 1 }}
      tracksViewChanges={tracksChanges}
      onPress={onPress}
    >
      <Image
        source={MARKER_ICON}
        style={styles.markerImage}
        resizeMode="contain"
        onLoad={() => setTracksChanges(false)}
      />
    </Marker>
  );
}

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
          <LakeMarker
            key={lake.id}
            lake={lake}
            onPress={() => setSelectedLake(lake)}
          />
        ))}
      </MapView>

      <Pressable
        style={[styles.guideButton, { top: insets.top + 10 }]}
        onPress={() => setGuideOpen(true)}
        accessibilityLabel="სად ვითევზაო?"
      >
        <LinearGradient
          colors={['#022c22', '#064e3b', '#0f766e', '#115e59']}
          locations={[0, 0.35, 0.7, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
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
    backgroundColor: '#064e3b',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.35)',
    overflow: 'hidden',
    paddingHorizontal: 13,
    paddingVertical: 9,
    shadowColor: '#14b8a6',
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 5,
  },
  guideIcon: {
    width: 19,
    height: 19,
  },
  guideLabel: {
    color: '#f8fafc',
    fontSize: 13,
    fontWeight: '800',
    marginLeft: 7,
  },
});
