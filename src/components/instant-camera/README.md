# Instant camera feature

The browser-only camera experience is split by responsibility:

- `InstantCameraApp.tsx` coordinates the in-memory session and view changes.
- `use-camera.ts` owns camera permissions, live streams and camera switching.
- `photo-processing.ts` captures, filters and composes image blobs with Canvas 2D.
- The remaining files render the viewfinder, camera controls, paper frame, reveal and result.

Photos and camera streams are held only for the current page session. No account, upload service or server storage is used.
