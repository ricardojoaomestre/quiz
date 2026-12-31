"use client";

import { useEffect, useState } from "react";

function shouldStillBlobs(): boolean {
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return true;
  return /Tizen|Web0S|WebOS|SMART-TV|SmartTV|HbbTV|NetCast|BRAVIA/i.test(navigator.userAgent);
}

export function StageBackground() {
  const [still, setStill] = useState(false);

  useEffect(function () {
    setStill(shouldStillBlobs());
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    function onChange() {
      setStill(shouldStillBlobs());
    }
    if (media.addEventListener) media.addEventListener("change", onChange);
    else media.addListener(onChange);
    return function () {
      if (media.removeEventListener) media.removeEventListener("change", onChange);
      else media.removeListener(onChange);
    };
  }, []);

  return (
    <div className={"stage-bg" + (still ? " is-still" : "")} aria-hidden="true">
      <span className="blob blob-a" />
      <span className="blob blob-b" />
      <span className="blob blob-c" />
    </div>
  );
}
