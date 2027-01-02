-- The shelf shows a product's main picture; its page opens in the first colour that has pictures of its own. For these
-- socks the two were different colours, so a click on the navy pair opened the brown one. The colour of the main
-- picture now comes first.
with main(slug, color) as (values
    ('argyle-crew', 'Navy'), ('business-rib-crew', 'Navy'), ('cashmere-touch-crew', 'Oat'), ('cloud-home-socks', 'Lilac'),
    ('cotton-ankle-daily', 'White'), ('lace-trim-ankle', 'White'), ('little-heart-crew', 'Pink'), ('mountain-hiker-crew', 'Olive'),
    ('oimo-crew', 'Navy'), ('oimo-knee-high', 'Cream'), ('polka-no-show', 'Rose'), ('seoul-stripe-crew', 'Sky'),
    ('snowflake-crew-kids', 'Red'), ('sport-ankle-women', 'White'), ('sport-cushion-crew', 'White'),
    ('thermal-knee-high', 'Charcoal'), ('wool-knee-high-women', 'Cream'), ('yoga-grip', 'Sage')),
ranked as (
    select i.id, row_number() over (partition by i.product_id
        order by (i.color is not null), (i.color is distinct from m.color), i.position) - 1 as place
    from product_image i join product p on p.id = i.product_id join main m on m.slug = p.slug)
update product_image i set position = 1000 + r.place from ranked r where r.id = i.id;
-- Two steps, because no two pictures of a product may share a place, not even for a moment.
update product_image set position = position - 1000 where position >= 1000;
