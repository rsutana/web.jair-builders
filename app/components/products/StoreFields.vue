<script setup lang="ts">
import type { ProductStoreForm } from '~/utils/product-stores'

/** Levels, opening stock and own price of a product in one store: part of `ProductsProductForm`. */
defineProps<{
  unitName: string
  step: number
  /** Adding a product: asks what is on the shelf. */
  isNew: boolean
  /** The company has several stores, so this one can have its own price. */
  canPrice: boolean
  /** Shown when the store has no own price. */
  normalPrice: string
  errorOf: (field: string) => string | undefined
}>()
const row = defineModel<ProductStoreForm>({ required: true })
</script>

<template>
  <div class="flex flex-col gap-5">
    <div
      class="grid grid-cols-2 items-end gap-x-3 gap-y-5"
      :class="isNew ? 'sm:grid-cols-3' : ''"
    >
      <UiField
        :label="`Reorder at (${unitName})`"
        info="Marked Low and suggested for ordering when available stock drops below this."
        :error="errorOf('reorder_level')"
      >
        <UInputNumber
          v-model="row.reorder_level"
          :min="0"
          :step="step"
          :step-snapping="step === 1"
          placeholder="0"
          class="w-full"
        />
      </UiField>
      <UiField
        :label="`Max stock (${unitName})`"
        info="Restock up to this. Suggested order = max − available − on order."
        :error="errorOf('max_stock')"
      >
        <UInputNumber
          v-model="row.max_stock"
          :min="0"
          :step="step"
          :step-snapping="step === 1"
          placeholder="0"
          class="w-full"
        />
      </UiField>
      <UiField
        v-if="isNew"
        :label="`Opening stock (${unitName})`"
        class="max-sm:col-span-2"
        info="What's on the shelf now. Posted once as an opening balance."
        :error="errorOf('opening_qty')"
      >
        <UInputNumber
          v-model="row.opening_qty"
          :min="0"
          :step="step"
          :step-snapping="step === 1"
          placeholder="0"
          class="w-full"
        />
      </UiField>
    </div>
    <template v-if="canPrice">
      <USwitch
        v-model="row.has_own_price"
        :label="`Different price in ${row.name}`"
        :description="row.has_own_price ? undefined : `Sells at the normal price${normalPrice ? `, ${normalPrice}` : ''}.`"
      />
      <div
        v-if="row.has_own_price"
        class="grid grid-cols-2 items-end gap-x-3 gap-y-5"
      >
        <UFormField
          label="Price here"
          required
          :error="errorOf('prices.price')"
        >
          <UInput
            v-model="row.price"
            inputmode="decimal"
            class="w-full"
          />
        </UFormField>
        <UiField
          label="Minimum price here"
          info="Below this needs the Owner PIN. Blank = the price in this store."
          :error="errorOf('prices.min_price')"
        >
          <UInput
            v-model="row.min_price"
            inputmode="decimal"
            class="w-full"
            placeholder="= price"
          />
        </UiField>
      </div>
    </template>
  </div>
</template>
