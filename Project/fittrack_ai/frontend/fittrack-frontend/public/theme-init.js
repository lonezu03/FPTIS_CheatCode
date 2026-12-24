// Applies the saved theme before the first paint, so dark mode never flashes white.
// Kept as a file because the CSP blocks inline scripts. Same storage key as src/lib/theme.ts.
(function () {
  try {
    var saved = localStorage.getItem("ancai-theme");
    var dark = saved === "dark" || (saved === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", dark);
  } catch (error) {
    /* Light theme is the default. */
  }
})();
