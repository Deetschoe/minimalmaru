/*
  Site settings. The only thing you need to change here is SHEET_ENDPOINT.

  SHEET_ENDPOINT
    The "Web app URL" you get after deploying google-apps-script/Code.gs from
    your Google Sheet (see README.md, "Connect the Google Sheet").
    It looks like: https://script.google.com/macros/s/AKfy.../exec
    While this is empty the site will not accept sign-ups or applications,
    and the swap/return form on the support page opens an email instead.
*/
window.MINIMARU_CONFIG = {
  SHEET_ENDPOINT: "",

  // Creator application: how many designs someone must / may pick.
  MIN_PICKS: 1,
  MAX_PICKS: 4,

  // Next drop, used for the countdown on the home page.
  // December 23, 2026 at 3:00 PM EST (-05:00). The date wording itself is in index.html.
  DROP_AT: "2026-12-23T15:00:00-05:00",

  INSTAGRAM_URL: "https://www.instagram.com/minimaruclothing/",
};
