<script setup lang="ts">
import { computed, reactive, ref, watch, onMounted, onUnmounted } from 'vue'
import PendulumControls from './PendulumControls.vue'
import { type Controls, createDefaultControls, migrateControls, SCHEMA_VERSION } from '../controls'
import PendulumDisplay3D from './PendulumDisplay3D.vue'
import ViewCube from './ViewCube.vue'

const running = ref(true)
const width = ref(900)
const height = ref(560)
const showPanel = ref(true)
const mainAreaRef = ref<HTMLDivElement | null>(null)
const isFullscreen = ref(false)
let resizeObserver: ResizeObserver | null = null

const state = reactive<Controls>(createDefaultControls())

const pendulums = computed(() => {
  const list = [] as Array<{
    length: number
    bobSize: number
    gravity: number
    amplitudeRad: number
    damping: number
    periodSeconds: number
    color: string
  }>
  const baseLen = Math.max(20, state.length)
  const baseAmp = (state.amplitudeDeg * Math.PI) / 180

  for (let i = 0; i < state.numPendulums; i += 1) {
    let len = baseLen
    if (state.lengthMode === 'linear') {
      const t = i / Math.max(1, state.numPendulums - 1)
      len = Math.round(baseLen * (1 - t) + state.lengthEnd * t)
    }
    const amp = baseAmp
    const t = i / Math.max(1, state.numPendulums - 1)
    let color: string
    if (state.colorMode === 'single') {
      color = state.colorSingle
    } else if (state.colorMode === 'palette') {
      const palette = state.colorPalette.length ? state.colorPalette : ['#22d3ee']
      color = palette[i % palette.length]
    } else if (state.colorMode === 'rainbow') {
      const hue = Math.floor(t * 360)
      const { r, g, b } = hslToRgb(hue / 360, 0.9, 0.6)
      color = rgbToHex(r, g, b)
    } else {
      const c1 = hexToRgb(state.colorStart)
      const c2 = hexToRgb(state.colorEnd)
      const r = Math.round(c1.r * (1 - t) + c2.r * t)
      const g = Math.round(c1.g * (1 - t) + c2.g * t)
      const b = Math.round(c1.b * (1 - t) + c2.b * t)
      color = rgbToHex(r, g, b)
    }
    let periodSeconds = 0
    if (state.timingMode === 'period') {
      periodSeconds = Math.max(0.001, state.periodSeconds + i * state.periodStep)
    } else if (state.timingMode === 'frequency') {
      const f = Math.max(0.001, state.baseFrequencyHz + i * state.frequencyStepHz)
      periodSeconds = 1 / f
    } else {
      periodSeconds = 0
    }
    list.push({
      length: len,
      bobSize: state.bobSize,
      gravity: state.gravity,
      amplitudeRad: amp,
      damping: state.damping,
      periodSeconds,
      color,
    })
  }
  return list
})

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const parsed = hex.replace('#', '')
  const bigint = parseInt(parsed, 16)
  const r = (bigint >> 16) & 255
  const g = (bigint >> 8) & 255
  const b = bigint & 255
  return { r, g, b }
}
function hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
  const c = (1 - Math.abs(2 * l - 1)) * s
  const x = c * (1 - Math.abs(((h * 6) % 2) - 1))
  const m = l - c / 2
  let r1 = 0, g1 = 0, b1 = 0
  if (h < 1 / 6) { r1 = c; g1 = x; b1 = 0 }
  else if (h < 2 / 6) { r1 = x; g1 = c; b1 = 0 }
  else if (h < 3 / 6) { r1 = 0; g1 = c; b1 = x }
  else if (h < 4 / 6) { r1 = 0; g1 = x; b1 = c }
  else if (h < 5 / 6) { r1 = x; g1 = 0; b1 = c }
  else { r1 = c; g1 = 0; b1 = x }
  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
  }
}
function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => n.toString(16).padStart(2, '0')
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`
}

const displayRef = ref<InstanceType<typeof PendulumDisplay3D> | null>(null)
// const threeRef = ref<InstanceType<typeof PendulumDisplay3D> | null>(null)

function toggle() {
  running.value = !running.value
}
function reset() {
  displayRef.value?.reset()
}

function onSnap(view: 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom') {
  // Relay snap intent via a global event the 3D view listens to
  window.dispatchEvent(new CustomEvent('viewcube:snap', { detail: { view } }))
}

// Bridge UI lighting/background/neon to 3D renderer via globals (simple prop tunnel)
watch(
  () => [
    state.backgroundColor,
    state.hemisphereIntensity,
    state.directionalIntensity,
    state.hemisphereColor,
    state.directionalColor,
    state.ballEmissive,
    state.ballEmissiveIntensity,
    state.neonBalls,
    state.emissiveIntensity,
    state.environmentUrl,
    state.environmentIntensity,
    state.bloomStrength3D,
    state.bloomThreshold3D,
    state.bloomRadius3D,
    state.exposure3D,
    state.stringColor,
    state.stringOpacity,
    state.stringWidth,
    state.roughness3D,
    state.metalness3D,
    state.cameraLight,
    state.cameraLightIntensity,
    state.stringColor3D,
    state.stringOpacity3D,
    state.stringRadius3D,
    state.autoRotate3D,
    state.autoRotateSpeed3D,
    state.fov3D,
    state.damping3D,
  ],
  () => {
    ;(window as any).__hp_bg = state.backgroundColor
    ;(window as any).__hp_hemi = state.hemisphereIntensity
    ;(window as any).__hp_dir = state.directionalIntensity
    ;(window as any).__hp_hemi_color = state.hemisphereColor
    ;(window as any).__hp_dir_color = state.directionalColor
    ;(window as any).__hp_neon = state.ballEmissive || state.neonBalls
    ;(window as any).__hp_emissive = state.ballEmissiveIntensity ?? state.emissiveIntensity
    ;(window as any).__hp_bloom_strength = state.bloomStrength3D
    ;(window as any).__hp_bloom_threshold = state.bloomThreshold3D
    ;(window as any).__hp_bloom_radius = state.bloomRadius3D
    ;(window as any).__hp_env_url = state.environmentUrl
    ;(window as any).__hp_env_intensity = state.environmentIntensity
    ;(window as any).__hp_bg_mode = state.backgroundMode
    ;(window as any).__hp_bg2 = state.backgroundColor2
    ;(window as any).__hp_bg_angle = state.backgroundAngleDeg
    ;(window as any).__hp_str_color = state.stringColor
    ;(window as any).__hp_str_opacity = state.stringOpacity
    ;(window as any).__hp_str_width = state.stringWidth
    ;(window as any).__hp_str3d_color = state.stringColor3D
    ;(window as any).__hp_str3d_opacity = state.stringOpacity3D
    ;(window as any).__hp_str3d_radius = state.stringRadius3D
    ;(window as any).__hp_roughness = state.roughness3D
    ;(window as any).__hp_metalness = state.metalness3D
    ;(window as any).__hp_cam_light = state.cameraLight
    ;(window as any).__hp_cam_light_int = state.cameraLightIntensity
    ;(window as any).__hp_auto_rotate = state.autoRotate3D
    ;(window as any).__hp_auto_rotate_speed = state.autoRotateSpeed3D
    ;(window as any).__hp_fov = state.fov3D
    ;(window as any).__hp_damping = state.damping3D
    ;(window as any).__hp_exposure = state.exposure3D ?? 1.2
    window.dispatchEvent(new Event('hp:rebuild'))
  },
  { immediate: true }
)

// Spacing bridge
watch(
  () => [state.spacingRow, state.spacingDepth],
  () => {
    ;(window as any).__hp_spacing_row = state.spacingRow
    ;(window as any).__hp_spacing_depth = state.spacingDepth
    window.dispatchEvent(new Event('hp:rebuild'))
  },
  { immediate: true }
)
watch(
  () => state.apexSpacingAxis,
  () => {
    ;(window as any).__hp_apex_axis = state.apexSpacingAxis
    window.dispatchEvent(new Event('hp:rebuild'))
  },
  { immediate: true }
)
function updateCanvasSize() {
  const el = mainAreaRef.value
  if (!el) return
  width.value = Math.max(200, Math.floor(el.clientWidth))
  height.value = Math.max(200, Math.floor(el.clientHeight))
}

onMounted(() => {
  updateCanvasSize()
  resizeObserver = new ResizeObserver(() => updateCanvasSize())
  if (mainAreaRef.value) resizeObserver.observe(mainAreaRef.value)
  const onFsChange = () => {
    isFullscreen.value = !!document.fullscreenElement
    updateCanvasSize()
  }
  document.addEventListener('fullscreenchange', onFsChange)
    // URL share load (?s= base64url of Controls)
    try {
      const params = new URLSearchParams(location.search)
      const shared = params.get('s')
      if (shared) {
        const base64 = shared.replace(/-/g, '+').replace(/_/g, '/')
        const json = decodeURIComponent(escape(atob(base64)))
        const parsed = JSON.parse(json)
        const migrated = migrateControls(parsed)
        Object.assign(state, migrated)
      }
    } catch {
      // ignore share errors
    }
  onUnmounted(() => {
    resizeObserver?.disconnect()
    document.removeEventListener('fullscreenchange', onFsChange)
  })
})

function toggleFullscreen() {
  const el = mainAreaRef.value
  if (!el) return
  if (!document.fullscreenElement) el.requestFullscreen().catch(() => {})
  else document.exitFullscreen().catch(() => {})
}

// Presets store
const savedConfigs = ref<Record<string, Controls>>({})
const presetName = ref('')
const cameraName = ref('')
// Camera presets
const savedCameras = ref<Record<string, { position: [number, number, number]; target: [number, number, number]; up: [number, number, number] }>>({})
function loadSavedConfigs() {
  try {
    const raw = localStorage.getItem('hp:configs')
    savedConfigs.value = raw ? JSON.parse(raw) : {}
    const rawCam = localStorage.getItem('hp:cameras')
    savedCameras.value = rawCam ? JSON.parse(rawCam) : {}
  } catch {
    savedConfigs.value = {}
    savedCameras.value = {}
  }
}
function persistConfigs() {
  localStorage.setItem('hp:configs', JSON.stringify(savedConfigs.value))
}
function persistCameras() {
  localStorage.setItem('hp:cameras', JSON.stringify(savedCameras.value))
}
function saveCurrentPreset() {
  if (!presetName.value) return
  const copy = JSON.parse(JSON.stringify(state)) as Controls
  copy.version = SCHEMA_VERSION
  savedConfigs.value[presetName.value] = copy
  persistConfigs()
}
function loadPreset(name: string) {
  const cfg = savedConfigs.value[name]
  if (!cfg) return
  const migrated = migrateControls(cfg)
  Object.assign(state, migrated)
}
function deletePreset(name: string) {
  delete savedConfigs.value[name]
  persistConfigs()
}
onMounted(loadSavedConfigs)

// Listen for saved camera notifications to refresh list in UI
onMounted(() => {
  const onSaved = (_e: Event) => {
    try {
      const raw = localStorage.getItem('hp:cameras')
      savedCameras.value = raw ? JSON.parse(raw) : {}
    } catch {
      // ignore
    }
  }
  window.addEventListener('hp:camera-saved', onSaved as EventListener)
  onUnmounted(() => window.removeEventListener('hp:camera-saved', onSaved as EventListener))
})

// Camera controls via events
function onRotateCamera(payload: { axis: 'yaw' | 'pitch'; deltaDeg: number }) {
  window.dispatchEvent(new CustomEvent('hp:camera-rotate', { detail: payload }))
}
function saveCamera(name?: string) {
  if (!name) return
  window.dispatchEvent(new CustomEvent('hp:camera-save-request', { detail: { name } }))
}
function loadCamera(name?: string) {
  if (!name) return
  const cam = savedCameras.value[name]
  if (!cam) return
  window.dispatchEvent(new CustomEvent('hp:camera-load', { detail: cam }))
}
function deleteCamera(name?: string) {
  if (!name) return
  delete savedCameras.value[name]
  persistCameras()
}

function fitView() {
  window.dispatchEvent(new CustomEvent('hp:rebuild', { detail: { fit: true } }))
}
</script>

<template>
  <div class="grid grid-rows-[auto_1fr] h-[calc(100vh-4.5rem)] md:h-[calc(100vh-3.5rem)] gap-3">
    <div class="flex items-center justify-end">
      <button class="px-3 py-1 rounded bg-gray-800 border border-gray-700" @click="showPanel = !showPanel">{{ showPanel ? 'Hide' : 'Show' }} Controls</button>
    </div>

    <div class="grid md:grid-cols-[1fr] gap-4 overflow-hidden relative">
      <aside v-show="showPanel" class="absolute right-2 top-2 bottom-2 z-20 p-4 rounded bg-gray-900/95 backdrop-blur border border-gray-800 w-[360px] overflow-auto">
        <PendulumControls
          v-model="state"
          :running="running"
          :preset-names="Object.keys(savedConfigs)"
          :selected-preset="(state as any).__selectedPreset || ''"
          :preset-name="presetName"
          :camera-names="Object.keys(savedCameras)"
          :selected-camera="(state as any).__selectedCamera || ''"
          :camera-name="cameraName"
          :defaults="createDefaultControls()"
          @update:presetName="(v: string) => presetName = v"
          @update:cameraName="(v: string) => cameraName = v"
          @save-preset="(name: string) => { presetName = name || presetName; saveCurrentPreset() }"
          @load-preset="(name: string) => { (state as any).__selectedPreset = name; loadPreset(name); }"
          @delete-preset="(name: string) => { deletePreset(name) }"
          @rotate-camera="onRotateCamera"
          @fit-view="fitView"
          @save-camera="(name: string) => { cameraName = name || cameraName; saveCamera(cameraName) }"
          @load-camera="(name: string) => { (state as any).__selectedCamera = name; loadCamera(name) }"
          @delete-camera="(name: string) => { deleteCamera(name) }"
        />
      </aside>
      <main ref="mainAreaRef" class="relative rounded bg-gray-950 border border-gray-800 overflow-hidden">
        <PendulumDisplay3D
          ref="displayRef"
          :width="width"
          :height="height"
          :pendulums="pendulums"
          :running="running"
          :time-scale="state.speed"
          :arrangement="state.arrangement"
          :show-strings="state.showStrings"
          :swing-plane-3-d="state.swingPlane3D"
          :projection="state.projection3D"
        />
        <div class="absolute right-4 top-4 z-10 pointer-events-none">
        <ViewCube :size="100" @snap="onSnap" />
      </div>
        <div class="absolute left-4 top-4 z-10 flex gap-2">
          <button class="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500" @click="toggle()">{{ running ? 'Pause' : 'Play' }}</button>
          <button class="px-3 py-1 rounded bg-sky-600 hover:bg-sky-500" @click="reset()">Reset</button>
          <button class="px-3 py-1 rounded bg-gray-800 border border-gray-700" @click="toggleFullscreen()">{{ isFullscreen ? 'Exit' : 'Fullscreen' }}</button>
        </div>
      </main>
    </div>
  </div>
  <p class="text-xs text-gray-400 mt-2">Formula: θ(t) = θ₀ · cos(√(g/L) · t) · e^(−damping·t)</p>
  <p class="text-xs text-gray-500">Note: For small angles; damping optional.</p>
  <div class="mt-4 flex flex-wrap gap-2 text-xs text-gray-400">
    <span class="px-2 py-1 rounded bg-gray-900 border border-gray-800">Play/Pause</span>
    <span class="px-2 py-1 rounded bg-gray-900 border border-gray-800">Reset</span>
    <span class="px-2 py-1 rounded bg-gray-900 border border-gray-800">Drag sliders to adjust</span>
  </div>
  <div v-if="!running" class="mt-3 text-amber-300 text-sm">Simulation paused</div>
  <div v-else class="mt-3 text-emerald-300 text-sm">Simulation running</div>
  
</template>

<style scoped></style>


