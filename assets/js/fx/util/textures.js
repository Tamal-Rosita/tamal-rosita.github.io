/**
 * textures.js — TextureLoader wrapper enforcing explicit nearest/linear filtering
 * and sRGB color space without mipmaps.
 */

import * as THREE from '../../../vendor/three/three.module.min.js';

/**
 * Load an image texture with explicit filtering (`'nearest'` for pixel art,
 * `'linear'` for painterly mascot/covers). Rejects cleanly on load error.
 */
export function loadPixelTexture(url, { filter = 'nearest' } = {}) {
  return new Promise((resolve, reject) => {
    if (!url) {
      reject(new Error('texture-url-missing'));
      return;
    }

    const loader = new THREE.TextureLoader();
    loader.load(
      url,
      (texture) => {
        const mode = filter === 'linear' ? THREE.LinearFilter : THREE.NearestFilter;
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.generateMipmaps = false;
        texture.minFilter = mode;
        texture.magFilter = mode;
        texture.wrapS = THREE.ClampToEdgeWrapping;
        texture.wrapT = THREE.ClampToEdgeWrapping;
        texture.needsUpdate = true;
        resolve(texture);
      },
      undefined,
      () => {
        reject(new Error(`texture-load-failed:${url}`));
      }
    );
  });
}
