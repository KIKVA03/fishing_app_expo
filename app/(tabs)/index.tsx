import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import LakeSheet from '../../components/LakeSheet';
import lakesJson from '../../data/lakesData.json';
import type { Lake } from '../../types/fishing';

const LAKES = lakesJson as unknown as Lake[];

const TYPE_EMOJI: Record<Lake['type'], string> = {
  lake: '🏞️',
  reservoir: '💧',
  river: '🌊',
};

const GEORGIA_REGION = {
  latitude: 42.3,
  longitude: 43.4,
  latitudeDelta: 3.5,
  longitudeDelta: 3.5,
};

export default function MapScreen() {
  const insets = useSafeAreaInsets();
  const [selectedLake, setSelectedLake] = useState<Lake | null>(null);

  return (
    <View style={styles.container}>
      <MapView style={StyleSheet.absoluteFill} initialRegion={GEORGIA_REGION}>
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

      <View style={[styles.headerCard, { top: insets.top + 10 }]} pointerEvents="none">
        <Text style={styles.headerTitle}>🎣 ფიშმეპ საქართველო</Text>
        <Text style={styles.headerSubtitle}>
          {LAKES.length} სათევზაო ადგილი რუკაზე
        </Text>
      </View>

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
  headerCard: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.92)',
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 10,
    alignItems: 'center',
  },
  headerTitle: {
    color: '#f8fafc',
    fontSize: 15,
    fontWeight: '800',
  },
  headerSubtitle: {
    color: '#94a3b8',
    fontSize: 11,
    marginTop: 2,
  },
});
