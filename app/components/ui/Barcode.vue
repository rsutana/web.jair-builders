<script setup lang="ts">
/** EAN-13 barcode as SVG (scales with its width). Renders the default slot instead when the code isn't EAN-13 / UPC-A. */
const props = withDefaults(defineProps<{ code: string | null | undefined, barHeight?: number }>(), { barHeight: 50 })

const QUIET_LEFT = 11
const QUIET_RIGHT = 7
const GUARD_RANGES: Array<[number, number]> = [[0, 3], [45, 50], [92, 95]]

const ean = computed(() => toEan13(props.code))
const bars = computed(() => {
  if (!ean.value) {
    return []
  }
  const modules = ean13Modules(ean.value)
  const runs: Array<{ x: number, width: number, height: number }> = []
  for (let start = 0; start < modules.length; start++) {
    if (modules[start] !== '1') {
      continue
    }
    let end = start
    while (modules[end + 1] === '1') {
      end++
    }
    const isGuard = GUARD_RANGES.some(([from, to]) => start >= from && start < to)
    runs.push({ x: QUIET_LEFT + start, width: end - start + 1, height: isGuard ? props.barHeight + 6 : props.barHeight })
    start = end
  }

  return runs
})
</script>

<template>
  <svg
    v-if="ean"
    :viewBox="`0 0 ${QUIET_LEFT + 95 + QUIET_RIGHT} ${barHeight + 14}`"
    role="img"
    :aria-label="`Barcode ${ean}`"
    shape-rendering="crispEdges"
    class="block h-auto w-full"
  >
    <rect
      width="100%"
      height="100%"
      fill="#fff"
    />
    <rect
      v-for="bar in bars"
      :key="bar.x"
      :x="bar.x"
      y="0"
      :width="bar.width"
      :height="bar.height"
      fill="#000"
    />
    <g
      font-family="ui-monospace, monospace"
      font-size="9"
      fill="#000"
      text-anchor="middle"
    >
      <text
        :x="QUIET_LEFT / 2"
        :y="barHeight + 13"
      >{{ ean[0] }}</text>
      <text
        :x="QUIET_LEFT + 24"
        :y="barHeight + 13"
        textLength="38"
      >{{ ean.slice(1, 7) }}</text>
      <text
        :x="QUIET_LEFT + 71"
        :y="barHeight + 13"
        textLength="38"
      >{{ ean.slice(7) }}</text>
    </g>
  </svg>
  <span v-else><slot /></span>
</template>
