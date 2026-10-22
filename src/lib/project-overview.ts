import type { AssetData, BuildingData } from './types';

export type ProjectOverviewData = {
  url: string;
  buildings: { nodeName: string; buildingId: string }[];
};

/** Only match an overview to building files from the same exported version. */
export function resolveProjectOverview(assets: AssetData[], buildings: BuildingData[]): ProjectOverviewData | null {
  for (const asset of assets) {
    if (!asset.url.endsWith('/models/project.glb')) continue;
    const base = asset.url.slice(0, -'project.glb'.length);
    const nodes = asset.metadata?.nodes;
    if (!Array.isArray(nodes)) continue;
    const mapped = buildings.flatMap(building => {
      const url = building.modelAsset?.url;
      if (!url?.startsWith(base)) return [];
      const match = /^building_([a-z0-9]+)\.glb$/i.exec(url.slice(base.length));
      const nodeName = match ? 'Building_' + match[1].toUpperCase() : '';
      return nodeName && nodes.includes(nodeName) ? [{ nodeName, buildingId: building.id }] : [];
    });
    if (mapped.length === buildings.length && mapped.length > 0) return { url: asset.url, buildings: mapped };
  }
  return null;
}
