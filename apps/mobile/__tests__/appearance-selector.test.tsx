import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { AppearanceSelector } from "@/components/profile/ProfileParts";
import { canCircularReveal } from "@/lib/theme/circular-reveal";
import { renderWithProviders as render } from "@/test-utils/render";

jest.mock("@/lib/theme/circular-reveal", () => ({
  ...jest.requireActual("@/lib/theme/circular-reveal"),
  canCircularReveal: jest.fn(() => false),
  isRevealing: jest.fn(() => false),
}));

const revealAvailable = canCircularReveal as jest.Mock;
const tap = { nativeEvent: { pageX: 120, pageY: 640 } };

describe("AppearanceSelector", () => {
  beforeEach(() => revealAvailable.mockReturnValue(false));

  it("marks the current choice", async () => {
    await render(<AppearanceSelector value="dark" onChange={jest.fn()} />);
    const radios = screen.getAllByRole("radio");
    expect(radios.map((r) => r.props.accessibilityState?.checked)).toEqual([false, true, false]);
  });

  it("without the reveal: selects at once, switches the theme a moment later", async () => {
    const onChange = jest.fn();
    await render(<AppearanceSelector value="light" onChange={onChange} />);
    await fireEvent.press(screen.getByRole("radio", { name: "Dark" }), tap);
    expect(screen.getByRole("radio", { name: "Dark" }).props.accessibilityState?.checked).toBe(true);
    expect(onChange).not.toHaveBeenCalled();
    await waitFor(() => expect(onChange).toHaveBeenCalledWith("dark", { x: 120, y: 640 }));
  });

  it("with the reveal: hands over the tap point straight away", async () => {
    revealAvailable.mockReturnValue(true);
    const onChange = jest.fn();
    await render(<AppearanceSelector value="light" onChange={onChange} />);
    await fireEvent.press(screen.getByRole("radio", { name: "Dark" }), tap);
    expect(onChange).toHaveBeenCalledWith("dark", { x: 120, y: 640 });
  });

  it("ignores a tap on the current choice", async () => {
    const onChange = jest.fn();
    await render(<AppearanceSelector value="system" onChange={onChange} />);
    await fireEvent.press(screen.getByRole("radio", { name: "Auto, match your phone" }), tap);
    await new Promise((r) => setTimeout(r, 50));
    expect(onChange).not.toHaveBeenCalled();
  });
});
