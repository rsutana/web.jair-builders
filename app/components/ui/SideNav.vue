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
export interface SideNavGroup { label: string, items: SideNavItem[] }

/** Left panel that switches sections of a back-office page: grouped links, an icon each. */
const props = defineProps<{ label: string, groups: SideNavGroup[], active: string, activeChild?: string }>()
/** A sub-menu link was pressed, also when its URL is already open. */
const emit = defineEmits<{ selectChild: [value: string] }>()

const nav = useTemplateRef<HTMLElement>('nav')
const menuId = useId()
/** Items whose sub-menu the user folded. */
const folded = ref<string[]>([])

function toggle(value: string) {
  folded.value = folded.value.includes(value) ? folded.value.filter(v => v !== value) : [...folded.value, value]
}

/** Keeps the highlighted link visible when the panel itself scrolls. */
function reveal() {
  const links = nav.value?.querySelectorAll<HTMLElement>('[aria-current]') ?? []
  // The sub-menu link comes after its item; a folded one has no box.
  const link = [...links].filter(el => el.offsetParent).at(-1)
  if (!nav.value || !link) return

  const box = nav.value.getBoundingClientRect()
  const { top, bottom } = link.getBoundingClientRect()
  if (top < box.top) nav.value.scrollTop -= box.top - top
  else if (bottom > box.bottom) nav.value.scrollTop += bottom - box.bottom
}

onMounted(reveal)
watch([() => props.active, () => props.activeChild, folded], reveal, { flush: 'post' })
</script>

<template>
  <nav
    ref="nav"
    :aria-label="label"
    class="flex flex-col gap-4 [scrollbar-width:thin] lg:sticky lg:top-0 lg:max-h-[calc(100dvh-8rem)] lg:self-start lg:overflow-y-auto print:hidden"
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
            :class="[active === item.value ? 'bg-secondary-500 text-white' : 'text-ink hover:bg-sand', item.children ? 'pe-12' : '']"
            :aria-current="active === item.value ? 'page' : undefined"
          >
            <UIcon
              :name="item.icon"
              class="size-5 shrink-0"
              :class="active === item.value ? 'text-white' : 'text-secondary-500'"
            />
            {{ item.label }}
            <span
              v-if="item.count !== undefined"
              class="ms-auto rounded-full px-2 text-xs font-bold"
              :class="active === item.value ? 'bg-default/20' : 'bg-sand'"
            >{{ item.count }}</span>
          </NuxtLink>
          <button
            v-if="item.children"
            type="button"
            class="absolute inset-y-0 end-0 flex w-11 items-center justify-center rounded-xl"
            :class="active === item.value ? 'text-white hover:bg-secondary-700' : 'text-secondary-500 hover:bg-sand'"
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
              @click="emit('selectChild', child.value)"
            >
              {{ child.label }}
            </NuxtLink>
          </li>
        </ul>
      </template>
    </div>
  </nav>
</template>
