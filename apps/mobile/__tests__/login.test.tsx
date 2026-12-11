import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import LoginScreen from "@/app/(auth)/login";
import { renderWithProviders as render } from "@/test-utils/render";

jest.mock("expo-router", () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: jest.fn(() => true) },
}));
jest.mock("@/lib/auth-context", () => ({ useAuth: jest.fn() }));
jest.mock("@/lib/api", () => ({ api: { requestLoginCode: jest.fn() } }));

const { router } = jest.requireMock<{ router: Record<"push" | "replace" | "back" | "canGoBack", jest.Mock> }>("expo-router");
const { useAuth } = jest.requireMock<{ useAuth: jest.Mock }>("@/lib/auth-context");
const { api } = jest.requireMock<{ api: { requestLoginCode: jest.Mock } }>("@/lib/api");
const login = jest.fn();
const signInWithCode = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  router.canGoBack.mockReturnValue(true);
  useAuth.mockReturnValue({ login, signInWithCode });
});

const typeEmail = (v: string) => fireEvent.changeText(screen.getByLabelText("Email address"), v);

async function renderCodeStep() {
  await render(<LoginScreen />);
  await fireEvent.press(screen.getByRole("button", { name: "Email me a sign-in code instead" }));
}

describe("Sign in with an email code", () => {
  it("is offered from the default password form", async () => {
    await render(<LoginScreen />);
    expect(screen.getByLabelText("Password")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Email me a sign-in code instead" }));
    expect(screen.queryByLabelText("Password")).toBeNull();
    expect(screen.getByRole("button", { name: "Continue with email" })).toBeTruthy();
  });

  it("validates the email before sending a code", async () => {
    await renderCodeStep();
    await fireEvent.press(screen.getByRole("button", { name: "Continue with email" }));
    expect(screen.getByText("Enter your email address")).toBeTruthy();
    await typeEmail("not-an-email");
    await fireEvent.press(screen.getByRole("button", { name: "Continue with email" }));
    expect(screen.getByText("That doesn't look like an email address")).toBeTruthy();
    expect(api.requestLoginCode).not.toHaveBeenCalled();
  });

  it("sends a code, then signs in when six digits are entered", async () => {
    api.requestLoginCode.mockResolvedValueOnce({ message: "ok", expiresInMinutes: 10 });
    signInWithCode.mockResolvedValueOnce(undefined);
    await renderCodeStep();
    await typeEmail("  cook@example.com ");
    await fireEvent.press(screen.getByRole("button", { name: "Continue with email" }));

    expect(api.requestLoginCode).toHaveBeenCalledWith("cook@example.com");
    expect(await screen.findByText("Check your email.")).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText("6-digit code from the email"), "12a3456");
    await waitFor(() => expect(signInWithCode).toHaveBeenCalledWith("cook@example.com", "123456"));
    await waitFor(() => expect(router.back).toHaveBeenCalled());
  });

  it("shows the API's message and clears the code when it's wrong", async () => {
    api.requestLoginCode.mockResolvedValueOnce({ message: "ok", expiresInMinutes: 10 });
    signInWithCode.mockRejectedValueOnce(new Error("That code isn't right. 4 tries left."));
    await renderCodeStep();
    await typeEmail("cook@example.com");
    await fireEvent.press(screen.getByRole("button", { name: "Continue with email" }));
    await screen.findByText("Check your email.");

    await fireEvent.changeText(screen.getByLabelText("6-digit code from the email"), "000000");
    expect(await screen.findByText("That code isn't right. 4 tries left.")).toBeTruthy();
    expect(screen.getByLabelText("6-digit code from the email").props.value).toBe("");
    expect(router.back).not.toHaveBeenCalled();
  });

  it("goes back to the email step from the code step", async () => {
    api.requestLoginCode.mockResolvedValueOnce({ message: "ok", expiresInMinutes: 10 });
    await renderCodeStep();
    await typeEmail("cook@example.com");
    await fireEvent.press(screen.getByRole("button", { name: "Continue with email" }));
    await screen.findByText("Check your email.");
    await fireEvent.press(screen.getByRole("button", { name: "Use a different email" }));
    expect(screen.getByLabelText("Email address").props.value).toBe("cook@example.com");
  });
});

describe("Password sign-in (default)", () => {
  async function openPassword() {
    await render(<LoginScreen />);
  }

  it("validates both fields without calling the API", async () => {
    await openPassword();
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByText("Enter your email address")).toBeTruthy();
    expect(screen.getByText("Enter your password")).toBeTruthy();
    expect(login).not.toHaveBeenCalled();
  });

  it("signs in with a trimmed email and returns to the previous screen", async () => {
    login.mockResolvedValueOnce(undefined);
    await openPassword();
    await typeEmail("  cook@example.com ");
    await fireEvent.changeText(screen.getByLabelText("Password"), "secret1");
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(router.back).toHaveBeenCalled());
    expect(login).toHaveBeenCalledWith("cook@example.com", "secret1");
  });

  it("keeps the typed values after wrong credentials", async () => {
    login.mockRejectedValueOnce(new Error("Invalid email or password"));
    await openPassword();
    await typeEmail("cook@example.com");
    await fireEvent.changeText(screen.getByLabelText("Password"), "wrong-pass");
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText(/don't match/)).toBeTruthy();
    expect(screen.getByLabelText("Email address").props.value).toBe("cook@example.com");
  });

  it("passes the typed email on to password recovery", async () => {
    await openPassword();
    await typeEmail("cook@example.com");
    await act(async () => {
      fireEvent.press(screen.getByRole("link", { name: "Forgot password?" }));
    });
    expect(router.push).toHaveBeenCalledWith({ pathname: "/(auth)/forgot-password", params: { email: "cook@example.com" } });
  });
});
