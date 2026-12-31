"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

export function Qr({ value, label, glow }: { value: string; label: string; glow?: boolean }) {
  const [svg, setSvg] = useState("");
  useEffect(
    function () {
      let cancelled = false;
      QRCode.toString(value, { type: "svg", margin: 1, width: 256 })
        .then(function (out) {
          if (!cancelled) setSvg(out);
        })
        .catch(function () {
          if (!cancelled) setSvg("");
        });
      return function () {
        cancelled = true;
      };
    },
    [value],
  );
  return (
    <div>
      <div className={"tv-qr" + (glow ? " glow" : "")} aria-label={label} dangerouslySetInnerHTML={{ __html: svg }} />
      <div className="qr-label">{label}</div>
    </div>
  );
}
