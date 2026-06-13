import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TAB_BAR_HEIGHT } from '../../components/FishingTabBar';
import { RANK_TIERS } from '../../lib/fishing';

const CARD_GRADIENT = ['#022c22', '#064e3b', '#0f766e', '#115e59'] as const;
const GRADIENT_LOCATIONS = [0, 0.35, 0.7, 1] as const;
const GRADIENT_START = { x: 0, y: 0 };
const GRADIENT_END = { x: 1, y: 1 };

const SCORE_RULES = [
  { emoji: '🐟', label: 'დაჭერილი თევზი', points: '+10 ქულა' },
  { emoji: '📅', label: 'ანგარიშის ყოველი სრული თვე', points: '+5 ქულა' },
  { emoji: '📸', label: 'ატვირთული ფოტო', points: '+15 ქულა' },
];

export default function RankingScreen() {
  const insets = useSafeAreaInsets();

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: insets.top + 16,
          paddingBottom: TAB_BAR_HEIGHT + insets.bottom + 24,
        },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.title}>🏆 რანკინგის სისტემა</Text>
      <Text style={styles.subtitle}>
        როგორ გროვდება ქულები და როგორ იზრდება შენი რანკი
      </Text>

      <LinearGradient
        colors={CARD_GRADIENT}
        locations={GRADIENT_LOCATIONS}
        start={GRADIENT_START}
        end={GRADIENT_END}
        style={styles.card}
      >
        <Text style={styles.cardTitle}>⭐ როგორ გროვდება ქულები?</Text>
        {SCORE_RULES.map((rule) => (
          <View key={rule.label} style={styles.ruleRow}>
            <Text style={styles.ruleEmoji}>{rule.emoji}</Text>
            <Text style={styles.ruleLabel}>{rule.label}</Text>
            <Text style={styles.rulePoints}>{rule.points}</Text>
          </View>
        ))}
        <View style={styles.formulaBox}>
          <Text style={styles.formulaText}>
            ქულა = დაჭერა×10 + თვეები×5 + ფოტო×15
          </Text>
        </View>
      </LinearGradient>

      <Text style={styles.sectionTitle}>🎖️ რანკები</Text>

      {RANK_TIERS.map((tier) => (
        <LinearGradient
          key={tier.name}
          colors={CARD_GRADIENT}
          locations={GRADIENT_LOCATIONS}
          start={GRADIENT_START}
          end={GRADIENT_END}
          style={[
            styles.tierCard,
            { borderLeftColor: tier.color, shadowColor: tier.color },
          ]}
        >
          <View style={[styles.tierEmojiCircle, { backgroundColor: `${tier.color}22` }]}>
            <Text style={styles.tierEmoji}>{tier.emoji}</Text>
          </View>
          <View style={styles.tierInfo}>
            <Text style={styles.tierName}>{tier.name}</Text>
            <Text style={styles.tierRange}>
              {Number.isFinite(tier.max)
                ? `${tier.min}–${tier.max} ქულა`
                : `${tier.min}+ ქულა`}
            </Text>
          </View>
        </LinearGradient>
      ))}

      <View style={styles.comingSoonCard}>
        <Text style={styles.comingSoonTitle}>📏 თევზის ზომის აღრიცხვა — მალე</Text>
        <Text style={styles.comingSoonText}>
          Fish size tracking — coming soon. დაჭერილი თევზის ზომა და წონა მალე ქულებსაც
          მოგიტანს!
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  content: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  title: {
    color: '#f8fafc',
    fontSize: 24,
    fontWeight: '800',
  },
  subtitle: {
    color: '#94a3b8',
    fontSize: 13,
    marginTop: 6,
    marginBottom: 16,
  },
  card: {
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
  cardTitle: {
    color: '#f8fafc',
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 12,
  },
  ruleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  ruleEmoji: {
    fontSize: 20,
    marginRight: 10,
  },
  ruleLabel: {
    flex: 1,
    color: '#e2e8f0',
    fontSize: 13,
    fontWeight: '600',
  },
  rulePoints: {
    color: '#10b981',
    fontSize: 13,
    fontWeight: '800',
  },
  formulaBox: {
    backgroundColor: 'rgba(2, 44, 34, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.18)',
    borderRadius: 12,
    padding: 12,
    marginTop: 10,
  },
  formulaText: {
    color: '#5eead4',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  sectionTitle: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '800',
    marginTop: 24,
    marginBottom: 12,
  },
  tierCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderLeftWidth: 4,
    padding: 14,
    marginBottom: 10,
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 5,
  },
  tierEmojiCircle: {
    width: 46,
    height: 46,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tierEmoji: {
    fontSize: 22,
  },
  tierInfo: {
    flex: 1,
    marginLeft: 12,
  },
  tierName: {
    color: '#f8fafc',
    fontSize: 15,
    fontWeight: '800',
  },
  tierRange: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 2,
  },
  comingSoonCard: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#334155',
    borderStyle: 'dashed',
    padding: 16,
    marginTop: 14,
  },
  comingSoonTitle: {
    color: '#f8fafc',
    fontSize: 14,
    fontWeight: '800',
  },
  comingSoonText: {
    color: '#94a3b8',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 6,
  },
});
