import { whenNear } from './lazy';

const wall = document.querySelector<SVGSVGElement>('[data-wall]');
if (wall) whenNear(wall, () => import('./climbing/climb').then(({ initClimb }) => initClimb(wall)));

const stage = document.querySelector<HTMLElement>('[data-billiards]');
if (stage) whenNear(stage, () => import('./billiards/table').then(({ initTable }) => initTable(stage)));

const timelapse = document.querySelector<HTMLCanvasElement>('[data-timelapse]');
if (timelapse) whenNear(timelapse, () => import('./mycology/timelapse').then(({ initTimelapse }) => initTimelapse(timelapse)));

const atlas = document.querySelector<HTMLElement>('[data-atlas]');
if (atlas) whenNear(atlas, () => import('./map/map').then(({ initMap }) => initMap(atlas)));
