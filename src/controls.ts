export type Controls = {
  // Layout
  arrangement: 'row' | 'apex'
  swingPlane3D: 'xz' | 'yz'
  projection3D: 'perspective' | 'isometric'
  spacingRow: number
  spacingDepth: number
  apexSpacingAxis: 'x' | 'y'

  // Run
  numPendulums: number
  speed: number

  // Timing
  timingMode: 'physics' | 'period' | 'frequency'
  periodSeconds: number
  periodStep: number
  baseFrequencyHz: number
  frequencyStepHz: number

  // Pendulum
  lengthMode: 'equal' | 'linear'
  length: number
  lengthEnd: number
  amplitudeDeg: number
  gravity: number
  damping: number

  // Appearance (balls)
  colorMode: 'single' | 'gradient' | 'rainbow' | 'palette'
  colorSingle: string
  colorStart: string
  colorEnd: string
  colorPalette: string[]
  colorHueShiftPerSec: number
  bobSize: number
  roughness3D: number
  metalness3D: number
  ballEmissive: boolean
  ballEmissiveIntensity: number
  // Back-compat
  neonBalls: boolean
  emissiveIntensity: number

  // Strings
  showStrings: boolean
  // 3D strings appearance
  stringColor: string
  stringOpacity: number
  stringWidth: number
  // 3D
  stringColor3D: string
  stringOpacity3D: number
  stringRadius3D: number

  // Scene
  backgroundMode: 'solid' | 'gradient' | 'image'
  backgroundColor: string
  backgroundColor2: string
  backgroundAngleDeg: number
  environmentUrl?: string
  environmentIntensity?: number
  hemisphereIntensity: number
  hemisphereColor: string
  directionalIntensity: number
  directionalColor: string
  cameraLight: boolean
  cameraLightIntensity: number

  // Camera
  autoRotate3D: boolean
  autoRotateSpeed3D: number
  fov3D: number
  damping3D: number
  cameraStepDeg: number

  // Trails/FX
  trails3D: boolean
  afterimageStrength3D: number
  bloomStrength3D: number
  bloomThreshold3D: number
  bloomRadius3D: number
  exposure3D?: number

  // Presets/meta
  presetName?: string
  version: number
}

export function createDefaultControls(): Controls {
  return {
    // Layout
    arrangement: 'apex',
    swingPlane3D: 'xz',
    projection3D: 'perspective',
    spacingRow: 40,
    spacingDepth: 40,
    apexSpacingAxis: 'x',

    // Run
    numPendulums: 20,
    speed: 1,

    // Timing
    timingMode: 'physics',
    periodSeconds: 2,
    periodStep: 0.03,
    baseFrequencyHz: 60,
    frequencyStepHz: -1,

    // Pendulum
    lengthMode: 'equal',
    length: 180,
    lengthEnd: 180,
    amplitudeDeg: 15,
    gravity: 9.81,
    damping: 0.0,

    // Appearance (balls)
    colorMode: 'rainbow',
    colorSingle: '#22d3ee',
    colorStart: '#22d3ee',
    colorEnd: '#f472b6',
    colorPalette: ['#22d3ee', '#a78bfa', '#f472b6', '#f59e0b', '#10b981'],
    colorHueShiftPerSec: 0,
    bobSize: 10,
    roughness3D: 0.35,
    metalness3D: 0.05,
    ballEmissive: false,
    ballEmissiveIntensity: 1.5,
    neonBalls: false,
    emissiveIntensity: 1.5,

    // Strings
    showStrings: true,
    stringColor: '#94a3b8',
    stringOpacity: 0.35,
    stringWidth: 2,
    stringColor3D: '#94a3b8',
    stringOpacity3D: 0.35,
    stringRadius3D: 0.1,

    // Scene
    backgroundMode: 'solid',
    backgroundColor: '#0b0f19',
    backgroundColor2: '#0b0f19',
    backgroundAngleDeg: 0,
    environmentUrl: undefined,
    environmentIntensity: 1.0,
    hemisphereIntensity: 0.8,
    hemisphereColor: '#ffffff',
    directionalIntensity: 0.6,
    directionalColor: '#ffffff',
    cameraLight: false,
    cameraLightIntensity: 0.5,

    // Camera
    autoRotate3D: false,
    autoRotateSpeed3D: 1.0,
    fov3D: 45,
    damping3D: 0.1,
    cameraStepDeg: 15,

    // Trails/FX
    trails3D: false,
    afterimageStrength3D: 0.8,
    bloomStrength3D: 0.8,
    bloomThreshold3D: 0.0,
    bloomRadius3D: 0.2,
    exposure3D: 1.2,

    // Presets/meta
    version: 1,
  }
}

export const SCHEMA_VERSION = 1 as const

export function migrateControls(input: unknown): Controls {
  const defaults = createDefaultControls()
  if (!input || typeof input !== 'object') return defaults
  const data = input as Partial<Controls> & Record<string, any>
  const merged: Controls = {
    ...defaults,
    ...(data as any),
  }
  // Backward compatibility: map older emissive flags if present
  if (typeof (data as any).neonBalls === 'boolean') {
    merged.ballEmissive = (data as any).ballEmissive ?? (data as any).neonBalls
  }
  if (typeof (data as any).emissiveIntensity === 'number') {
    merged.ballEmissiveIntensity = (data as any).ballEmissiveIntensity ?? (data as any).emissiveIntensity
  }
  // Map apex axis 'z' -> 'y'
  if ((data as any).apexSpacingAxis === 'z') merged.apexSpacingAxis = 'y'
  // Ensure arrays are arrays
  if (!Array.isArray(merged.colorPalette)) merged.colorPalette = defaults.colorPalette.slice()
  // Clamp values
  merged.ballEmissiveIntensity = Math.max(0, Math.min(merged.ballEmissiveIntensity ?? 1.5, 3))
  merged.hemisphereIntensity = Math.max(0, merged.hemisphereIntensity)
  merged.directionalIntensity = Math.max(0, merged.directionalIntensity)
  merged.stringOpacity = Math.max(0, Math.min(1, merged.stringOpacity))
  merged.stringOpacity3D = Math.max(0, Math.min(1, merged.stringOpacity3D))
  merged.version = SCHEMA_VERSION
  return merged
}


