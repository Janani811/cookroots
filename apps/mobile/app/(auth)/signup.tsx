import { router } from "expo-router";
import { useRef, useState } from "react";
import { Pressable, View, type TextInput } from "react-native";
import {
  AuthFooterLink,
  AuthShell,
  authErrorMessage,
  EMAIL_RE,
  FormNotice,
  MIN_NAME,
  MIN_PASSWORD,
  Requirement,
} from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Text } from "@/components/ui/Text";
import { useAuth } from "@/lib/auth-context";
import { haptics } from "@/lib/haptics";
import { useToast } from "@/lib/toast-context";

export default function SignupScreen() {
  const { signup } = useAuth();
  const toast = useToast();
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);
  const busy = useRef(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState<{
    text: string;
    existing: boolean;
  } | null>(null);

  const trimmedName = name.trim();
  const trimmedEmail = email.trim();
  const nameOk = trimmedName.length >= MIN_NAME;
  const emailOk = EMAIL_RE.test(trimmedEmail);
  const passwordOk = password.length >= MIN_PASSWORD;

  const nameError =
    submitted && !nameOk
      ? trimmedName
        ? `Use at least ${MIN_NAME} characters`
        : "Tell us what to call you"
      : null;
  const emailError =
    submitted && !emailOk
      ? trimmedEmail
        ? "That doesn't look like an email address"
        : "Enter your email address"
      : null;

  async function handleSignup() {
    if (busy.current) return;
    setSubmitted(true);
    setFormError(null);
    if (!nameOk || !emailOk || !passwordOk) {
      haptics.warning();
      return;
    }
    busy.current = true;
    setLoading(true);
    try {
      await signup(trimmedName, trimmedEmail, password);
      haptics.success();
      // The API emails a verification link on signup; Profile shows the banner until it's used.
      toast.success(
        `Welcome to CookRoots, ${trimmedName.split(" ")[0]}! Check your email to verify your account.`,
      );
      if (router.canGoBack()) router.back();
      else router.replace("/(tabs)/profile");
    } catch (err) {
      haptics.error();
      const message = err instanceof Error ? err.message : "";
      if (/exist|already|registered|taken/i.test(message)) {
        setFormError({
          text: "There's already an account with this email address.",
          existing: true,
        });
      } else {
        setFormError({
          text: authErrorMessage(
            err,
            "We couldn't create your account just now. Please try again.",
          ),
          existing: false,
        });
      }
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }

  function clearFormError() {
    if (formError) setFormError(null);
  }

  return (
    <AuthShell
      title="Your kitchen stories start here."
      subtitle="Save family favourites, share your recipes, and discover food traditions from around the world."
      footer={
        <AuthFooterLink
          prompt="Already part of CookRoots?"
          action="Sign in"
          onPress={() => router.replace("/(auth)/login")}
        />
      }
    >
      {formError ? (
        <FormNotice>
          {formError.existing ? (
            <ExistingAccountNotice text={formError.text} />
          ) : (
            formError.text
          )}
        </FormNotice>
      ) : null}
      <Input
        label="Your name"
        icon="person-outline"
        placeholder="How should we display your name?"
        hint="This name will appear on your profile and recipes."
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        importantForAutofill="yes"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => emailRef.current?.focus()}
        value={name}
        onChangeText={(v) => {
          setName(v);
          clearFormError();
        }}
        maxLength={80}
        error={nameError}
      />
      <Input
        ref={emailRef}
        label="Email address"
        icon="mail-outline"
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        importantForAutofill="yes"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordRef.current?.focus()}
        value={email}
        onChangeText={(v) => {
          setEmail(v);
          clearFormError();
        }}
        error={emailError}
      />
      <View className="gap-2">
        <PasswordInput
          ref={passwordRef}
          label="Password"
          placeholder="Create a password"
          autoComplete="new-password"
          textContentType="newPassword"
          importantForAutofill="yes"
          returnKeyType="go"
          onSubmitEditing={handleSignup}
          value={password}
          onChangeText={(v) => {
            setPassword(v);
            clearFormError();
          }}
          // The requirement line below explains the problem; the field only turns red.
          invalid={submitted && !passwordOk}
          accessibilityHint={`At least ${MIN_PASSWORD} characters`}
        />
        <Requirement
          met={passwordOk}
          failed={submitted && !passwordOk}
          label={`At least ${MIN_PASSWORD} characters`}
        />
      </View>
      <Button
        size="lg"
        fullWidth
        className="mt-1"
        onPress={handleSignup}
        loading={loading}
      >
        {loading ? "Creating your account…" : "Create my account"}
      </Button>
    </AuthShell>
  );
}

/** Already-registered email: say so and offer the obvious next step. */
function ExistingAccountNotice({ text }: { text: string }) {
  return (
    <View className="flex-row flex-wrap items-center gap-x-1.5">
      <Text variant="bodySm" tone="error">
        {text}
      </Text>
      <Pressable
        onPress={() => router.replace("/(auth)/login")}
        accessibilityRole="link"
        hitSlop={8}
        className="active:opacity-60"
      >
        <Text
          variant="raw"
          className="font-sans-bold text-[13px] leading-[19px] text-error underline"
        >
          Sign in instead
        </Text>
      </Pressable>
    </View>
  );
}
