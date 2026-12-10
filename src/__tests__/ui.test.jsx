import React from "react";
import { render, screen, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Modal, { ConfirmDialog } from "../components/ui/Modal";
import Tabs from "../components/ui/Tabs";
import FormField from "../components/ui/FormField";
import ErrorBoundary from "../components/ErrorBoundary";
import { ToastProvider, useToast } from "../context/ToastContext";

describe("Modal / ConfirmDialog", () => {
  test("renders nothing when closed", () => {
    render(<Modal open={false} title="Hidden" onClose={() => {}}>x</Modal>);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  test("confirm and cancel call their handlers; Escape closes", async () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    render(
      <ConfirmDialog open title="Delete?" message="Sure?" confirmLabel="Yes" onConfirm={onConfirm} onCancel={onCancel} />,
    );
    expect(screen.getByRole("dialog", { name: "Delete?" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Yes" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    await userEvent.keyboard("{Escape}");
    expect(onCancel).toHaveBeenCalled();
  });
});

describe("Tabs", () => {
  test("marks the active tab and reports changes", async () => {
    const onChange = jest.fn();
    render(
      <Tabs
        value="all"
        onChange={onChange}
        tabs={[{ value: "all", label: "All" }, { value: "unread", label: "Unread" }]}
      />,
    );
    expect(screen.getByRole("tab", { name: "All" })).toHaveAttribute("aria-selected", "true");
    await userEvent.click(screen.getByRole("tab", { name: "Unread" }));
    expect(onChange).toHaveBeenCalledWith("unread");
  });
});

describe("FormField", () => {
  test("links label, hint and error to the input", () => {
    render(<FormField label="Email" hint="We never share it" error="Required" />);
    const input = screen.getByLabelText(/Email/);
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("Required");
  });
});

describe("ErrorBoundary", () => {
  test("shows a fallback when a child throws", () => {
    const Boom = () => {
      throw new Error("boom");
    };
    const spy = jest.spyOn(console, "error").mockImplementation(() => {});
    render(<ErrorBoundary><Boom /></ErrorBoundary>);
    expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong");
    spy.mockRestore();
  });
});

describe("Toasts", () => {
  function Trigger() {
    const toast = useToast();
    return <button onClick={() => toast.success("Saved!")}>go</button>;
  }

  test("shows a toast and auto-dismisses it", async () => {
    jest.useFakeTimers();
    render(<ToastProvider><Trigger /></ToastProvider>);
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    await user.click(screen.getByText("go"));
    expect(screen.getByText("Saved!")).toBeInTheDocument();
    act(() => jest.advanceTimersByTime(5000));
    expect(screen.queryByText("Saved!")).not.toBeInTheDocument();
    jest.useRealTimers();
  });
});
