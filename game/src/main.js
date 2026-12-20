// MAILWING entry point: ?shot=<scene>&seed=N stages a screenshot scene,
// otherwise the playable game boots with the seed from the URL (or the
// dawn-run default), so a shared link flies the same course every time.
import { boot } from './game.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261220;
const shot = params.get('shot');

if (shot) {
  window.__mailwing = { run: stageShot(shot, seed), shot };
} else {
  window.__mailwing = boot(seed);
}
