<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'

export interface SideNavLink { value: string, label: string, to: RouteLocationRaw }
export interface SideNavItem extends SideNavLink {
  icon: string
  /** Small number at the end of the row, e.g. items waiting for review. */
  count?: number
  /** Sub-menu: the row then folds and unfolds these links instead of opening `to`. */
  children?: SideNavLink[]
}
export interface SideNavGroup {
  label: string
  items: SideNavItem[]
  /** Open item of this group, for panels where every group has its own choice (filters). Wins over the `active` prop. */
  active?: string
}

/**
 * White card on the left that switches sections of a back-office page: grouped links, an icon each.
 * It never scrolls by itself: it stays under the page header, and one taller than the window scrolls
 * with the page until its last link shows. Below xl it is one button naming the open section (or the choice of every
 * group), stuck under the header, that drops the same links down.
 */
const props = defineProps<{
  label: string
  groups: SideNavGroup[]
  active?: string
  activeChild?: string
  /** The links are on their way. */
  loading?: boolean
}>()

const nav = useTemplateRef<HTMLElement>('nav')
const isOpen = ref(false)
const menuId = useId()
const current = computed(() => props.groups.flatMap(group => group.items.filter(item => isActive(group, item))))
/** What the button says after the first choice. */
const currentRest = computed(() => {
  const child = current.value[0]?.children?.find(link => link.value === props.activeChild)

  return [...current.value.slice(1), ...(child ? [child] : [])].map(link => link.label)
})
const { height } = useElementSize(nav, undefined, { box: 'border-box' })

/** Items whose sub-menu is open: the section on screen, until the user folds it or opens another. */
const unfolded = ref<string[]>([])
watch(() => current.value.filter(item => item.children).map(item => item.value).join(), (value) => {
  unfolded.value = value ? [value] : []
}, { immediate: true })

function toggle(value: string) {
  unfolded.value = unfolded.value.includes(value) ? unfolded.value.filter(v => v !== value) : [...unfolded.value, value]
}

function isActive(group: SideNavGroup, item: SideNavItem): boolean {
  return (group.active ?? props.active) === item.value
}

/** One look for links and the rows that unfold. With its sub-menu open, the tint is on the link in it. */
function rowClass(group: SideNavGroup, item: SideNavItem): string {
  if (!isActive(group, item)) return 'font-medium text-ink hover:bg-sand'

  return unfolded.value.includes(item.value) ? 'font-semibold text-secondary-500 hover:bg-sand' : 'bg-secondary-100 font-semibold text-secondary-500'
}

onClickOutside(nav, () => {
  isOpen.value = false
})
</script>

<template>
  <nav
    ref="nav"
    :aria-label="label"
    class="z-10 max-xl:sticky max-xl:top-(--ui-header-height) max-xl:-mx-4 max-xl:-my-2 max-xl:bg-concrete max-xl:px-4 max-xl:py-2 sm:max-xl:-mx-8 sm:max-xl:px-8 xl:sticky xl:top-[min(calc(var(--ui-header-height)+1.5rem),calc(100dvh-var(--nav-height)-1.5rem))] xl:self-start print:hidden"
    :style="{ '--nav-height': `${height}px` }"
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
      <span
        v-if="loading"
        class="flex-1"
      ><USkeleton
        class="h-4 w-32"
        aria-hidden="true"
      /></span>
      <span
        v-else
        class="min-w-0 flex-1 truncate"
      >{{ current[0]?.label }}<span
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
      <template v-if="loading">
        <span class="sr-only">Loading</span>
        <div
          v-for="group in 3"
          :key="group"
          aria-hidden="true"
          class="flex flex-col gap-1"
        >
          <USkeleton class="mx-3 h-3 w-20" />
          <div
            v-for="link in 3"
            :key="link"
            class="flex min-h-11 items-center gap-3 px-3"
          >
            <USkeleton class="size-5 shrink-0" />
            <USkeleton class="h-4 w-32" />
          </div>
        </div>
      </template>
      <div
        v-for="group in groups"
        :key="group.label"
        class="flex flex-col gap-1"
      >
        <span class="px-3 text-xs font-semibold tracking-wider text-muted uppercase">{{ group.label }}</span>
        <template
          v-for="item in group.items"
          :key="item.value"
        >
          <template v-if="item.children">
            <button
              type="button"
              class="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-1.5 text-left text-[15px] leading-snug focus-visible:outline-2 focus-visible:outline-secondary-500"
              :class="rowClass(group, item)"
              :aria-expanded="unfolded.includes(item.value)"
              :aria-controls="`${menuId}-${item.value}`"
              @click="toggle(item.value)"
            >
              <UIcon
                :name="item.icon"
                class="size-5 shrink-0"
              />
              {{ item.label }}
              <UIcon
                name="i-lucide-chevron-down"
                class="ms-auto size-5 shrink-0 transition-transform motion-reduce:transition-none"
                :class="unfolded.includes(item.value) ? 'rotate-180' : ''"
              />
            </button>
            <ul
              v-show="unfolded.includes(item.value)"
              :id="`${menuId}-${item.value}`"
              :aria-label="item.label"
              class="ms-5 flex flex-col border-s border-line ps-2"
            >
              <li
                v-for="child in item.children"
                :key="child.value"
              >
                <NuxtLink
                  :to="child.to"
                  class="flex min-h-10 items-center rounded-lg px-3 py-1 text-sm leading-snug focus-visible:outline-2 focus-visible:outline-secondary-500"
                  :class="isActive(group, item) && activeChild === child.value ? 'bg-secondary-100 font-semibold text-secondary-500' : 'font-medium text-ink hover:bg-sand'"
                  :aria-current="isActive(group, item) && activeChild === child.value ? 'page' : undefined"
                  @click="isOpen = false"
                >
                  {{ child.label }}
                </NuxtLink>
              </li>
            </ul>
          </template>
          <NuxtLink
            v-else
            :to="item.to"
            class="flex min-h-11 items-center gap-3 rounded-lg px-3 py-1.5 text-[15px] leading-snug focus-visible:outline-2 focus-visible:outline-secondary-500"
            :class="rowClass(group, item)"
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
        </template>
      </div>
    </div>
  </nav>
</template>
