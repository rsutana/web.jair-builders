<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'

export interface SideNavItem {
  value: string
  label: string
  to: RouteLocationRaw
  icon: string
  /** Small number at the end of the row, e.g. items waiting for review. */
  count?: number
}
export interface SideNavGroup {
  label: string
  items: SideNavItem[]
  /** Open item of this group, for panels where every group has its own choice (filters). Wins over the `active` prop. */
  active?: string
}

/**
 * White card on the left that switches sections of a back-office page: grouped links, an icon each.
 * It never scrolls by itself: it stays under the page header when the window is tall enough, else it
 * scrolls with the page. Below xl it is one button naming the open section (or the choice of every
 * group), stuck under the header, that drops the same links down.
 */
const props = defineProps<{ label: string, groups: SideNavGroup[], active?: string }>()

const nav = useTemplateRef<HTMLElement>('nav')
const isOpen = ref(false)
const menuId = useId()
const current = computed(() => props.groups.flatMap(group => group.items.filter(item => isActive(group, item))))
/** What the button says after the first choice. */
const currentRest = computed(() => current.value.slice(1).map(item => item.label))

function isActive(group: SideNavGroup, item: SideNavItem): boolean {
  return (group.active ?? props.active) === item.value
}

onClickOutside(nav, () => {
  isOpen.value = false
})
</script>

<template>
  <nav
    ref="nav"
    :aria-label="label"
    class="z-10 max-xl:sticky max-xl:top-(--ui-header-height) max-xl:-mx-4 max-xl:-my-2 max-xl:bg-concrete max-xl:px-4 max-xl:py-2 sm:max-xl:-mx-8 sm:max-xl:px-8 xl:self-start xl:[@media(min-height:640px)]:sticky xl:[@media(min-height:640px)]:top-[calc(var(--ui-header-height)+1.5rem)] print:hidden"
    @keydown.esc="isOpen = false"
  >
    <button
      type="button"
      class="flex h-12 w-full items-center gap-3 rounded-xl bg-default px-3 text-left text-[15px] font-semibold text-secondary-500 ring ring-line focus-visible:outline-2 focus-visible:outline-secondary-500 xl:hidden"
      :aria-expanded="isOpen"
      :aria-controls="menuId"
      @click="isOpen = !isOpen"
    >
      <UIcon
        v-if="current[0]"
        :name="current[0].icon"
        class="size-5 shrink-0"
      />
      <span class="min-w-0 flex-1 truncate">{{ current[0]?.label }}<span
        v-if="currentRest.length"
        class="font-normal"
      > · {{ currentRest.join(' · ') }}</span></span>
      <UIcon
        name="i-lucide-chevron-down"
        class="size-5 shrink-0 transition-transform"
        :class="isOpen ? 'rotate-180' : ''"
      />
    </button>
    <div
      :id="menuId"
      class="flex flex-col gap-4 rounded-2xl bg-default p-3 ring ring-line max-xl:absolute max-xl:inset-x-4 max-xl:top-full max-xl:max-h-[65dvh] max-xl:overflow-y-auto max-xl:shadow-lg sm:max-xl:inset-x-8"
      :class="isOpen ? '' : 'max-xl:hidden'"
    >
      <div
        v-for="group in groups"
        :key="group.label"
        class="flex flex-col gap-1"
      >
        <span class="px-3 text-xs font-semibold tracking-wider text-muted uppercase">{{ group.label }}</span>
        <NuxtLink
          v-for="item in group.items"
          :key="item.value"
          :to="item.to"
          class="flex min-h-11 items-center gap-3 rounded-lg px-3 py-1.5 text-[15px] leading-snug focus-visible:outline-2 focus-visible:outline-secondary-500"
          :class="isActive(group, item) ? 'bg-secondary-100 font-semibold text-secondary-500' : 'font-medium text-ink hover:bg-sand'"
          :aria-current="isActive(group, item) ? 'page' : undefined"
          @click="isOpen = false"
        >
          <UIcon
            :name="item.icon"
            class="size-5 shrink-0"
          />
          {{ item.label }}
          <span
            v-if="item.count !== undefined"
            class="ms-auto rounded-full px-2 text-xs font-bold"
            :class="isActive(group, item) ? 'bg-default' : 'bg-sand'"
          >{{ item.count }}</span>
        </NuxtLink>
      </div>
    </div>
  </nav>
</template>
