<script setup lang="ts">
import type { ActionResult, OwnerAuthorization, RequiredAuthorization, Sale } from '~/types/api'
import type { ApiError } from '~/utils/api-error'

const props = defineProps<{ sale: Sale }>()
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ voided: [sale: Sale, number: string] }>()

const api = useApi()
const auth = useAuthStore()
const reason = ref<string | null>(null)
const pinOpen = ref(false)
const busy = ref(false)
const error = ref<ApiError | null>(null)

watch(open, (value) => {
  if (value) {
    reason.value = null
    error.value = null
  }
})

const reasons = ['Wrong items rung up', 'Customer cancelled', 'Duplicate sale', 'Payment failed'].map(label => ({ value: label, label }))
const { find } = useLookups()
const needsPin = computed(() => !auth.canApprove && (find('authorization-actions', 'void')?.is_pin_required ?? true))
const requirement = computed<RequiredAuthorization[]>(() => [{
  action: 'void',
  action_label: 'Void',
  message: `Void ${props.sale.number} (${peso(props.sale.total)}): every item goes back to stock. The sale stays on record as Voided.`,
  context: { sale_id: props.sale.id },
  amount: props.sale.total
}])

function go() {
  if (needsPin.value) {
    open.value = false
    pinOpen.value = true

    return
  }
  post([])
}

async function post(granted: OwnerAuthorization[]) {
  busy.value = true
  error.value = null
  try {
    const result = await api.post<ActionResult<Sale>>(`/sales/${props.sale.id}/void`, { reason: reason.value, authorization_ids: granted.map(a => a.id) })
    open.value = false
    emit('voided', result.data, result.number)
  } catch (caught) {
    error.value = caught as ApiError
    open.value = true
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="`Void ${sale.number}?`"
    :description="`Reverses the whole sale (${peso(sale.total)}) and puts every item back in stock.`"
  >
    <template #body>
      <div class="flex flex-col gap-3">
        <span class="text-[15px] font-semibold">Reason</span>
        <UiChipGroup
          v-model="reason"
          :options="reasons"
          look="tile"
          label="Void reason"
        />
        <p class="text-sm text-muted">
          {{ auth.canApprove ? 'Logged with your name and the reason.' : 'Clerks can void same-day sales only, with the Owner PIN.' }}
        </p>
        <UAlert
          v-if="error"
          color="error"
          variant="soft"
          :title="error.message"
        />
      </div>
    </template>
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton
          label="Keep the sale"
          color="neutral"
          variant="outline"
          size="xl"
          @click="open = false"
        />
        <UButton
          :label="needsPin ? 'Continue to Owner PIN' : 'Void sale'"
          color="error"
          size="xl"
          :disabled="!reason"
          :loading="busy"
          @click="go"
        />
      </div>
    </template>
  </UModal>
  <AppOwnerPinModal
    v-model:open="pinOpen"
    title="Owner authorization: void"
    :requirements="requirement"
    :reasons="[]"
    :preset-reason="reason"
    @authorized="post"
  />
</template>
