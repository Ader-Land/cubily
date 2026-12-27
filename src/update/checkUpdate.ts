import AsyncStorage from '@react-native-async-storage/async-storage';
import { version as installed } from '../../package.json';
import { newestRelease, type Release, RELEASES_URL } from './release';

export { installed };

const KEY = 'updateCheckedAt';
export const CHECK_INTERVAL = 6 * 60 * 60 * 1000;

let running = false;

/**
 * Yeni sürüm varsa onu verir. GitHub'a en fazla 6 saatte bir sorar. İnternet yoksa deneme
 * sayılmaz, bir sonraki açılışta yeniden denenir. Hiçbir hata uygulamayı etkilemez.
 */
export async function checkUpdate(now = Date.now()): Promise<Release | undefined> {
  if (running) {
    return undefined;
  }
  running = true;
  try {
    const last = Number(await AsyncStorage.getItem(KEY));
    // Telefonun saati geri alındıysa eski kayıt ileride kalır; o zaman beklenmez.
    if (last <= now && now - last < CHECK_INTERVAL) {
      return undefined;
    }
    const response = await fetch(RELEASES_URL, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    await AsyncStorage.setItem(KEY, String(now));
    return response.ok ? newestRelease(await response.json(), installed) : undefined;
  } catch {
    return undefined;
  } finally {
    running = false;
  }
}
