(function (root) {
  if (typeof globalThis === "undefined") {
    root.globalThis = root;
  }
})(typeof window !== "undefined" ? window : this);
