export interface LanguageOption {
  /** BCP-47 language tag, e.g. "en-US". */
  code: string
  /** Human-readable label in English. */
  name: string
  /** Native (endonym) label, e.g. "Deutsch". */
  nativeName: string
}

/**
 * Curated list of BCP-47 language tags commonly supported by the Web Speech
 * API across major browsers and operating systems.
 *
 * The actual voices available at runtime depend on the user's OS and browser;
 * use `speechSynthesis.getVoices()` to discover them. This list is useful for
 * building language pickers regardless of which voices are installed.
 *
 * Reference: https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API
 */
export const BCP47_LANGUAGES: ReadonlyArray<LanguageOption> = [
  { code: 'en-US', name: 'English (United States)', nativeName: 'English (US)' },
  { code: 'en-GB', name: 'English (United Kingdom)', nativeName: 'English (UK)' },
  { code: 'en-AU', name: 'English (Australia)', nativeName: 'English (Australia)' },
  { code: 'en-CA', name: 'English (Canada)', nativeName: 'English (Canada)' },
  { code: 'en-IN', name: 'English (India)', nativeName: 'English (India)' },
  { code: 'en-IE', name: 'English (Ireland)', nativeName: 'English (Ireland)' },
  { code: 'en-ZA', name: 'English (South Africa)', nativeName: 'English (South Africa)' },
  { code: 'en-HK', name: 'English (Hong Kong SAR)', nativeName: 'English (Hong Kong SAR)' },
  { code: 'en-KE', name: 'English (Kenya)', nativeName: 'English (Kenya)' },
  { code: 'en-NG', name: 'English (Nigeria)', nativeName: 'English (Nigeria)' },
  { code: 'en-NZ', name: 'English (New Zealand)', nativeName: 'English (New Zealand)' },
  { code: 'en-PH', name: 'English (Philippines)', nativeName: 'English (Philippines)' },
  { code: 'en-SG', name: 'English (Singapore)', nativeName: 'English (Singapore)' },
  { code: 'en-TZ', name: 'English (Tanzania)', nativeName: 'English (Tanzania)' },
  { code: 'es-ES', name: 'Spanish (Spain)', nativeName: 'Español (España)' },
  { code: 'es-MX', name: 'Spanish (Mexico)', nativeName: 'Español (México)' },
  { code: 'es-AR', name: 'Spanish (Argentina)', nativeName: 'Español (Argentina)' },
  { code: 'es-US', name: 'Spanish (United States)', nativeName: 'Español (EE. UU.)' },
  { code: 'es-BO', name: 'Spanish (Bolivia)', nativeName: 'Español (Bolivia)' },
  { code: 'es-CL', name: 'Spanish (Chile)', nativeName: 'Español (Chile)' },
  { code: 'es-CO', name: 'Spanish (Colombia)', nativeName: 'Español (Colombia)' },
  { code: 'es-CR', name: 'Spanish (Costa Rica)', nativeName: 'Español (Costa Rica)' },
  { code: 'es-CU', name: 'Spanish (Cuba)', nativeName: 'Español (Cuba)' },
  { code: 'es-DO', name: 'Spanish (Dominican Republic)', nativeName: 'Español (República Dominicana)' },
  { code: 'es-EC', name: 'Spanish (Ecuador)', nativeName: 'Español (Ecuador)' },
  { code: 'es-GQ', name: 'Spanish (Equatorial Guinea)', nativeName: 'Español (Guinea Ecuatorial)' },
  { code: 'es-GT', name: 'Spanish (Guatemala)', nativeName: 'Español (Guatemala)' },
  { code: 'es-HN', name: 'Spanish (Honduras)', nativeName: 'Español (Honduras)' },
  { code: 'es-NI', name: 'Spanish (Nicaragua)', nativeName: 'Español (Nicaragua)' },
  { code: 'es-PA', name: 'Spanish (Panama)', nativeName: 'Español (Panamá)' },
  { code: 'es-PE', name: 'Spanish (Peru)', nativeName: 'Español (Perú)' },
  { code: 'es-PR', name: 'Spanish (Puerto Rico)', nativeName: 'Español (Puerto Rico)' },
  { code: 'es-PY', name: 'Spanish (Paraguay)', nativeName: 'Español (Paraguay)' },
  { code: 'es-SV', name: 'Spanish (El Salvador)', nativeName: 'Español (El Salvador)' },
  { code: 'es-UY', name: 'Spanish (Uruguay)', nativeName: 'Español (Uruguay)' },
  { code: 'es-VE', name: 'Spanish (Venezuela)', nativeName: 'Español (Venezuela)' },
]

/** Look up a language option by BCP-47 tag (case-insensitive). */
export function findLanguage(code: string): LanguageOption | undefined {
  const lower = code.toLowerCase()
  return BCP47_LANGUAGES.find((language) => language.code.toLowerCase() === lower)
}

/**
 * Return the LanguageOption whose primary subtag (e.g. "en") matches the given
 * tag's primary subtag.
 */
export function findLanguageByPrimary(code: string): LanguageOption | undefined {
  const primary = code.toLowerCase().split(/[-_]/)[0]
  return BCP47_LANGUAGES.find(
    (language) => language.code.toLowerCase().split('-')[0] === primary,
  )
}
