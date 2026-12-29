# Frostbite Image Tool

[Open the editor](https://iisatomi.github.io/torn-scripts/) · [Browse the artwork](https://iisatomi.github.io/torn-scripts/images/)

This branch publishes the editor and public art library with GitHub Pages. Save project downloads the working file to your device. Open project loads it again. Files selected inside the editor stay on the device.

## Faction tools

[Announcement maker](https://iisatomi.github.io/torn-scripts/announcements/) · [War tools](https://iisatomi.github.io/torn-scripts/war-charts/)

Use the announcement maker to arrange sections, TCT events, linked images, buttons and player signatures. The default example uses Westend [107444]. Torn serves player signatures and may cache them. The profile link remains available. Check status now uses a one-time public API key and does not put the result into the exported page. Drafts save in this browser. Save project downloads editable JSON. Paste Copy HTML into the Torn source view, or use Copy formatted in the visual editor. Review the result in Torn before posting.

War tools starts with a labeled demo. Load from Torn finds your latest 100 ranked wars, including an active war if present. A public key can read completed reports. Detailed logs require Limited access to faction attacks and faction API permission. Keys are held in page memory and sent to api.torn.com by authorization header. Clear key ends the session. Refresh reloads the chosen report. Import JSON accepts a v2 rankedwarreport response and optional faction attacks pages. Imported data stays in your browser.

Official totals come from ranked war reports. Logged wins count outgoing Attacked, Mugged and Hospitalized results during the war. Incoming events are attributed to the defender. The detailed view excludes outside hits and separates assists. Live respect and official war score are distinct metrics. Check partial-log warnings before using totals for rewards. The CSV export includes every filtered row. Chart exports are 1,600 pixels wide.

## Add to the library

1. Use the gh-pages branch. Add public artwork under images/ or buttons/ in any subfolder. PNG, JPG, JPEG, GIF, AVIF and WebP are supported. Use descriptive filenames such as images/headers/aurora/war-recap.webp.
2. Commit the files and wait for GitHub Pages to finish publishing.
3. Choose Image library and select Refresh. Automatically discovered files appear under New uploads. Use Copy link for a direct URL and Add to canvas to place art onto an editable layer.

The library reads the public GitHub file list without a token. The included images.json supplies titles, colors and dimensions for the original collection. A cached list and the bundled catalog keep the gallery available when GitHub limits requests. New artwork can be added without editing the catalog. Keep existing image paths in place to preserve published links. The gallery hides 732 legacy recolors in a curated exclusion list in images/discovery.js; those files are intentionally retained so old posts and editor designs continue to work.

## Publishing updates

Publish changes here as static HTML, JavaScript, JSON, styles, fonts and images. Keep index.html at the root and the image gallery at images/index.html. Update the fingerprinted filenames in the entry point when changing editor code or data. Keep the font license notices in fonts/LICENSES.txt. The main branch and the original Frostbite buttons on frostbite-newsletter-assets are independent of this site.
