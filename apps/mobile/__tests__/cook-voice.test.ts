import { DEFAULT_VOICE_SPEED, isVoiceSpeed, nextVoiceSpeed, voiceSpeed, VOICE_SPEEDS } from "@/lib/cook-voice";

describe("cooking-mode voice speed", () => {
  it("defaults to a calmer pace than the system's", () => {
    expect(voiceSpeed(DEFAULT_VOICE_SPEED).rate).toBeLessThan(1);
    expect(voiceSpeed(DEFAULT_VOICE_SPEED).short).toBe("1×");
  });

  it("cycles slower → normal → faster → slower", () => {
    expect(nextVoiceSpeed("slow").id).toBe("normal");
    expect(nextVoiceSpeed("normal").id).toBe("fast");
    expect(nextVoiceSpeed("fast").id).toBe("slow");
  });

  it("gets faster with each step", () => {
    const rates = VOICE_SPEEDS.map((v) => v.rate);
    expect([...rates].sort((a, b) => a - b)).toEqual(rates);
  });

  it("only accepts known saved values", () => {
    expect(isVoiceSpeed("fast")).toBe(true);
    expect(isVoiceSpeed("turbo")).toBe(false);
    expect(isVoiceSpeed(null)).toBe(false);
  });
});
