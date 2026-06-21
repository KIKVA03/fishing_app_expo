import { LinearGradient } from 'expo-linear-gradient';
import * as Location from 'expo-location';
import React, { useEffect, useRef, useState } from 'react';
import {
  Dimensions,
  Image,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import FishingGuidePanel from '../../components/FishingGuidePanel';
import { TAB_BAR_HEIGHT } from '../../components/FishingTabBar';
import LakeSheet from '../../components/LakeSheet';
import lakesJson from '../../data/lakesData.json';
import { apiGetLakes } from '../../lib/api';
import { TYPE_EMOJI, regionLabel } from '../../lib/labels';
import type { Lake } from '../../types/fishing';

const MARKER_ICON = require('../../assets/fishing-area.png');
const MAGNIFIER_ICON = require('../../assets/magnifier.png');

interface Coords {
  latitude: number;
  longitude: number;
}

// Bundled lakes act as an instant/offline fallback; the live list is fetched
// from the backend on mount and replaces this once it arrives.
const FALLBACK_LAKES = lakesJson as unknown as Lake[];

const SHOW_GUIDE_LABEL = Dimensions.get('window').width >= 360;

const GEORGIA_REGION = {
  latitude: 42.3,
  longitude: 43.4,
  latitudeDelta: 3.5,
  longitudeDelta: 3.5,
};

type MapLayer = 'standard' | 'satellite' | 'hybrid';

const MAP_LAYERS: { type: MapLayer; emoji: string; label: string }[] = [
  { type: 'standard', emoji: '🗺️', label: 'სტანდარტული' },
  { type: 'satellite', emoji: '🛰️', label: 'სატელიტი' },
  { type: 'hybrid', emoji: '🌍', label: 'ჰიბრიდი' },
];

// User's current location: a teal dot with a soft ring. A short tracking window
// avoids Android (Google Maps) snapshotting it blank before layout.
function UserLocationMarker({ coordinate }: { coordinate: Coords }) {
  const [tracksChanges, setTracksChanges] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setTracksChanges(false), 1500);
    return () => clearTimeout(timer);
  }, [coordinate.latitude, coordinate.longitude]);
  return (
    <Marker
      coordinate={coordinate}
      anchor={{ x: 0.5, y: 0.5 }}
      tracksViewChanges={tracksChanges}
      accessibilityLabel="თქვენი მდებარეობა"
    >
      <View style={styles.userRing}>
        <View style={styles.userDot} />
      </View>
    </Marker>
  );
}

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
  const [lakes, setLakes] = useState<Lake[]>(FALLBACK_LAKES);
  const [selectedLake, setSelectedLake] = useState<Lake | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [userLocation, setUserLocation] = useState<Coords | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [mapType, setMapType] = useState<MapLayer>('standard');
  const [layersOpen, setLayersOpen] = useState(false);

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const suggestions =
    trimmedQuery.length > 0
      ? lakes
          .filter(
            (lake) =>
              lake.name_ka.toLowerCase().includes(trimmedQuery) ||
              lake.name_en.toLowerCase().includes(trimmedQuery)
          )
          .slice(0, 6)
      : [];
  const showSuggestions = searchFocused && trimmedQuery.length > 0;

  useEffect(
    () => () => {
      if (flyTimer.current) clearTimeout(flyTimer.current);
    },
    []
  );

  // Load the live lake list from the backend (falls back to bundled data on error).
  useEffect(() => {
    let cancelled = false;
    apiGetLakes()
      .then((fetched) => {
        if (!cancelled && fetched.length > 0) setLakes(fetched);
      })
      .catch(() => {
        // Keep the bundled fallback lakes.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Resolve the device location once for the "you are here" pin (no pin if denied).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') return;
        const position = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        if (!cancelled) {
          setUserLocation({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          });
        }
      } catch {
        // Location unavailable — simply no pin.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const recenterOnUser = () => {
    if (!userLocation) return;
    mapRef.current?.animateToRegion(
      { ...userLocation, latitudeDelta: 0.5, longitudeDelta: 0.5 },
      800
    );
  };

  // Zoom to a lake, then open its sheet once the camera has settled.
  const flyToLake = (lake: Lake) => {
    mapRef.current?.animateToRegion(
      { ...lake.coordinates, latitudeDelta: 0.35, longitudeDelta: 0.35 },
      900
    );
    if (flyTimer.current) clearTimeout(flyTimer.current);
    flyTimer.current = setTimeout(() => setSelectedLake(lake), 500);
  };

  const handleGuideSelect = (lake: Lake) => {
    setGuideOpen(false);
    flyToLake(lake);
  };

  const handleSearchSelect = (lake: Lake) => {
    Keyboard.dismiss();
    setSearchFocused(false);
    setSearchQuery('');
    flyToLake(lake);
  };

  const dismissSearch = () => {
    Keyboard.dismiss();
    setSearchFocused(false);
    setLayersOpen(false);
  };

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={GEORGIA_REGION}
        mapType={mapType}
        onPress={dismissSearch}
        mapPadding={{
          top: 0,
          right: 0,
          bottom: TAB_BAR_HEIGHT + insets.bottom,
          left: 0,
        }}
      >
        {lakes.map((lake) => (
          <LakeMarker
            key={lake.id}
            lake={lake}
            onPress={() => setSelectedLake(lake)}
          />
        ))}
        {userLocation ? <UserLocationMarker coordinate={userLocation} /> : null}
      </MapView>

      {userLocation ? (
        <Pressable
          style={[styles.recenterButton, { bottom: insets.bottom + TAB_BAR_HEIGHT + 16 }]}
          onPress={recenterOnUser}
          accessibilityLabel="ჩემს მდებარეობაზე გადასვლა"
        >
          <Text style={styles.recenterIcon}>📍</Text>
        </Pressable>
      ) : null}

      <View
        style={[
          styles.layersWrap,
          {
            bottom:
              insets.bottom + TAB_BAR_HEIGHT + 16 + (userLocation ? 60 : 0),
          },
        ]}
      >
        {layersOpen ? (
          <View style={styles.layersMenu}>
            {MAP_LAYERS.map((layer) => (
              <Pressable
                key={layer.type}
                style={[
                  styles.layerRow,
                  mapType === layer.type && styles.layerRowActive,
                ]}
                onPress={() => {
                  setMapType(layer.type);
                  setLayersOpen(false);
                }}
              >
                <Text style={styles.layerEmoji}>{layer.emoji}</Text>
                <Text
                  style={[
                    styles.layerLabel,
                    mapType === layer.type && styles.layerLabelActive,
                  ]}
                >
                  {layer.label}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        <Pressable
          style={styles.layersButton}
          onPress={() => setLayersOpen((open) => !open)}
          accessibilityLabel="რუკის ფენის შეცვლა"
        >
          <Text style={styles.layersIcon}>🗺️</Text>
        </Pressable>
      </View>

      <Pressable
        style={[styles.guideButton, { top: insets.top + 68 }]}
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

      <View style={[styles.searchContainer, { top: insets.top + 10 }]}>
        <View style={styles.searchBar}>
          <LinearGradient
            colors={['#022c22', '#064e3b', '#0f766e', '#115e59']}
            locations={[0, 0.35, 0.7, 1]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <Image
            source={MAGNIFIER_ICON}
            style={styles.searchIcon}
            resizeMode="contain"
          />
          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            onFocus={() => setSearchFocused(true)}
            placeholder="მოძებნე ტბა ან წყალსაცავი..."
            placeholderTextColor="rgba(255, 255, 255, 0.7)"
            selectionColor="#5eead4"
            returnKeyType="search"
          />
          {searchQuery.length > 0 ? (
            <Pressable
              style={styles.searchClear}
              onPress={() => setSearchQuery('')}
              hitSlop={8}
              accessibilityLabel="გასუფთავება"
            >
              <Text style={styles.searchClearText}>✕</Text>
            </Pressable>
          ) : null}
        </View>

        {showSuggestions ? (
          <View style={styles.suggestions}>
            {suggestions.length > 0 ? (
              suggestions.map((lake) => (
                <Pressable
                  key={lake.id}
                  style={styles.suggestionRow}
                  onPress={() => handleSearchSelect(lake)}
                >
                  <Text style={styles.suggestionEmoji}>{TYPE_EMOJI[lake.type]}</Text>
                  <View style={styles.suggestionInfo}>
                    <Text style={styles.suggestionName} numberOfLines={1}>
                      {lake.name_ka}
                    </Text>
                    <Text style={styles.suggestionRegion} numberOfLines={1}>
                      {regionLabel(lake.region)} · {lake.name_en}
                    </Text>
                  </View>
                </Pressable>
              ))
            ) : (
              <View style={styles.suggestionEmpty}>
                <Text style={styles.suggestionEmptyText}>ვერაფერი მოიძებნა 🎣</Text>
              </View>
            )}
          </View>
        ) : null}
      </View>

      {guideOpen ? (
        <FishingGuidePanel
          lakes={lakes}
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
  searchContainer: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 20,
    elevation: 20,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.35)',
    paddingHorizontal: 14,
    shadowColor: '#14b8a6',
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 6,
  },
  searchIcon: {
    width: 18,
    height: 18,
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    color: '#f8fafc',
    fontSize: 15,
    paddingVertical: 0,
  },
  searchClear: {
    width: 24,
    height: 24,
    borderRadius: 999,
    backgroundColor: '#1e293b',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  searchClearText: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '700',
  },
  suggestions: {
    marginTop: 6,
    backgroundColor: '#0f172a',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.25)',
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.12)',
  },
  suggestionEmoji: {
    fontSize: 20,
    marginRight: 12,
  },
  suggestionInfo: {
    flex: 1,
  },
  suggestionName: {
    color: '#f8fafc',
    fontSize: 14,
    fontWeight: '700',
  },
  suggestionRegion: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 2,
  },
  suggestionEmpty: {
    paddingHorizontal: 14,
    paddingVertical: 16,
    alignItems: 'center',
  },
  suggestionEmptyText: {
    color: '#94a3b8',
    fontSize: 13,
  },
  markerImage: {
    width: 40,
    height: 40,
  },
  userRing: {
    width: 26,
    height: 26,
    borderRadius: 999,
    backgroundColor: 'rgba(20, 184, 166, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  userDot: {
    width: 14,
    height: 14,
    borderRadius: 999,
    backgroundColor: '#14b8a6',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  recenterButton: {
    position: 'absolute',
    right: 16,
    width: 48,
    height: 48,
    borderRadius: 999,
    backgroundColor: '#0f172a',
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#14b8a6',
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 5,
  },
  recenterIcon: {
    fontSize: 20,
  },
  layersWrap: {
    position: 'absolute',
    right: 16,
    alignItems: 'flex-end',
    zIndex: 15,
  },
  layersButton: {
    width: 48,
    height: 48,
    borderRadius: 999,
    backgroundColor: '#0f172a',
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#14b8a6',
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 5,
  },
  layersIcon: {
    fontSize: 20,
  },
  layersMenu: {
    marginBottom: 10,
    backgroundColor: '#0f172a',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.25)',
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  layerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    minWidth: 160,
  },
  layerRowActive: {
    backgroundColor: 'rgba(16, 185, 129, 0.18)',
  },
  layerEmoji: {
    fontSize: 16,
  },
  layerLabel: {
    color: '#cbd5e1',
    fontSize: 13,
    fontWeight: '700',
  },
  layerLabelActive: {
    color: '#5eead4',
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
