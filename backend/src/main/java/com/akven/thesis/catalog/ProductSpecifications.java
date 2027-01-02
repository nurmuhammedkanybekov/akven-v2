package com.akven.thesis.catalog;

import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import org.springframework.data.jpa.domain.Specification;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.stream.Stream;

/**
 * Builds the storefront query from a CatalogFilter. All variant-level conditions
 * (in stock, size, color, price range) are placed in ONE exists() subquery, so
 * "size M and in stock" means a single variant that is both — not one M variant
 * plus an unrelated in-stock one.
 */
final class ProductSpecifications {

    private ProductSpecifications() {
    }

    static Specification<Product> storefront(CatalogFilter f) {
        return storefront(f, CatalogSort.NEWEST);
    }

    /**
     * Price sorting orders by each product's cheapest active variant. It lives here because Spring Data's
     * Sort can only name columns of the root entity. The count query (result type Long) must not be ordered.
     */
    static Specification<Product> storefront(CatalogFilter f, CatalogSort sort) {
        return (root, query, cb) -> {
            if ((sort == CatalogSort.PRICE_ASC || sort == CatalogSort.PRICE_DESC) && query.getResultType() != Long.class) {
                Subquery<BigDecimal> cheapest = query.subquery(BigDecimal.class);
                Root<Variant> mv = cheapest.from(Variant.class);
                cheapest.select(cb.min(mv.<BigDecimal>get("price")))
                        .where(cb.equal(mv.get("product"), root), cb.isTrue(mv.get("active")));
                boolean asc = sort == CatalogSort.PRICE_ASC;
                // Products with no sellable variant go last in either direction.
                var key = cb.coalesce(cheapest, asc ? new BigDecimal("999999999") : BigDecimal.ONE.negate());
                query.orderBy(asc ? cb.asc(key) : cb.desc(key), cb.asc(root.get("slug")));
            }
            List<Predicate> all = new ArrayList<>();
            all.add(cb.isTrue(root.get("active")));
            if (f.category() != null) all.add(cb.equal(root.get("category"), f.category()));
            if (f.section() != null) all.add(cb.equal(root.get("section").get("slug"), f.section()));
            if (f.cut() != null) all.add(cb.equal(root.get("cut").get("slug"), f.cut()));
            if (f.collection() != null) {
                all.add(cb.equal(cb.lower(root.get("collection")), f.collection().toLowerCase(Locale.ROOT)));
            }
            if (f.q() != null) {
                List<SearchWords.Word> words = SearchWords.parse(f.q());
                // Only signs, no letters: nothing is called that. "Socks" alone, though, is every sock.
                if (words.isEmpty() && f.q().codePoints().noneMatch(Character::isLetterOrDigit)) all.add(cb.disjunction());
                words.forEach(w -> all.add(fits(w, false, root, query, cb)));
                // First the socks called that, then those that are it (by shelf, height or colour), then those that only
                // mention it in their description.
                if (!words.isEmpty() && sort == CatalogSort.NEWEST && query.getResultType() == Product.class) {
                    Predicate exact = cb.and(words.stream().map(w -> fits(w, true, root, query, cb)).toArray(Predicate[]::new));
                    Predicate called = cb.and(words.stream().map(w -> cb.or(Stream.concat(Stream.of(w.typed()), w.texts().stream().limit(1))
                            .map(text -> cb.like(words(root.get("name"), cb), "% " + escapeLike(text) + "%", '\\')).toArray(Predicate[]::new))).toArray(Predicate[]::new));
                    query.orderBy(cb.asc(cb.selectCase().when(called, 0).when(exact, 1).otherwise(2)), cb.desc(root.get("createdAt")), cb.asc(root.get("slug")));
                }
            }
            if (f.hasVariantConditions()) {
                Subquery<Integer> sub = query.subquery(Integer.class);
                Root<Variant> v = sub.from(Variant.class);
                List<Predicate> vp = new ArrayList<>();
                vp.add(cb.equal(v.get("product"), root));
                vp.add(cb.isTrue(v.get("active")));
                if (f.inStock()) vp.add(cb.greaterThan(v.<Integer>get("stockQty"), v.<Integer>get("reservedQty")));
                if (f.size() != null) vp.add(cb.equal(cb.lower(v.get("size")), f.size().toLowerCase(Locale.ROOT)));
                if (f.color() != null) vp.add(cb.equal(cb.lower(v.get("color")), f.color().toLowerCase(Locale.ROOT)));
                if (f.minPrice() != null) vp.add(cb.greaterThanOrEqualTo(v.<BigDecimal>get("price"), f.minPrice()));
                if (f.maxPrice() != null) vp.add(cb.lessThanOrEqualTo(v.<BigDecimal>get("price"), f.maxPrice()));
                sub.select(cb.literal(1)).where(vp.toArray(new Predicate[0]));
                all.add(cb.exists(sub));
            }
            return cb.and(all.toArray(new Predicate[0]));
        };
    }

    /** Whether a sock fits one word of the search: by its shelf, section or height, its texts, or the colour of a variant. */
    private static Predicate fits(SearchWords.Word w, boolean named, Root<Product> root, CriteriaQuery<?> query, CriteriaBuilder cb) {
        List<Predicate> any = new ArrayList<>();
        if (w.category() != null) any.add(cb.equal(root.get("category"), w.category()));
        for (String slug : Arrays.asList(w.section(), w.cut())) {
            if (slug == null) continue;
            Subquery<Integer> term = query.subquery(Integer.class);
            Root<CatalogTerm> t = term.from(CatalogTerm.class);
            any.add(cb.exists(term.select(cb.literal(1)).where(cb.equal(t.get("slug"), slug),
                    cb.or(cb.equal(root.get("section").get("id"), t.get("id")), cb.equal(root.get("cut").get("id"), t.get("id"))))));
        }
        for (String text : w.texts()) {
            String begins = "% " + escapeLike(text) + "%";
            any.add(cb.like(words(root.get("name"), cb), begins, '\\'));
            any.add(cb.like(words(root.get("collection"), cb), begins, '\\'));
            if (!named) any.add(cb.like(words(root.get("description"), cb), begins, '\\'));
            // A word the dictionary does not know may also be the middle of a name.
            if (!w.known()) any.add(cb.like(cb.lower(root.get("name")), "%" + escapeLike(text) + "%", '\\'));
            Subquery<Integer> colour = query.subquery(Integer.class);
            Root<Variant> v = colour.from(Variant.class);
            any.add(cb.exists(colour.select(cb.literal(1)).where(cb.equal(v.get("product"), root), cb.isTrue(v.get("active")),
                    cb.like(words(v.get("color"), cb), begins, '\\'))));
        }
        return cb.or(any.toArray(Predicate[]::new));
    }

    /** A text in small letters with a space before every word, so "% red%" finds "Red" and "pom-pom red" but not "ribbed". */
    private static Expression<String> words(Expression<String> text, CriteriaBuilder cb) {
        return cb.concat(" ", cb.function("replace", String.class, cb.lower(text), cb.literal("-"), cb.literal(" ")));
    }

    /** Stops user-typed % and _ from acting as wildcards. */
    private static String escapeLike(String s) {
        return s.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
