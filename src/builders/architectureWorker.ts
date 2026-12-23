/** One cold build per worker. No scene, canvas, live material library or storage is needed here. */
import { collectTransferables } from '../engine/geometryWorkerPool';
import { buildMasonryRecord } from './templeArchitecture';

const masonry = buildMasonryRecord();
self.postMessage(masonry, { transfer: masonry ? collectTransferables(masonry.geometries) : [] });
self.close();
