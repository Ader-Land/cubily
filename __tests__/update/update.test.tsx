import AsyncStorage from '@react-native-async-storage/async-storage';
import React from 'react';
import { Linking } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import '../../src/i18n';
import { CHECK_INTERVAL, checkUpdate, installed } from '../../src/update/checkUpdate';
import { isNewer, newestRelease, RELEASES_URL } from '../../src/update/release';
import { UpdatePrompt } from '../../src/update/UpdatePrompt';

const apk = (version: string) =>
  `https://github.com/Ader-Land/cubily/releases/download/v${version}/cubily-${version}.apk`;
const release = (version: string, more = {}) => ({
  tag_name: `v${version}`,
  draft: false,
  prerelease: true,
  assets: [{ browser_download_url: apk(version) }],
  ...more,
});
const fetchMock = globalThis.fetch as jest.Mock;
const answer = (body: unknown, ok = true) =>
  fetchMock.mockImplementation(async () => ({ ok, json: async () => body }));
const HOUR = 60 * 60 * 1000;
const NOW = 1_800_000_000_000;

beforeEach(async () => {
  fetchMock.mockReset();
  await AsyncStorage.setItem('updateCheckedAt', '0');
});

test('sürümler sayı olarak karşılaştırılır', () => {
  expect(isNewer('0.10.0', '0.9.9')).toBe(true);
  expect(isNewer('v1.0.0', '0.99.99')).toBe(true);
  expect(isNewer('0.2.1', '0.2.0')).toBe(true);
  expect(isNewer('0.2.0', '0.2.0')).toBe(false);
  expect(isNewer('0.1.9', '0.2.0')).toBe(false);
  expect(isNewer('yeni', '0.2.0')).toBe(false);
});

test('en yeni kurulabilir sürümü seçer, ön sürümler dahil', () => {
  const list = [release('0.3.0'), release('0.10.0'), release('0.2.0')];
  expect(newestRelease(list, '0.2.0')).toEqual({ version: '0.10.0', url: apk('0.10.0') });
  expect(newestRelease(list, '0.10.0')).toBeUndefined();
});

test('taslak, dosyasız, başka adresli ve bozuk kayıtları atlar', () => {
  const list = [
    release('0.9.0', { draft: true }),
    release('0.8.0', { assets: [] }),
    release('0.7.0', { assets: [{ browser_download_url: 'https://example.com/cubily.apk' }] }),
    release('0.6.0', { tag_name: 'deneme' }),
    null,
  ];
  expect(newestRelease(list, '0.2.0')).toBeUndefined();
  expect(newestRelease({ message: 'Not Found' }, '0.2.0')).toBeUndefined();
});

test('GitHub’a en fazla 6 saatte bir sorar', async () => {
  answer([release('99.0.0')]);
  expect((await checkUpdate(NOW))?.version).toBe('99.0.0');
  expect(fetchMock).toHaveBeenCalledWith(RELEASES_URL, expect.anything());
  expect(await checkUpdate(NOW + CHECK_INTERVAL - 1)).toBeUndefined();
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(CHECK_INTERVAL).toBe(6 * HOUR);
  expect((await checkUpdate(NOW + CHECK_INTERVAL))?.version).toBe('99.0.0');
  expect(fetchMock).toHaveBeenCalledTimes(2);
  // Telefonun saati geri alınırsa sonsuza dek susmaz.
  await checkUpdate(NOW - HOUR);
  expect(fetchMock).toHaveBeenCalledTimes(3);
});

test('internet yoksa sessiz kalır ve sonraki açılışta yeniden dener', async () => {
  fetchMock.mockRejectedValue(new Error('ağ yok'));
  expect(await checkUpdate(NOW)).toBeUndefined();
  answer([release('99.0.0')]);
  expect((await checkUpdate(NOW + 1))?.version).toBe('99.0.0');
});

test('GitHub hata verirse sormaz, 6 saat bekler', async () => {
  answer({ message: 'rate limit' }, false);
  expect(await checkUpdate(NOW)).toBeUndefined();
  await checkUpdate(NOW + HOUR);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

describe('güncelleme penceresi', () => {
  let view: ReactTestRenderer.ReactTestRenderer;
  const show = () =>
    act(async () => {
      view = ReactTestRenderer.create(<UpdatePrompt />);
    });
  const texts = () =>
    view.root.findAll(n => (n.type as string) === 'Text').map(n => n.children.join(''));
  const press = (label: string) =>
    act(async () => {
      view.root.findAll(n => n.props.label === label && n.props.onPress)[0].props.onPress();
    });
  afterEach(() => act(async () => view.unmount()));

  test('yeni sürümü sorar, Güncelle APK’yı açar', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue();
    answer([release('99.0.0')]);
    await show();
    expect(texts()).toContain('Yeni sürüm hazır');
    expect(texts().join()).toContain(`Cubily 99.0.0 çıktı, sende ${installed} var.`);
    await press('Güncelle');
    expect(openURL).toHaveBeenCalledWith(apk('99.0.0'));
    expect(texts()).toEqual([]);
  });

  test('Sonra denince kapanır, güncel uygulamada hiç çıkmaz', async () => {
    answer([release('99.0.0')]);
    await show();
    await press('Sonra');
    expect(texts()).toEqual([]);
    await act(async () => view.unmount());
    await AsyncStorage.setItem('updateCheckedAt', '0');
    answer([release(installed)]);
    await show();
    expect(texts()).toEqual([]);
  });
});
