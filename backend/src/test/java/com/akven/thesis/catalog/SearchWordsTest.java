package com.akven.thesis.catalog;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/** What the search understands: three languages, several words, slips of the finger. */
class SearchWordsTest {

    private static SearchWords.Word one(String q) {
        List<SearchWords.Word> words = SearchWords.parse(q);
        assertThat(words).as(q).hasSize(1);
        return words.get(0);
    }

    @Test
    void russianAndKyrgyzWordsMeanTheSameAsEnglishOnes() {
        for (String q : List.of("hearts", "сердечки", "жүрөк", "носки с сердечками")) assertThat(one(q).texts()).contains("heart");
        for (String q : List.of("men", "мужские", "носки для папы", "эркектер үчүн байпак")) assertThat(one(q).category()).isEqualTo(Category.MEN);
        for (String q : List.of("gift", "подарок", "белек")) assertThat(one(q).category()).isEqualTo(Category.BUNDLES);
        for (String q : List.of("no-show", "no show", "следки")) assertThat(one(q).cut()).isEqualTo("no-show");
        assertThat(one("тёплые").section()).isEqualTo("thermal");
    }

    @Test
    void severalWordsAreKeptApartAndFillerWordsAreDropped() {
        assertThat(SearchWords.parse("red socks for kids")).extracting(SearchWords.Word::typed).containsExactly("red", "kids");
        assertThat(SearchWords.parse("носки")).isEmpty();
        assertThat(SearchWords.parse("%_ !!")).isEmpty();
        assertThat(SearchWords.parse("one two three four five six seven eight")).hasSize(6);
    }

    @Test
    void theWrongKeyboardIsUnderstood() {
        assertThat(SearchWords.parse("yjcrb")).isEmpty();
        assertThat(one("rhfcyst").texts()).contains("red");
    }

    @Test
    void aSlipIsCorrectedOnlyWhenTheShopHasACloseWord() {
        List<String> shop = List.of("Argyle Crew", "Houndstooth Dress Sock");
        assertThat(SearchWords.corrected("argile", shop)).isEqualTo("argyle");
        assertThat(SearchWords.corrected("red hounstooth", shop)).isEqualTo("red houndstooth");
        assertThat(SearchWords.corrected("argyle", shop)).isEqualTo("argyle");
        assertThat(SearchWords.corrected("bicycle", shop)).isEqualTo("bicycle");
    }
}
