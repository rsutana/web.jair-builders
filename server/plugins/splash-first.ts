/**
 * Puts the stylesheet after the splash (`app/spa-loading-template.html`). In the head it keeps the
 * whole page blank until it has arrived. The app's script still waits for it, so no screen shows unstyled.
 */
export default defineNitroPlugin((nitro) => {
  if (import.meta.dev) return

  nitro.hooks.hook('render:html', (html) => {
    const stylesheets: string[] = []

    html.head = html.head.map(part => part.replace(/<link\b[^>]*\brel="stylesheet"[^>]*>/g, (link) => {
      stylesheets.push(link)
      return ''
    }))
    html.bodyAppend.push(...stylesheets)
  })
})
