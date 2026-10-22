import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveProjectOverview } from '../src/lib/project-overview';
import type { AssetData, BuildingData } from '../src/lib/types';
const asset = (url: string, nodes: string[] = []): AssetData => ({ id: url, name: url, type: 'GLB', url, metadata: { nodes } });
const building = (id: string, url: string): BuildingData => ({ id, name: id, slug: id, floorCount: 1, description: '', floors: [], modelAsset: asset(url) });
test('matches all buildings to the overview from the same export', () => {
  const buildings = [building('a', '/models/demo/v2/models/building_a.glb'), building('b', '/models/demo/v2/models/building_b.glb')];
  const current = asset('/models/demo/v2/models/project.glb', ['Building_A', 'Building_B']);
  const old = asset('/models/demo/v1/models/project.glb', ['Building_A', 'Building_B']);
  assert.deepEqual(resolveProjectOverview([old, current], buildings), { url: current.url, buildings: [{ nodeName: 'Building_A', buildingId: 'a' }, { nodeName: 'Building_B', buildingId: 'b' }] });
  assert.equal(resolveProjectOverview([old], buildings), null);
  assert.equal(resolveProjectOverview([asset(current.url, ['Building_A'])], buildings), null);
  assert.equal(resolveProjectOverview([current], []), null);
  assert.equal(resolveProjectOverview([], buildings), null);
});
