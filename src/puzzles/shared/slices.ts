/**
 * Bir seferde hesaplanan süre. Animasyonlar ayrı iş parçacığında aktığı için takılmaz; daha
 * kısa tutulursa ekranı beklemek, hesabın kendisinden uzun sürer.
 */
const SLICE_MS = 30;
const pause = () => new Promise<void>(resolve => setTimeout(resolve, 0));

/** Uzun hesabı dilimlere böler, aralarda sırayı ekrana bırakır. */
export async function runInSlices<T>(steps: Generator<void, T>): Promise<T> {
  await pause();
  let since = Date.now();
  let step = steps.next();
  while (!step.done) {
    if (Date.now() - since > SLICE_MS) {
      await pause();
      since = Date.now();
    }
    step = steps.next();
  }
  return step.value;
}
