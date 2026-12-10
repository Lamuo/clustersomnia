/**
 * Turns a file the GM uploaded into a PIXI texture for a zone's picture or animation.
 *
 * - still image: Foundry's own `loadTexture`;
 * - video (webm, mp4): the same, then the `<video>` is looped, muted and played (WebM with alpha keeps its transparency);
 * - GIF / APNG / animated WebP: PIXI draws only the first frame of those, so the frames are decoded with the browser's
 *   `ImageDecoder` and painted one after the other on a canvas the texture reads. Without `ImageDecoder`, or for a file
 *   with a single frame, it is a still image.
 *
 * Each file is loaded once (`mediaTexture` caches by path) and shared by every sprite that shows it; `releaseMedia`
 * stops the players when the scene goes away.
 */
const VIDEO = /\.(webm|mp4|m4v|ogv)(\?.*)?$/i;
const FRAMED = /\.(gif|apng|png|webp)(\?.*)?$/i;
const TYPES = { gif: "image/gif", apng: "image/png", png: "image/png", webp: "image/webp" };

const cache = new Map();

const extension = src => src.split("?")[0].split(".").pop().toLowerCase();

async function still(src) {
  return { texture: await loadTexture(src), stop() {} };
}

async function video(src) {
  const texture = await loadTexture(src);
  const element = texture?.baseTexture?.resource?.source;
  if (element instanceof HTMLVideoElement) {
    element.loop = true;
    element.muted = true;
    element.playsInline = true;
    element.play().catch(() => {});
  }
  return { texture, stop: () => element?.pause?.() };
}

/** The frames of a GIF / APNG / animated WebP, or null when the file has just one (or the browser cannot decode it). */
async function framed(src) {
  const response = await fetch(src);
  if (!response.ok) return null;
  const blob = await response.blob();
  const type = blob.type.startsWith("image/") ? blob.type : TYPES[extension(src)];
  if (!type || !(await ImageDecoder.isTypeSupported(type))) return null;

  const decoder = new ImageDecoder({ data: await blob.arrayBuffer(), type });
  await decoder.tracks.ready;
  await decoder.completed;
  const count = decoder.tracks.selectedTrack.frameCount;
  if (!(count > 1)) {
    decoder.close();
    return null;
  }

  const first = (await decoder.decode({ frameIndex: 0 })).image;
  const canvas = document.createElement("canvas");
  canvas.width = first.displayWidth;
  canvas.height = first.displayHeight;
  const context = canvas.getContext("2d");
  context.drawImage(first, 0, 0);
  let wait = first.duration;
  first.close();

  const texture = PIXI.Texture.from(canvas);
  let index = 0;
  let timer = null;
  let stopped = false;

  const step = async () => {
    if (stopped) return;
    index = (index + 1) % count;
    try {
      const { image } = await decoder.decode({ frameIndex: index });
      if (stopped) return image.close();
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0);
      wait = image.duration;
      image.close();
      texture.baseTexture.update();
      timer = setTimeout(step, Math.max(20, (wait ?? 100000) / 1000));
    } catch (error) {
      console.warn("clustersomnia | animation stopped", src, error);
    }
  };
  timer = setTimeout(step, Math.max(20, (wait ?? 100000) / 1000));

  return {
    texture,
    stop() {
      stopped = true;
      clearTimeout(timer);
      decoder.close();
      texture.destroy(true);
    }
  };
}

async function load(src) {
  if (VIDEO.test(src)) return video(src);
  if (FRAMED.test(src) && typeof ImageDecoder === "function") {
    try {
      const animation = await framed(src);
      if (animation) return animation;
    } catch (error) {
      console.warn("clustersomnia | could not decode frames, showing it still", src, error);
    }
  }
  return still(src);
}

/** { texture, stop } for a file, or null if it cannot be loaded. */
export function mediaTexture(src) {
  if (!cache.has(src)) {
    cache.set(src, load(src).catch(error => {
      console.warn("clustersomnia | could not load", src, error);
      cache.delete(src);
      return null;
    }));
  }
  return cache.get(src);
}

/** Stops every player and forgets the files (the scene is going away). */
export function releaseMedia() {
  for (const pending of cache.values()) pending.then(media => media?.stop());
  cache.clear();
}
