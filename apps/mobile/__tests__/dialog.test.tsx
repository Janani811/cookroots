import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { Dialog, DialogHost } from "@/components/ui/Dialog";
import { Switch } from "@/components/ui/Switch";
import { renderWithProviders as render } from "@/test-utils/render";

describe("Dialog.confirm", () => {
  it("runs the action on confirm and closes", async () => {
    const onConfirm = jest.fn();
    await render(<DialogHost />);
    await act(async () => Dialog.confirm({ title: "Delete list?", message: "It goes for good.", confirmText: "Delete", destructive: true, onConfirm }));
    expect(screen.getByText("Delete list?")).toBeTruthy();
    expect(screen.getByText("It goes for good.")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Delete" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByText("Delete list?")).toBeNull());
  });

  it("calls onCancel and not the action when cancelled", async () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    await render(<DialogHost />);
    await act(async () => Dialog.confirm({ title: "Sign out?", confirmText: "Sign out", onConfirm, onCancel }));
    await fireEvent.press(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(onCancel).toHaveBeenCalled());
    expect(onConfirm).not.toHaveBeenCalled();
  });
});

describe("Dialog.menu", () => {
  it("lists the actions and runs the chosen one after closing", async () => {
    const report = jest.fn();
    const block = jest.fn();
    await render(<DialogHost />);
    await act(async () =>
      Dialog.menu({
        title: "Comment",
        items: [
          { label: "Report comment", icon: "flag-outline", onPress: report },
          { label: "Block Sam", icon: "ban-outline", destructive: true, onPress: block },
        ],
      })
    );
    expect(screen.getByText("Report comment")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Report comment" }));
    await waitFor(() => expect(report).toHaveBeenCalled());
    expect(block).not.toHaveBeenCalled();
  });
});

describe("Switch", () => {
  it("toggles and reports its state", async () => {
    const onValueChange = jest.fn();
    await render(<Switch value={false} onValueChange={onValueChange} accessibilityLabel="Likes notifications" />);
    const toggle = screen.getByRole("switch", { name: "Likes notifications" });
    expect(toggle.props.accessibilityState).toMatchObject({ checked: false });
    await fireEvent.press(toggle);
    expect(onValueChange).toHaveBeenCalledWith(true);
  });

  it("does nothing when disabled", async () => {
    const onValueChange = jest.fn();
    await render(<Switch value onValueChange={onValueChange} disabled accessibilityLabel="Locked" />);
    await fireEvent.press(screen.getByRole("switch", { name: "Locked" }));
    expect(onValueChange).not.toHaveBeenCalled();
  });
});
