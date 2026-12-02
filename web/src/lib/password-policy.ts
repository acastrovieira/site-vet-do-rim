/**
 * Política de senha espelhada de `supabase/config.toml` (ITER-003, AC14, D5):
 * `minimum_password_length = 10` e `password_requirements =
 * "lower_upper_letters_digits"`. O Auth é a barreira real; os formulários só
 * antecipam a mensagem em português.
 */

export const PASSWORD_MIN_LENGTH = 10
export const PASSWORD_MAX_LENGTH = 128

export const PASSWORD_REQUIREMENTS_HINT =
  'Use no mínimo 10 caracteres, com letra maiúscula, letra minúscula e número.'

export function passwordPolicyError(password: string): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return 'A senha deve ter no mínimo 10 caracteres, com letra maiúscula, letra minúscula e número.'
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return 'A senha deve ter no máximo 128 caracteres.'
  }
  if (!/[a-z]/.test(password)) return 'Inclua pelo menos uma letra minúscula na senha.'
  if (!/[A-Z]/.test(password)) return 'Inclua pelo menos uma letra maiúscula na senha.'
  if (!/[0-9]/.test(password)) return 'Inclua pelo menos um número na senha.'
  return null
}
