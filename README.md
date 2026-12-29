# Frostbite Image Tool

[Open the editor](https://iisatomi.github.io/torn-scripts/) · [Browse the artwork](https://iisatomi.github.io/torn-scripts/images/)

This branch publishes the editor and public art library with GitHub Pages. Save project downloads the working file to your device. Open project loads it again. Files selected inside the editor stay on the device.

## Add to the library

1. Use the gh-pages branch. Add public artwork under images/ or buttons/ in any subfolder. PNG, JPG, JPEG, GIF, AVIF and WebP are supported. Use descriptive filenames such as images/headers/aurora/war-recap.webp.
2. Commit the files and wait for GitHub Pages to finish publishing.
3. Choose Image library and select Refresh. Automatically discovered files appear under New uploads. Use Copy link for a direct URL and Add to canvas to place art onto an editable layer.

The library reads the public GitHub file list without a token. The included images.json supplies titles, colors and dimensions for the original collection. A cached list and the bundled catalog keep the gallery available when GitHub limits requests. New artwork can be added without editing the catalog. Keep existing image paths in place to preserve published links. The gallery hides 732 legacy recolors in a curated exclusion list in images/discovery.js; those files are intentionally retained so old posts and editor designs continue to work.

## Publishing updates

Publish changes here as static HTML, JavaScript, JSON, styles, fonts and images. Keep index.html at the root and the image gallery at images/index.html. Update the fingerprinted filenames in the entry point when changing editor code or data. Keep the font license notices in fonts/LICENSES.txt. The main branch and the original Frostbite buttons on frostbite-newsletter-assets are independent of this site.
