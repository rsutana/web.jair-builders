/** Signs out and empties the counter cart, so the next person never gets it or its Owner approvals. */
export function useSignOut() {
  const auth = useAuthStore()
  const pos = usePosStore()
  const toast = useToast()
  const { busy, run } = useAction()

  async function signOut(message = 'Signed out'): Promise<void> {
    const isDone = await run(async () => {
      await auth.logout()

      return true
    })
    pos.clear()

    if (isDone) {
      toast.add({ title: message, color: 'neutral' })
    }
    await navigateTo('/login')
  }

  return { busy, signOut }
}
