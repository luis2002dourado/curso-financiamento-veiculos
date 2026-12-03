/* Aplica o tema antes da renderização (evita "piscar") */
(function () {
  var t = null;
  try { t = JSON.parse(localStorage.getItem("fv_theme")); } catch (e) { t = null; }
  if (t !== "dark" && t !== "light") t = window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", t);
  document.documentElement.classList.add("js");
  if (!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) document.documentElement.classList.add("motion");
})();
