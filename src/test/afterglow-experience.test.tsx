import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AFTERGLOW_FRAME_COUNT,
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

  it("uses an eight-pose session and moves from landing to booth camera", async () => {
    expect(AFTERGLOW_FRAME_COUNT).toBe(8);
    render(<AfterglowExperience />);

    fireEvent.click(screen.getByRole("button", { name: /step into the booth/i }));
    expect(screen.getByRole("heading", { name: /pick your booth/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /use this frame/i }));
    await waitFor(() => {
      expect(screen.getByText("POSE 01 OF 08")).toBeInTheDocument();
      expect(screen.getByLabelText("Live camera preview")).toBeInTheDocument();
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
});
