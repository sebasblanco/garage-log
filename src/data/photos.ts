import * as Crypto from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';

const PHOTOS_DIR_NAME = 'job-photos';

function photosDirectory(): Directory {
  const dir = new Directory(Paths.document, PHOTOS_DIR_NAME);
  if (!dir.exists) {
    dir.create({ intermediates: true });
  }
  return dir;
}

export async function savePickedPhoto(sourceUri: string): Promise<string> {
  const dir = photosDirectory();
  const extension = sourceUri.split('.').pop()?.split('?')[0] || 'jpg';
  const destination = new File(dir, `${Crypto.randomUUID()}.${extension}`);
  const source = new File(sourceUri);
  await source.copy(destination);
  return destination.uri;
}

export async function deletePhotoFile(filePath: string): Promise<void> {
  try {
    const file = new File(filePath);
    if (file.exists) {
      file.delete();
    }
  } catch {
    // File already gone or inaccessible — nothing left to clean up.
  }
}
