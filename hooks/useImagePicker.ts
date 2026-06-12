import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useState } from 'react';

const MAX_DIMENSION = 900;
const COMPRESSION_QUALITY = 0.78;

export interface PickedImage {
  uri: string | null;
  error: string | null;
}

async function compressImage(uri: string, width: number, height: number): Promise<string> {
  const context = ImageManipulator.manipulate(uri);
  if (width > 0 && height > 0 && Math.max(width, height) > MAX_DIMENSION) {
    if (width >= height) {
      context.resize({ width: MAX_DIMENSION, height: null });
    } else {
      context.resize({ width: null, height: MAX_DIMENSION });
    }
  }
  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({
    format: SaveFormat.JPEG,
    compress: COMPRESSION_QUALITY,
  });
  return saved.uri;
}

export function useImagePicker() {
  const [picking, setPicking] = useState(false);

  const pickAndCompressImage = useCallback(async (): Promise<PickedImage> => {
    setPicking(true);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        return {
          uri: null,
          error: 'ფოტოებზე წვდომის ნებართვა საჭიროა. ჩართეთ ის პარამეტრებში.',
        };
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 1,
      });
      if (result.canceled || result.assets.length === 0) {
        return { uri: null, error: null };
      }
      const asset = result.assets[0];
      const compressedUri = await compressImage(asset.uri, asset.width, asset.height);
      return { uri: compressedUri, error: null };
    } catch {
      return { uri: null, error: 'ფოტოს დამუშავება ვერ მოხერხდა. სცადეთ სხვა ფოტო.' };
    } finally {
      setPicking(false);
    }
  }, []);

  return { picking, pickAndCompressImage };
}
