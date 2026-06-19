import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useAuth } from '../context/AuthContext';
import { useSwipeDownToClose } from '../hooks/useSwipeDownToClose';

type AuthMode = 'login' | 'register';

const SHEET_OFFSCREEN_Y = 620;

export default function AuthModal() {
  const { isAuthModalVisible, closeAuthModal, login, register } = useAuth();

  const [mode, setMode] = useState<AuthMode>('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const translateY = useSharedValue(SHEET_OFFSCREEN_Y);
  const backdropOpacity = useSharedValue(0);

  useEffect(() => {
    if (isAuthModalVisible) {
      setMode('login');
      setError(null);
      setSubmitting(false);
      translateY.value = SHEET_OFFSCREEN_Y;
      backdropOpacity.value = 0;
      translateY.value = withTiming(0, {
        duration: 300,
        easing: Easing.out(Easing.cubic),
      });
      backdropOpacity.value = withTiming(1, { duration: 240 });
    }
  }, [isAuthModalVisible, translateY, backdropOpacity]);

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const resetFields = () => {
    setUsername('');
    setEmail('');
    setPassword('');
    setError(null);
  };

  const handleClose = () => {
    backdropOpacity.value = withTiming(0, { duration: 220 });
    translateY.value = withTiming(
      SHEET_OFFSCREEN_Y,
      { duration: 260, easing: Easing.in(Easing.cubic) },
      (finished) => {
        if (finished) {
          runOnJS(closeAuthModal)();
        }
      }
    );
  };

  const dragHandlers = useSwipeDownToClose(translateY, handleClose);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError(null);
  };

  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(username, email, password);
      }
      resetFields();
      handleClose();
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : 'დაფიქსირდა შეცდომა'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const submitLabel = submitting
    ? 'იტვირთება...'
    : mode === 'login'
      ? 'შესვლა'
      : 'რეგისტრაცია';

  if (!isAuthModalVisible) return null;

  return (
    <View style={[StyleSheet.absoluteFill, styles.container]}>
      <Animated.View style={[styles.backdrop, backdropStyle]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
      </Animated.View>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.avoider}
          pointerEvents="box-none"
        >
          <Animated.View style={[styles.sheet, sheetStyle]}>
            <View {...dragHandlers}>
              <View style={styles.handle} />
              <Text style={styles.title}>🎣 ფიშმეპ საქართველო</Text>
              <Text style={styles.subtitle}>
                შეინახე დაჭერილი თევზები და მოაგროვე ქულები
              </Text>
            </View>
            <Pressable
              style={styles.closeButton}
              onPress={handleClose}
              hitSlop={8}
              accessibilityLabel="დახურვა"
            >
              <Text style={styles.closeText}>✕</Text>
            </Pressable>

            <View style={styles.tabsRow}>
              <Pressable
                style={[styles.tab, mode === 'login' && styles.tabActive]}
                onPress={() => switchMode('login')}
              >
                <Text style={[styles.tabText, mode === 'login' && styles.tabTextActive]}>
                  შესვლა
                </Text>
              </Pressable>
              <Pressable
                style={[styles.tab, mode === 'register' && styles.tabActive]}
                onPress={() => switchMode('register')}
              >
                <Text
                  style={[styles.tabText, mode === 'register' && styles.tabTextActive]}
                >
                  რეგისტრაცია
                </Text>
              </Pressable>
            </View>

            {mode === 'register' ? (
              <View style={styles.field}>
                <Text style={styles.label}>მომხმარებლის სახელი</Text>
                <TextInput
                  style={styles.input}
                  value={username}
                  onChangeText={setUsername}
                  placeholder="მაგ: მეთევზე_გიო"
                  placeholderTextColor="#64748b"
                  autoCapitalize="none"
                  selectionColor="#10b981"
                />
              </View>
            ) : null}

            <View style={styles.field}>
              <Text style={styles.label}>ელ-ფოსტა</Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor="#64748b"
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
                selectionColor="#10b981"
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>პაროლი</Text>
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                placeholder="მინიმუმ 6 სიმბოლო"
                placeholderTextColor="#64748b"
                secureTextEntry
                selectionColor="#10b981"
              />
            </View>

            {error ? <Text style={styles.error}>⚠️ {error}</Text> : null}

            <Pressable
              style={[styles.submitButton, submitting && styles.submitButtonDisabled]}
              onPress={handleSubmit}
              disabled={submitting}
            >
              <Text style={styles.submitText}>{submitLabel}</Text>
            </Pressable>

            <Pressable
              style={styles.switchHint}
              onPress={() => switchMode(mode === 'login' ? 'register' : 'login')}
            >
              <Text style={styles.switchHintText}>
                {mode === 'login'
                  ? 'არ გაქვს ანგარიში? რეგისტრაცია'
                  : 'უკვე გაქვს ანგარიში? შესვლა'}
              </Text>
            </Pressable>
          </Animated.View>
        </KeyboardAvoidingView>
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
    backgroundColor: 'rgba(2, 6, 23, 0.7)',
  },
  avoider: {
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#0f172a',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 32,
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
    backgroundColor: '#334155',
    marginBottom: 12,
  },
  closeButton: {
    position: 'absolute',
    top: 14,
    right: 16,
    width: 36,
    height: 36,
    borderRadius: 999,
    backgroundColor: '#1e293b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    color: '#94a3b8',
    fontSize: 15,
    fontWeight: '700',
  },
  title: {
    color: '#f8fafc',
    fontSize: 20,
    fontWeight: '800',
  },
  subtitle: {
    color: '#94a3b8',
    fontSize: 13,
    marginTop: 4,
    marginBottom: 16,
  },
  tabsRow: {
    flexDirection: 'row',
    backgroundColor: '#1e293b',
    borderRadius: 999,
    padding: 4,
    marginBottom: 16,
  },
  tab: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabActive: {
    backgroundColor: '#10b981',
  },
  tabText: {
    color: '#94a3b8',
    fontSize: 14,
    fontWeight: '700',
  },
  tabTextActive: {
    color: '#ffffff',
  },
  field: {
    marginBottom: 12,
  },
  label: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#1e293b',
    borderRadius: 14,
    height: 48,
    paddingHorizontal: 14,
    color: '#f8fafc',
    fontSize: 15,
  },
  error: {
    color: '#f87171',
    fontSize: 13,
    marginBottom: 10,
  },
  submitButton: {
    height: 50,
    borderRadius: 999,
    backgroundColor: '#10b981',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
  },
  switchHint: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  switchHintText: {
    color: '#64748b',
    fontSize: 13,
    fontWeight: '600',
  },
});
