import { forwardRef, useState } from "react";
import { Pressable, type TextInput } from "react-native";
import { FadeIn } from "react-native-reanimated";
import { AnimatedView } from "@/components/ui/animated";
import { Icon } from "@/components/ui/Icon";
import { Input, type InputProps } from "@/components/ui/Input";

/** Secure field with a 44pt show/hide toggle whose eye icon cross-fades. */
export const PasswordInput = forwardRef<
  TextInput,
  Omit<InputProps, "secureTextEntry" | "trailing">
>(function PasswordInput(props, ref) {
  const [visible, setVisible] = useState(false);
  return (
    <Input
      ref={ref}
      icon="lock-closed-outline"
      secureTextEntry={!visible}
      autoCapitalize="none"
      autoCorrect={false}
      spellCheck={false}
      trailing={
        <Pressable
          onPress={() => setVisible((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={visible ? "Hide password" : "Show password"}
          accessibilityState={{ checked: visible }}
          className="-mr-2 ml-1 h-11 w-11 items-center justify-center rounded-full active:bg-sunken"
        >
          <AnimatedView
            key={visible ? "hide" : "show"}
            entering={FadeIn.duration(150)}
          >
            <Icon
              name={visible ? "eye-off-outline" : "eye-outline"}
              size={20}
              color="muted"
            />
          </AnimatedView>
        </Pressable>
      }
      {...props}
    />
  );
});
