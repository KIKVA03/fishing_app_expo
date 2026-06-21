import DateTimePicker, {
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import * as Location from 'expo-location';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Platform,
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
import { PRESSURE_UNIT_KA, hpaToMmHg } from '../lib/weather';
import { type GeoPoint } from '../hooks/useGeofencing';
import { useSwipeDownToClose } from '../hooks/useSwipeDownToClose';
import { TAB_BAR_HEIGHT } from './FishingTabBar';
import {
  DEFAULT_LOCATION,
  LOCATION_TIMEOUT_MS,
  buildRecommendations,
  dateToISO,
  formatGuideDate,
  formatGuideDateLong,
  getScoreInfo,
  getWeatherInfo,
  isoToDate,
  maxForecastISO,
  nearestCity,
  todayISO,
} from '../lib/fishingGuide';
import { regionLabel, typeLabel } from '../lib/labels';
import type { Lake, RecommendationItem } from '../types/fishing';

const SCREEN_HEIGHT = Dimensions.get('window').height;
const SHEET_HEIGHT = Math.round(SCREEN_HEIGHT * 0.8);
const SKELETON_COUNT = 6;

const CARD_GRADIENT = ['#022c22', '#064e3b', '#0f766e', '#115e59'] as const;
const GRADIENT_LOCATIONS = [0, 0.35, 0.7, 1] as const;
const GRADIENT_START = { x: 0, y: 0 };
const GRADIENT_END = { x: 1, y: 1 };

interface OriginState extends GeoPoint {
  isDefault: boolean;
}

interface FishingGuidePanelProps {
  lakes: Lake[];
  onClose: () => void;
  onSelectLake: (lake: Lake) => void;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

function SkeletonCard() {
  const pulse = useSharedValue(0.45);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(0.95, { duration: 600, easing: Easing.inOut(Easing.quad) }),
        withTiming(0.45, { duration: 600, easing: Easing.inOut(Easing.quad) })
      ),
      -1
    );
  }, [pulse]);

  const pulseStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));

  return (
    <Animated.View style={[styles.card, styles.skeletonCard, pulseStyle]}>
      <View style={styles.cardTopRow}>
        <View style={[styles.scoreBox, styles.skeletonBlock]} />
        <View style={styles.cardMain}>
          <View style={[styles.skeletonLine, { width: '72%' }]} />
          <View style={[styles.skeletonLine, { width: '48%' }]} />
          <View style={[styles.skeletonLine, { width: '36%' }]} />
        </View>
      </View>
      <View style={[styles.skeletonBar]} />
      <View style={styles.pillsRow}>
        <View style={[styles.skeletonPill, { width: 92 }]} />
        <View style={[styles.skeletonPill, { width: 74 }]} />
        <View style={[styles.skeletonPill, { width: 82 }]} />
      </View>
    </Animated.View>
  );
}

function RecommendationCard({
  item,
  rank,
  onPress,
}: {
  item: RecommendationItem;
  rank: number;
  onPress: () => void;
}) {
  const failed = item.score < 0 || item.weather === null;
  const scoreInfo = failed ? null : getScoreInfo(item.score);
  const weatherInfo = item.weather ? getWeatherInfo(item.weather.weatherCode) : null;

  return (
    <Pressable style={styles.card} onPress={onPress}>
      <LinearGradient
        colors={CARD_GRADIENT}
        locations={GRADIENT_LOCATIONS}
        start={GRADIENT_START}
        end={GRADIENT_END}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.cardTopRow}>
        <View
          style={[
            styles.scoreBox,
            { backgroundColor: scoreInfo ? scoreInfo.color : '#94a3b8' },
          ]}
        >
          {failed ? (
            <Text style={styles.scoreBoxValue}>—</Text>
          ) : (
            <>
              <Text style={styles.scoreBoxValue}>{item.score}</Text>
              <Text style={styles.scoreBoxMax}>/100</Text>
            </>
          )}
        </View>
        <View style={styles.cardMain}>
          <View style={styles.titleRow}>
            <Text style={styles.lakeName} numberOfLines={1}>
              <Text style={styles.rank}>#{rank}</Text> {item.lake.name_ka}
            </Text>
            <Text style={styles.chevron}>›</Text>
          </View>
          <Text style={styles.lakeMeta}>
            {regionLabel(item.lake.region)} · {typeLabel(item.lake.type)}
          </Text>
          <Text style={styles.distance}>🚗 {item.distanceKm} კმ შენგან</Text>
        </View>
      </View>

      {scoreInfo && !failed ? (
        <View style={styles.scorePanel}>
          <View style={styles.scorePanelHeader}>
            <Text style={[styles.scoreLabel, { color: scoreInfo.color }]}>
              {scoreInfo.emoji} {scoreInfo.label}
            </Text>
            <Text style={[styles.scorePercent, { color: scoreInfo.color }]}>
              {item.score}%
            </Text>
          </View>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${item.score}%`, backgroundColor: scoreInfo.color },
              ]}
            />
          </View>
          <Text style={styles.scoreDesc}>{scoreInfo.desc}</Text>
        </View>
      ) : (
        <View style={styles.scorePanel}>
          <Text style={styles.failedText}>ამინდის მონაცემები მიუწვდომელია</Text>
        </View>
      )}

      {item.weather && weatherInfo ? (
        <View style={styles.pillsRow}>
          <View style={[styles.pill, styles.pillWeather]}>
            <Text style={styles.pillText}>
              {weatherInfo.emoji} {weatherInfo.label}
            </Text>
          </View>
          <View style={[styles.pill, styles.pillTemp]}>
            <Text style={styles.pillText}>
              🌡️ {item.weather.maxTemp}°/{item.weather.minTemp}°
            </Text>
          </View>
          <View style={[styles.pill, styles.pillWind]}>
            <Text style={styles.pillText}>
              💨 {Math.round(item.weather.windSpeed / 3.6)} მ/წ
            </Text>
          </View>
          <View style={[styles.pill, styles.pillPressure]}>
            <Text style={styles.pillText}>
              🧭 {hpaToMmHg(item.weather.pressure)} {PRESSURE_UNIT_KA}
            </Text>
          </View>
          <View style={[styles.pill, styles.pillPressure]}>
            <Text style={styles.pillText}>
              {item.weather.pressureTrend <= -1
                ? '📉'
                : item.weather.pressureTrend >= 1
                  ? '📈'
                  : '➡️'}{' '}
              {item.weather.pressureTrend === 0
                ? 'სტაბ.'
                : `${item.weather.pressureTrend > 0 ? '+' : ''}${hpaToMmHg(
                    item.weather.pressureTrend
                  )} ${PRESSURE_UNIT_KA}`}
            </Text>
          </View>
          <View style={[styles.pill, styles.pillWeather]}>
            <Text style={styles.pillText}>{item.weather.moonEmoji} მთვარე</Text>
          </View>
        </View>
      ) : null}
    </Pressable>
  );
}

export default function FishingGuidePanel({
  lakes,
  onClose,
  onSelectLake,
}: FishingGuidePanelProps) {
  const insets = useSafeAreaInsets();
  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [showPicker, setShowPicker] = useState(false);
  const minDate = useMemo(() => isoToDate(todayISO()), []);
  const maxDate = useMemo(() => isoToDate(maxForecastISO()), []);
  const [origin, setOrigin] = useState<OriginState | null>(null);
  const [items, setItems] = useState<RecommendationItem[] | null>(null);
  const [analyzed, setAnalyzed] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const translateY = useSharedValue(SHEET_HEIGHT);
  const backdropOpacity = useSharedValue(0);

  useEffect(() => {
    translateY.value = withTiming(0, {
      duration: 340,
      easing: Easing.out(Easing.cubic),
    });
    backdropOpacity.value = withTiming(1, { duration: 280 });
  }, [translateY, backdropOpacity]);

  // Resolve device location once; fall back to Tbilisi on denial/timeout.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') throw new Error('denied');
        const position = await withTimeout(
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
          LOCATION_TIMEOUT_MS
        );
        if (!cancelled) {
          setOrigin({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            isDefault: false,
          });
        }
      } catch {
        if (!cancelled) {
          setOrigin({ ...DEFAULT_LOCATION, isDefault: true });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Fetch cycle: runs when location resolves, date changes, or retry is pressed.
  useEffect(() => {
    if (!origin) return;
    const controller = new AbortController();
    let cancelled = false;
    setLoading(true);
    setError(null);
    setItems(null);

    (async () => {
      try {
        const result = await buildRecommendations(
          lakes,
          origin,
          selectedDate,
          controller.signal
        );
        if (!cancelled && !controller.signal.aborted) {
          setItems(result.items);
          setAnalyzed(result.analyzed);
        }
      } catch {
        if (!cancelled && !controller.signal.aborted) {
          setError('მონაცემები ვერ ჩაიტვირთა');
        }
      } finally {
        if (!cancelled && !controller.signal.aborted) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [origin, selectedDate, lakes, refreshKey]);

  const animateOut = (callback: () => void) => {
    backdropOpacity.value = withTiming(0, { duration: 240 });
    translateY.value = withTiming(
      SHEET_HEIGHT,
      { duration: 280, easing: Easing.in(Easing.cubic) },
      (finished) => {
        if (finished) {
          runOnJS(callback)();
        }
      }
    );
  };

  const handleClose = () => animateOut(onClose);
  const handleSelect = (lake: Lake) => animateOut(() => onSelectLake(lake));
  const dragHandlers = useSwipeDownToClose(translateY, handleClose);

  const handleDateChange = (event: DateTimePickerEvent, date?: Date) => {
    setShowPicker(false);
    if (event.type === 'set' && date) {
      setSelectedDate(dateToISO(date));
    }
  };

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const locationLabel = !origin
    ? '📍 მდებარეობა განისაზღვრება...'
    : origin.isDefault
      ? '📍 თბილისი (ნაგულისხმევი)'
      : (() => {
          const city = nearestCity(origin);
          return `📍 ${city.name}, ${city.distanceKm} კმ`;
        })();

  return (
    <View
      style={[
        StyleSheet.absoluteFill,
        styles.container,
        { paddingBottom: insets.bottom + TAB_BAR_HEIGHT, zIndex: 40, elevation: 40 },
      ]}
      pointerEvents="box-none"
    >
        <Animated.View style={[StyleSheet.absoluteFill, backdropStyle]}>
          <BlurView intensity={22} tint="dark" style={StyleSheet.absoluteFill} />
          <View style={styles.backdropDim} />
          <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
        </Animated.View>

        <Animated.View style={[styles.sheet, sheetStyle]}>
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
              onPress={handleClose}
              hitSlop={8}
              accessibilityLabel="დახურვა"
            >
              <Text style={styles.closeText}>✕</Text>
            </Pressable>
            <Text style={styles.title}>🎣 სათევზაო გიდი</Text>
            <Text style={styles.subtitle}>
              Georgia Smart Fishing Guide · {lakes.length} ადგილი
            </Text>

            <Pressable
              style={styles.dateButton}
              onPress={() => setShowPicker(true)}
              accessibilityLabel="აირჩიე თარიღი"
            >
              <Text style={styles.dateButtonIcon}>📅</Text>
              <Text style={styles.dateButtonText} numberOfLines={1}>
                {formatGuideDateLong(selectedDate)}
              </Text>
              <Text style={styles.dateButtonChevron}>▾</Text>
            </Pressable>

            <Text style={styles.locationLabel}>{locationLabel}</Text>
            </LinearGradient>
          </View>

          {items && !loading && !error ? (
            <View style={styles.resultsHeader}>
              <Text style={styles.resultsTitle} numberOfLines={1}>
                {formatGuideDate(selectedDate)} — საუკეთესო ადგილები
              </Text>
              <Text style={styles.resultsCount}>
                🏆 {analyzed}/{lakes.length} ადგილი გავაანალიზეთ
              </Text>
            </View>
          ) : null}

          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          >
            {!origin ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="large" color="#2dd4bf" />
                <Text style={styles.centerText}>მდებარეობა განისაზღვრება...</Text>
              </View>
            ) : loading ? (
              Array.from({ length: SKELETON_COUNT }, (_, index) => (
                <SkeletonCard key={index} />
              ))
            ) : error ? (
              <View style={styles.errorCard}>
                <Text style={styles.errorText}>⚠️ {error}</Text>
                <Pressable
                  style={styles.retryButton}
                  onPress={() => setRefreshKey((key) => key + 1)}
                >
                  <Text style={styles.retryButtonText}>🔄 ხელახლა ცდა</Text>
                </Pressable>
              </View>
            ) : items ? (
              items.map((item, index) => (
                <RecommendationCard
                  key={item.lake.id}
                  item={item}
                  rank={index + 1}
                  onPress={() => handleSelect(item.lake)}
                />
              ))
            ) : null}
          </ScrollView>

          <View style={styles.footer}>
            <Text style={styles.footerText}>
              ✦ ამინდის წყარო: Open-Meteo · სკორი ითვლება წნევის, ქარის, ამინდისა და
              ტემპ. მიხედვით
            </Text>
          </View>
        </Animated.View>

        {showPicker && Platform.OS === 'android' ? (
          <DateTimePicker
            value={isoToDate(selectedDate)}
            mode="date"
            display="calendar"
            minimumDate={minDate}
            maximumDate={maxDate}
            onChange={handleDateChange}
          />
        ) : null}

        {showPicker && Platform.OS === 'ios' ? (
          <View style={styles.pickerOverlay}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setShowPicker(false)}
            />
            <View style={styles.pickerCard}>
              <Text style={styles.pickerTitle}>📅 აირჩიე სათევზაო თარიღი</Text>
              <DateTimePicker
                value={isoToDate(selectedDate)}
                mode="date"
                display="inline"
                minimumDate={minDate}
                maximumDate={maxDate}
                onChange={handleDateChange}
                themeVariant="dark"
                accentColor="#2dd4bf"
                locale="ka-GE"
              />
              <Pressable style={styles.pickerDone} onPress={() => setShowPicker(false)}>
                <Text style={styles.pickerDoneText}>მზადაა</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdropDim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },
  sheet: {
    height: SHEET_HEIGHT,
    backgroundColor: '#0f172a',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  header: {
    paddingTop: 10,
    paddingBottom: 14,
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
    zIndex: 2,
  },
  closeText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  title: {
    color: '#ffffff',
    fontSize: 21,
    fontWeight: '800',
    paddingRight: 44,
  },
  subtitle: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 12,
    marginTop: 3,
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 46,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    paddingHorizontal: 14,
    marginTop: 12,
  },
  dateButtonIcon: {
    fontSize: 15,
  },
  dateButtonText: {
    flex: 1,
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
    marginLeft: 8,
  },
  dateButtonChevron: {
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: 13,
    fontWeight: '800',
    marginLeft: 8,
  },
  pickerOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(2, 6, 23, 0.55)',
    padding: 24,
  },
  pickerCard: {
    width: '100%',
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.22)',
    borderRadius: 24,
    padding: 16,
  },
  pickerTitle: {
    color: '#f8fafc',
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 4,
  },
  pickerDone: {
    height: 48,
    borderRadius: 999,
    backgroundColor: '#0d9488',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  pickerDoneText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  locationLabel: {
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 12,
  },
  resultsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#0f172a',
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  resultsTitle: {
    color: '#f8fafc',
    fontSize: 13,
    fontWeight: '800',
    flexShrink: 1,
  },
  resultsCount: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '600',
  },
  list: {
    flex: 1,
  },
  listContent: {
    padding: 16,
    paddingBottom: 24,
  },
  centerBox: {
    paddingVertical: 60,
    alignItems: 'center',
  },
  centerText: {
    color: '#94a3b8',
    fontSize: 14,
    marginTop: 14,
  },
  errorCard: {
    backgroundColor: 'rgba(127, 29, 29, 0.30)',
    borderColor: 'rgba(248, 113, 113, 0.40)',
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
  },
  errorText: {
    color: '#fca5a5',
    fontSize: 14,
    fontWeight: '600',
  },
  retryButton: {
    marginTop: 12,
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
  card: {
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
  skeletonCard: {
    backgroundColor: '#1e293b',
  },
  cardTopRow: {
    flexDirection: 'row',
  },
  scoreBox: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreBoxValue: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800',
  },
  scoreBoxMax: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 9,
    fontWeight: '700',
    marginTop: -2,
  },
  cardMain: {
    flex: 1,
    marginLeft: 12,
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rank: {
    color: '#2dd4bf',
  },
  lakeName: {
    flex: 1,
    color: '#f8fafc',
    fontSize: 15,
    fontWeight: '800',
  },
  chevron: {
    color: '#94a3b8',
    fontSize: 22,
    fontWeight: '600',
    marginLeft: 6,
  },
  lakeMeta: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 2,
  },
  distance: {
    color: '#5eead4',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 3,
  },
  scorePanel: {
    backgroundColor: 'rgba(2, 6, 23, 0.40)',
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.14)',
    borderRadius: 12,
    padding: 10,
    marginTop: 10,
  },
  scorePanelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  scoreLabel: {
    fontSize: 13,
    fontWeight: '800',
  },
  scorePercent: {
    fontSize: 13,
    fontWeight: '800',
  },
  progressTrack: {
    height: 12,
    borderRadius: 999,
    backgroundColor: 'rgba(2, 6, 23, 0.55)',
    marginTop: 8,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  scoreDesc: {
    color: '#94a3b8',
    fontSize: 11,
    marginTop: 6,
  },
  failedText: {
    color: '#94a3b8',
    fontSize: 12,
  },
  pillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  pill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  pillWeather: {
    backgroundColor: 'rgba(148, 163, 184, 0.16)',
  },
  pillTemp: {
    backgroundColor: 'rgba(249, 115, 22, 0.16)',
  },
  pillWind: {
    backgroundColor: 'rgba(14, 165, 233, 0.16)',
  },
  pillPressure: {
    backgroundColor: 'rgba(2, 44, 34, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.18)',
  },
  pillText: {
    color: '#cbd5e1',
    fontSize: 11,
    fontWeight: '600',
  },
  footer: {
    backgroundColor: '#0f172a',
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  footerText: {
    color: '#94a3b8',
    fontSize: 10,
    textAlign: 'center',
    lineHeight: 15,
  },
  skeletonBlock: {
    backgroundColor: '#334155',
  },
  skeletonLine: {
    height: 12,
    borderRadius: 6,
    backgroundColor: '#334155',
    marginBottom: 8,
  },
  skeletonBar: {
    height: 12,
    borderRadius: 999,
    backgroundColor: '#334155',
    marginTop: 10,
  },
  skeletonPill: {
    height: 24,
    borderRadius: 999,
    backgroundColor: '#334155',
  },
});
