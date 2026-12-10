import { fireEvent, screen } from "@testing-library/react-native";
import { ReportSheet } from "@/components/moderation/ReportSheet";
import { renderWithProviders as render } from "@/test-utils/render";

function setup() {
  const onSubmit = jest.fn(() => Promise.resolve());
  const onClose = jest.fn();
  return { onSubmit, onClose };
}

describe("ReportSheet", () => {
  it("needs a reason before it can send", async () => {
    const { onSubmit, onClose } = setup();
    await render(<ReportSheet target={{ type: "comment", id: "c1" }} onClose={onClose} onSubmit={onSubmit} />);
    expect(screen.getByText("Report this comment")).toBeTruthy();

    await fireEvent.press(screen.getByText("Send report"));
    expect(onSubmit).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole("radio", { name: /Spam or advertising/ }));
    await fireEvent.press(screen.getByText("Send report"));
    expect(onSubmit).toHaveBeenCalledWith("spam", "");
  });

  it("asks for a note when the reason is 'Something else'", async () => {
    const { onSubmit, onClose } = setup();
    await render(<ReportSheet target={{ type: "recipe", id: "r1" }} onClose={onClose} onSubmit={onSubmit} />);
    await fireEvent.press(screen.getByRole("radio", { name: /Something else/ }));
    await fireEvent.press(screen.getByText("Send report"));
    expect(onSubmit).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByPlaceholderText("What's wrong? (required)"), "  Copied from my blog  ");
    await fireEvent.press(screen.getByText("Send report"));
    expect(onSubmit).toHaveBeenCalledWith("other", "Copied from my blog");
  });

  it("is hidden when there's nothing to report", async () => {
    const { onSubmit, onClose } = setup();
    await render(<ReportSheet target={null} onClose={onClose} onSubmit={onSubmit} />);
    expect(screen.queryByText("Send report")).toBeNull();
  });
});
