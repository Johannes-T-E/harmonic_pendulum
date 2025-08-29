<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Controls } from '../controls'

const props = defineProps<{
  running: boolean
  modelValue: Controls
  presetNames?: string[]
  selectedPreset?: string
  presetName?: string
  cameraNames?: string[]
  selectedCamera?: string
  cameraName?: string
  defaults?: Controls
}>()

const emit = defineEmits<{
  (e: 'toggle'): void
  (e: 'reset'): void
  (e: 'update:modelValue', value: Controls): void
  (e: 'update:presetName', value: string): void
  (e: 'update:selectedPreset', value: string): void
  (e: 'save-preset', name: string): void
  (e: 'load-preset', name: string): void
  (e: 'delete-preset', name: string): void
  (e: 'update:cameraName', value: string): void
  (e: 'update:selectedCamera', value: string): void
  (e: 'save-camera', name: string): void
  (e: 'load-camera', name: string): void
  (e: 'delete-camera', name: string): void
  (e: 'rotate-camera', payload: { axis: 'yaw' | 'pitch'; deltaDeg: number }): void
  (e: 'fit-view'): void
}>()

const model = computed({
  get: () => props.modelValue,
  set: (v: Controls) => emit('update:modelValue', v),
})

const tabs = ['Layout', 'Appearance', 'Run', 'Timing', 'Pendulum', 'Scene', 'Camera', 'Presets'] as const
type Tab = typeof tabs[number]
const activeTab = ref<Tab>('Layout')

// lightweight search/filter (future sections will adopt this)
const filter = ref('')

// per-section Reset helper: keys must exist on Controls
function resetKeys(keys: Array<keyof Controls>) {
  const next = { ...model.value }
  const defaults = props.defaults
  if (defaults) {
    for (const k of keys) (next as any)[k] = (defaults as any)[k]
  }
  model.value = next
}
</script>

<template>
  <div class="space-y-4">
    <div>
      <input v-model="filter" type="search" placeholder="Search controls..." class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700" />
    </div>

    <div class="border-b border-gray-800" />
    <div class="flex flex-wrap gap-2">
      <button v-for="t in tabs" :key="t" class="px-3 py-1 rounded border" :class="activeTab === t ? 'bg-gray-800 border-gray-600' : 'bg-gray-900 border-gray-800 hover:border-gray-700'" @click="activeTab = t">{{ t }}</button>
    </div>

    <div v-if="activeTab === 'Layout'" class="space-y-3">
      <div class="flex items-center justify-between"><h3 class="text-sm font-semibold">General</h3><button class="text-xs px-2 py-0.5 rounded border border-gray-700" @click="resetKeys(['arrangement','swingPlane3D','projection3D','spacingRow','spacingDepth','apexSpacingAxis'])">Reset</button></div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-sm">Arrangement</label>
          <select v-model="model.arrangement" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700">
            <option value="apex">Single Apex (wave)</option>
            <option value="row">Row</option>
          </select>
        </div>
      </div>
      <div class="space-y-2">
        <label class="block text-sm">3D swing plane</label>
        <select v-model="model.swingPlane3D" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700">
          <option value="xz">XZ (left/right)</option>
          <option value="yz">YZ (in/out)</option>
        </select>
        <label class="block text-sm mt-2">3D projection</label>
        <select v-model="model.projection3D" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700">
          <option value="perspective">Perspective</option>
          <option value="isometric">Orthographic (Isometric)</option>
        </select>
        <div class="grid grid-cols-2 gap-3 mt-2">
          <div>
            <label class="block text-sm">Row spacing (px)</label>
            <input type="number" step="1" v-model.number="model.spacingRow" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700" />
          </div>
          <div>
            <label class="block text-sm">Apex spacing (px)</label>
            <input type="number" step="1" v-model.number="model.spacingDepth" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700" />
          </div>
          <div>
            <label class="block text-sm">Apex spacing axis</label>
            <select v-model="model.apexSpacingAxis" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700">
              <option value="x">X</option>
              <option value="y">Y</option>
            </select>
          </div>
        </div>
      </div>
    </div>

    <div v-if="activeTab === 'Run'" class="space-y-3">
      <div>
        <label class="block text-sm">Number of pendulums</label>
        <input type="number" min="1" step="1" v-model.number="model.numPendulums" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700" />
      </div>
      <div>
        <label class="block text-sm">Speed (cycles/sec for first pendulum)</label>
        <input type="number" step="0.001" min="0.0001" v-model.number="model.speed" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700" />
      </div>
    </div>

    <div v-if="activeTab === 'Timing'" class="space-y-3">
      <div>
        <label class="block text-sm">Timing mode</label>
        <select v-model="model.timingMode" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700">
          <option value="physics">Physics (√(g/L))</option>
          <option value="period">Custom period (s)</option>
          <option value="frequency">Custom frequency (Hz)</option>
        </select>
      </div>
      <div v-if="model.timingMode === 'period'" class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-sm">Base period (seconds)</label>
          <input type="number" step="0.01" min="0.01" v-model.number="model.periodSeconds" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700" />
        </div>
        <div>
          <label class="block text-sm">Period step (s)</label>
          <input type="number" step="0.001" v-model.number="model.periodStep" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700" />
        </div>
      </div>
      <div v-if="model.timingMode === 'frequency'" class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-sm">Base frequency (Hz, periods per second)</label>
          <input type="number" step="0.1" min="0.01" v-model.number="model.baseFrequencyHz" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700" />
        </div>
        <div>
          <label class="block text sm">Frequency step (Hz per pendulum)</label>
          <input type="number" step="0.01" v-model.number="model.frequencyStepHz" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700" />
          <p class="text-xs text-gray-400">Example: base 60 Hz, step -1 → 60, 59, 58…</p>
        </div>
      </div>
    </div>

    <div v-if="activeTab === 'Pendulum'" class="space-y-3">
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-sm">Length (px)</label>
          <input type="number" min="10" v-model.number="model.length" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700" />
        </div>
        <div>
          <label class="block text-sm">Bob size (px)</label>
          <input type="number" min="2" v-model.number="model.bobSize" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700" />
        </div>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-sm">String length mode</label>
          <select v-model="model.lengthMode" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700">
            <option value="equal">Equal</option>
            <option value="linear">Linear taper</option>
          </select>
        </div>
        <div v-if="model.lengthMode === 'linear'">
          <label class="block text-sm">End length (px)</label>
          <input type="number" min="10" v-model.number="model.lengthEnd" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700" />
        </div>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-sm">Gravity (m/s²)</label>
          <input type="number" step="0.01" min="0.1" v-model.number="model.gravity" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700" />
        </div>
        <div>
          <label class="block text-sm">Amplitude (deg)</label>
          <input type="number" step="0.1" v-model.number="model.amplitudeDeg" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700" />
        </div>
      </div>
      <div>
        <label class="block text-sm">Damping (0-1)</label>
        <input type="number" min="0" max="1" step="0.01" v-model.number="model.damping" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700" />
      </div>
    </div>

    <div v-if="activeTab === 'Appearance'" class="space-y-3">
      <div>
        <label class="block text-sm">Color mode</label>
        <select v-model="model.colorMode" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700">
          <option value="single">Single</option>
          <option value="gradient">Gradient (start → end)</option>
          <option value="rainbow">Rainbow</option>
          <option value="palette">Palette</option>
        </select>
      </div>
      <div v-if="model.colorMode === 'single'" class="grid grid-cols-1 gap-3">
        <div>
          <label class="block text-sm">Ball color</label>
          <input type="color" v-model="model.colorSingle" class="w-full h-9 rounded bg-gray-900 border border-gray-700 p-0" />
          <input type="text" v-model="model.colorSingle" class="w-full mt-1 px-2 py-1 rounded bg-gray-900 border border-gray-700 text-xs" />
        </div>
      </div>
      <div v-if="model.colorMode === 'palette'" class="grid grid-cols-1 gap-3">
        <div>
          <label class="block text-sm">Palette (comma separated hex)</label>
          <input type="text" :value="model.colorPalette.join(',')" @input="(model.colorPalette = (($event.target as HTMLInputElement).value||'').split(',').map(s=>s.trim()).filter(Boolean))" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700 text-xs" />
        </div>
      </div>
      <div v-if="model.colorMode === 'gradient'" class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-sm">Color start</label>
          <input type="color" v-model="model.colorStart" class="w-full h-9 rounded bg-gray-900 border border-gray-700 p-0" />
          <input type="text" v-model="model.colorStart" class="w-full mt-1 px-2 py-1 rounded bg-gray-900 border border-gray-700 text-xs" />
        </div>
        <div>
          <label class="block text-sm">Color end</label>
          <input type="color" v-model="model.colorEnd" class="w-full h-9 rounded bg-gray-900 border border-gray-700 p-0" />
          <input type="text" v-model="model.colorEnd" class="w-full mt-1 px-2 py-1 rounded bg-gray-900 border border-gray-700 text-xs" />
        </div>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-sm">String color</label>
          <input type="color" v-model="model.stringColor" class="w-full h-9 rounded bg-gray-900 border border-gray-700 p-0" />
          <input type="range" min="0" max="1" step="0.01" v-model.number="model.stringOpacity" class="w-full mt-1" />
          <label class="text-xs text-gray-400">Opacity: {{ model.stringOpacity.toFixed(2) }}</label>
        </div>
        <div>
          <label class="block text-sm">String width</label>
          <input type="number" min="0" step="0.5" v-model.number="model.stringWidth" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700" />
        </div>
      </div>
      <div class="grid grid-cols-2 gap-3 items-end">
        <div>
          <label class="block text-sm">Strings visible</label>
          <label class="inline-flex items-center gap-2 text-sm">
            <input type="checkbox" v-model="model.showStrings" class="accent-sky-500" />
            Show strings
          </label>
        </div>
      </div>
    </div>

    <div v-if="activeTab === 'Scene'" class="space-y-3">
      <div class="flex items-center justify-between"><h3 class="text-sm font-semibold">Background</h3><button class="text-xs px-2 py-0.5 rounded border border-gray-700" @click="resetKeys(['backgroundMode','backgroundColor','backgroundColor2','backgroundAngleDeg','environmentUrl','environmentIntensity'])">Reset</button></div>
      <div>
        <label class="block text-sm">Background mode</label>
        <select v-model="model.backgroundMode" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700">
          <option value="solid">Solid</option>
          <option value="gradient">Gradient</option>
          <option value="image">Image / Environment</option>
        </select>
      </div>
      <div v-if="model.backgroundMode === 'solid' || model.backgroundMode === 'gradient'" class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-sm">Background color</label>
          <input type="color" v-model="model.backgroundColor" class="w-full h-9 rounded bg-gray-900 border border-gray-700 p-0" />
          <input type="text" v-model="model.backgroundColor" class="w-full mt-1 px-2 py-1 rounded bg-gray-900 border border-gray-700 text-xs" />
        </div>
        <div v-if="model.backgroundMode === 'gradient'">
          <label class="block text-sm">Background color 2</label>
          <input type="color" v-model="model.backgroundColor2" class="w-full h-9 rounded bg-gray-900 border border-gray-700 p-0" />
          <input type="text" v-model="model.backgroundColor2" class="w-full mt-1 px-2 py-1 rounded bg-gray-900 border border-gray-700 text-xs" />
          <label class="block text-sm mt-2">Angle (deg)</label>
          <input type="number" step="1" v-model.number="model.backgroundAngleDeg" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700" />
        </div>
      </div>
      <div v-if="model.backgroundMode === 'image'" class="grid grid-cols-2 gap-2">
        <div class="col-span-2">
          <label class="block text-sm">Environment map URL (.hdr or image)</label>
          <input type="url" v-model="(model.environmentUrl as any)" placeholder="https://.../env.hdr" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700" />
          <p class="text-xs text-gray-400 mt-1">Tip: Use HDRI for realistic reflections. Large HDRs may impact performance.</p>
        </div>
        <div>
          <label class="block text-sm">Env intensity</label>
          <input type="number" min="0" step="0.1" v-model.number="model.environmentIntensity" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700" />
        </div>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-sm">Hemisphere light</label>
          <input type="number" min="0" step="0.05" v-model.number="model.hemisphereIntensity" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700" />
        </div>
        <div>
          <label class="block text-sm">Directional light</label>
          <input type="number" min="0" step="0.05" v-model.number="model.directionalIntensity" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700" />
        </div>
      </div>
      <div class="grid grid-cols-2 gap-3 items-end">
        <label class="inline-flex items-center gap-2 text-sm">
          <input type="checkbox" v-model="model.ballEmissive" class="accent-sky-500" />
          Neon balls (emissive)
        </label>
        <div>
          <label class="block text-sm">Emissive intensity</label>
          <input type="number" min="0" step="0.1" v-model.number="model.ballEmissiveIntensity" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700" />
        </div>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-sm">Material roughness</label>
          <input type="number" min="0" max="1" step="0.01" v-model.number="model.roughness3D" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700" />
        </div>
        <div>
          <label class="block text-sm">Material metalness</label>
          <input type="number" min="0" max="1" step="0.01" v-model.number="model.metalness3D" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700" />
        </div>
        <div class="col-span-2 grid grid-cols-2 gap-3 items-end">
          <label class="inline-flex items-center gap-2 text-sm">
            <input type="checkbox" v-model="model.cameraLight" class="accent-sky-500" />
            Camera light
          </label>
          <div>
            <label class="block text-sm">Camera light intensity</label>
            <input type="number" min="0" step="0.05" v-model.number="model.cameraLightIntensity" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700" />
          </div>
        </div>
      </div>
    </div>
  </div>

  <div v-if="activeTab === 'Presets'" class="space-y-3">
    <div class="grid grid-cols-[1fr_auto_auto] gap-2 items-end">
      <div>
        <label class="block text-sm">Preset name</label>
        <input type="text" :value="presetName ?? ''" @input="emit('update:presetName', ($event.target as HTMLInputElement).value)" placeholder="My setup" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700" />
      </div>
      <button class="px-3 py-1 rounded bg-sky-600 hover:bg-sky-500" @click="emit('save-preset', presetName ?? '')">Save</button>
      <button class="px-3 py-1 rounded bg-rose-600 hover:bg-rose-500" @click="emit('delete-preset', selectedPreset ?? '')">Delete</button>
    </div>
    <div>
      <label class="block text-sm">Load preset</label>
      <select :value="selectedPreset ?? ''" @change="emit('load-preset', ($event.target as HTMLSelectElement).value)" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700">
        <option value="" disabled>Select preset...</option>
        <option v-for="name in (presetNames ?? [])" :key="name" :value="name">{{ name }}</option>
      </select>
    </div>
  </div>

  <div v-if="activeTab === 'Camera'" class="space-y-3">
    <div class="grid grid-cols-2 gap-3 items-end">
      <label class="inline-flex items-center gap-2 text-sm">
        <input type="checkbox" v-model="model.autoRotate3D" class="accent-sky-500" />
        Auto-rotate
      </label>
      <div>
        <label class="block text-sm">Auto-rotate speed</label>
        <input type="number" step="0.1" v-model.number="model.autoRotateSpeed3D" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700" />
      </div>
    </div>
    <div class="grid grid-cols-2 gap-3">
      <div>
        <label class="block text-sm">FOV (perspective)</label>
        <input type="number" min="10" max="120" step="1" v-model.number="model.fov3D" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700" />
      </div>
      <div>
        <label class="block text-sm">Orbit damping</label>
        <input type="number" min="0" max="1" step="0.01" v-model.number="model.damping3D" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700" />
      </div>
    </div>
    <div>
      <button class="px-3 py-1 rounded bg-gray-800 border border-gray-700" @click="emit('fit-view')">Fit view</button>
    </div>
    <div class="grid grid-cols-2 gap-3 items-end">
      <div>
        <label class="block text-sm">Step angle (deg)</label>
        <input type="number" step="1" v-model.number="model.cameraStepDeg" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700" />
      </div>
      <div class="flex gap-2">
        <button class="px-3 py-1 rounded bg-gray-800 border border-gray-700" @click="emit('rotate-camera', { axis: 'yaw', deltaDeg: -model.cameraStepDeg })">Yaw −</button>
        <button class="px-3 py-1 rounded bg-gray-800 border border-gray-700" @click="emit('rotate-camera', { axis: 'yaw', deltaDeg: model.cameraStepDeg })">Yaw +</button>
      </div>
    </div>
    <div class="flex gap-2">
      <button class="px-3 py-1 rounded bg-gray-800 border border-gray-700" @click="emit('rotate-camera', { axis: 'pitch', deltaDeg: -model.cameraStepDeg })">Pitch −</button>
      <button class="px-3 py-1 rounded bg-gray-800 border border-gray-700" @click="emit('rotate-camera', { axis: 'pitch', deltaDeg: model.cameraStepDeg })">Pitch +</button>
    </div>
    <div class="grid grid-cols-[1fr_auto_auto] gap-2 items-end">
      <div>
        <label class="block text-sm">Camera view name</label>
        <input type="text" :value="cameraName ?? ''" @input="emit('update:cameraName', ($event.target as HTMLInputElement).value)" placeholder="Front isometric" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700" />
      </div>
      <button class="px-3 py-1 rounded bg-sky-600 hover:bg-sky-500" @click="emit('save-camera', cameraName ?? '')">Save</button>
      <button class="px-3 py-1 rounded bg-rose-600 hover:bg-rose-500" @click="emit('delete-camera', selectedCamera ?? '')">Delete</button>
    </div>
    <div>
      <label class="block text-sm">Load camera view</label>
      <select :value="selectedCamera ?? ''" @change="emit('load-camera', ($event.target as HTMLSelectElement).value)" class="w-full px-2 py-1 rounded bg-gray-900 border border-gray-700">
        <option value="" disabled>Select view...</option>
        <option v-for="name in (cameraNames ?? [])" :key="name" :value="name">{{ name }}</option>
      </select>
    </div>
  </div>
</template>

<style scoped>
</style>


