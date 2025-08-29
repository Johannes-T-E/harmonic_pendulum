<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'

type Pendulum = {
  length: number
  bobSize: number
  gravity: number
  amplitudeRad: number
  damping: number
  periodSeconds: number
  color: string
}

const props = defineProps<{
  width: number
  height: number
  pendulums: Pendulum[]
  running: boolean
  timeScale?: number
  arrangement?: 'row' | 'apex'
  showStrings?: boolean
  swingPlane3D?: 'xz' | 'yz'
  projection?: 'perspective' | 'isometric'
}>()

const container = ref<HTMLDivElement | null>(null)
let renderer: THREE.WebGLRenderer | null = null
let scene: THREE.Scene | null = null
let camera: THREE.PerspectiveCamera | null = null
let controls: OrbitControls | null = null
let colorNeedsUpdate = true
let rafId: number | null = null
let startMs = 0
let pausedAt = 0
let composer: EffectComposer | null = null
let renderPass: RenderPass | null = null
let bloomPass: UnrealBloomPass | null = null

type Item = {
  anchor: THREE.Vector3
  swingAxis: THREE.Vector3
  line: THREE.Line
  bob: THREE.Mesh
  pendulum: Pendulum
}
let items: Item[] = []
let orthoViewSize = 800
let orthoCenter = new THREE.Vector3(0, 0, 0)

function computeAnchorFor(index: number, count: number): { x: number; z: number } {
  const u = count <= 1 ? 0.5 : index / (count - 1)
  const row = (window as any).__hp_spacing_row ?? 40
  const depth = (window as any).__hp_spacing_depth ?? 40
  const axis = (window as any).__hp_apex_axis ?? 'x'
  if (props.arrangement === 'row') {
    const xOffset = (u - 0.5) * row * (count - 1)
    return { x: xOffset, z: 0 }
  }
  // apex arrangement
  return axis === 'x'
    ? { x: (u - 0.5) * depth * (count - 1), z: 0 }
    : { x: 0, z: (u - 0.5) * depth * (count - 1) }
}

function computeBounds() {
  const plane = props.swingPlane3D ?? 'xz'
  let minX = Infinity, maxX = -Infinity
  let minY = -Infinity, maxY = Infinity
  let minZ = Infinity, maxZ = -Infinity
  let maxLen = 0
  const pCount = props.pendulums.length
  for (let i = 0; i < pCount; i += 1) {
    const p = props.pendulums[i]
    maxLen = Math.max(maxLen, p.length + p.bobSize)
  }
  // anchors distribution
  for (let i = 0; i < pCount; i += 1) {
    const { x: xOffset, z: zOffset } = computeAnchorFor(i, pCount)
    const anchorX = xOffset
    const anchorZ = zOffset
    if (plane === 'xz') {
      minX = Math.min(minX, anchorX - maxLen)
      maxX = Math.max(maxX, anchorX + maxLen)
      minZ = Math.min(minZ, anchorZ)
      maxZ = Math.max(maxZ, anchorZ)
    } else {
      minX = Math.min(minX, anchorX)
      maxX = Math.max(maxX, anchorX)
      minZ = Math.min(minZ, anchorZ - maxLen)
      maxZ = Math.max(maxZ, anchorZ + maxLen)
    }
  }
  minY = -maxLen
  maxY = 0
  const centerX = (minX + maxX) / 2
  const centerY = (minY + maxY) / 2
  const centerZ = (minZ + maxZ) / 2
  orthoCenter.set(centerX, centerY, centerZ)
  const width = Math.max(1, maxX - minX)
  const height = Math.max(1, maxY - minY)
  orthoViewSize = Math.max(width, height) * 1.2
}

function buildScene(fit: boolean = false) {
  if (!container.value) return
  // Dispose existing
  const prevCameraPos = camera ? camera.position.clone() : null
  const prevCameraUp = camera ? camera.up.clone() : null
  const prevTarget = controls ? controls.target.clone() : null
  const prevOrtho = (camera && (camera as any).isOrthographicCamera)
    ? {
        left: (camera as THREE.OrthographicCamera).left,
        right: (camera as THREE.OrthographicCamera).right,
        top: (camera as THREE.OrthographicCamera).top,
        bottom: (camera as THREE.OrthographicCamera).bottom,
      }
    : null
  if (renderer) {
    renderer.dispose()
    container.value.innerHTML = ''
  }

  scene = new THREE.Scene()
  const bgHex = (window as any).__hp_bg ?? '#0b0f19'
  scene.background = new THREE.Color(bgHex)

  const useOrtho = props.projection === 'isometric'
  if (useOrtho) {
    if (fit || !prevOrtho) computeBounds()
    camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -5000, 5000)
    camera.position.set(400, 400, 400)
  } else {
    camera = new THREE.PerspectiveCamera(45, props.width / props.height, 0.1, 5000)
    camera.position.set(0, 260, 460)
  }
  if (prevCameraPos) {
    camera.position.copy(prevCameraPos)
    if (prevCameraUp) camera.up.copy(prevCameraUp)
  } else {
    // default handled above
  }

  renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.setSize(props.width, props.height)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.0
  renderer.physicallyCorrectLights = true
  container.value.appendChild(renderer.domElement)

  controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  if (prevTarget) {
    controls.target.copy(prevTarget)
    controls.update()
  }
  // Fit orthographic frustum to content
  if (useOrtho) {
    const aspect = props.width / props.height
    if (prevOrtho && !fit) {
      // preserve previous frustum, only adapt aspect by scaling horizontally
      const prevWidth = prevOrtho.right - prevOrtho.left
      const prevHeight = prevOrtho.top - prevOrtho.bottom
      const newWidth = prevHeight * aspect
      const centerX = (prevOrtho.left + prevOrtho.right) / 2
      const centerY = (prevOrtho.top + prevOrtho.bottom) / 2
      ;(camera as THREE.OrthographicCamera).left = centerX - newWidth / 2
      ;(camera as THREE.OrthographicCamera).right = centerX + newWidth / 2
      ;(camera as THREE.OrthographicCamera).top = centerY + prevHeight / 2
      ;(camera as THREE.OrthographicCamera).bottom = centerY - prevHeight / 2
    } else {
      ;(camera as THREE.OrthographicCamera).left = -aspect * orthoViewSize * 0.5
      ;(camera as THREE.OrthographicCamera).right = aspect * orthoViewSize * 0.5
      ;(camera as THREE.OrthographicCamera).top = orthoViewSize * 0.5
      ;(camera as THREE.OrthographicCamera).bottom = -orthoViewSize * 0.5
      // Only recenter target on initial fit or if explicitly requested
      if (!prevTarget || fit) {
        controls.target.copy(orthoCenter)
        controls.update()
      }
    }
    ;(camera as THREE.OrthographicCamera).updateProjectionMatrix()
  }

  // Light
  const hemi = new THREE.HemisphereLight(0xffffff, 0x202020, (window as any).__hp_hemi ?? 0.8)
  scene.add(hemi)
  const dir = new THREE.DirectionalLight(0xffffff, (window as any).__hp_dir ?? 0.6)
  dir.position.set(200, 300, 200)
  scene.add(dir)
  if ((window as any).__hp_cam_light) {
    const camLight = new THREE.DirectionalLight(0xffffff, (window as any).__hp_cam_light_int ?? 0.5)
    camLight.position.copy(camera.position)
    camLight.target.position.copy(controls.target)
    scene.add(camLight)
    scene.add(camLight.target)
  }

  // Postprocessing (Bloom)
  composer = new EffectComposer(renderer)
  renderPass = new RenderPass(scene, camera as any)
  composer.addPass(renderPass)
  const bloomStrength = (window as any).__hp_bloom ?? 0.8
  const bloomRadius = 0.2
  const bloomThreshold = 0.0
  bloomPass = new UnrealBloomPass(new THREE.Vector2(props.width, props.height), bloomStrength, bloomRadius, bloomThreshold)
  composer.addPass(bloomPass)

  // Apex bar
  const barGeom = new THREE.BufferGeometry()
  const bar = new Float32Array([ -400, 0, 0, 400, 0, 0 ])
  barGeom.setAttribute('position', new THREE.BufferAttribute(bar, 3))
  const barMat = new THREE.LineBasicMaterial({ color: 0x0b1220, linewidth: 4 })
  const barLine = new THREE.Line(barGeom, barMat)
  scene.add(barLine)

  // Build items
  items.forEach((it) => {
    if (it.line) {
      it.line.geometry.dispose()
      ;(it.line.material as THREE.Material).dispose()
      scene!.remove(it.line)
    }
    it.bob.geometry.dispose()
    ;(it.bob.material as THREE.Material).dispose()
    scene!.remove(it.bob)
  })
  items = []

  const pCount = props.pendulums.length
  // place anchors using spacing settings
  for (let i = 0; i < pCount; i += 1) {
    const { x: xOffset, z: zOffset } = computeAnchorFor(i, pCount)
    const anchor = new THREE.Vector3(xOffset, 0, zOffset)
    // All swing in the X direction, vertical along Y; separated along Z (depth)
    const swingAxis = new THREE.Vector3(0, 0, 1)

    const lineGeom = new THREE.BufferGeometry()
    lineGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array([anchor.x, anchor.y, anchor.z, anchor.x, -props.pendulums[i].length, anchor.z]), 3))
  const lineHex = (window as any).__hp_str_color ?? '#94a3b8'
  const lineOpacity = (window as any).__hp_str_opacity ?? 0.35
  const line = new THREE.Line(
    lineGeom,
    new THREE.LineBasicMaterial({ color: new THREE.Color(lineHex), transparent: true, opacity: (props.showStrings ?? true) ? lineOpacity : 0.0 })
  )
    if (props.showStrings ?? true) scene.add(line)

    const bobGeom = new THREE.SphereGeometry(props.pendulums[i].bobSize, 28, 20)
    const color = new THREE.Color(props.pendulums[i].color)
    const isNeon = (window as any).__hp_neon ?? false
    // Clamp emissive intensity to avoid blown-out glow
    const emissiveIntensity = Math.max(0, Math.min( (window as any).__hp_emissive ?? 1.5, 3.0 ))
    const roughness = (window as any).__hp_roughness ?? 0.35
    const metalness = (window as any).__hp_metalness ?? 0.05
    const bobMat = new THREE.MeshStandardMaterial({ color, roughness: isNeon ? Math.min(roughness, 0.15) : roughness, metalness, emissive: isNeon ? color.clone() : new THREE.Color(0x000000), emissiveIntensity })
    const bob = new THREE.Mesh(bobGeom, bobMat)
    if (isNeon) {
      const glowGeom = new THREE.SphereGeometry(props.pendulums[i].bobSize * 1.6, 20, 20)
      const glowMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })
      const glow = new THREE.Mesh(glowGeom, glowMat)
      bob.add(glow)
    }
    scene.add(bob)

    items.push({ anchor, swingAxis, line, bob, pendulum: props.pendulums[i] })
  }
}

function updateFrame(nowMs: number) {
  if (!renderer || !scene || !camera) return
  const elapsed = (nowMs - startMs) / 1000
  const t = elapsed * (props.timeScale ?? 1)

  for (let i = 0; i < items.length; i += 1) {
    const it = items[i]
    const p = it.pendulum
    const omegaFromPeriod = p.periodSeconds && p.periodSeconds > 0 ? (2 * Math.PI) / p.periodSeconds : null
    const omega = omegaFromPeriod ?? Math.sqrt(p.gravity / p.length)
    const theta = p.amplitudeRad * Math.cos(omega * t) * Math.exp(-p.damping * t)

    // alternate swing planes to avoid collisions
    const plane = props.swingPlane3D ?? 'xz'
    const y = p.length * Math.cos(theta)
    const x = plane === 'xz' ? it.anchor.x + p.length * Math.sin(theta) : it.anchor.x
    const z = plane === 'xz' ? it.anchor.z : it.anchor.z + p.length * Math.sin(theta)

    it.bob.position.set(x, -y, z)
    // ensure color is synced with prop on HMR/prop updates
    if (colorNeedsUpdate) {
      (it.bob.material as THREE.MeshStandardMaterial).color = new THREE.Color(p.color)
    }
    if (it.line) {
      const pos = it.line.geometry.getAttribute('position') as THREE.BufferAttribute
      pos.setXYZ(0, it.anchor.x, it.anchor.y, it.anchor.z)
      pos.setXYZ(1, x, -y, z)
      pos.needsUpdate = true
      // live update line color/opacity from globals
      const mat = it.line.material as THREE.LineBasicMaterial
      const hex = (window as any).__hp_str_color ?? '#94a3b8'
      const opacity = (window as any).__hp_str_opacity ?? 0.35
      mat.color = new THREE.Color(hex)
      mat.opacity = (props.showStrings ?? true) ? opacity : 0.0
      mat.transparent = true
      mat.needsUpdate = true
    }
  }

  colorNeedsUpdate = false
  controls?.update()
  if (composer) composer.render()
  else renderer.render(scene, camera)
}

function loop(ts: number) {
  if (startMs === 0) startMs = ts
  updateFrame(ts)
  rafId = requestAnimationFrame(loop)
}

function start() {
  if (rafId != null) return
  if (pausedAt) {
    const resumeAt = performance.now()
    const pausedDuration = resumeAt - pausedAt
    startMs += pausedDuration
    pausedAt = 0
  } else {
    startMs = 0
  }
  rafId = requestAnimationFrame(loop)
}

function stop() {
  if (rafId != null) cancelAnimationFrame(rafId)
  rafId = null
  pausedAt = performance.now()
}

function reset() {
  startMs = 0
  pausedAt = 0
}

onMounted(() => {
  buildScene()
  if (props.running) start()

  const onResize = () => {
    if (!renderer || !camera) return
    renderer.setSize(props.width, props.height)
    if ((camera as any).isPerspectiveCamera) {
      ;(camera as THREE.PerspectiveCamera).aspect = props.width / props.height
      ;(camera as THREE.PerspectiveCamera).updateProjectionMatrix()
    } else {
      const aspect = props.width / props.height
      ;(camera as THREE.OrthographicCamera).left = -aspect * orthoViewSize * 0.5
      ;(camera as THREE.OrthographicCamera).right = aspect * orthoViewSize * 0.5
      ;(camera as THREE.OrthographicCamera).top = orthoViewSize * 0.5
      ;(camera as THREE.OrthographicCamera).bottom = -orthoViewSize * 0.5
      ;(camera as THREE.OrthographicCamera).updateProjectionMatrix()
    }
  }
  window.addEventListener('resize', onResize)
  const onSnap = (e: Event) => {
    const detail = (e as CustomEvent).detail as { view: 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom' }
    if (!camera || !controls) return
    const dist = 460
    const up = new THREE.Vector3(0, 1, 0)
    if (detail.view === 'front') camera.position.set(0, 0.57 * dist, dist)
    if (detail.view === 'back') camera.position.set(0, 0.57 * dist, -dist)
    if (detail.view === 'left') camera.position.set(-dist, 0.57 * dist, 0)
    if (detail.view === 'right') camera.position.set(dist, 0.57 * dist, 0)
    if (detail.view === 'top') camera.position.set(0, dist, 0.0001)
    if (detail.view === 'bottom') camera.position.set(0, -dist, 0.0001)
    camera.up.copy(up)
    controls.target.set(0, 0, 0)
    controls.update()
  }
  window.addEventListener('viewcube:snap', onSnap as EventListener)
  const onRebuild = () => buildScene()
  window.addEventListener('hp:rebuild', onRebuild)
  const onRotate = (e: Event) => {
    if (!camera || !controls) return
    const { axis, deltaDeg } = (e as CustomEvent).detail as { axis: 'yaw' | 'pitch'; deltaDeg: number }
    const delta = THREE.MathUtils.degToRad(deltaDeg)
    const toTarget = new THREE.Vector3().subVectors(controls.target, camera.position)
    const dist = toTarget.length()
    const dir = toTarget.normalize()
    const right = new THREE.Vector3().crossVectors(dir, camera.up).normalize()
    let rotAxis = axis === 'yaw' ? camera.up.clone().normalize() : right
    const q = new THREE.Quaternion().setFromAxisAngle(rotAxis, -delta)
    const newDir = dir.clone().applyQuaternion(q)
    camera.position.copy(controls.target.clone().sub(newDir.multiplyScalar(dist)))
    camera.lookAt(controls.target)
    controls.update()
  }
  window.addEventListener('hp:camera-rotate', onRotate as EventListener)
  const onCamSaveReq = (e: Event) => {
    if (!camera || !controls) return
    const name = (e as CustomEvent).detail.name as string
    const data = {
      position: [camera.position.x, camera.position.y, camera.position.z] as [number, number, number],
      target: [controls.target.x, controls.target.y, controls.target.z] as [number, number, number],
      up: [camera.up.x, camera.up.y, camera.up.z] as [number, number, number],
    }
    const raw = localStorage.getItem('hp:cameras')
    const store = raw ? JSON.parse(raw) : {}
    store[name] = data
    localStorage.setItem('hp:cameras', JSON.stringify(store))
    window.dispatchEvent(new CustomEvent('hp:camera-saved', { detail: { name, data } }))
  }
  window.addEventListener('hp:camera-save-request', onCamSaveReq as EventListener)
  const onCamLoad = (e: Event) => {
    if (!camera || !controls) return
    const { position, target, up } = (e as CustomEvent).detail as { position: [number, number, number]; target: [number, number, number]; up: [number, number, number] }
    camera.position.set(position[0], position[1], position[2])
    controls.target.set(target[0], target[1], target[2])
    camera.up.set(up[0], up[1], up[2])
    controls.update()
  }
  window.addEventListener('hp:camera-load', onCamLoad as EventListener)
  onUnmounted(() => window.removeEventListener('resize', onResize))
  onUnmounted(() => window.removeEventListener('viewcube:snap', onSnap as EventListener))
  onUnmounted(() => window.removeEventListener('hp:rebuild', onRebuild))
  onUnmounted(() => window.removeEventListener('hp:camera-rotate', onRotate as EventListener))
  onUnmounted(() => window.removeEventListener('hp:camera-save-request', onCamSaveReq as EventListener))
  onUnmounted(() => window.removeEventListener('hp:camera-load', onCamLoad as EventListener))
})

watch(
  () => [props.width, props.height],
  () => {
    colorNeedsUpdate = true
    buildScene(false)
  },
)
watch(
  () => [props.arrangement, props.showStrings, props.swingPlane3D],
  () => {
    colorNeedsUpdate = true
    buildScene(false)
  },
)
watch(
  () => props.projection,
  () => {
    colorNeedsUpdate = true
    buildScene(false)
  },
)

watch(
  () => props.pendulums,
  () => {
    colorNeedsUpdate = true
    buildScene()
  },
  { deep: true }
)

watch(
  () => props.running,
  (running) => {
    if (running) start()
    else stop()
  }
)

defineExpose({ reset })
</script>

<template>
  <div ref="container" class="rounded overflow-hidden border border-gray-800" :style="{ width: width + 'px', height: height + 'px' }" />
</template>

<style scoped></style>


