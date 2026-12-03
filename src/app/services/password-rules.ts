const SYMBOLS = /[!@#$%^&*()_+\-=[\]{};':"\\|<>?,.\/`~]/;

export function passwordChecks(
  p: string
): Array<{ ok: boolean; label: string }> {
  return [
    { ok: p.length >= 8, label: 'Mínimo 8 caracteres' },
    { ok: /[a-z]/.test(p), label: 'Una letra minúscula' },
    { ok: /[A-Z]/.test(p), label: 'Una letra mayúscula' },
    { ok: /\d/.test(p), label: 'Un número' },
    { ok: SYMBOLS.test(p), label: 'Un símbolo (por ejemplo ! @ # $ % &)' },
  ];
}
