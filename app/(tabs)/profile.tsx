import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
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
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TAB_BAR_HEIGHT } from '../../components/FishingTabBar';
import Lightbox from '../../components/Lightbox';
import PhotoGridSkeleton from '../../components/PhotoGridSkeleton';
import { useAuth } from '../../context/AuthContext';
import {
  deletePhoto,
  formatShortDate,
  formatTimeAgo,
  loadAllUserPhotos,
} from '../../lib/catchStorage';
import {
  calculateUserScore,
  getNextRankTier,
  getRankTier,
} from '../../lib/fishing';
import type { CatchPhoto } from '../../types/fishing';

const SCREEN_WIDTH = Dimensions.get('window').width;
const GRID_CELL = Math.floor((SCREEN_WIDTH - 32 - 16) / 3);

const CARD_GRADIENT = ['#022c22', '#064e3b', '#0f766e', '#115e59'] as const;
const GRADIENT_LOCATIONS = [0, 0.35, 0.7, 1] as const;
const GRADIENT_START = { x: 0, y: 0 };
const GRADIENT_END = { x: 1, y: 1 };

interface LightboxContent {
  source: ImageSourcePropType;
  title?: string;
  subtitle?: string;
}

function BouncingFish() {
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

  return <Animated.Text style={[styles.loaderFish, bounceStyle]}>🐟</Animated.Text>;
}

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { user, isLoading, openAuthModal, logout, refreshUser } = useAuth();
  const [photos, setPhotos] = useState<CatchPhoto[]>([]);
  const [photosLoading, setPhotosLoading] = useState(true);
  const [lightbox, setLightbox] = useState<LightboxContent | null>(null);

  const reloadPhotos = useCallback(async () => {
    if (!user) {
      setPhotos([]);
      setPhotosLoading(false);
      return;
    }
    setPhotosLoading(true);
    try {
      setPhotos(await loadAllUserPhotos(user.username));
    } finally {
      setPhotosLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      void reloadPhotos();
    }, [reloadPhotos])
  );

  if (isLoading) {
    return (
      <View style={[styles.screen, styles.center]}>
        <BouncingFish />
        <Text style={styles.loaderLabel}>იტვირთება...</Text>
      </View>
    );
  }

  if (!user) {
    return (
      <View style={[styles.screen, styles.center, { paddingTop: insets.top }]}>
        <Text style={styles.gateEmoji}>🎣</Text>
        <Text style={styles.gateTitle}>პროფილის სანახავად გაიარე ავტორიზაცია</Text>
        <Text style={styles.gateSubtitle}>
          შეინახე დაჭერილი თევზები, მოაგროვე ქულები და აიღე რანკები
        </Text>
        <Pressable style={styles.gateButton} onPress={openAuthModal}>
          <Text style={styles.gateButtonText}>შესვლა / რეგისტრაცია</Text>
        </Pressable>
      </View>
    );
  }

  const accountAgeDays = Math.max(
    0,
    Math.floor((Date.now() - new Date(user.createdAt).getTime()) / 86400000)
  );
  const totalCatches = Math.max(user.total_catches, photos.length);
  const score = calculateUserScore(totalCatches, accountAgeDays, photos.length);
  const tier = getRankTier(score);
  const nextTier = getNextRankTier(score);

  const handleDelete = (photo: CatchPhoto) => {
    Alert.alert('ფოტოს წაშლა', `ნამდვილად გსურს წაშალო ფოტო (${photo.lakeName})?`, [
      { text: 'გაუქმება', style: 'cancel' },
      {
        text: 'წაშლა',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            await deletePhoto(photo.id);
            // total_catches is decremented server-side; refresh to reflect it.
            await refreshUser();
            await reloadPhotos();
          })();
        },
      },
    ]);
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.scrollContent,
        {
          paddingTop: insets.top + 16,
          paddingBottom: TAB_BAR_HEIGHT + insets.bottom + 24,
        },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <LinearGradient
        colors={CARD_GRADIENT}
        locations={GRADIENT_LOCATIONS}
        start={GRADIENT_START}
        end={GRADIENT_END}
        style={styles.userCard}
      >
        <View style={styles.userRow}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarEmoji}>{user.avatar}</Text>
          </View>
          <View style={styles.userInfo}>
            <Text style={styles.username}>{user.username}</Text>
            <Text style={styles.email}>{user.email}</Text>
            <Text style={styles.joined}>
              📅 წევრია {formatShortDate(new Date(user.createdAt).getTime())}-დან
            </Text>
          </View>
        </View>
        <View style={[styles.tierBadge, { backgroundColor: tier.color }]}>
          <Text style={styles.tierBadgeText}>
            {tier.emoji} {tier.name}
          </Text>
        </View>
        <Text style={styles.nextTier}>
          {nextTier
            ? `${nextTier.emoji} ${nextTier.name}-მდე დარჩა ${nextTier.min - score} ქულა`
            : '👑 მაქსიმალური რანკი მიღწეულია!'}
        </Text>
      </LinearGradient>

      <View style={styles.statsRow}>
        <LinearGradient
          colors={CARD_GRADIENT}
          locations={GRADIENT_LOCATIONS}
          start={GRADIENT_START}
          end={GRADIENT_END}
          style={styles.statCard}
        >
          <Text style={styles.statValue}>🐟 {totalCatches}</Text>
          <Text style={styles.statLabel}>დაჭერა</Text>
        </LinearGradient>
        <LinearGradient
          colors={CARD_GRADIENT}
          locations={GRADIENT_LOCATIONS}
          start={GRADIENT_START}
          end={GRADIENT_END}
          style={styles.statCard}
        >
          <Text style={styles.statValue}>⭐ {score}</Text>
          <Text style={styles.statLabel}>ქულა</Text>
        </LinearGradient>
        <LinearGradient
          colors={CARD_GRADIENT}
          locations={GRADIENT_LOCATIONS}
          start={GRADIENT_START}
          end={GRADIENT_END}
          style={styles.statCard}
        >
          <Text style={styles.statValue}>📸 {photos.length}</Text>
          <Text style={styles.statLabel}>ფოტო</Text>
        </LinearGradient>
      </View>

      <Text style={styles.sectionTitle}>📸 ჩემი დაჭერილი თევზები</Text>

      {photosLoading ? (
        <PhotoGridSkeleton cellSize={GRID_CELL} />
      ) : photos.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>
            ჯერ არ გაქვს დაჭერილი თევზი 🎣{'\n'}გადადი რუკაზე და დაამატე პირველი ფოტო!
          </Text>
        </View>
      ) : (
        <View style={styles.grid}>
          {photos.map((photo) => (
            <Pressable
              key={photo.id}
              style={styles.gridCell}
              onPress={() =>
                setLightbox({
                  source: { uri: photo.imageUri },
                  title: photo.lakeName,
                  subtitle: formatTimeAgo(photo.timestamp),
                })
              }
              onLongPress={() => handleDelete(photo)}
            >
              <Image source={{ uri: photo.imageUri }} style={styles.gridImage} />
              <View style={styles.gridOverlay}>
                <Text style={styles.gridLake} numberOfLines={1}>
                  {photo.lakeName}
                </Text>
              </View>
              <Pressable
                style={styles.deleteButton}
                onPress={() => handleDelete(photo)}
                hitSlop={8}
                accessibilityLabel="ფოტოს წაშლა"
              >
                <Text style={styles.deleteButtonText}>✕</Text>
              </Pressable>
            </Pressable>
          ))}
        </View>
      )}

      {photos.length > 0 ? (
        <Text style={styles.hint}>💡 ფოტოს წასაშლელად დააჭირე ✕ ღილაკს</Text>
      ) : null}

      <Pressable style={styles.logoutButton} onPress={() => void logout()}>
        <Text style={styles.logoutText}>გასვლა</Text>
      </Pressable>

      <Lightbox
        visible={lightbox !== null}
        source={lightbox?.source ?? null}
        title={lightbox?.title}
        subtitle={lightbox?.subtitle}
        onClose={() => setLightbox(null)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  loaderFish: {
    fontSize: 40,
  },
  loaderLabel: {
    color: '#94a3b8',
    fontSize: 14,
    marginTop: 14,
  },
  gateEmoji: {
    fontSize: 56,
  },
  gateTitle: {
    color: '#f8fafc',
    fontSize: 19,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 16,
  },
  gateSubtitle: {
    color: '#94a3b8',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  gateButton: {
    height: 50,
    borderRadius: 999,
    backgroundColor: '#10b981',
    paddingHorizontal: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
  },
  gateButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  userCard: {
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.25)',
    shadowColor: '#14b8a6',
    shadowOpacity: 0.3,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarCircle: {
    width: 64,
    height: 64,
    borderRadius: 999,
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarEmoji: {
    fontSize: 30,
  },
  userInfo: {
    flex: 1,
    marginLeft: 14,
  },
  username: {
    color: '#f8fafc',
    fontSize: 19,
    fontWeight: '800',
  },
  email: {
    color: '#94a3b8',
    fontSize: 13,
    marginTop: 2,
  },
  joined: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 4,
  },
  tierBadge: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
    marginTop: 14,
  },
  tierBadgeText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  nextTier: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 10,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  statCard: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.20)',
    shadowColor: '#14b8a6',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 5,
  },
  statValue: {
    color: '#f8fafc',
    fontSize: 17,
    fontWeight: '800',
  },
  statLabel: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 4,
  },
  sectionTitle: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '800',
    marginTop: 24,
    marginBottom: 12,
  },
  emptyCard: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
  },
  emptyText: {
    color: '#94a3b8',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  gridCell: {
    width: GRID_CELL,
    height: GRID_CELL,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#1e293b',
  },
  gridImage: {
    width: '100%',
    height: '100%',
  },
  gridOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(2, 6, 23, 0.55)',
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  gridLake: {
    color: '#f8fafc',
    fontSize: 10,
    fontWeight: '700',
  },
  deleteButton: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 26,
    height: 26,
    borderRadius: 999,
    backgroundColor: 'rgba(220, 38, 38, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
    lineHeight: 16,
  },
  hint: {
    color: '#64748b',
    fontSize: 12,
    marginTop: 10,
  },
  logoutButton: {
    height: 48,
    borderRadius: 16,
    backgroundColor: '#1e293b',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 28,
  },
  logoutText: {
    color: '#f87171',
    fontSize: 14,
    fontWeight: '700',
  },
});
