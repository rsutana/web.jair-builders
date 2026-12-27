<script setup lang="ts">
import type { TimePunch } from '~/types/api'

/** What was recorded at one tap: time, place, phone and IP address. */
const props = defineProps<{ title: string, punch: TimePunch | null | undefined, empty: string }>()

const drift = computed(() => props.punch ? clockDrift(props.punch) : 0)
const mapUrl = computed(() => props.punch ? `https://www.google.com/maps?q=${props.punch.latitude},${props.punch.longitude}` : '')
</script>

<template>
  <UiFormSection :title="title">
    <p
      v-if="!punch"
      class="text-muted"
    >
      {{ empty }}
    </p>
    <dl
      v-else
      class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2.5 text-[15px] [&>dd]:font-semibold [&>dt]:text-muted"
    >
      <dt>Tapped</dt>
      <dd>{{ punch.type_label }}, {{ clockDateTime(punch.punched_at) }}</dd>
      <template v-if="Math.abs(drift) >= 2">
        <dt>Phone clock</dt>
        <dd class="text-warning">
          {{ Math.abs(drift) }} min {{ drift > 0 ? 'ahead' : 'behind' }}
        </dd>
      </template>
      <dt>Location</dt>
      <dd>
        <NuxtLink
          :to="mapUrl"
          target="_blank"
          rel="noopener noreferrer"
          external
          class="text-secondary-500 underline underline-offset-4"
        >Open map</NuxtLink>
        <span
          v-if="punch.location_accuracy_m !== null"
          class="font-normal text-muted"
        > within {{ punch.location_accuracy_m }} m</span>
      </dd>
      <dt>Phone</dt>
      <dd>
        {{ [punch.device_model, punch.platform].filter(Boolean).join(' · ') || 'Unknown model' }}
        <span
          v-if="punch.device_id"
          class="block text-sm font-normal text-muted"
        >ID {{ punch.device_id.slice(0, 8) }}</span>
        <span
          v-if="punch.user_agent"
          class="block text-sm font-normal wrap-break-word text-muted"
        >{{ punch.user_agent }}</span>
      </dd>
      <dt>IP address</dt>
      <dd>{{ punch.ip_address ?? '—' }}</dd>
    </dl>
  </UiFormSection>
</template>
