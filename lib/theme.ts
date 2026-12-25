/**
 * Day and night colours.
 *
 * The site is light from 6 AM to 7 PM on the visitor's own clock and dark after
 * that. The sun/moon button overrides this. The choice is remembered until the
 * visitor taps back to the look the clock would give, which returns to automatic.
 */
export const THEME_KEY = "theme_mode";
export const DAY_STARTS = 6;
export const NIGHT_STARTS = 19;

export function isNight(date = new Date()): boolean {
  const hour = date.getHours();
  return hour < DAY_STARTS || hour >= NIGHT_STARTS;
}

/** Saves the visitor's choice, or clears it when it matches the clock. */
export function chooseTheme(dark: boolean) {
  try {
    if (dark === isNight()) localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, dark ? "dark" : "light");
  } catch {}
  document.documentElement.classList.toggle("dark", dark);
}

/** Runs in <head> before the first paint, then follows the clock while the page is open. */
export const themeScript = `(function(){
var r=document.documentElement;
function apply(){
var h=new Date().getHours(),d=h<${DAY_STARTS}||h>=${NIGHT_STARTS};
try{var t=localStorage.getItem('${THEME_KEY}');if(t)d=t==='dark';}catch(e){}
r.classList.toggle('dark',d);
}
apply();
setInterval(apply,60000);
document.addEventListener('visibilitychange',apply);
})();`;
