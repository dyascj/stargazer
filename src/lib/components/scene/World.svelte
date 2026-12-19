<script lang="ts">
  import { T, useTask } from '@threlte/core';
  import { TRACKED_OBJECTS } from '#lib/registry/registry.ts';
  import { isPlanetBody } from '#lib/registry/types.ts';
  import { selection } from '#lib/stores/selection.ts';
  import { iss } from '#lib/stores/iss.ts';
  import { tiangong } from '#lib/stores/tiangong.ts';
  import { advanceSimTime, simTime } from '#lib/stores/simTime.ts';
  import { activeLaunch, showGrid, showOrbits, showStarLabels, showStars } from '#lib/stores/ui.ts';
  import BodyMarkers from './BodyMarkers.svelte';
  import CameraRig from './CameraRig.svelte';
  import CometTail from './CometTail.svelte';
  import EclipticGrid from './EclipticGrid.svelte';
  import IssModel from './IssModel.svelte';
  import LaunchSite from './LaunchSite.svelte';
  import OrbitLines from './OrbitLines.svelte';
  import PlanetBody from './PlanetBody.svelte';
  import SatelliteFootprint from './SatelliteFootprint.svelte';
  import StarLabels from './StarLabels.svelte';
  import Starfield from './Starfield.svelte';
  import Sun from './Sun.svelte';
  import { updateBodyPositions } from './bodyState';

  const earth = TRACKED_OBJECTS.find((body) => body.id === 'earth')!;
  const worlds = TRACKED_OBJECTS.filter((body) => isPlanetBody(body) && body.id !== 'earth');
  const comets = TRACKED_OBJECTS.filter((body) => body.type === 'comet');

  // One simulation instant and one set of body positions per frame, before the camera moves.
  useTask('simulation-clock', (dt) => advanceSimTime(dt * 1000));
  useTask('bodies', () => updateBodyPositions($simTime), { after: 'simulation-clock' });
</script>

<CameraRig />

{#if $showStars}<Starfield />{/if}
{#if $showStarLabels}<StarLabels />{/if}
{#if $showGrid}<EclipticGrid />{/if}

<Sun />
<T.AmbientLight intensity={0.3} />

<PlanetBody object={earth}>
  <IssModel />
  {#if $showOrbits && $selection === 'iss'}<SatelliteFootprint store={iss} />{/if}
  {#if $showOrbits && $selection === 'tiangong'}<SatelliteFootprint store={tiangong} />{/if}
  {#if $activeLaunch?.site}
    {@const { latitude, longitude } = $activeLaunch.site}
    <LaunchSite {latitude} {longitude} />
  {/if}
</PlanetBody>
{#each worlds as body (body.id)}<PlanetBody object={body} />{/each}
{#each comets as comet (comet.id)}<CometTail object={comet} />{/each}

<OrbitLines />
<BodyMarkers />
