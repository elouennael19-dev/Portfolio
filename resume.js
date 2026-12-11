// Retour : si on vient du portfolio, on revient exactement où on était (même scroll, même vue)
document.getElementById("back").addEventListener("click", function (e) {
  var ref = document.referrer;
  if (ref && ref.indexOf(location.origin) === 0 && history.length > 1) {
    e.preventDefault();
    history.back();
  }
});
