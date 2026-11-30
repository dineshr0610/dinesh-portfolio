<script setup lang="ts">
/**
 * Pure-CSS stand-in for NeuralCore (no WebGL): a dark sphere with an iridescent
 * ion → violet → ember rim and the orbit ring as a tilted ellipse.
 * Used on devices without WebGL, with Save-Data on, or after a lost GPU context.
 */
withDefaults(defineProps<{ variant?: 'hero' | 'mini' }>(), { variant: 'hero' })
</script>

<template>
  <div class="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
    <div class="nc-static" :class="variant">
      <div class="ring ring-a" />
      <div class="ring ring-b" />
      <div class="orb" />
    </div>
  </div>
</template>

<style scoped>
.nc-static {
  position: absolute;
  aspect-ratio: 1;
  display: grid;
  place-items: center;
}
.nc-static.hero {
  width: min(62vh, 46vw);
  right: 8%;
  top: 50%;
  transform: translateY(-50%);
}
@media (max-width: 1023px) {
  .nc-static.hero { width: min(88vw, 48vh); right: 50%; top: 8%; transform: translateX(50%); }
}
.nc-static.mini { inset: 0; width: 100%; }

.orb {
  width: 42%;
  aspect-ratio: 1;
  border-radius: 50%;
  background:
    radial-gradient(circle at 38% 32%, rgba(236, 232, 225, 0.22), transparent 18%),
    radial-gradient(circle at 50% 50%, #0b0d16 52%, transparent 70%),
    conic-gradient(from 200deg, #8e94ff, #9e73ff, #ffb46b, #8e94ff);
  box-shadow:
    0 0 60px -10px rgba(142, 148, 255, 0.55),
    0 0 120px -30px rgba(255, 180, 107, 0.35),
    inset 0 0 40px rgba(6, 7, 11, 0.9);
  animation: breathe 7s ease-in-out infinite;
}
.ring {
  position: absolute;
  inset: 4%;
  border-radius: 50%;
  border: 1px dashed rgba(236, 232, 225, 0.22);
  transform: rotateX(72deg) rotateZ(-18deg);
}
.ring-b { inset: -4%; border-style: solid; border-color: rgba(236, 232, 225, 0.07); }
@keyframes breathe { 50% { transform: scale(1.03); } }
@media (prefers-reduced-motion: reduce) { .orb { animation: none; } }
</style>
