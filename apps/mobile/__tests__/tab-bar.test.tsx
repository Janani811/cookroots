import { fireEvent, screen } from "@testing-library/react-native";
import type { ComponentProps } from "react";
import { CustomTabBar } from "@/components/CustomTabBar";
import { renderWithProviders as render } from "@/test-utils/render";

type Props = ComponentProps<typeof CustomTabBar>;

const ROUTES = ["index", "browse", "create", "saved", "profile"].map((name) => ({ key: `${name}-key`, name }));

function setup(index = 0, { prevent = false } = {}) {
  const navigation = {
    emit: jest.fn(() => ({ defaultPrevented: prevent })),
    navigate: jest.fn(),
  };
  const props = { state: { index, routes: ROUTES }, navigation } as unknown as Props;
  return { navigation, props };
}

describe("CustomTabBar", () => {
  it("renders the five tabs with screen-reader labels and the selected state", async () => {
    const { props } = setup(3);
    await render(<CustomTabBar {...props} />);
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((t) => t.props.accessibilityLabel)).toEqual([
      "Home",
      "Explore recipes",
      "Create a recipe",
      "Saved recipes",
      "Your profile",
    ]);
    expect(screen.getByRole("tab", { name: "Saved recipes" }).props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByRole("tab", { name: "Home" }).props.accessibilityState).toMatchObject({ selected: false });
  });

  it("emits tabPress and navigates when another tab is pressed", async () => {
    const { props, navigation } = setup(0);
    await render(<CustomTabBar {...props} />);
    await fireEvent.press(screen.getByRole("tab", { name: "Create a recipe" }));
    expect(navigation.emit).toHaveBeenCalledWith({ type: "tabPress", target: "create-key", canPreventDefault: true });
    expect(navigation.navigate).toHaveBeenCalledWith("create");
  });

  it("does not navigate when the current tab is pressed again", async () => {
    const { props, navigation } = setup(1);
    await render(<CustomTabBar {...props} />);
    await fireEvent.press(screen.getByRole("tab", { name: "Explore recipes" }));
    expect(navigation.emit).toHaveBeenCalled();
    expect(navigation.navigate).not.toHaveBeenCalled();
  });

  it("respects a listener that prevents the default action", async () => {
    const { props, navigation } = setup(0, { prevent: true });
    await render(<CustomTabBar {...props} />);
    await fireEvent.press(screen.getByRole("tab", { name: "Your profile" }));
    expect(navigation.navigate).not.toHaveBeenCalled();
  });

  it("emits tabLongPress on long press", async () => {
    const { props, navigation } = setup(0);
    await render(<CustomTabBar {...props} />);
    await fireEvent(screen.getByRole("tab", { name: "Saved recipes" }), "longPress");
    expect(navigation.emit).toHaveBeenCalledWith({ type: "tabLongPress", target: "saved-key" });
  });
});
