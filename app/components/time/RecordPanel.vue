<script setup lang="ts">
import type { TimeEntry } from '~/types/api'

/** One time entry for the Owner: correct its times, and see what was recorded at each tap. */
const props = defineProps<{ entry: TimeEntry }>()
const emit = defineEmits<{ saved: [entry: TimeEntry] }>()

const api = useApi()
const toast = useToast()
const { busy, error, run } = useAction()
const form = reactive({
  started_at: toTimeInput(props.entry.started_at),
  ended_at: toTimeInput(props.entry.ended_at),
  reason: ''
})

/** Only what was changed: the fields have no seconds, so sending both would shift the untouched one. */
const changes = computed(() => ({
  ...(form.started_at && form.started_at !== toTimeInput(props.entry.started_at) ? { started_at: form.started_at } : {}),
  ...(form.ended_at && form.ended_at !== toTimeInput(props.entry.ended_at) ? { ended_at: form.ended_at } : {})
}))
const canSave = computed(() => Object.keys(changes.value).length > 0 && form.reason.trim() !== '')

async function save() {
  const saved = await run(() => api.patch<TimeEntry>(`/time-records/${props.entry.id}`, { ...changes.value, reason: form.reason.trim() }))
  if (saved) {
    toast.add({ title: 'Time corrected', description: 'The old times stay in the change log.', color: 'success', icon: 'i-lucide-check' })
    emit('saved', saved)
  }
}
</script>

<template>
  <div class="flex flex-col gap-7">
    <form
      class="flex flex-col gap-4"
      novalidate
      @submit.prevent="save"
    >
      <UiFormSection title="Correct the time">
        <div class="grid grid-cols-1 items-start gap-x-3 gap-y-4 sm:grid-cols-2">
          <UFormField
            label="Start"
            :error="error?.field('started_at')"
          >
            <UInput
              v-model="form.started_at"
              type="datetime-local"
              class="w-full"
            />
          </UFormField>
          <UiField
            label="End"
            info="If the next or previous entry touches this time, it moves along."
            :error="error?.field('ended_at')"
          >
            <UInput
              v-model="form.ended_at"
              type="datetime-local"
              class="w-full"
            />
          </UiField>
        </div>
        <UiField
          label="Reason"
          required
          info="The employee sees it next to the corrected time."
          :error="error?.field('reason')"
        >
          <UInput
            v-model="form.reason"
            maxlength="200"
            placeholder="Forgot to time out"
            class="w-full"
          />
        </UiField>
      </UiFormSection>
      <UButton
        type="submit"
        label="Save correction"
        color="primary"
        class="self-end"
        :loading="busy"
        :disabled="!canSave"
      />
    </form>

    <TimePunchDetails
      title="Started"
      :punch="entry.start_punch"
      empty="No tap recorded."
    />
    <TimePunchDetails
      title="Ended"
      :punch="entry.end_punch"
      :empty="entry.ended_at ? 'No tap recorded: this time was entered by hand.' : 'Not ended yet.'"
    />
  </div>
</template>
