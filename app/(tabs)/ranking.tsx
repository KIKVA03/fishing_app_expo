import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TAB_BAR_HEIGHT } from '../../components/FishingTabBar';
import { RANK_TIERS } from '../../lib/fishing';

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

      <View style={styles.card}>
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
      </View>

      <Text style={styles.sectionTitle}>🎖️ რანკები</Text>

      {RANK_TIERS.map((tier) => (
        <View key={tier.name} style={[styles.tierCard, { borderLeftColor: tier.color }]}>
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
        </View>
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
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
  },
  cardTitle: {
    color: '#1e293b',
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
    color: '#1e293b',
    fontSize: 13,
    fontWeight: '600',
  },
  rulePoints: {
    color: '#10b981',
    fontSize: 13,
    fontWeight: '800',
  },
  formulaBox: {
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    padding: 12,
    marginTop: 10,
  },
  formulaText: {
    color: '#475569',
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
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderLeftWidth: 4,
    padding: 14,
    marginBottom: 10,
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
    color: '#1e293b',
    fontSize: 15,
    fontWeight: '800',
  },
  tierRange: {
    color: '#64748b',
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
