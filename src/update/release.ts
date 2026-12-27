/** GitHub'da yayınlanmış, telefona kurulabilir sürüm. */
export interface Release {
  version: string;
  /** APK'nın indirme adresi. */
  url: string;
}

const REPO = 'Ader-Land/cubily';
/** "latest" adresi ön sürümleri göstermez, bu yüzden liste okunur. */
export const RELEASES_URL = `https://api.github.com/repos/${REPO}/releases?per_page=10`;
const DOWNLOADS = `https://github.com/${REPO}/releases/download/`;

/** `v0.2.0` ya da `0.2.0` yazımını sayılara ayırır; başka biçimler tanınmaz. */
function parse(version: unknown): number[] | undefined {
  const match = typeof version === 'string' && /^v?(\d+)\.(\d+)\.(\d+)$/.exec(version);
  return match ? match.slice(1).map(Number) : undefined;
}

/** `a` sürümü `b` sürümünden yeni mi? */
export function isNewer(a: string, b: string): boolean {
  const [x, y] = [parse(a), parse(b)];
  if (!x || !y) {
    return false;
  }
  const at = x.findIndex((n, i) => n !== y[i]);
  return at >= 0 && x[at] > y[at];
}

/** GitHub'ın yanıtından, kurulu olandan yeni sürümlerin en yenisini seçer. */
export function newestRelease(raw: unknown, installed: string): Release | undefined {
  let newest: Release | undefined;
  for (const item of Array.isArray(raw) ? raw : []) {
    const version = parse(item?.tag_name)?.join('.');
    const assets: any[] = Array.isArray(item?.assets) ? item.assets : [];
    // Yalnızca bu deponun kendi dosyası açılır.
    const url = assets
      .map(a => a?.browser_download_url)
      .find(u => typeof u === 'string' && u.startsWith(DOWNLOADS) && u.endsWith('.apk'));
    if (version && url && !item.draft && isNewer(version, newest?.version ?? installed)) {
      newest = { version, url };
    }
  }
  return newest;
}
