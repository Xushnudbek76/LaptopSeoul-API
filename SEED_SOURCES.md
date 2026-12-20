# Sample data sources

`npm run seed` adds 39 laptops and 20 customer accounts, all tagged `seedTag: "laptopseoul-sample-v1"`.
`npm run seed:remove` deletes exactly those documents and nothing else (the admin, real products, orders and reviews are never touched).

## Laptops

Real models with specs and typical Korean retail prices (KRW, stored in USD at the shop's rate). Descriptions are written for this shop.

## Product images

At the owner's choice, each laptop uses the **maker's official product images**, hotlinked from the maker's own site or CDN (nothing is downloaded or rehosted). These images are the makers' copyright; makers can ask for them to be removed from a public site. Every URL was checked to return an image and to show that exact model.

| Brand | Image host | Taken from |
|---|---|---|
| Apple | store.storeimages.cdn-apple.com | apple.com/kr/shop (MacBook Air M4/M3, MacBook Pro M4 / M4 Max) |
| Samsung | images.samsung.com | samsung.com/hk_en product pages (NP940XHA, NP960QHA, NP940XMA) |
| LG | static.lge.co.kr | lge.co.kr product pages (16Z90T, 16Z90TS, 16Z90TR) |
| Lenovo | p*-ofp.static.pub | lenovo.com product pages (X1 Carbon Gen 12, T14 Gen 5, Legion Pro 7i Gen 9, LOQ 15IRX9, IdeaPad Slim 5 Gen 9, P16v Gen 2) |
| ASUS | dlcdnwebimgs.asus.com | asus.com / rog.asus.com product pages |
| HP | hp.widen.net | hp.com/us-en/shop gaming laptops (OMEN MAX 16, OMEN 16) |
| Dell | i.dell.com | dell.com laptops listing (XPS 13, Alienware 16 Aurora, Pro Precision 5 16, Dell Pro 14, Dell 14) |
| MSI | storage-asset.msi.com | msi.com product pages (Titan 18 HX AI, Katana 15 B13V) |
| Acer | images.acer.com | acer.com product pages (Swift Go 14, Predator Helios Neo 16, Aspire 3, Chromebook Plus 515) |
| Microsoft | images.ctfassets.net | microsoft.com/surface (Surface Laptop 8th Edition, Surface Pro 12th Edition) |
| Huawei | consumer.huawei.com | consumer.huawei.com MateBook X Pro 2024 page |

If a maker moves or deletes an image, its laptop falls back to the shop's placeholder; edit the photos from the admin Laptops page.

## Customers

Nicknames are invented. Phone numbers use 010-0000-xxxx, a range that is never issued in Korea. Passwords are random and were never printed, so nobody can log in as these accounts. No orders or reviews are created.
