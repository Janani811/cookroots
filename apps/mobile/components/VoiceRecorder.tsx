import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useAnimatedStyle, useSharedValue, withRepeat, withTiming, cancelAnimation, Easing } from "react-native-reanimated";
import { AnimatedView } from "@/components/ui/animated";
import { Icon } from "@/components/ui/Icon";
import { PressableScale } from "@/components/ui/PressableScale";
import { Text } from "@/components/ui/Text";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatClock } from "@/lib/format";
import { haptics } from "@/lib/haptics";
import { useColors } from "@/lib/theme-context";
import { useToast } from "@/lib/toast-context";

/**
 * Big record button with live duration and a breathing ring while recording.
 * Stopping uploads the audio for transcription and hands back the text.
 */
export function VoiceRecorder({ language, onTranscribed }: { language?: string; onTranscribed: (text: string) => void }) {
  const colors = useColors();
  const toast = useToast();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const state = useAudioRecorderState(recorder, 250);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);

  const pulse = useSharedValue(0);
  useEffect(() => {
    if (recording) {
      pulse.value = 0;
      pulse.value = withRepeat(withTiming(1, { duration: 1400, easing: Easing.out(Easing.quad) }), -1, false);
    } else {
      cancelAnimation(pulse);
      pulse.value = 0;
    }
  }, [recording, pulse]);
  const ring = useAnimatedStyle(() => ({ opacity: 0.55 * (1 - pulse.value), transform: [{ scale: 1 + pulse.value * 0.55 }] }));

  async function handlePress() {
    if (transcribing) return;
    if (recording) {
      haptics.impact();
      setRecording(false);
      await recorder.stop();
      const uri = recorder.uri;
      if (!uri) return;

      setTranscribing(true);
      try {
        const { text } = await api.transcribeAudio({ uri, name: "recording.m4a", type: "audio/m4a" }, language);
        onTranscribed(text);
        haptics.success();
      } catch (err) {
        toast.fromError(err, "Couldn't transcribe the recording");
      } finally {
        setTranscribing(false);
      }
      return;
    }

    const permission = await requestRecordingPermissionsAsync();
    if (!permission.granted) {
      toast.error("Allow microphone access in Settings to record.");
      return;
    }
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    recorder.record();
    haptics.impact();
    setRecording(true);
  }

  const status = transcribing ? "Transcribing your recording…" : recording ? "Listening — tap to finish" : "Tap to start recording";

  return (
    <View className="items-center rounded-media bg-surface px-6 py-8">
      <View className="h-32 w-32 items-center justify-center">
        <AnimatedView className="absolute h-28 w-28 rounded-full bg-secondary" style={ring} />
        <PressableScale
          onPress={handlePress}
          disabled={transcribing}
          scaleTo={0.92}
          accessibilityRole="button"
          accessibilityLabel={recording ? "Stop recording" : "Start recording"}
          accessibilityState={{ busy: transcribing }}
          className={cn(
            "h-24 w-24 items-center justify-center rounded-full shadow-lg shadow-black/20",
            recording ? "bg-secondary" : "bg-primary"
          )}
        >
          {transcribing ? (
            <ActivityIndicator color={colors.onPrimary} />
          ) : (
            <Icon name={recording ? "stop" : "mic"} size={recording ? 30 : 36} color={recording ? "#FFFFFF" : colors.onPrimary} />
          )}
        </PressableScale>
      </View>
      <Text variant="raw" tone={recording ? "secondary" : "ink"} className="mt-4 font-sans-bold text-[28px] leading-[34px]" accessibilityLiveRegion="polite">
        {formatClock((recording ? state.durationMillis : 0) / 1000)}
      </Text>
      <Text variant="bodySm" tone="muted" className="mt-1 text-center">
        {status}
      </Text>
      {!recording && !transcribing ? (
        <Text variant="caption" tone="muted" className="mt-4 text-center">
          Talk it through like you're teaching a friend. Record again to add more.
        </Text>
      ) : null}
    </View>
  );
}
