# Minimaru Clothing website

<https://www.minimaru.shop>. The home page previews the Etsy collection and takes "Join the crew" email sign-ups. The creator program page lets creators tap up to 4 designs, choose a size for each, answer a few questions and share a link to their work. Sign-ups and applications land in one Google Sheet, one row per email.

Plain HTML, CSS and JavaScript. No build step, nothing to install.

| File | What it's for |
| --- | --- |
| `creators.html` | The creator application page and all its wording |
| `index.html` | The home page shop preview (see the last section) |
| `support/index.html` | The support page at `/support`: order help, quick answers, returns and size swaps |
| `products.js` | The designs, their sizes, and which sizes are sold out |
| `catalog.js`, `shop.js` | The home page products, the sticker designs, and how they are drawn |
| `config.js` | The Google Sheet connection, the pick limits, the drop date |
| `styles.css`, `app.js` | Look and behaviour |
| `assets/` | Logo and product photos |
| `google-apps-script/Code.gs` | The script that writes sign-ups and applications into your sheet |
| `tools/sync-etsy.sh` | Checks Etsy and updates prices and stock here (section 2) |
| `tools/make-thumbs.sh` | Makes the small photo copies phones load |

`tools/`, `google-apps-script/` and this README are listed in `.vercelignore`, so they are not served on the live site.

## 1. Connect the Google Sheet (about 5 minutes, one time)

Until this is done the "Join the crew" button and the creator form both say they aren't switched on yet and send nothing.

The sheet is one list of people, one row per email, in a tab called **Crew**. A home page sign-up fills Email, First seen and Crew signup. A creator application fills the rest of the columns on that same person's row (Applied, Status, Name, Based in, the answers, Link, Pick 1 to 4 with sizes). Someone who only applied has an empty **Crew signup** cell: they did not ask for emails, so leave them off the mailing list.

1. Open the Google Sheet you want to use (a new blank one is fine).
2. **Extensions → Apps Script**. Delete whatever is in the editor and paste in all of `google-apps-script/Code.gs`. Save.
3. In the toolbar, choose the `testWrite` function and press **Run**. Google asks you to authorize the script; approve it. A tab called **Crew** appears with a header row and ONE row for `test@example.com` that has both a sign-up date and an application. One row, not two, means it works. Delete the test row.
4. **Deploy → New deployment → Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**
5. Copy the **Web app URL** (it ends in `/exec`).
6. Paste it into `config.js`:
   ```js
   SHEET_ENDPOINT: "https://script.google.com/macros/s/XXXX/exec",
   ```
7. Commit and push. On the live site, sign up with your own email on the home page, then send a test application with the same email, and check that both land on one row.

Good to know:

- If you edit `Code.gs` later (or paste in a newer copy), use **Deploy → Manage deployments → Edit → Version: New version** so the URL stays the same. Until you do that, the old code keeps running.
- An older sheet with an **Applications** tab is left alone; new rows go to **Crew**.
- To get an email for each application, set `NOTIFY_EMAIL` at the top of `Code.gs`.
- The sheet has a **Status** column (starts as `New`) and a **Notes** column for your own tracking.
- The web app URL is visible to anyone who views the site's source. It can only add rows, never read them. The script caps answer lengths and ignores the hidden spam-trap field, but a determined person could still post junk rows, so skim before you act on one.

## 2. Keep stock up to date

**The quick way:** let Claude read Etsy and update the files.

```sh
sh tools/sync-etsy.sh            # look at Etsy, update the files, show the changes, ask before going live
sh tools/sync-etsy.sh --check    # look only, change nothing
```

It opens Claude Code with Chrome control (needs the `claude` command and the Claude in Chrome extension, with Chrome open). Claude reads every listing, updates prices, sale prices and stock in `catalog.js`, sold-out sizes in `products.js`, and sold-out sticker designs, then shows the changes and asks before it commits and pushes. It only reads Etsy and never changes anything there. If Etsy shows a sign-in or bot check, it stops and tells you. The instructions it follows are in `tools/sync-etsy-prompt.md`.

**By hand, creator page:** everything is in `products.js`. No stock numbers are published there, only which sizes are out.

- **A size sells out:** add it to that product's `soldOut` list, e.g. `soldOut: ["M", "3XL"]`. It shows crossed out with "Out of M and 3XL" and can't be chosen. Sizes that are running low (fewer than 10 units) are listed here too, so they show as out.
- **A size is back:** remove it from the list.
- **Hide a design:** add `hidden: true`.
- **Add a design:** copy an entry, give it a new `id`, and add photos named `assets/products/<id>-1.webp` and `<id>-2.webp` (800×1000, 4:5). Set `images: 1` if there is only one photo. Then run `sh tools/make-thumbs.sh` (see "Photos and loading speed" below).

To change the pick limits, edit `MIN_PICKS` and `MAX_PICKS` in `config.js`, and the matching two numbers at the top of `Code.gs`.

## 3. Preview on your computer

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## 4. Hosting

The site lives at **<https://www.minimaru.shop>**, hosted on Vercel. Vercel watches the `main` branch of the GitHub repo: every push goes live within a minute or so. The domain is registered at Namecheap and pointed at Vercel.

- `vercel.json` tells browsers to keep photos for a day, so repeat visits load quickly. If you replace a photo and want everyone to see it right away, give the file a new name.
- GitHub Pages is not used. If a second copy of the site ever shows up at another address, check the repo's **Settings → Pages** and unpublish it there.

## Photos and loading speed

Every product photo has a small copy in `assets/shop/sm/` and `assets/products/sm/` (600px wide, about 45 KB). The grids, the featured strip and the pop-up thumbnails use the small copies; the product pop-up shows the full-size photo. If a small copy is missing, the page falls back to the full-size photo, so nothing breaks, it is just slower.

After adding or replacing a photo, run:

```sh
sh tools/make-thumbs.sh
```

It needs `cwebp` (`brew install webp`) and only redoes photos that changed.

## Home page shop preview

`index.html` is the storefront preview. It shows the current Etsy collection with prices and stock, and every "Buy on Etsy" button opens that product's Etsy listing. Nothing is sold or paid for on this site: buyers choose a size and pay on Etsy. The one picker is for the sticker slaps (below).

- `catalog.js`: the 25 products (name, price, sale price, stock, description, Etsy link) and the photos featured at the top of the page. Update instructions are at the top of the file. Prices and stock were copied from the Etsy shop on Dec 9, 2026 and do not update themselves.
- `shop.js`: draws the grid, filters and product pop-up.
- **Series filter:** each product in `catalog.js` has a `series` line (`Pineabur`, `One Piece`, `JoJo's Bizarre Adventure` or `Misc`). The buttons above the grid come from the `MINIMARU_SERIES` list at the bottom of that file; a series with no products is left out. The menu next to the heading filters by product type.
- `assets/shop/`: product photos, taken from the shop's own Etsy listings.
- `assets/drop/`: the two blurred teaser pictures in the dark drop block ("JJBA + OP drop.") (`teaser-left.webp`, `teaser-right.webp`, 640px square). The blur is saved into the files themselves, so the sharp design is never on the site. To make a new one from a sharp picture: `magick sharp.png -resize 640x640^ -gravity center -extent 640x640 -gaussian-blur 0x12 out.png && cwebp -q 70 out.png -o assets/drop/teaser-left.webp` (needs ImageMagick and cwebp). The date wording is in `index.html`; the countdown uses `DROP_AT` in `config.js`.
- `assets/brand/`: the personal bits. `pineabur-peek.webp` looks over the top of the dark drop block, `pineabur-camera.webp` sits on the creator program button (both from the `Pineabur` folder), `footer-art.webp` is `Branding/Header.jpg` made twice as big and faded in at the bottom of the home and support pages, and `mini-maru-tag.svg` is the clothing-tag wordmark in the footer. To drop the footer art, delete the `footer-art` block in `index.html` and `support/index.html`.
- `creators.html`: the creator program application (it used to be the home page). Old `/#apply` links redirect to it.
- **Sticker picker** (the `slaps` section, right under the grid): every sticker design as a small picture. Tapping one shows it large and points the Buy button at that exact design on Etsy (the listing link plus `?variation0=<id>`). On a computer, hovering previews a design. The list is `MINIMARU_SLAPS` in `catalog.js`: `variation` is Etsy's id for that design, and `soldOut: true` marks one as gone. Each design needs two pictures cut from a real photo in `assets/shop/stickers/`: `<id>.webp` (272×104) and `<id>-lg.webp` (720×300). The sticker card in the grid jumps down to this section.
- **Join the crew** (the `crew` section, after the stickers): a "Sign up" button that turns into an email field. The email goes to the Google Sheet (section 1). The sentence about the drop reminder and the 15% code hides itself once `DROP_AT` has passed; change the wording in `index.html`. The code itself has to exist on Etsy and the reminder email has to be sent by you: the site only collects the address.
- **Reviews** (the `reviews` section, last thing before the footer, kept small on purpose): three real Etsy reviews, copied word for word, with first names only. The heading ("5.0 from 137 reviews on Etsy") was read off the Etsy shop page on Dec 10, 2026 and does not update itself. Only use numbers Etsy actually shows. The line under the reviews about the previous Shopify store (1,000+ five-star reviews, 30,000+ orders) is the owner's own figure.
- **Photos of people** (`assets/brand/crew-photo.webp`, `creator-smile.webp`): real photos from the brand's own shoots. Nothing a visitor sees on this site may be AI-generated. Use existing real photos.

## Creator program page and its share link

`creators.html` is served at <https://www.minimaru.shop/creators> (the `"cleanUrls": true` line in `vercel.json` drops the `.html`; the old `/creators.html` address still works and forwards there). That short address is the one to send people.

- The "Copy link to send a friend" button under the intro copies that address. It is the `data-url` on the `copy-link` button in `creators.html`; the code is the "share link" part of `app.js`.
- Links inside the site still point at `creators.html` so the local preview (section 3) keeps working.
- The page ends with a shorter strip of the footer art (`footer-art is-small`).

`vercel.json` also sends three standard safety headers on every page (`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`). They need no upkeep.

## Support page

`support/index.html` is the page at <https://www.minimaru.shop/support>. All of its wording is in that one file.

The header on every page has two links: "Shop" and "Creator Program". People reach support from the "Need Support? Tap Here." button at the bottom of the home page (the `support-cta` section in `index.html`), with the creator program block right under it.

- **Return and swap rules:** size swaps and returns within 14 days of delivery, damaged or wrong items within 7 days. If you change these, change your Etsy shop policy to match, since orders are placed on Etsy.
- **Support email:** appears three times in the file (two buttons and the line under them). Change all three together.
- The Instagram button follows `INSTAGRAM_URL` in `config.js`.
