// Reuse the approved password-visibility handler in the module access gates.
// This affects presentation only; credentials and authentication remain unchanged.
document.addEventListener("DOMContentLoaded", () => {
  if (typeof bindPasswordVisibility === "function") bindPasswordVisibility();
});
