// Painted Puffland art. Meadow layers load first; cave art waits until the grotto is near.
import * as THREE from '../vendor/three/three.module.js';

const loader = new THREE.TextureLoader();

function loadOne(name) {
  const tryUrl = (url) => new Promise((resolve, reject) => {
    loader.load(url, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      resolve(tex);
    }, undefined, reject);
  });
  return tryUrl('assets/art/' + name + '.webp').catch(() => tryUrl('assets/art/' + name + '.png'));
}

export function loadMeadowArt() {
  return Promise.all([
    loadOne('sky'), loadOne('mountains'), loadOne('hills'),
    loadOne('ground_tile'), loadOne('cave_tile'), loadOne('title_bg'),
  ]).then(([sky, mountains, hills, ground, caveTile, title]) => {
    sky.wrapS = sky.wrapT = THREE.ClampToEdgeWrapping;
    mountains.wrapS = mountains.wrapT = THREE.ClampToEdgeWrapping;
    hills.wrapS = hills.wrapT = THREE.ClampToEdgeWrapping;
    title.wrapS = title.wrapT = THREE.ClampToEdgeWrapping;
    ground.wrapS = THREE.RepeatWrapping;
    ground.wrapT = THREE.ClampToEdgeWrapping;
    caveTile.wrapS = caveTile.wrapT = THREE.RepeatWrapping;
    return { sky, mountains, hills, ground, caveTile, title };
  });
}

export function loadCaveArt() {
  return Promise.all([loadOne('cave_bg'), loadOne('cave_fg_mid')]).then(([bg, fg]) => {
    bg.wrapS = bg.wrapT = THREE.ClampToEdgeWrapping;
    fg.wrapS = fg.wrapT = THREE.ClampToEdgeWrapping;
    return { bg, fg };
  });
}
