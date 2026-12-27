<script setup lang="ts">
import type { TimeClockStatus } from '~/types/api'

/**
 * Moving picture of what the clock is doing: a hammer at work while working, a steaming mug on break,
 * a still moon when not timed in. It runs for hours, so it can be paused (kept on this device), and it
 * stands still for people who ask their phone for less motion.
 */
defineProps<{ state: TimeClockStatus['state'] }>()

const isPaused = useLocalStorage('time-clock-scene-paused', false)

/** Static class strings so Tailwind sees them. */
const BOXES: Record<TimeClockStatus['state'], string> = {
  out: 'bg-neutral-100 text-neutral-600',
  working: 'bg-success-50',
  on_break: 'bg-warning-50'
}
</script>

<template>
  <div
    class="relative size-24 shrink-0 overflow-hidden rounded-2xl transition-colors duration-300"
    :class="BOXES[state]"
    :data-paused="isPaused || undefined"
  >
    <Transition
      name="scene"
      mode="out-in"
    >
      <svg
        v-if="state === 'working'"
        viewBox="0 0 96 96"
        class="size-full"
        aria-hidden="true"
        data-scene="working"
      >
        <rect
          x="8"
          y="72"
          width="80"
          height="12"
          rx="3"
          class="fill-warning-300"
        />
        <path
          d="M16 78h20M46 78h12M66 78h14"
          class="stroke-warning-400"
          stroke-width="1.5"
          stroke-linecap="round"
        />
        <g
          data-part="nail"
          class="fill-neutral-500"
        >
          <rect
            x="32"
            y="54"
            width="4"
            height="19"
          />
          <rect
            x="27"
            y="52"
            width="14"
            height="4"
            rx="1.5"
          />
        </g>
        <path
          d="M21 50l-8-5M20 57l-9 1M47 50l8-5M48 57l9 1"
          data-part="sparks"
          class="stroke-primary-600"
          stroke-width="3"
          stroke-linecap="round"
        />
        <g data-part="hammer">
          <rect
            x="38"
            y="35"
            width="50"
            height="8"
            rx="4"
            class="fill-primary-500"
          />
          <path
            d="M28 30a3 3 0 0 1 3-3h7a3 3 0 0 1 3 3v15h1a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H27a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1h1z"
            class="fill-secondary-500"
          />
        </g>
      </svg>

      <svg
        v-else-if="state === 'on_break'"
        viewBox="0 0 96 96"
        class="size-full"
        aria-hidden="true"
        data-scene="on_break"
      >
        <g
          class="fill-none stroke-warning-400"
          stroke-width="3.5"
          stroke-linecap="round"
        >
          <path
            d="M33 38c-5-5 5-9 0-15"
            data-part="steam"
          />
          <path
            d="M45 38c-5-5 5-9 0-15"
            data-part="steam"
          />
          <path
            d="M57 38c-5-5 5-9 0-15"
            data-part="steam"
          />
        </g>
        <path
          d="M65 51h5a8 8 0 0 1 0 16h-6"
          class="fill-none stroke-secondary-500"
          stroke-width="5"
        />
        <path
          d="M24 45h42v21a12 12 0 0 1-12 12H36a12 12 0 0 1-12-12z"
          class="fill-secondary-500"
        />
        <path
          d="M24 54h42v7H24z"
          class="fill-primary-500"
        />
        <rect
          x="16"
          y="81"
          width="58"
          height="4"
          rx="2"
          class="fill-warning-300"
        />
      </svg>

      <span
        v-else
        class="flex size-full items-center justify-center"
        data-scene="out"
      >
        <UIcon
          name="i-lucide-moon"
          class="size-10"
        />
      </span>
    </Transition>

    <!-- The whole picture is the button. Its sign shows only on hover or keyboard focus, to keep the look plain. -->
    <UButton
      v-if="state !== 'out'"
      :icon="isPaused ? 'i-lucide-play' : 'i-lucide-pause'"
      :aria-label="isPaused ? 'Play animation' : 'Pause animation'"
      color="neutral"
      variant="link"
      class="group absolute inset-0 size-full items-start justify-end p-2.5 motion-reduce:hidden"
      :ui="{ leadingIcon: 'size-4 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100' }"
      @click="isPaused = !isPaused"
    />
  </div>
</template>

<style scoped>
/* Without motion: hammer raised, steam above the mug, no sparks. */
[data-part='hammer'] {
  transform: rotate(24deg);
  transform-origin: 88px 46px;
}

[data-part='sparks'] {
  opacity: 0;
  transform-origin: 34px 54px;
}

@media (prefers-reduced-motion: no-preference) {
  [data-part='hammer'] { animation: hammer 1.5s infinite; }
  [data-part='nail'] { animation: nail 1.5s infinite; }
  [data-part='sparks'] { animation: sparks 1.5s ease-out infinite; }

  [data-part='steam'] {
    animation: steam 2.7s ease-in-out infinite;

    &:nth-child(2) { animation-delay: -0.9s; }
    &:nth-child(3) { animation-delay: -1.8s; }
  }

  [data-paused] [data-part] { animation-play-state: paused; }

  .scene-enter-active { transition: opacity 0.25s ease-out, scale 0.35s cubic-bezier(0.34, 1.56, 0.64, 1); }
  .scene-leave-active { transition: opacity 0.12s ease-in; }
  .scene-enter-from { opacity: 0; scale: 0.6; }
  .scene-leave-to { opacity: 0; }
}

/* The hit is at 35%, for all three. */
@keyframes hammer {
  0% { transform: rotate(24deg); animation-timing-function: ease-out; }
  18% { transform: rotate(28deg); animation-timing-function: ease-in; }
  35% { transform: rotate(0deg); }
  42% { transform: rotate(5deg); }
  50% { transform: rotate(0deg); animation-timing-function: ease-in-out; }
  90%, 100% { transform: rotate(24deg); }
}

@keyframes nail {
  0%, 34% { transform: translateY(0); }
  37%, 52% { transform: translateY(2px); }
  70%, 100% { transform: translateY(0); }
}

@keyframes sparks {
  0%, 34% { opacity: 0; transform: scale(0.6); }
  38% { opacity: 1; transform: scale(0.85); }
  58%, 100% { opacity: 0; transform: scale(1.25); }
}

@keyframes steam {
  0% { opacity: 0; transform: translateY(7px); }
  45% { opacity: 1; }
  100% { opacity: 0; transform: translateY(-11px); }
}
</style>
