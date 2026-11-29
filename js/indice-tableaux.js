// Indice « faites glisser » sur un tableau plus large que son cadre défilant (MASTERFACTORY, tableau sur mobile).
(function () {
  function poser() {
    document.querySelectorAll('table').forEach(function (t) {
      var c = t.parentElement;
      if (!c) return;
      var deborde = /(auto|scroll)/.test(getComputedStyle(c).overflowX) && t.scrollWidth > c.clientWidth + 8;
      c.toggleAttribute('data-indice-defilement', deborde);
    });
  }
  poser();
  addEventListener('resize', poser);
})();
