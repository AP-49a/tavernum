import { z } from 'zod'

export type AuthMode =
  | 'login'
  | 'register'
  | 'forgot-password'
  | 'reset-password'
  | 'verify-email'
  | 'invite'

export function authSchema(mode: AuthMode, invitePassword = false) {
  return z.record(z.string(), z.string()).superRefine((input, ctx) => {
    const required = (name: string, error: string) => {
      if (!input[name]?.trim()) ctx.addIssue({ code: 'custom', path: [name], message: error })
    }
    if (['login', 'register', 'forgot-password'].includes(mode)) {
      if (!z.email().safeParse(input.email?.trim()).success)
        ctx.addIssue({ code: 'custom', path: ['email'], message: 'Enter a valid work email address.' })
    }
    if (mode === 'login') required('password', 'Enter your password.')
    if (mode === 'register' || mode === 'reset-password' || invitePassword) {
      if ((input.password?.length ?? 0) < 8)
        ctx.addIssue({ code: 'custom', path: ['password'], message: 'Use at least 8 characters.' })
    }
    if (mode === 'register') {
      required('name', 'Enter your full name.')
      required('business', 'Enter your business name.')
      required('size', 'Select a company size.')
      required('industry', 'Select an industry.')
    }
  })
}
