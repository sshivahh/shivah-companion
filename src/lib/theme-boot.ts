// Shared by the server layout (inline script) and the client theme store.

export const STORAGE_KEY = "theme-v2";
export const LEGACY_KEY = "theme"; // the old light/dark toggle

/** Inline <head> script: applies the saved theme before the page is drawn (no flash). */
export const THEME_BOOT_SCRIPT = `try{var s=JSON.parse(localStorage.getItem("${STORAGE_KEY}")||"null");var r=document.documentElement;
if(s&&s.vars&&s.vars[s.mode]){var v=s.vars[s.mode];for(var k in v)r.style.setProperty(k,v[k]);r.dataset.theme=s.mode;
var f=function(){document.querySelectorAll('meta[name="theme-color"]').forEach(function(m){m.setAttribute("content",v["--surface"])})};f();document.addEventListener("DOMContentLoaded",f)}
else{var t=localStorage.getItem("${LEGACY_KEY}");if(t==="light"||t==="dark"){r.dataset.theme=t;var c=t==="dark"?"#171c26":"#ffffff";
var g=function(){document.querySelectorAll('meta[name="theme-color"]').forEach(function(m){m.setAttribute("content",c)})};g();document.addEventListener("DOMContentLoaded",g)}}}catch(e){}`;
