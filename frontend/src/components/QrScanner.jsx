import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";

/** Camera QR scanner (BarcodeDetector: Chrome / Android). Falls back to a typed code. */
export default function QrScanner({ onResult, onClose }) {
  const video = useRef(null);
  const [err, setErr] = useState("");
  const [code, setCode] = useState("");

  useEffect(() => {
    let stream, raf, stop = false;
    (async () => {
      if (!("BarcodeDetector" in window)) return setErr("This browser can’t scan QR codes in-page. Use your phone’s camera app on the wall QR (it opens CampusNav with your location), or type the code below.");
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        video.current.srcObject = stream; await video.current.play();
        const det = new window.BarcodeDetector({ formats: ["qr_code"] });
        const tick = async () => {
          if (stop) return;
          try { const r = await det.detect(video.current); if (r[0]) return onResult(r[0].rawValue); } catch { /* keep scanning */ }
          raf = requestAnimationFrame(tick);
        };
        tick();
      } catch { setErr("Camera permission is off. Allow the camera, or type the code below."); }
    })();
    return () => { stop = true; cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()); };
  }, []); // eslint-disable-line

  return (
    <div className="scan" role="dialog" aria-label="Scan QR code">
      <div className="scan__card">
        <header><b>Scan a CampusNav QR code</b><button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="close" /></button></header>
        {!err && <div className="scan__view"><video ref={video} playsInline muted /><i className="scan__frame" /></div>}
        {err && <p className="state">{err}</p>}
        <form onSubmit={(e) => { e.preventDefault(); code.trim() && onResult(code.trim()); }} className="scan__manual">
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Code on the sticker, e.g. F2_A203" aria-label="QR code text" />
          <button className="btn">Use</button>
        </form>
      </div>
    </div>
  );
}
