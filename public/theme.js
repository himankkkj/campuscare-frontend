// Follow the device's light/dark setting (a saved choice in localStorage wins).
(function () {
  var media = matchMedia('(prefers-color-scheme: dark)')
  function apply() {
    var saved = null
    try { saved = localStorage.getItem('theme') } catch (e) {}
    document.documentElement.classList.toggle('dark', saved ? saved === 'dark' : media.matches)
  }
  apply()
  media.addEventListener('change', apply)
})()
