import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEVELOP_DURATION_MS,
  EJECTION_DURATION_MS,
  InstantCameraApp,
} from "@/components/instant-camera/InstantCameraApp";
import { captureVideoFrame, exportPhotoAsPng, getFilterStyle } from "@/lib/photo-processing";

type MockContext = {
  filter: string;
  fillStyle: string;
  textAlign: string;
  textBaseline: string;
  font: string;
  imageSmoothingEnabled: boolean;
  imageSmoothingQuality: string;
  save: ReturnType<typeof vi.fn>;
  restore: ReturnType<typeof vi.fn>;
  translate: ReturnType<typeof vi.fn>;
  scale: ReturnType<typeof vi.fn>;
  drawImage: ReturnType<typeof vi.fn>;
  fillRect: ReturnType<typeof vi.fn>;
  fillText: ReturnType<typeof vi.fn>;
};

function createMockContext(): MockContext {
  return {
    filter: "none",
    fillStyle: "",
    textAlign: "left",
    textBaseline: "alphabetic",
    font: "",
    imageSmoothingEnabled: false,
    imageSmoothingQuality: "low",
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    scale: vi.fn(),
    drawImage: vi.fn(),
    fillRect: vi.fn(),
    fillText: vi.fn(),
  };
}

describe("photo-processing (Phase 1)", () => {
  let mockContext: MockContext;

  beforeEach(() => {
    mockContext = createMockContext();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
      () => mockContext as unknown as CanvasRenderingContext2D,
    );
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((callback, type) => {
      callback(new Blob(["mock-image-bytes"], { type: type ?? "image/jpeg" }));
    });
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn(async () => ({
        width: 800,
        height: 600,
        close: vi.fn(),
      })),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("maps film filters consistently for preview and Canvas", () => {
    expect(getFilterStyle("original")).toBe("none");
    expect(getFilterStyle("warm")).toContain("sepia");
    expect(getFilterStyle("silver")).toContain("grayscale");
    expect(getFilterStyle("faded")).toContain("brightness");
  });

  it("captures video frame internally as high-quality JPEG with selected filter", async () => {
    const video = document.createElement("video");
    Object.defineProperty(video, "videoWidth", { value: 640 });
    Object.defineProperty(video, "videoHeight", { value: 480 });

    const blob = await captureVideoFrame(video, "warm", true);

    expect(blob.type).toBe("image/jpeg");
    expect(mockContext.translate).toHaveBeenCalledWith(640, 0);
    expect(mockContext.scale).toHaveBeenCalledWith(-1, 1);
    expect(mockContext.drawImage).toHaveBeenCalledWith(video, 0, 0, 640, 480);
  });

  it("exports an internal JPEG photograph as a PNG Blob via Canvas toBlob", async () => {
    const jpegBlob = new Blob(["jpeg-bytes"], { type: "image/jpeg" });
    const pngBlob = await exportPhotoAsPng(jpegBlob);

    expect(pngBlob.type).toBe("image/png");
    expect(mockContext.drawImage).toHaveBeenCalled();
  });
});

describe("InstantCameraApp (Phase 1 SPA)", () => {
  let mockContext: MockContext;
  let trackStop: ReturnType<typeof vi.fn>;
  let createdAnchors: HTMLAnchorElement[];
  let getUserMediaMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    mockContext = createMockContext();
    trackStop = vi.fn();
    createdAnchors = [];

    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
      () => mockContext as unknown as CanvasRenderingContext2D,
    );
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((callback, type) => {
      callback(new Blob(["mock-image-bytes"], { type: type ?? "image/jpeg" }));
    });
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn(async () => ({
        width: 800,
        height: 600,
        close: vi.fn(),
      })),
    );

    const mockStream = {
      getTracks: () => [{ stop: trackStop }],
    } as unknown as MediaStream;

    getUserMediaMock = vi.fn(async () => mockStream);
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: getUserMediaMock,
      },
    });

    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    vi.spyOn(URL, "createObjectURL").mockImplementation(() => "blob:mock-url");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});

    const originalCreateElement = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tagName: string) => {
      const element = originalCreateElement(tagName);
      if (tagName === "a") {
        vi.spyOn(element as HTMLAnchorElement, "click").mockImplementation(() => {});
        createdAnchors.push(element as HTMLAnchorElement);
      }
      if (tagName === "video") {
        Object.defineProperty(element, "videoWidth", { value: 1280, configurable: true });
        Object.defineProperty(element, "videoHeight", { value: 960, configurable: true });
      }
      return element;
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("handles live preview, camera switching, filter consistency, real-photo ejection, tap-to-develop, skip, and PNG export", async () => {
    render(<InstantCameraApp />);

    // 1. Intro -> Camera
    fireEvent.click(screen.getByRole("button", { name: /step into the booth/i }));
    await waitFor(() => {
      expect(screen.getByText(/LIVE VIEW/i)).toBeInTheDocument();
    });

    // 2. Switch camera (rear -> front)
    fireEvent.click(screen.getByRole("button", { name: /self portrait/i }));
    await waitFor(() => {
      expect(getUserMediaMock).toHaveBeenCalledTimes(2);
    });

    // 3. Select filter & verify live preview style matches centralized filter
    fireEvent.click(screen.getByRole("button", { name: /golden/i }));
    const video = screen.getByLabelText(/live camera preview/i);
    expect(video).toHaveStyle({ filter: getFilterStyle("warm") });

    // 4. Shutter capture -> physical printer-slot ejection with actual captured image
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /take photo/i }));
    });
    expect(screen.getByText(/printing your photograph/i)).toBeInTheDocument();
    expect(screen.getByAltText(/newly captured instant photograph/i)).toHaveAttribute(
      "src",
      "blob:mock-url",
    );

    // 5. Ejection finishes -> Development scene
    await act(async () => {
      vi.advanceTimersByTime(EJECTION_DURATION_MS);
    });
    expect(screen.getByRole("button", { name: /tap to develop/i })).toBeInTheDocument();

    // 6. Tap to develop + Skip -> Result scene
    fireEvent.click(screen.getByRole("button", { name: /tap to develop/i }));
    fireEvent.click(screen.getByRole("button", { name: /skip development/i }));
    expect(screen.getByRole("heading", { name: /keep this one/i })).toBeInTheDocument();

    // 7. PNG export
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /download png/i }));
    });
    expect(createdAnchors.at(-1)?.download).toBe("afterglow-photo-01.png");
  });

  it("completes progressive development automatically after 12 seconds without Skip", async () => {
    render(<InstantCameraApp />);

    fireEvent.click(screen.getByRole("button", { name: /step into the booth/i }));
    await waitFor(() => {
      expect(screen.getByText(/LIVE VIEW/i)).toBeInTheDocument();
    });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /take photo/i }));
    });
    await act(async () => {
      vi.advanceTimersByTime(EJECTION_DURATION_MS);
    });

    fireEvent.click(screen.getByRole("button", { name: /tap to develop/i }));
    expect(screen.getByText(/developing/i)).toBeInTheDocument();

    await act(async () => {
      vi.advanceTimersByTime(DEVELOP_DURATION_MS);
    });
    expect(screen.getByRole("heading", { name: /keep this one/i })).toBeInTheDocument();
  });

  it("handles permission denial, retry, and stops orphaned in-flight streams when leaving camera", async () => {
    const orphanedStop = vi.fn();
    let resolvePendingStream: ((stream: MediaStream) => void) | null = null;

    getUserMediaMock
      .mockRejectedValueOnce(new DOMException("Permission denied", "NotAllowedError"))
      .mockImplementationOnce(
        () =>
          new Promise<MediaStream>((resolve) => {
            resolvePendingStream = resolve;
          }),
      );

    render(<InstantCameraApp />);

    fireEvent.click(screen.getByRole("button", { name: /step into the booth/i }));
    await waitFor(() => {
      expect(screen.getByText(/camera access was not allowed/i)).toBeInTheDocument();
    });

    // Retry while user leaves camera before getUserMedia resolves
    fireEvent.click(screen.getByRole("button", { name: /try the camera again/i }));
    fireEvent.click(screen.getByRole("button", { name: /afterglow/i }));

    await act(async () => {
      resolvePendingStream?.({
        getTracks: () => [{ stop: orphanedStop }],
      } as unknown as MediaStream);
    });

    expect(orphanedStop).toHaveBeenCalledTimes(1);
  });

  it("surfaces PNG export errors on the result screen", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((callback, type) => {
      if (type === "image/png") {
        callback(null);
      } else {
        callback(new Blob(["mock-jpeg"], { type: "image/jpeg" }));
      }
    });

    render(<InstantCameraApp />);
    fireEvent.click(screen.getByRole("button", { name: /step into the booth/i }));
    await waitFor(() => {
      expect(screen.getByText(/LIVE VIEW/i)).toBeInTheDocument();
    });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /take photo/i }));
    });
    await act(async () => {
      vi.advanceTimersByTime(EJECTION_DURATION_MS);
    });

    fireEvent.click(screen.getByRole("button", { name: /tap to develop/i }));
    fireEvent.click(screen.getByRole("button", { name: /skip development/i }));

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /download png/i }));
    });

    expect(screen.getByRole("status")).toHaveTextContent(/could not be prepared for export/i);
  });
});
