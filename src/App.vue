<script setup lang="ts">
import PendulumSimulation from './components/PendulumSimulation.vue'
</script>

<template>
  <div class="h-screen p-4 md:p-6 overflow-hidden">
    <header class="mb-3">
      <h1 class="text-2xl md:text-3xl font-bold">Harmonic Pendulum Simulator</h1>
      <p class="text-gray-400">Vue 3 + TypeScript + Canvas + TailwindCSS</p>
    </header>
    <PendulumSimulation />
  </div>
  
</template>

<style scoped></style>
