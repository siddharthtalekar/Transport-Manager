import * as ImagePicker from 'expo-image-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { generateId } from './uuid';

/**
 * Pick an image from gallery and copy it into the app's document/photos directory.
 * Returns the local file URI stored in SQLite, or null if cancelled.
 */
export async function pickAndSavePhoto(): Promise<string | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    return null;
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    quality: 0.7,
  });

  if (result.canceled || result.assets.length === 0) {
    return null;
  }

  const asset = result.assets[0];
  if (!asset?.uri) return null;

  const photosDir = new Directory(Paths.document, 'photos');
  if (!photosDir.exists) {
    photosDir.create({ intermediates: true, idempotent: true });
  }

  const ext = asset.uri.split('.').pop()?.split('?')[0] ?? 'jpg';
  const destFile = new File(photosDir, `${generateId()}.${ext}`);
  const srcFile = new File(asset.uri);
  srcFile.copy(destFile);

  return destFile.uri;
}
