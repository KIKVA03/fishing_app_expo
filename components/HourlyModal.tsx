import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect } from 'react';
import {
  ActivityIndicator,
  Dimensions,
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
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSwipeDownToClose } from '../hooks/useSwipeDownToClose';
import { calculateHourlyFishActivity, getScoreInfo } from '../lib/fishingScore';
import { PRESSURE_UNIT_KA, hpaToMmHg } from '../lib/weather';
import type { HourForecast } from '../types/fishing';
import { TAB_BAR_HEIGHT } from './FishingTabBar';

const SHEET_HEIGHT = Math.round(Dimensions.get('window').height * 0.82);

const HEADER_GRADIENT = ['#022c22', '#064e3b', '#0f766e', '#115e59'] as const;

interface HourlyModalProps {
  visible: boolean;
  lakeName: string;
  dateLabel: string;
  hours: HourForecast[] | null;
  loading: boolean;
  error: string | null;
  onClose: () => void;
  onRetry: () => void;
}

function isDaytime(hour: string): boolean {
  const h = Number(hour.slice(0, 2));
  return h >= 6 && h <= 20;
}

export default function HourlyModal({
  visible,
  lakeName,
  dateLabel,
  hours,
  loading,
  error,
  onClose,
  onRetry,
}: HourlyModalProps) {
  const insets = useSafeAreaInsets();
  const translateY = useSharedValue(SHEET_HEIGHT);
  const backdropOpacity = useSharedValue(0);

  // Slide/fade in whenever the modal becomes visible.
  useEffect(() => {
    if (visible) {
      translateY.value = SHEET_HEIGHT;
      backdropOpacity.value = 0;
      translateY.value = withTiming(0, {
        duration: 320,
        easing: Easing.out(Easing.cubic),
      });
      backdropOpacity.value = withTiming(1, { duration: 260 });
    }
  }, [visible, translateY, backdropOpacity]);

  const animateOut = (callback: () => void) => {
    backdropOpacity.value = withTiming(0, { duration: 220 });
    translateY.value = withTiming(
      SHEET_HEIGHT,
      { duration: 260, easing: Easing.in(Easing.cubic) },
      (finished) => {
        if (finished) {
          runOnJS(callback)();
        }
      }
    );
  };

  const handleClose = () => animateOut(onClose);
  const dragHandlers = useSwipeDownToClose(translateY, handleClose);

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  if (!visible) return null;

  return (
    <View
      style={[
        StyleSheet.absoluteFill,
        styles.container,
        { paddingBottom: insets.bottom + TAB_BAR_HEIGHT, zIndex: 60, elevation: 60 },
      ]}
      pointerEvents="box-none"
    >
        <Animated.View style={[styles.backdrop, backdropStyle]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
        </Animated.View>
        <Animated.View style={[styles.sheet, { paddingBottom: 12 }, sheetStyle]}>
          <View {...dragHandlers}>
            <LinearGradient
              colors={HEADER_GRADIENT}
              locations={[0, 0.35, 0.7, 1]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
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
            <Text style={styles.title}>🕐 საათობრივი პროგნოზი</Text>
            <Text style={styles.subtitle}>
              {lakeName} · {dateLabel}
            </Text>
            </LinearGradient>
          </View>

          {loading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color="#2dd4bf" />
              <Text style={styles.centerText}>იტვირთება...</Text>
            </View>
          ) : error ? (
            <View style={styles.centerBox}>
              <Text style={styles.errorText}>⚠️ {error}</Text>
              <Pressable style={styles.retryButton} onPress={onRetry}>
                <Text style={styles.retryButtonText}>🔄 ხელახლა ცდა</Text>
              </Pressable>
            </View>
          ) : hours ? (
            <ScrollView
              style={styles.list}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
            >
              {hours.map((hour) => {
                const activity = calculateHourlyFishActivity(hour);
                const info = getScoreInfo(activity);
                return (
                  <View
                    key={hour.hour}
                    style={[styles.row, !isDaytime(hour.hour) && styles.rowNight]}
                  >
                    <View style={styles.rowTop}>
                      <Text style={styles.rowHour}>{hour.hour}</Text>
                      <Text style={styles.rowEmoji}>{hour.weather.emoji}</Text>
                      <View style={styles.rowLabelBox}>
                        <Text style={styles.rowLabel} numberOfLines={1}>
                          {hour.weather.label}
                        </Text>
                        <Text style={styles.rowSub}>
                          💨 {Math.round(hour.windSpeed / 3.6)} მ/წ · 🔽{' '}
                          {hpaToMmHg(hour.pressure)} {PRESSURE_UNIT_KA}
                        </Text>
                      </View>
                      <View style={styles.rowRight}>
                        <Text style={styles.rowTemp}>{hour.temp}°</Text>
                        <Text style={styles.rowRain}>💧 {hour.precipProb}%</Text>
                      </View>
                    </View>

                    {/* Fish-activity diagram for this hour */}
                    <View style={styles.activityRow}>
                      <Text style={styles.activityLabel}>
                        🎣 {info.emoji} {info.label}
                      </Text>
                      <View style={styles.activityTrack}>
                        <View
                          style={[
                            styles.activityFill,
                            { width: `${activity}%`, backgroundColor: info.color },
                          ]}
                        />
                      </View>
                      <Text style={[styles.activityValue, { color: info.color }]}>
                        {activity}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          ) : null}
        </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(2, 6, 23, 0.6)',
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
    backgroundColor: 'rgba(255, 255, 255, 0.4)',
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
  title: {
    color: '#ffffff',
    fontSize: 19,
    fontWeight: '800',
  },
  subtitle: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 13,
    marginTop: 4,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  centerText: {
    color: '#94a3b8',
    fontSize: 14,
    marginTop: 14,
  },
  errorText: {
    color: '#fca5a5',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 14,
    height: 44,
    borderRadius: 999,
    backgroundColor: '#0d9488',
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  row: {
    backgroundColor: '#1e293b',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowNight: {
    backgroundColor: '#172033',
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(148, 163, 184, 0.14)',
  },
  activityLabel: {
    color: '#cbd5e1',
    fontSize: 11,
    fontWeight: '700',
    width: 96,
  },
  activityTrack: {
    flex: 1,
    height: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(2, 6, 23, 0.55)',
    overflow: 'hidden',
  },
  activityFill: {
    height: '100%',
    borderRadius: 999,
  },
  activityValue: {
    fontSize: 12,
    fontWeight: '800',
    width: 26,
    textAlign: 'right',
  },
  rowHour: {
    color: '#f8fafc',
    fontSize: 14,
    fontWeight: '800',
    width: 48,
  },
  rowEmoji: {
    fontSize: 22,
    marginHorizontal: 8,
  },
  rowLabelBox: {
    flex: 1,
  },
  rowLabel: {
    color: '#e2e8f0',
    fontSize: 13,
    fontWeight: '600',
  },
  rowSub: {
    color: '#94a3b8',
    fontSize: 11,
    marginTop: 2,
  },
  rowRight: {
    alignItems: 'flex-end',
  },
  rowTemp: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '800',
  },
  rowRain: {
    color: '#7dd3fc',
    fontSize: 11,
    marginTop: 2,
  },
});
