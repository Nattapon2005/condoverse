import { useGLTF, useTexture } from "@react-three/drei";

// Failed Suspense loads are cached too. Clear only this view's resources before retrying.
export function clearViewAssets(models: string[], textures: string[]) {
  models.forEach(url => useGLTF.clear(url));
  textures.forEach(url => useTexture.clear(url));
}
