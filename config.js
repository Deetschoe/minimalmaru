/*
  Site settings. The only thing you need to change here is SHEET_ENDPOINT.

  SHEET_ENDPOINT
    The "Web app URL" you get after deploying google-apps-script/Code.gs from
    your Google Sheet (see README.md, "Connect the Google Sheet").
    It looks like: https://script.google.com/macros/s/AKfy.../exec
    While this is empty the form will not accept applications.
*/
window.MINIMARU_CONFIG = {
  SHEET_ENDPOINT: "",

  MIN_PICKS: 2,
  MAX_PICKS: 4,

  INSTAGRAM_URL: "https://www.instagram.com/minimalmaru/",
};
