export function CameraIllustration() {
  return (
    <div className="intro-art" aria-hidden="true">
      <div className="intro-art__halo" />
      <div className="demo-print">
        <div className="demo-print__image">
          <div className="demo-print__sun" />
          <div className="demo-print__ridge demo-print__ridge--back" />
          <div className="demo-print__ridge demo-print__ridge--front" />
          <div className="demo-print__grain" />
        </div>
        <div className="demo-print__caption">somewhere, just before dusk</div>
      </div>
      <div className="camera-object">
        <div className="camera-object__flash" />
        <div className="camera-object__dial" />
        <div className="camera-object__viewfinder" />
        <div className="camera-object__lens">
          <div className="camera-object__lens-glint" />
        </div>
        <div className="camera-object__stripe" />
        <div className="camera-object__wordmark">AFTERGLOW</div>
        <div className="camera-object__shutter" />
        <div className="camera-object__slot" />
      </div>
      <div className="intro-art__edition">01 / A CAMERA FOR KEEPING</div>
    </div>
  );
}