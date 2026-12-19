import { EARTH_RADIUS_KM } from '#lib/scene-config.ts';
import { getPlanetScenePosition } from '#lib/utils/helio.ts';
import { equatorialToScene } from '#lib/utils/frames.ts';
import type { TrackedObject } from '../types';

/**
 * Jupiter. Volumetric mean radius from the NASA fact sheet; System III
 * prime meridian from the IAU rotation model.
 */

const JUPITER_RADIUS_KM = 69911;

export const JUPITER: TrackedObject = {
  id: 'jupiter',
  name: 'Jupiter',
  type: 'planet',
  parent: 'sun',
  offsetFn: (date, target) => getPlanetScenePosition(target, 'jupiter', date),
  rendererKind: 'planet-body',
  labelTier: 1,
  metadata: {
    subtitle: 'Fifth planet from the Sun, and the largest',
    externalId: '599',
    radius: JUPITER_RADIUS_KM / EARTH_RADIUS_KM,
    radiusKm: JUPITER_RADIUS_KM,
    textureUrl: '/textures/2k_jupiter.jpg',
    poleVec: equatorialToScene(268.056595, 64.495303),
    rotationModel: 'iau-w',
    rotationW0Deg: 284.95,
    rotationRateDegPerDay: 870.536,
    dayLength: '9h 55m',
    yearLength: '11.86 Earth years',
    description:
      'Jupiter is the largest planet in the solar system, containing more mass than all other planets combined. Its Great Red Spot is a persistent anticyclonic storm larger than Earth that has been tracked continuously since 1831.',
    facts: [
      { label: 'Mass', value: '1.898 × 10²⁷ kg' },
      { label: 'Surface gravity', value: '24.79 m/s²' },
      { label: 'Mean temperature', value: '165 K (cloud tops)' },
      { label: 'Atmosphere', value: '~90% H₂, ~10% He, traces of CH₄, NH₃, H₂O' },
      { label: 'Magnetic field', value: "Yes, strongest in the solar system (~20,000× Earth's)" }
    ],
    sources: [
      {
        name: 'NASA Planetary Fact Sheet',
        url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/'
      }
    ],
    tracking: {
      mode: 'Approximate orbit',
      source: 'JPL planetary element fit, 1800–2050'
    }
  }
};
