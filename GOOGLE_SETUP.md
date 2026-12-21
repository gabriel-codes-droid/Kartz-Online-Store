# Google setup for Kartz

The code is ready. You need two free accounts and two codes, and both codes go in
`frontend/src/site.config.ts`. They are public values, so committing them is fine.

## 1. Google Analytics (visits and clicks)

1. Go to https://analytics.google.com and create an account, then a property called "Kartz".
   Pick Rwanda for the time zone and currency.
2. Add a **Web** data stream with the site address (`https://kartz-a40d9.web.app`).
3. In the stream, open **Enhanced measurement > Page views > Advanced settings** and turn
   **off** "Page changes based on browser history events". The site sends its own page
   views, so leaving this on counts every page twice.
4. Copy the **Measurement ID** (`G-XXXXXXXXXX`) into `GA_MEASUREMENT_ID`.
5. Deploy, open the site, press **Allow** on the banner, and check **Reports > Realtime**.

Visitors who press "No thanks" are not tracked, so the numbers will be lower than real traffic.

### What gets tracked

| Event | When |
| --- | --- |
| `page_view` | Any page opens |
| `ui_click` | A link or main button is clicked (`click_name`, `click_target`, `from_page`) |
| `select_item`, `view_item` | An artwork is clicked, then viewed |
| `begin_checkout` | A logged-in visitor presses Buy |
| `search` | Someone searches the catalogue (`search_term`) |
| `share`, `add_to_wishlist` | An artwork is shared or liked |
| `sign_up`, `login`, `artwork_published` | Account and artist actions |

To see `click_name`, `click_target` and `from_page` in reports, add each one under
**Admin > Custom definitions** as an event-scoped dimension.

To track another button, add `data-track="some_name"` to it.

## 2. Google Search Console (showing up in search)

1. Go to https://search.google.com/search-console and add a **URL prefix** property with the site address.
2. Choose **HTML tag** and copy only the `content="..."` value into `GOOGLE_SITE_VERIFICATION`.
3. Deploy, then press **Verify**.
4. Open **Sitemaps** and submit `sitemap.xml`.
5. Use **URL inspection > Request indexing** on the home page.

Indexing can take days or weeks, and Google does not promise to index every page.

## Good to know

- `sitemap.xml` and `robots.txt` are made on every build. New artworks join the sitemap at the
  next deploy; Google can also find them through links on the site.
- Link previews on WhatsApp, Facebook and similar show the general Kartz image for every page,
  because those apps do not run JavaScript.
- When you buy a domain, change `SITE_URL` in the same file, and add the new address in both Google tools.
