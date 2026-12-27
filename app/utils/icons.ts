/** Icons offered in the admin pickers (lists and product categories), as `USelectMenu` items. */
export const ICON_ITEMS = [
  'tag', 'package', 'package-x', 'package-plus', 'package-search', 'package-check', 'package-open', 'calendar-x', 'clock', 'shield-alert', 'shield-check',
  'clipboard-check', 'clipboard-list', 'clipboard-x', 'scale', 'percent', 'handshake', 'star', 'flag', 'wrench', 'hammer', 'truck', 'recycle', 'gift', 'ban', 'banknote', 'credit-card',
  'smartphone', 'landmark', 'wallet', 'notebook-pen', 'building-2', 'user', 'users', 'hard-hat', 'circle-help'
].map(toIconItem)

/** Product categories start with what a hardware store sells. */
export const CATEGORY_ICON_ITEMS = [
  'brick-wall', 'construction', 'layers', 'trees', 'axe', 'fence', 'zap', 'plug', 'lightbulb', 'cable', 'droplets', 'shower-head', 'bath',
  'cylinder', 'paint-roller', 'paint-bucket', 'brush', 'bolt', 'nut', 'wrench', 'hammer', 'drill', 'toolbox', 'ruler', 'pickaxe', 'shovel',
  'door-open', 'lock-keyhole', 'grid-3x3', 'fan', 'thermometer', 'flame', 'hard-hat', 'warehouse', 'truck', 'package', 'shapes', 'tag'
].map(toIconItem)

/** Shown for a category without an icon of its own. */
export const DEFAULT_CATEGORY_ICON = 'i-lucide-tag'

/** For the group of things without a category. */
export const NO_CATEGORY_ICON = 'i-lucide-circle-dashed'

function toIconItem(name: string) {
  return { value: `i-lucide-${name}`, label: name.replaceAll('-', ' '), icon: `i-lucide-${name}` }
}
