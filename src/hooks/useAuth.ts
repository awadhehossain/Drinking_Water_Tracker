import { useCallback, useEffect, useState } from 'react'
import {
  GoogleAuthProvider,
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  reauthenticateWithPopup,
  deleteUser,
  signOut,
  type User,
} from 'firebase/auth'
import { auth, isFirebaseConfigured } from '../lib/firebase'

export type AuthError = 'errDomain' | 'errOff' | 'errNet' | 'errStorage' | 'errSign'
export type AuthStatus = 'loading' | 'signedOut' | 'signedIn' | 'guest'

const GUEST_KEY = 'pani:v1:guest'

function readGuestFlag(): boolean {
  try {
    return localStorage.getItem(GUEST_KEY) === '1'
  } catch {
    return false
  }
}

function writeGuestFlag(on: boolean) {
  try {
    if (on) localStorage.setItem(GUEST_KEY, '1')
    else localStorage.removeItem(GUEST_KEY)
  } catch {
    /* ignore */
  }
}

/** The message to show for a sign-in problem, or null when the person simply closed the window. */
function errorKey(err: unknown): AuthError | null {
  switch ((err as { code?: string })?.code ?? '') {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
    case 'auth/user-cancelled':
      return null
    case 'auth/unauthorized-domain':
      return 'errDomain'
    case 'auth/operation-not-allowed':
      return 'errOff'
    case 'auth/network-request-failed':
      return 'errNet'
    case 'auth/web-storage-unsupported':
      return 'errStorage'
    default:
      return 'errSign'
  }
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(!isFirebaseConfigured)
  const [guest, setGuest] = useState(readGuestFlag)
  const [error, setError] = useState<AuthError | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!auth) return
    const a = auth
    getRedirectResult(a).catch((err) => setError(errorKey(err)))
    return onAuthStateChanged(a, (u) => {
      setUser(u)
      setReady(true)
      if (u) {
        writeGuestFlag(false)
        setGuest(false)
      }
    })
  }, [])

  const signInWithGoogle = useCallback(async () => {
    if (!auth) return
    setError(null)
    setBusy(true)
    const provider = new GoogleAuthProvider()
    provider.setCustomParameters({ prompt: 'select_account' })
    try {
      await signInWithPopup(auth, provider)
    } catch (err) {
      const code = (err as { code?: string })?.code
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-environment') {
        await signInWithRedirect(auth, provider).catch((e) => setError(errorKey(e)))
      } else {
        setError(errorKey(err))
      }
    } finally {
      setBusy(false)
    }
  }, [])

  const signOutUser = useCallback(async () => {
    if (auth) await signOut(auth)
  }, [])

  /** Firebase wants a fresh sign-in before an account can be deleted. The data goes first, then the account. */
  const deleteAccount = useCallback(async (deleteData: () => Promise<void>) => {
    if (!auth?.currentUser) return
    await reauthenticateWithPopup(auth.currentUser, new GoogleAuthProvider())
    await deleteData()
    await deleteUser(auth.currentUser)
  }, [])

  const continueAsGuest = useCallback(() => {
    writeGuestFlag(true)
    setGuest(true)
  }, [])

  const leaveGuest = useCallback(() => {
    writeGuestFlag(false)
    setGuest(false)
  }, [])

  const clearError = useCallback(() => setError(null), [])

  const status: AuthStatus = !ready ? 'loading' : user ? 'signedIn' : guest ? 'guest' : 'signedOut'

  return {
    status,
    user,
    error,
    busy,
    clearError,
    signInWithGoogle,
    signOutUser,
    deleteAccount,
    continueAsGuest,
    leaveGuest,
  }
}

export type AuthApi = ReturnType<typeof useAuth>
