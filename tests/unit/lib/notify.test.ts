import { beforeEach, describe, expect, it, vi } from "vitest";

const { fireMock } = vi.hoisted(() => ({
  fireMock: vi.fn(),
}));

vi.mock("sweetalert2", () => ({
  default: {
    fire: fireMock,
    stopTimer: vi.fn(),
    resumeTimer: vi.fn(),
  },
}));

import { notify } from "@/lib/notify";

describe("notify helper (ZCorté Editorial SweetAlert2)", () => {
  beforeEach(() => {
    fireMock.mockReset();
    vi.stubGlobal("window", {
      matchMedia: vi.fn().mockReturnValue({ matches: false }),
    });
  });

  it("fires a top-end editorial toast with ZCorté classes for success and error", () => {
    notify.success("Saved", "Item saved to archive.");

    expect(fireMock).toHaveBeenCalledTimes(1);
    const successArgs = fireMock.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(successArgs.toast).toBe(true);
    expect(successArgs.position).toBe("top-end");
    expect(successArgs.icon).toBe("success");
    expect(successArgs.buttonsStyling).toBe(false);
    expect(successArgs.customClass).toMatchObject({
      popup: "zcorte-swal-toast zcorte-swal-toast-success",
      title: "zcorte-swal-title",
    });

    notify.error("Failed", "Unable to save.");
    const errorArgs = fireMock.mock.calls[1]?.[0] as Record<string, unknown>;
    expect(errorArgs.icon).toBe("error");
    expect(errorArgs.customClass).toMatchObject({
      popup: "zcorte-swal-toast zcorte-swal-toast-error",
    });
  });

  it("returns true when confirm dialog is confirmed and applies destructive styling", async () => {
    fireMock.mockResolvedValueOnce({ isConfirmed: true });

    const confirmed = await notify.confirm({
      title: "Cancel Order?",
      text: "This action cannot be undone.",
      confirmText: "CANCEL ORDER",
      destructive: true,
    });

    expect(confirmed).toBe(true);
    const args = fireMock.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(args.showCancelButton).toBe(true);
    expect(args.buttonsStyling).toBe(false);
    expect(args.customClass).toMatchObject({
      popup: "zcorte-swal-popup",
      confirmButton: "zcorte-swal-btn-confirm zcorte-swal-btn-destructive",
      cancelButton: "zcorte-swal-btn-cancel",
    });
  });

  it("returns false when confirm dialog is dismissed", async () => {
    fireMock.mockResolvedValueOnce({ isConfirmed: false });

    const confirmed = await notify.confirm({
      title: "Remove Address",
      text: "Are you sure?",
    });

    expect(confirmed).toBe(false);
  });
});
