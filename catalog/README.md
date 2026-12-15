# Apex demonstration products

`apex-parts.csv` adds twelve fictional automotive components with original schematic illustrations, INR demo prices, SKUs and sample stock quantities. They are active in Shopify Admin and are not published to the online store. The existing sample products are left untouched. Check the store currency before importing.

The styling selection draws category inspiration from [Carbon Accents](https://www.carbonaccents.co.uk/). Apex names, illustrations, prices and fitment notes are original demonstration data. No specific vehicle compatibility has been verified.

The image URLs point to the public GitHub raw files on the Preview branch. The Vercel Preview requires sign-in, so Shopify cannot download images from that origin. Keep the branch and image paths available until import finishes. If GitHub access changes, upload the JPEGs from `client/public/parts` to Shopify Files and replace the URLs with the resulting links.

## Import

1. In the development store, open **Products → Import** and select `catalog/apex-parts.csv`.
2. Leave **Overwrite products with matching handles** unchecked. Review the import preview, then start the import.
3. Check the twelve new Apex products, images and prices. Inventory quantities in the product CSV apply to single-location stores; use Shopify's inventory controls if your store has multiple locations.
4. Open the app Preview, refresh the catalog and select a product name to inspect its component record.

Shopify's [product CSV guide](https://help.shopify.com/en/manual/products/import-export/using-csv) describes the import fields.

## Regenerate illustrations

Run `node scripts/prepare-parts.mjs` to regenerate the SVGs and CSV. Run `node scripts/render-parts.mjs` to render the JPEGs using Microsoft Edge. Set `EDGE_PATH` if Edge is installed elsewhere and `CATALOG_ASSET_ORIGIN` to change the CSV image origin.
