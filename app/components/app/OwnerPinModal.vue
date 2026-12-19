<script setup lang="ts">
import type { OwnerAuthorization, RequiredAuthorization } from '~/types/api'
import { pressKey } from '~/utils/keypad'
import type { KeypadKey } from '~/utils/keypad'

/**
 * The Owner types their PIN on the clerk's screen. One PIN entry approves every listed
 * requirement (each becomes its own logged AUTH-… record).
 */
const props = withDefaults(defineProps<{
  requirements: RequiredAuthorization[]
  reasons: string[]
  title?: string
  /** Use this reason and skip the reason chips (e.g. the void reason already chosen). */
  presetReason?: string | null
}>(), { title: 'Owner authorization', presetReason: null })

const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ authorized: [authorizations: OwnerAuthorization[]], cancel: [] }>()

const api = useApi()
const reason = ref<string | null>(null)
const pin = ref('')
const message = ref('')
const isError = ref(false)
const { busy, error, run } = useAction()

watch(open, (value) => {
  if (value) {
    reason.value = props.presetReason
    pin.value = ''
    message.value = ''
    isError.value = false
  }
})

const reasonOptions = computed(() => props.reasons.map(label => ({ value: label, label })))
/** Phones: reasons side by side, so the PIN pad fits on the screen with them. */
const isPhone = useMediaQuery('(max-width: 639px)')
const pad = useTemplateRef<HTMLElement>('pad')
const ready = computed(() => reason.value !== null && !busy.value)
const prompt = computed(() => message.value || (reason.value ? 'Owner enters PIN' : 'Pick a reason first'))
const keys: KeypadKey[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫']

async function press(key: KeypadKey) {
  if (!ready.value) {
    return
  }
  pin.value = pressKey(pin.value, key, { maxLength: 4, allowDecimal: false })
  message.value = ''
  isError.value = false

  if (pin.value.length === 4) {
    await submit()
  }
}

async function submit() {
  const granted = await run(async () => {
    const list: OwnerAuthorization[] = []

    for (const need of props.requirements) {
      list.push(await api.post<OwnerAuthorization>('/authorizations', {
        pin: pin.value,
        action: need.action,
        reason: reason.value,
        context: need.context,
        amount: need.amount
      }))
    }

    return list
  })
  if (granted) {
    emit('authorized', granted)
    open.value = false
  } else if (error.value) {
    message.value = error.value.message
    isError.value = true
    pin.value = ''
  }
}

/** Small phones: once there is a reason, bring the PIN pad above the fold. */
watch(ready, (isReady) => {
  const body = pad.value?.closest('[data-slot="body"]')
  if (isReady && isPhone.value) body?.scrollTo({ top: body.scrollHeight, behavior: 'smooth' })
}, { flush: 'post' })

function cancel() {
  open.value = false
  emit('cancel')
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="title"
    :dismissible="false"
    :close="false"
    :ui="{ content: 'max-w-2xl' }"
  >
    <template #body>
      <div class="grid gap-4 sm:grid-cols-[1fr_280px] sm:gap-6">
        <div class="flex flex-col gap-4">
          <ul class="flex flex-col gap-2">
            <li
              v-for="(need, index) in requirements"
              :key="index"
              class="flex gap-2 rounded-xl bg-primary-50 px-3 py-2 text-sm text-ink sm:p-3 sm:text-[15px]"
            >
              <UIcon
                name="i-lucide-shield-alert"
                class="mt-0.5 size-5 shrink-0 text-warning"
              />
              <span>{{ need.message }}</span>
            </li>
          </ul>
          <div
            v-if="!presetReason"
            class="flex flex-col gap-2"
          >
            <span class="text-[15px] font-semibold">Reason</span>
            <UiChipGroup
              v-model="reason"
              :options="reasonOptions"
              look="tile"
              :columns="isPhone ? 2 : 1"
              :compact="isPhone"
              label="Reason"
            />
          </div>
          <p
            v-else
            class="text-[15px] text-muted"
          >
            Reason: <strong class="text-ink">{{ presetReason }}</strong>
          </p>
        </div>

        <div class="flex flex-col gap-3">
          <div
            class="flex justify-center gap-3"
            role="img"
            :aria-label="`${pin.length} of 4 digits entered`"
          >
            <span
              v-for="i in 4"
              :key="i"
              class="size-5 rounded-full border-2 border-secondary-500"
              :class="i <= pin.length ? 'bg-secondary-500' : 'bg-default'"
            />
          </div>
          <p
            class="min-h-5 text-center text-sm sm:min-h-10"
            :class="isError ? 'font-semibold text-error' : 'text-muted'"
            role="status"
          >
            {{ prompt }}
          </p>
          <div
            ref="pad"
            class="grid grid-cols-3 gap-2"
            :class="ready ? '' : 'opacity-40'"
          >
            <UButton
              v-for="key in keys"
              :key="key"
              :aria-label="key === '⌫' ? 'Delete' : key === 'C' ? 'Clear' : key"
              :disabled="!ready"
              color="neutral"
              variant="outline"
              class="h-12 justify-center bg-default font-display text-2xl font-bold sm:h-16"
              @click="press(key)"
            >
              <UIcon
                v-if="key === '⌫'"
                name="i-lucide-delete"
                class="size-7"
              />
              <span v-else>{{ key }}</span>
            </UButton>
          </div>
          <UProgress
            v-if="busy"
            animation="carousel"
            size="xs"
          />
        </div>
      </div>
    </template>
    <template #footer>
      <div class="flex w-full justify-between gap-2">
        <span class="text-xs text-muted sm:text-sm">Logged with the Owner’s name and the reason. 3 wrong PINs lock the pad for 5 minutes.</span>
        <UButton
          label="Cancel"
          color="neutral"
          variant="outline"
          @click="cancel"
        />
      </div>
    </template>
  </UModal>
</template>
