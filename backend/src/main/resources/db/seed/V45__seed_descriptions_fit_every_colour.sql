-- These socks came in more colours after their descriptions were written, so the text named a colour the picture does not
-- show first. Now each description fits every colour of its sock. Only the original text is replaced: what the owners
-- have written in the admin stays.
update product p set description = d.now
from (values
    ('argyle-crew', 'The classic diamond in navy, gold and cream. A small surprise between the shoe and the trouser.',
     'The classic diamonds, with a little gold in them. A small surprise between the shoe and the trouser.'),
    ('checker-ankle', 'Black and white checks cut short, for skate shoes.',
     'The skater check, cut short for skate shoes.'),
    ('daisy-crew', 'Little white daisies on sage. The sock for the first warm day of spring.',
     'Little white daisies on a soft colour. The sock for the first warm day of spring.'),
    ('daisy-crew-women', 'White daisies scattered on soft green, for spring.',
     'White daisies scattered over the whole sock, for spring.'),
    ('fair-isle-crew-women', 'A Nordic yoke on deep red wool.',
     'A Nordic yoke on deep, warm wool.'),
    ('gingham-ankle', 'Red gingham like a summer tablecloth. With loafers, with sandals, with anything white.',
     'Gingham like a summer tablecloth. With loafers, with sandals, with anything white.'),
    ('gingham-crew-women', 'A picnic-cloth check in rose on white, soft and a little old-fashioned.',
     'A picnic-cloth check, soft and a little old-fashioned.'),
    ('cat-face-crew', 'A grey cat with pink ears on the cuff and whiskers on the leg. The pair everyone asks about.',
     'A cat with pink ears on the cuff and whiskers on the leg. The pair everyone asks about.'),
    ('colour-block-crew', 'Mustard on top, navy below, a thin line between. Two colours, no pattern, very easy to wear.',
     'One colour on top, another below, a thin line between. No pattern, very easy to wear.')
) as d(slug, was, now)
where p.slug = d.slug and p.description = d.was;
