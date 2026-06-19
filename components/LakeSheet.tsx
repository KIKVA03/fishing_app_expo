import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Image,
  ImageSourcePropType,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { useGeofencing } from '../hooks/useGeofencing';
import { useImagePicker } from '../hooks/useImagePicker';
import { useSwipeDownToClose } from '../hooks/useSwipeDownToClose';
import { addLakePhoto, formatTimeAgo, loadLakePhotos } from '../lib/catchStorage';
import { ApiError } from '../lib/api';
import { getFishImage } from '../lib/fishImages';
import { TYPE_EMOJI, regionLabel, typeLabel } from '../lib/labels';
import { getHourlyForecast, getThreeDayForecast } from '../lib/weather';
import type { CatchPhoto, DayForecast, HourForecast, Lake } from '../types/fishing';
import { TAB_BAR_HEIGHT } from './FishingTabBar';
import HourlyModal from './HourlyModal';
import Lightbox from './Lightbox';
import PhotoGridSkeleton from './PhotoGridSkeleton';

const { height: SCREEN_HEIGHT, width: SCREEN_WIDTH } = Dimensions.get('window');
const SHEET_HEIGHT = Math.round(SCREEN_HEIGHT * 0.7);
const GALLERY_CELL = Math.floor((SCREEN_WIDTH - 32 - 16) / 3);
const GEOFENCE_RADIUS_KM = 1;
// TESTING: set back to `true` to require being near the lake to add a photo.
const GEOFENCE_ENABLED = false;

const CARD_GRADIENT = ['#022c22', '#064e3b', '#0f766e', '#115e59'] as const;
const GRADIENT_LOCATIONS = [0, 0.35, 0.7, 1] as const;
const GRADIENT_START = { x: 0, y: 0 };
const GRADIENT_END = { x: 1, y: 1 };

interface LightboxContent {
  source: ImageSourcePropType;
  title?: string;
  subtitle?: string;
}

type SheetTab = 'fish' | 'photos' | 'weather';

interface LakeSheetProps {
  lake: Lake;
  onClose: () => void;
}

function BouncingFish({ label }: { label?: string }) {
  const bounce = useSharedValue(0);

  useEffect(() => {
    bounce.value = withRepeat(
      withSequence(
        withTiming(-12, { duration: 340, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: 340, easing: Easing.in(Easing.quad) })
      ),
      -1
    );
  }, [bounce]);

  const bounceStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: bounce.value }],
  }));

  return (
    <View style={styles.loaderBox}>
      <Animated.Text style={[styles.loaderFish, bounceStyle]}>🐟</Animated.Text>
      {label ? <Text style={styles.loaderLabel}>{label}</Text> : null}
    </View>
  );
}

export default function LakeSheet({ lake, onClose }: LakeSheetProps) {
  const insets = useSafeAreaInsets();
  const { user, openAuthModal, refreshUser } = useAuth();
  const { checking, verifyProximity } = useGeofencing(GEOFENCE_RADIUS_KM);
  const { picking, pickAndCompressImage } = useImagePicker();

  const [activeTab, setActiveTab] = useState<SheetTab>('fish');
  const [photos, setPhotos] = useState<CatchPhoto[]>([]);
  const [photosLoading, setPhotosLoading] = useState(true);
  const [forecast, setForecast] = useState<DayForecast[] | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const successTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [lightbox, setLightbox] = useState<LightboxContent | null>(null);
  const [hourlyDay, setHourlyDay] = useState<DayForecast | null>(null);
  const [hourlyData, setHourlyData] = useState<HourForecast[] | null>(null);
  const [hourlyLoading, setHourlyLoading] = useState(false);
  const [hourlyError, setHourlyError] = useState<string | null>(null);

  const translateY = useSharedValue(SHEET_HEIGHT);
  const backdropOpacity = useSharedValue(0);

  useEffect(() => {
    translateY.value = withTiming(0, {
      duration: 320,
      easing: Easing.out(Easing.cubic),
    });
    backdropOpacity.value = withTiming(1, { duration: 260 });

    let active = true;
    setPhotosLoading(true);
    loadLakePhotos(lake.id)
      .then((stored) => {
        if (active) setPhotos(stored);
      })
      .finally(() => {
        if (active) setPhotosLoading(false);
      });
    return () => {
      active = false;
    };
  }, [lake.id, translateY, backdropOpacity]);

  const close = () => {
    backdropOpacity.value = withTiming(0, { duration: 220 });
    translateY.value = withTiming(
      SHEET_HEIGHT,
      { duration: 260, easing: Easing.in(Easing.cubic) },
      (finished) => {
        if (finished) {
          runOnJS(onClose)();
        }
      }
    );
  };

  const dragHandlers = useSwipeDownToClose(translateY, close);

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const loadWeather = useCallback(async () => {
    setWeatherLoading(true);
    setWeatherError(null);
    try {
      const days = await getThreeDayForecast(
        lake.coordinates.latitude,
        lake.coordinates.longitude
      );
      setForecast(days);
    } catch (fetchError) {
      setWeatherError(
        fetchError instanceof Error
          ? fetchError.message
          : 'ამინდის ჩატვირთვა ვერ მოხერხდა'
      );
    } finally {
      setWeatherLoading(false);
    }
  }, [lake.coordinates.latitude, lake.coordinates.longitude]);

  const loadHourly = useCallback(
    async (day: DayForecast) => {
      setHourlyLoading(true);
      setHourlyError(null);
      setHourlyData(null);
      try {
        const hours = await getHourlyForecast(
          lake.coordinates.latitude,
          lake.coordinates.longitude,
          day.dateISO
        );
        setHourlyData(hours);
      } catch (fetchError) {
        setHourlyError(
          fetchError instanceof Error
            ? fetchError.message
            : 'ამინდის ჩატვირთვა ვერ მოხერხდა'
        );
      } finally {
        setHourlyLoading(false);
      }
    },
    [lake.coordinates.latitude, lake.coordinates.longitude]
  );

  const openHourly = (day: DayForecast) => {
    setHourlyDay(day);
    void loadHourly(day);
  };

  const switchTab = (tab: SheetTab) => {
    setActiveTab(tab);
    if (tab === 'weather' && !forecast && !weatherLoading) {
      void loadWeather();
    }
  };

  const showSuccess = useCallback((message: string) => {
    if (successTimer.current) clearTimeout(successTimer.current);
    setSuccess(message);
    successTimer.current = setTimeout(() => setSuccess(null), 4000);
  }, []);

  // Clear any pending success-message timer on unmount.
  useEffect(
    () => () => {
      if (successTimer.current) clearTimeout(successTimer.current);
    },
    []
  );

  const handleAddPhoto = async () => {
    if (!user) {
      openAuthModal();
      return;
    }
    setWarning(null);
    setSuccess(null);

    // TESTING: location/distance check is disabled (see GEOFENCE_ENABLED above).
    if (GEOFENCE_ENABLED) {
      const geofence = await verifyProximity(lake.coordinates);
      if (!geofence.allowed) {
        if (geofence.error) {
          setWarning(geofence.error);
        } else if (geofence.distanceKm !== null) {
          setWarning(
            `თქვენ ${lake.name_ka}-დან ${geofence.distanceKm.toFixed(1)} კმ-ით ხართ დაშორებული. ` +
              `ფოტოს დამატება შესაძლებელია მხოლოდ ადგილზე, ${GEOFENCE_RADIUS_KM} კმ რადიუსში. 📍`
          );
        } else {
          setWarning('მდებარეობის შემოწმება ვერ მოხერხდა.');
        }
        return;
      }
    }

    const picked = await pickAndCompressImage();
    if (picked.error) {
      setWarning(picked.error);
      return;
    }
    if (!picked.uri) return;

    setUploading(true);
    try {
      const created = await addLakePhoto(lake.id, picked.uri);
      setPhotos((prev) => [created, ...prev]);
      // Catch counts are managed server-side; pull the new total back.
      await refreshUser();
      showSuccess('ფოტო წარმატებით აიტვირთა! 🎣');
    } catch (uploadError) {
      setWarning(
        uploadError instanceof ApiError
          ? uploadError.message
          : 'ფოტოს ატვირთვა ვერ მოხერხდა. სცადეთ ხელახლა.'
      );
    } finally {
      setUploading(false);
    }
  };

  const addPhotoBusy = checking || picking || uploading;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Animated.View style={[styles.backdrop, backdropStyle]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} />
      </Animated.View>

      <Animated.View
        style={[styles.sheet, { bottom: TAB_BAR_HEIGHT + insets.bottom }, sheetStyle]}
      >
        <View {...dragHandlers}>
        <LinearGradient
          colors={CARD_GRADIENT}
          locations={GRADIENT_LOCATIONS}
          start={GRADIENT_START}
          end={GRADIENT_END}
          style={styles.header}
        >
          <View style={styles.handle} />
          <Pressable
            style={styles.closeButton}
            onPress={close}
            hitSlop={8}
            accessibilityLabel="დახურვა"
          >
            <Text style={styles.closeText}>✕</Text>
          </Pressable>
          <Text style={styles.lakeTitle}>
            {TYPE_EMOJI[lake.type]} {lake.name_ka}
          </Text>
          <Text style={styles.lakeSubtitle}>
            {regionLabel(lake.region)} · {lake.name_en}
          </Text>
          <View style={styles.chipsRow}>
            <View style={styles.chip}>
              <Text style={styles.chipText}>📍 {typeLabel(lake.type)}</Text>
            </View>
            {lake.area_km2 !== undefined ? (
              <View style={styles.chip}>
                <Text style={styles.chipText}>📏 {lake.area_km2} კმ²</Text>
              </View>
            ) : null}
            {lake.max_depth_meters !== undefined ? (
              <View style={styles.chip}>
                <Text style={styles.chipText}>🌊 მაქს. {lake.max_depth_meters} მ</Text>
              </View>
            ) : null}
          </View>
        </LinearGradient>
        </View>

        <View style={styles.tabsRow}>
          <Pressable
            style={[styles.tab, activeTab === 'fish' && styles.tabActive]}
            onPress={() => switchTab('fish')}
          >
            <Text
              style={[styles.tabText, activeTab === 'fish' && styles.tabTextActive]}
              numberOfLines={1}
            >
              🐟 თევზები
            </Text>
          </Pressable>
          <Pressable
            style={[styles.tab, activeTab === 'photos' && styles.tabActive]}
            onPress={() => switchTab('photos')}
          >
            <Text
              style={[styles.tabText, activeTab === 'photos' && styles.tabTextActive]}
              numberOfLines={1}
            >
              📸 ფოტოები ({photos.length})
            </Text>
          </Pressable>
          <Pressable
            style={[styles.tab, activeTab === 'weather' && styles.tabActive]}
            onPress={() => switchTab('weather')}
          >
            <Text
              style={[styles.tabText, activeTab === 'weather' && styles.tabTextActive]}
              numberOfLines={1}
            >
              🌤️ ამინდი
            </Text>
          </Pressable>
        </View>

        <ScrollView
          style={styles.content}
          contentContainerStyle={styles.contentContainer}
          showsVerticalScrollIndicator={false}
        >
          {activeTab === 'fish' ? (
            <>
              {lake.description ? (
                <Text style={styles.description}>{lake.description}</Text>
              ) : null}

              {lake.fish_species.map((species) => {
                const image = getFishImage(species.name_ka);
                return (
                  <Pressable
                    key={species.name_ka}
                    style={styles.speciesCard}
                    disabled={!image}
                    onPress={() =>
                      image &&
                      setLightbox({
                        source: image,
                        title: species.name_ka,
                        subtitle:
                          species.name_en ??
                          `~${species.preferred_depth_meters} მ სიღრმეზე`,
                      })
                    }
                  >
                    <LinearGradient
                      colors={CARD_GRADIENT}
                      locations={GRADIENT_LOCATIONS}
                      start={GRADIENT_START}
                      end={GRADIENT_END}
                      style={StyleSheet.absoluteFill}
                    />
                    {image ? (
                      <Image source={image} style={styles.speciesImage} />
                    ) : (
                      <View style={[styles.speciesImage, styles.speciesImageFallback]}>
                        <Text style={styles.speciesImageEmoji}>🐟</Text>
                      </View>
                    )}
                    <View style={styles.speciesInfo}>
                      <Text style={styles.speciesName}>{species.name_ka}</Text>
                      {species.name_en ? (
                        <Text style={styles.speciesNameEn}>{species.name_en}</Text>
                      ) : null}
                    </View>
                    <View style={styles.depthChip}>
                      <Text style={styles.depthChipText}>
                        ~{species.preferred_depth_meters} მ
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </>
          ) : activeTab === 'photos' ? (
            <View style={styles.gallerySection}>
                <View style={styles.galleryHeader}>
                  <Text style={styles.galleryTitle}>
                    📸 დაჭერილი თევზები ({photos.length})
                  </Text>
                  <Pressable
                    style={[styles.addButton, addPhotoBusy && styles.addButtonDisabled]}
                    onPress={handleAddPhoto}
                    disabled={addPhotoBusy}
                  >
                    <Text style={styles.addButtonText}>
                      {uploading
                        ? 'იტვირთება...'
                        : addPhotoBusy
                          ? 'მოწმდება...'
                          : '+ ფოტოს დამატება'}
                    </Text>
                  </Pressable>
                </View>

                {uploading ? (
                  <View style={styles.uploadingCard}>
                    <ActivityIndicator color="#5eead4" />
                    <Text style={styles.uploadingText}>ფოტო იტვირთება...</Text>
                  </View>
                ) : null}

                {success ? (
                  <View style={styles.successCard}>
                    <Text style={styles.successText}>{success}</Text>
                  </View>
                ) : null}

                {warning ? (
                  <View style={styles.warningCard}>
                    <Text style={styles.warningText}>{warning}</Text>
                  </View>
                ) : null}

                {photosLoading ? (
                  <PhotoGridSkeleton cellSize={GALLERY_CELL} />
                ) : photos.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Text style={styles.emptyText}>
                      ჯერ არავის დაუჭერია 🐟 — იყავი პირველი!
                    </Text>
                  </View>
                ) : (
                  <View style={styles.galleryGrid}>
                    {photos.map((photo) => (
                      <Pressable
                        key={photo.id}
                        style={styles.galleryCell}
                        onPress={() =>
                          setLightbox({
                            source: { uri: photo.imageUri },
                            title: `${photo.avatar} ${photo.username}`,
                            subtitle: formatTimeAgo(photo.timestamp),
                          })
                        }
                      >
                        <Image
                          source={{ uri: photo.imageUri }}
                          style={styles.galleryImage}
                        />
                        <View style={styles.galleryOverlay}>
                          <Text style={styles.galleryUser} numberOfLines={1}>
                            {photo.avatar} {photo.username}
                          </Text>
                          <Text style={styles.galleryTime}>
                            {formatTimeAgo(photo.timestamp)}
                          </Text>
                        </View>
                      </Pressable>
                    ))}
                  </View>
                )}
            </View>
          ) : (
            <>
              {weatherLoading ? (
                <BouncingFish label="ამინდი იტვირთება..." />
              ) : weatherError ? (
                <View style={styles.warningCard}>
                  <Text style={styles.warningText}>⚠️ {weatherError}</Text>
                  <Pressable style={styles.retryButton} onPress={() => void loadWeather()}>
                    <Text style={styles.retryButtonText}>🔄 ხელახლა ცდა</Text>
                  </Pressable>
                </View>
              ) : forecast ? (
                forecast.map((day) => (
                  <LinearGradient
                    key={day.dateShort}
                    colors={CARD_GRADIENT}
                    locations={GRADIENT_LOCATIONS}
                    start={GRADIENT_START}
                    end={GRADIENT_END}
                    style={styles.dayCard}
                  >
                    <View style={styles.dayHeader}>
                      <Text style={styles.dayDate}>{day.dateFull}</Text>
                      <View
                        style={[
                          styles.scoreBadge,
                          { backgroundColor: day.fishingScore.color },
                        ]}
                      >
                        <Text style={styles.scoreBadgeText}>
                          {day.fishingScore.emoji} {day.fishingScore.score}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.dayMainRow}>
                      <Text style={styles.dayWeatherEmoji}>{day.weather.emoji}</Text>
                      <View style={styles.dayMainInfo}>
                        <Text style={styles.dayWeatherLabel}>{day.weather.label}</Text>
                        <Text style={styles.dayTemps}>
                          🌡️ {day.minTemp}° / {day.maxTemp}°
                        </Text>
                      </View>
                    </View>
                    <View style={styles.dayChipsRow}>
                      <View style={styles.dayChip}>
                        <Text style={styles.dayChipText}>
                          💨 {Math.round(day.windSpeed / 3.6)} მ/წ {day.windCompass}
                        </Text>
                      </View>
                      <View style={styles.dayChip}>
                        <Text style={styles.dayChipText}>🔽 {day.pressure} hPa</Text>
                      </View>
                      <View style={styles.dayChip}>
                        <Text style={styles.dayChipText}>
                          {day.moon.emoji} {day.moon.name}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.dayFooterRow}>
                      <Text
                        style={[styles.dayVerdict, { color: day.fishingScore.color }]}
                      >
                        {day.fishingScore.emoji} თევზაობა: {day.fishingScore.label}
                      </Text>
                      <Pressable
                        style={styles.detailButton}
                        onPress={() => openHourly(day)}
                      >
                        <Text style={styles.detailButtonText}>🕐 დეტალურად</Text>
                      </Pressable>
                    </View>
                  </LinearGradient>
                ))
              ) : null}
            </>
          )}
        </ScrollView>
      </Animated.View>

      <Lightbox
        visible={lightbox !== null}
        source={lightbox?.source ?? null}
        title={lightbox?.title}
        subtitle={lightbox?.subtitle}
        onClose={() => setLightbox(null)}
      />

      <HourlyModal
        visible={hourlyDay !== null}
        lakeName={lake.name_ka}
        dateLabel={hourlyDay?.dateFull ?? ''}
        hours={hourlyData}
        loading={hourlyLoading}
        error={hourlyError}
        onClose={() => setHourlyDay(null)}
        onRetry={() => hourlyDay && loadHourly(hourlyDay)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(2, 6, 23, 0.55)',
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: SHEET_HEIGHT,
    backgroundColor: '#0f172a',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  header: {
    paddingTop: 10,
    paddingBottom: 16,
    paddingHorizontal: 20,
  },
  grabber: {
    alignItems: 'center',
    paddingTop: 4,
    paddingBottom: 4,
  },
  handle: {
    alignSelf: 'center',
    width: 44,
    height: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.45)',
    marginBottom: 12,
  },
  closeButton: {
    position: 'absolute',
    top: 14,
    right: 16,
    width: 36,
    height: 36,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  lakeTitle: {
    color: '#ffffff',
    fontSize: 21,
    fontWeight: '800',
    paddingRight: 44,
  },
  lakeSubtitle: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 13,
    marginTop: 4,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  chip: {
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  tabsRow: {
    flexDirection: 'row',
    backgroundColor: '#1e293b',
    margin: 16,
    marginBottom: 8,
    borderRadius: 999,
    padding: 4,
  },
  tab: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabActive: {
    backgroundColor: '#0f766e',
  },
  tabText: {
    color: '#94a3b8',
    fontSize: 13,
    fontWeight: '700',
  },
  tabTextActive: {
    color: '#ffffff',
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  description: {
    color: '#94a3b8',
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 12,
  },
  speciesCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.20)',
    overflow: 'hidden',
    padding: 12,
    marginBottom: 10,
    shadowColor: '#14b8a6',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  speciesImage: {
    width: 56,
    height: 56,
    borderRadius: 12,
  },
  speciesImageFallback: {
    backgroundColor: 'rgba(45, 212, 191, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  speciesImageEmoji: {
    fontSize: 26,
  },
  speciesInfo: {
    flex: 1,
    marginLeft: 12,
  },
  speciesName: {
    color: '#f8fafc',
    fontSize: 15,
    fontWeight: '700',
  },
  speciesNameEn: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 2,
  },
  depthChip: {
    backgroundColor: 'rgba(45, 212, 191, 0.14)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  depthChipText: {
    color: '#5eead4',
    fontSize: 12,
    fontWeight: '700',
  },
  gallerySection: {
    marginTop: 12,
  },
  galleryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 8,
  },
  galleryTitle: {
    color: '#f8fafc',
    fontSize: 15,
    fontWeight: '800',
    flexShrink: 1,
  },
  addButton: {
    height: 44,
    borderRadius: 999,
    backgroundColor: '#10b981',
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButtonDisabled: {
    opacity: 0.6,
  },
  addButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  uploadingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(13, 148, 136, 0.18)',
    borderColor: 'rgba(45, 212, 191, 0.35)',
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
  },
  uploadingText: {
    color: '#5eead4',
    fontSize: 13,
    fontWeight: '700',
  },
  successCard: {
    backgroundColor: 'rgba(16, 185, 129, 0.18)',
    borderColor: 'rgba(16, 185, 129, 0.45)',
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
  },
  successText: {
    color: '#6ee7b7',
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 19,
  },
  warningCard: {
    backgroundColor: 'rgba(127, 29, 29, 0.30)',
    borderColor: 'rgba(248, 113, 113, 0.40)',
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
  },
  warningText: {
    color: '#fca5a5',
    fontSize: 13,
    lineHeight: 19,
  },
  retryButton: {
    marginTop: 10,
    height: 44,
    borderRadius: 999,
    backgroundColor: '#0d9488',
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  emptyCard: {
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.16)',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
  },
  emptyText: {
    color: '#94a3b8',
    fontSize: 13,
    textAlign: 'center',
  },
  galleryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  galleryCell: {
    width: GALLERY_CELL,
    height: GALLERY_CELL,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#1e293b',
  },
  galleryImage: {
    width: '100%',
    height: '100%',
  },
  galleryOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(2, 6, 23, 0.55)',
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  galleryUser: {
    color: '#f8fafc',
    fontSize: 10,
    fontWeight: '700',
  },
  galleryTime: {
    color: '#cbd5e1',
    fontSize: 9,
  },
  loaderBox: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    paddingVertical: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loaderFish: {
    fontSize: 36,
  },
  loaderLabel: {
    color: '#94a3b8',
    fontSize: 13,
    marginTop: 12,
  },
  dayCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.20)',
    padding: 14,
    marginBottom: 10,
    shadowColor: '#14b8a6',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dayDate: {
    color: '#f8fafc',
    fontSize: 14,
    fontWeight: '800',
    flexShrink: 1,
  },
  scoreBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  scoreBadgeText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  dayMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
  },
  dayWeatherEmoji: {
    fontSize: 34,
    marginRight: 12,
  },
  dayMainInfo: {
    flex: 1,
  },
  dayWeatherLabel: {
    color: '#e2e8f0',
    fontSize: 14,
    fontWeight: '600',
  },
  dayTemps: {
    color: '#94a3b8',
    fontSize: 13,
    marginTop: 2,
  },
  dayChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  dayChip: {
    backgroundColor: 'rgba(2, 44, 34, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.16)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  dayChipText: {
    color: '#cbd5e1',
    fontSize: 11,
    fontWeight: '600',
  },
  dayFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    gap: 8,
  },
  dayVerdict: {
    fontSize: 13,
    fontWeight: '800',
    flexShrink: 1,
  },
  detailButton: {
    height: 34,
    borderRadius: 999,
    backgroundColor: 'rgba(45, 212, 191, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.35)',
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailButtonText: {
    color: '#5eead4',
    fontSize: 12,
    fontWeight: '800',
  },
});
