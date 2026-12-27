import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_CAPTURE_COUNT,
  AfterglowExperience,
} from "@/components/afterglow/AfterglowExperience";

describe("AfterglowExperience flow", () => {
  let getUserMediaMock: ReturnType<typeof vi.fn>;
  let stopTrack: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    stopTrack = vi.fn();
    const mockStream = {
      getTracks: () => [{ stop: stopTrack }],
      getVideoTracks: () => [{ stop: stopTrack }],
    } as unknown as MediaStream;

    getUserMediaMock = vi.fn(async () => mockStream);
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: getUserMediaMock },
    });
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("defaults to a four-frame session and opens the camera after layout selection", async () => {
    expect(DEFAULT_CAPTURE_COUNT).toBe(4);
    render(<AfterglowExperience />);

    fireEvent.click(screen.getByRole("button", { name: /step into the booth/i }));
    expect(screen.getByRole("heading", { name: /pick your booth/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /4 frames/i })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /Classic Strip, 4 photographs/i })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: /choose film filter/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /use this layout/i }));
    await waitFor(() => {
      expect(screen.getByText("POSE 01 OF 04")).toBeInTheDocument();
      expect(screen.getByLabelText("Live camera preview")).toBeInTheDocument();
      expect(screen.getByRole("group", { name: /choose film filter/i })).toBeInTheDocument();
    });

    expect(getUserMediaMock).toHaveBeenCalledWith(
      expect.objectContaining({
        video: expect.objectContaining({ facingMode: { ideal: "user" } }),
      }),
    );

    fireEvent.click(screen.getByRole("button", { name: /leave booth/i }));
    expect(screen.getByRole("heading", { name: /pick your booth/i })).toBeInTheDocument();
    expect(stopTrack).toHaveBeenCalled();
  });

  it("separates capture count and actual print-layout selection from filters", async () => {
    render(<AfterglowExperience />);

    fireEvent.click(screen.getByRole("button", { name: /step into the booth/i }));
    expect(screen.getByRole("group", { name: /number of photographs/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /3 frames/i }));
    expect(screen.getByRole("button", { name: /3 frames/i })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /Red Light, 3 photographs/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /use this layout/i }));
    await waitFor(() => {
      expect(screen.getByText("POSE 01 OF 03")).toBeInTheDocument();
    });

    expect(screen.getByRole("group", { name: /choose film filter/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Original Natural light/i })).toBeInTheDocument();
  });

  it("supports a single portrait session and filters the layout list accordingly", async () => {
    render(<AfterglowExperience />);

    fireEvent.click(screen.getByRole("button", { name: /step into the booth/i }));
    fireEvent.click(screen.getByRole("button", { name: /^Single one portrait$/i }));

    expect(screen.getByRole("button", { name: /Portrait Print, 1 photographs/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Noir Portrait, 1 photographs/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Classic Strip, 4 photographs/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /use this layout/i }));
    await waitFor(() => {
      expect(screen.getByText("POSE 01 OF 01")).toBeInTheDocument();
    });
  });

  it("moves the selected layout through the 3D carousel controls", () => {
    render(<AfterglowExperience />);
    fireEvent.click(screen.getByRole("button", { name: /step into the booth/i }));

    expect(screen.getByText("LAYOUT 01 / 04")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /next layout/i }));
    expect(screen.getByText("LAYOUT 02 / 04")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /previous layout/i }));
    expect(screen.getByText("LAYOUT 01 / 04")).toBeInTheDocument();
  });
});
