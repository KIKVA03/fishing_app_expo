import React from 'react';
import {
  Image,
  ImageSourcePropType,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

interface LightboxProps {
  visible: boolean;
  source: ImageSourcePropType | null;
  title?: string;
  subtitle?: string;
  onClose: () => void;
}

export default function Lightbox({ visible, source, title, subtitle, onClose }: LightboxProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        {source ? (
          <Image source={source} style={styles.image} resizeMode="contain" />
        ) : null}
        <Pressable
          style={styles.closeButton}
          onPress={onClose}
          hitSlop={8}
          accessibilityLabel="დახურვა"
        >
          <Text style={styles.closeText}>✕</Text>
        </Pressable>
        {title || subtitle ? (
          <View style={styles.caption} pointerEvents="none">
            {title ? <Text style={styles.captionTitle}>{title}</Text> : null}
            {subtitle ? <Text style={styles.captionSubtitle}>{subtitle}</Text> : null}
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.96)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: '100%',
    height: '78%',
  },
  closeButton: {
    position: 'absolute',
    top: 52,
    right: 20,
    width: 44,
    height: 44,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    color: '#f8fafc',
    fontSize: 18,
    fontWeight: '700',
  },
  caption: {
    position: 'absolute',
    bottom: 48,
    left: 24,
    right: 24,
    alignItems: 'center',
  },
  captionTitle: {
    color: '#f8fafc',
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
  captionSubtitle: {
    color: '#94a3b8',
    fontSize: 13,
    marginTop: 4,
    textAlign: 'center',
  },
});
