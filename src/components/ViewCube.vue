<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import * as THREE from 'three'

const props = defineProps<{ size?: number }>()
const emit = defineEmits<{ (e: 'snap', view: 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom'): void }>()

const container = ref<HTMLDivElement | null>(null)
let renderer: THREE.WebGLRenderer | null = null
let scene: THREE.Scene | null = null
let camera: THREE.OrthographicCamera | null = null
let cube: THREE.Mesh | null = null

function build() {
  if (!container.value) return
  const s = props.size ?? 96
  // cleanup
  if (renderer) {
    renderer.dispose()
    container.value.innerHTML = ''
  }

  scene = new THREE.Scene()
  scene.background = new THREE.Color(0x000000)

  camera = new THREE.OrthographicCamera(-s / 2, s / 2, s / 2, -s / 2, 0.1, 1000)
  camera.position.set(150, 120, 200)
  camera.lookAt(0, 0, 0)

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.setSize(s, s)
  container.value.appendChild(renderer.domElement)

  const geo = new THREE.BoxGeometry(60, 60, 60)
  // distinct face colors
  const materials = [
    new THREE.MeshBasicMaterial({ color: 0x3b82f6 }), // right
    new THREE.MeshBasicMaterial({ color: 0xef4444 }), // left
    new THREE.MeshBasicMaterial({ color: 0x10b981 }), // top
    new THREE.MeshBasicMaterial({ color: 0xf59e0b }), // bottom
    new THREE.MeshBasicMaterial({ color: 0x22d3ee }), // front (positive Z)
    new THREE.MeshBasicMaterial({ color: 0xa855f7 }), // back (negative Z)
  ]
  cube = new THREE.Mesh(geo, materials)
  scene.add(cube)

  const light = new THREE.AmbientLight(0xffffff, 0.9)
  scene.add(light)

  renderer.setAnimationLoop(() => {
    renderer!.render(scene!, camera!)
  })

  // click handling
  const raycaster = new THREE.Raycaster()
  const mouse = new THREE.Vector2()
  renderer.domElement.addEventListener('pointerdown', (e) => {
    const rect = renderer!.domElement.getBoundingClientRect()
    mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
    mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
    raycaster.setFromCamera(mouse, camera!)
    const intersects = raycaster.intersectObject(cube!, false)
    if (intersects.length > 0) {
      const face = intersects[0].face
      if (!face) return
      // determine dominant axis of face normal in world space
      const normal = face.normal.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(cube!.matrixWorld))
      const axes: Array<{ axis: 'x' | 'y' | 'z'; sign: number; value: number }> = [
        { axis: 'x', sign: Math.sign(normal.x), value: Math.abs(normal.x) },
        { axis: 'y', sign: Math.sign(normal.y), value: Math.abs(normal.y) },
        { axis: 'z', sign: Math.sign(normal.z), value: Math.abs(normal.z) },
      ]
      axes.sort((a, b) => b.value - a.value)
      const top = axes[0]
      if (top.axis === 'z') emit('snap', top.sign >= 0 ? 'front' : 'back')
      else if (top.axis === 'x') emit('snap', top.sign >= 0 ? 'right' : 'left')
      else emit('snap', top.sign >= 0 ? 'top' : 'bottom')
    }
  })
}

onMounted(build)
onUnmounted(() => {
  if (renderer) renderer.dispose()
})
</script>

<template>
  <div ref="container" class="pointer-events-auto"></div>
  
</template>

<style scoped>
</style>


