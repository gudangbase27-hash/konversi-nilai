/* Tema awal: pilihan eksplisit pengguna bila ada, selain itu ikuti sistem. */
(function(){
  var t = null;
  try{
    var d = JSON.parse(localStorage.getItem("mahe-konversi-nilai-v1") || "null");
    if (d && d.themeStyle === "emerald-brass-3d-v1" && d.themeChosen === true &&
        (d.theme === "light" || d.theme === "dark")) t = d.theme;
  }catch(e){}
  if (!t) t = (window.matchMedia &&
    window.matchMedia("(prefers-color-scheme: light)").matches) ? "light" : "dark";
  document.documentElement.dataset.theme = t;
})();
