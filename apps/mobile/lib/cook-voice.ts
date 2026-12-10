/**
 * Cooking-mode reading speeds. expo-speech's 1.0 is the system's conversational
 * pace, which is hard to follow while cooking, so "1×" here is a calmer 0.8.
 */
export const VOICE_SPEEDS = [
  { id: "slow", rate: 0.6, short: "0.75×", label: "Slower" },
  { id: "normal", rate: 0.8, short: "1×", label: "Normal" },
  { id: "fast", rate: 1.0, short: "1.25×", label: "Faster" },
] as const;

export type VoiceSpeed = (typeof VOICE_SPEEDS)[number]["id"];
export type VoiceSpeedOption = (typeof VOICE_SPEEDS)[number];

export const DEFAULT_VOICE_SPEED: VoiceSpeed = "normal";

export function isVoiceSpeed(value: unknown): value is VoiceSpeed {
  return VOICE_SPEEDS.some((v) => v.id === value);
}

export function voiceSpeed(id: VoiceSpeed): VoiceSpeedOption {
  return VOICE_SPEEDS.find((v) => v.id === id) ?? VOICE_SPEEDS[1];
}

/** The Speed button cycles slower → normal → faster → slower. */
export function nextVoiceSpeed(id: VoiceSpeed): VoiceSpeedOption {
  const index = VOICE_SPEEDS.findIndex((v) => v.id === id);
  return VOICE_SPEEDS[(index + 1) % VOICE_SPEEDS.length];
}
