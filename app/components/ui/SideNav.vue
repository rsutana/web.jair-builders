<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'

export interface SideNavLink { value: string, label: string, to: RouteLocationRaw }
export interface SideNavItem extends SideNavLink {
  icon: string
  /** Small number at the end of the row, e.g. items waiting for review. */
  count?: number
  /** Sub-menu, always open until the user folds it: opens the item at one part of a long section. */
  children?: SideNavLink[]
}
export interface SideNavGroup {
  label: string
  items: SideNavItem[]
  /** Open item of this group, for panels where every group has its own choice (filters). Wins over the `active` prop. */
  active?: string
}

/**
 * Left panel that switches sections of a back-office page: grouped links, an icon each.
 * Below xl it is one button naming the open section (or the choice of every group), stuck to the top, that drops the same links down.
 */
const props = defineProps<{ label: string, groups: SideNavGroup[], active?: string, activeChild?: string }>()
/** A sub-menu link was pressed, also when its URL is already open. */
const emit = defineEmits<{ selectChild: [value: string] }>()

const nav = useTemplateRef<HTMLElement>('nav')
const list = useTemplateRef<HTMLElement>('list')
const isOpen = ref(false)
const current = computed(() => props.groups.flatMap(group => group.items.filter(item => isActive(group, item))))
const currentChild = computed(() => current.value[0]?.children?.find(child => child.value === props.activeChild))
/** What the button says after the first choice. */
const currentRest = computed(() => [...current.value.slice(1), currentChild.value].flatMap(link => link ? [link.label] : []))

function isActive(group: SideNavGroup, item: SideNavItem): boolean {
  return (group.active ?? props.active) === item.value
}

onClickOutside(nav, () => {
  isOpen.value = false
})
const menuId = useId()
/** Items whose sub-menu the user folded. */
const folded = ref<string[]>([])

function toggle(value: string) {
  folded.value = folded.value.includes(value) ? folded.value.filter(v => v !== value) : [...folded.value, value]
}

/** Keeps the highlighted link visible when the panel itself scrolls. */
function reveal() {
  const links = list.value?.querySelectorAll<HTMLElement>('[aria-current]') ?? []
  // The sub-menu link comes after its item; a folded one has no box.
  const link = [...links].filter(el => el.offsetParent).at(-1)
  if (!list.value || !link) return

  const box = list.value.getBoundingClientRect()
  const { top, bottom } = link.getBoundingClientRect()
  if (top < box.top) list.value.scrollTop -= box.top - top
  else if (bottom > box.bottom) list.value.scrollTop += bottom - box.bottom
}

onMounted(reveal)
watch([() => current.value.map(item => item.value).join(), () => props.activeChild, folded, isOpen], reveal, { flush: 'post' })
</script>

<template>
  <nav
    ref="nav"
    :aria-label="label"
    class="sticky z-10 max-xl:-top-4 max-xl:-mx-4 max-xl:-my-2 max-xl:bg-concrete max-xl:px-4 max-xl:py-2 sm:max-xl:-top-8 sm:max-xl:-mx-8 sm:max-xl:px-8 xl:top-0 xl:self-start print:hidden"
    @keydown.esc="isOpen = false"
  >
    <button
      type="button"
      class="flex h-12 w-full items-center gap-3 rounded-xl bg-secondary-500 px-3 text-left text-[15px] font-semibold text-white xl:hidden"
      :aria-expanded="isOpen"
      :aria-controls="`${menuId}-list`"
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
      :id="`${menuId}-list`"
      ref="list"
      class="flex flex-col gap-4 overflow-y-auto [scrollbar-width:thin] max-xl:absolute max-xl:inset-x-4 max-xl:top-full max-xl:max-h-[65dvh] max-xl:rounded-2xl max-xl:bg-default max-xl:p-3 max-xl:shadow-lg max-xl:ring max-xl:ring-line sm:max-xl:inset-x-8 xl:max-h-[calc(100dvh-8rem)]"
      :class="isOpen ? '' : 'max-xl:hidden'"
    >
      <div
        v-for="group in groups"
        :key="group.label"
        class="flex flex-col gap-1"
      >
        <span class="px-3 text-xs font-bold tracking-wide text-muted uppercase">{{ group.label }}</span>
        <template
          v-for="item in group.items"
          :key="item.value"
        >
          <div class="relative">
            <NuxtLink
              :to="item.to"
              class="flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-semibold"
              :class="[isActive(group, item) ? 'bg-secondary-500 text-white' : 'text-ink hover:bg-sand', item.children ? 'pe-12' : '']"
              :aria-current="isActive(group, item) ? 'page' : undefined"
              @click="isOpen = false"
            >
              <UIcon
                :name="item.icon"
                class="size-5 shrink-0"
                :class="isActive(group, item) ? 'text-white' : 'text-secondary-500'"
              />
              {{ item.label }}
              <span
                v-if="item.count !== undefined"
                class="ms-auto rounded-full px-2 text-xs font-bold"
                :class="isActive(group, item) ? 'bg-default/20' : 'bg-sand'"
              >{{ item.count }}</span>
            </NuxtLink>
            <button
              v-if="item.children"
              type="button"
              class="absolute inset-y-0 end-0 flex w-11 items-center justify-center rounded-xl"
              :class="isActive(group, item) ? 'text-white hover:bg-secondary-700' : 'text-secondary-500 hover:bg-sand'"
              :aria-label="`${item.label} sub-menu`"
              :aria-expanded="!folded.includes(item.value)"
              :aria-controls="`${menuId}-${item.value}`"
              @click="toggle(item.value)"
            >
              <UIcon
                name="i-lucide-chevron-down"
                class="size-5 transition-transform"
                :class="folded.includes(item.value) ? '' : 'rotate-180'"
              />
            </button>
          </div>
          <ul
            v-if="item.children"
            v-show="!folded.includes(item.value)"
            :id="`${menuId}-${item.value}`"
            :aria-label="item.label"
            class="ms-5 flex flex-col gap-1 border-s border-line ps-2"
          >
            <li
              v-for="child in item.children"
              :key="child.value"
            >
              <NuxtLink
                :to="child.to"
                class="flex min-h-10 items-center rounded-lg px-3 text-sm"
                :class="activeChild === child.value ? 'bg-secondary-100 font-bold text-secondary-500' : 'font-medium text-ink hover:bg-sand'"
                :aria-current="activeChild === child.value ? 'location' : undefined"
                @click="isOpen = false; emit('selectChild', child.value)"
              >
                {{ child.label }}
              </NuxtLink>
            </li>
          </ul>
        </template>
      </div>
    </div>
  </nav>
</template>
