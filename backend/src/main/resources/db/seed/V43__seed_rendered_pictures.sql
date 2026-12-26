-- The demo products' pictures are 3D renders now (frontend/scripts/render3d) instead of drawings: the same names with
-- another ending. Orders keep a copy of the picture they were sold with, so theirs changes too. Pictures the owners
-- have uploaded themselves (/media/uploads) are not touched.
update product_image set url = regexp_replace(url, '\.svg$', '.webp') where url like '/media/products/%.svg';
update order_item set image_url = regexp_replace(image_url, '\.svg$', '.webp') where image_url like '/media/products/%.svg';
