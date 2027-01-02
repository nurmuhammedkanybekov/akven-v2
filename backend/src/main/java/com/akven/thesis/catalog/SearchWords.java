package com.akven.thesis.catalog;

import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * What a customer typed in the search, understood word by word. The socks are named in English, but the customers of
 * the stall write Russian and Kyrgyz, so every word is first looked up in a small dictionary of the things people ask
 * for ("сердечки" and "жүрөк" are hearts, "мужские" is the men's shelf, "короткие" is the ankle height). A word the
 * dictionary does not know is searched for as it is. All words must fit one sock: "red kids" is a red sock for a child.
 */
final class SearchWords {

    /** One word of the search: a sock fits it through its shelf, section, height, or any of the texts. */
    record Word(String typed, Category category, String section, String cut, List<String> texts, boolean known) {}

    private record Entry(List<String> stems, Category category, String section, String cut, List<String> texts) {}

    /** More words than anyone types; the rest are ignored, so a long text cannot become a heavy query. */
    private static final int MAX_WORDS = 6;
    private static final Pattern SPLIT = Pattern.compile("[^\\p{L}\\p{N}]+");

    /**
     * stems | what they mean. A stem fits every word that begins with it; "=" in front asks for exactly that word.
     * Meaning: @MEN is a shelf, #sport a section, ^ankle a height, anything else a word of the sock's name, story or colour.
     */
    private static final String DICTIONARY = """
            =man =men =mens =him =male муж =него =ему =папе папа =папы эркек =ата =атама =атага | @MEN
            =woman =women =womens =her =female =lady =ladies жен =нее =ней =маме мама =мамы аял =кыз =апа =апама =апага | @WOMEN
            =kid =kids child =boy =boys =girl =girls =baby дет ребен =сыну =дочке =дочери малыш школьн =бала балдар балага наристе | @KIDS
            gift present box подар короб набор белек куту | @BUNDLES gift
            classic office suit классич офис костюм =классика | #classic office
            casual everyday повседнев күнүмдүк | #casual everyday
            sport gym training спорт трениров зал | #sport sport
            thermal warm winter тепл терм зим жылуу кышкы =кыш | #thermal warm thermal winter
            =home house домашн =дома =дом тапоч үй | #home home house
            heritage kyrgyz national кыргыз киргиз национал улут | #heritage kyrgyz heritage
            noshow invisible hidden невидим следк подслед көрүнбө | ^no-show
            ankle short коротк кыска | ^ankle ankle
            crew средн орто | ^crew crew
            midlong midcalf | ^mid-long
            knee long tall гольф высок длинн узун бийик =тизе тизеге | ^knee-high knee
            red красн кызыл | red burgundy brick
            black черн =кара | black
            white бел[^е] бело =бел =ак | white ivory cream
            blue син голуб =көк | blue navy sky denim
            green зелен жашыл | green forest sage mint olive
            yellow желт =сары | yellow mustard lemon
            pink розов кызгылт | pink rose blush
            brown коричн күрөң | brown camel
            gr[ae]y =сер =серые =серый =серая =серых =боз | grey charcoal slate
            beige беж | beige cream oat
            purple violet lilac фиолет сирен | lilac plum
            bordo burgundy бордо | burgundy
            heart серд жүрөк | heart
            argyle ромб | argyle
            dot горо[хш] точк чекит | dot polka
            stripe полос тилке | stripe pinstripe
            check plaid клет шахмат чакмак | check gingham checkerboard houndstooth
            cat кот кош мышык | cat kitten
            dog paw собак лап =ит | paw
            bear медвед миш аюу | bear
            bunny rabbit зай крол коен | bunny
            dino динозавр | dino
            animal звер живот жаныбар | bear cat bunny dino paw
            flower цвет ромаш гүл | flower daisy daisies
            star звезд жылдыз | star
            moon лун =ай | moon
            snow снеж снег =кар | snow
            cherry cherries вишн черешн алча | cherry cherries
            lemon лимон | lemon
            leopard леопард илбирс | leopard
            rainbow радуг желе | rainbow
            football soccer футбол | football
            running run бег бегов чурко | run
            tennis теннис | tennis
            yoga йог | yoga
            ski лыж лыжа | ski
            hiking trail поход гор =тоо | hiker trail mountain trek
            wool woolen шерст =жүн жүндөн жүндүү | wool merino cashmere
            cotton хлоп пахта | cotton
            cashmere кашемир | cashmere
            bamboo бамбук | bamboo
            merino меринос | merino
            lace круж | lace
            grip нескольз тормоз тайгал | grip
            toe пальц пальчик бармак | toe toes
            ornament узор орнамент оюм оймо | oimo ornament shyrdak
            shyrdak шырдак | shyrdak
            tunduk түндүк тундук | tunduk
            compression компресс | compression
            newyear новогод новый жаңы =рождество | year snowflake
            =нооруз nooruz nowruz навруз | nooruz
            school школ мектеп | school
            korean корей seoul сеул | korean seoul
            plain однотон =простые жөнөкөй | plain classic
            """;

    /** Words that say nothing about which sock: "носки для мамы" is a search for mother's shelf. */
    private static final Set<String> FILLER = Set.of("sock", "socks", "носки", "носок", "носков", "носочки", "носочек", "байпак", "байпактар", "байпагы",
            "pair", "pairs", "пара", "пары", "пар", "жуп", "for", "the", "a", "an", "and", "with", "of", "in", "my", "для", "на", "с", "со", "в", "и", "из", "под",
            "мне", "үчүн", "менен", "жана");

    private static final List<Entry> ENTRIES = DICTIONARY.lines().filter(l -> !l.isBlank()).map(SearchWords::entry).toList();

    /** Russian typed with the English keyboard still on: "yjcrb" is "носки". */
    private static final String LATIN_KEYS = "qwertyuiop[]asdfghjkl;'zxcvbnm,.";
    private static final String CYRILLIC_KEYS = "йцукенгшщзхъфывапролджэячсмитьбю";

    private SearchWords() {
    }

    private static Entry entry(String line) {
        String[] sides = line.split("\\|");
        Category category = null;
        String section = null, cut = null;
        List<String> texts = new ArrayList<>();
        for (String m : sides[1].trim().split("\\s+")) {
            switch (m.charAt(0)) {
                case '@' -> category = Category.valueOf(m.substring(1));
                case '#' -> section = m.substring(1);
                case '^' -> cut = m.substring(1);
                default -> texts.add(m);
            }
        }
        return new Entry(List.of(sides[0].trim().split("\\s+")), category, section, cut, List.copyOf(texts));
    }

    static List<Word> parse(String q) {
        // Heights are written in several ways: "no-show", "no show" and "noshow" are one word.
        String text = clean(q).replaceAll("\\bno[- ]?shows?\\b", "noshow").replaceAll("\\bmid[- ]?(long|calf)\\b", "mid$1")
                .replaceAll("\\bknee[- ]?high(s?)\\b", "knee");
        List<Word> words = new ArrayList<>();
        for (String w : new LinkedHashSet<>(List.of(SPLIT.split(text)))) {
            if (w.isEmpty() || FILLER.contains(w) || words.size() >= MAX_WORDS) continue;
            Word word = understand(w);
            if (!word.known()) {
                String cyrillic = otherKeyboard(w);
                if (cyrillic != null) {
                    if (FILLER.contains(cyrillic)) continue;
                    Word meant = understand(cyrillic);
                    if (meant.known()) word = meant;
                }
            }
            words.add(word);
        }
        return words;
    }

    private static Word understand(String w) {
        Category category = null;
        String section = null, cut = null;
        Set<String> texts = new LinkedHashSet<>();
        boolean known = false;
        for (Entry e : ENTRIES) {
            if (e.stems().stream().noneMatch(s -> fits(s, w))) continue;
            known = true;
            if (e.category() != null) category = e.category();
            if (e.section() != null) section = e.section();
            if (e.cut() != null) cut = e.cut();
            texts.addAll(e.texts());
        }
        if (!known) texts.add(w);
        return new Word(w, category, section, cut, List.copyOf(texts), known);
    }

    private static boolean fits(String stem, String word) {
        if (stem.startsWith("=")) return word.equals(stem.substring(1));
        if (stem.indexOf('[') >= 0) return Pattern.compile("^" + stem).matcher(word).find();
        return word.startsWith(stem);
    }

    private static String clean(String s) {
        return s.toLowerCase(Locale.ROOT).replace('ё', 'е').strip();
    }

    private static String otherKeyboard(String w) {
        StringBuilder out = new StringBuilder();
        for (char c : w.toCharArray()) {
            int i = LATIN_KEYS.indexOf(c);
            if (i < 0) return null;
            out.append(CYRILLIC_KEYS.charAt(i));
        }
        return out.toString();
    }

    /**
     * The search with its slips put right ("argile" becomes "argyle"): a word nobody knows, neither the dictionary nor
     * the socks' own texts, is replaced by the closest word of the shop, when there is one close enough.
     */
    static String corrected(String q, Collection<String> shopTexts) {
        List<String> unknown = parse(q).stream().filter(w -> !w.known() && w.typed().length() >= 4).map(Word::typed).toList();
        if (unknown.isEmpty()) return q;
        Set<String> shop = new LinkedHashSet<>();
        for (String t : shopTexts) if (t != null) for (String w : SPLIT.split(clean(t))) if (w.length() >= 4) shop.add(w);
        ENTRIES.forEach(e -> e.stems().stream().filter(s -> s.length() >= 4 && s.charAt(0) != '=' && s.indexOf('[') < 0).forEach(shop::add));
        String out = clean(q);
        for (String w : unknown) {
            if (shop.stream().anyMatch(s -> s.contains(w))) continue;
            int allowed = w.length() >= 7 ? 2 : 1, best = allowed + 1;
            String nearest = null;
            for (String s : shop) {
                int d = distance(w, s, best);
                if (d < best) { best = d; nearest = s; }
            }
            if (nearest != null) out = out.replace(w, nearest);
        }
        return out;
    }

    /** How many slips apart two words are: a letter wrong, missing, extra, or two neighbours swapped. */
    private static int distance(String a, String b, int limit) {
        if (Math.abs(a.length() - b.length()) >= limit) return limit;
        int[][] d = new int[a.length() + 1][b.length() + 1];
        for (int i = 0; i <= a.length(); i++) d[i][0] = i;
        for (int j = 0; j <= b.length(); j++) d[0][j] = j;
        for (int i = 1; i <= a.length(); i++) {
            for (int j = 1; j <= b.length(); j++) {
                int same = a.charAt(i - 1) == b.charAt(j - 1) ? 0 : 1;
                d[i][j] = Math.min(Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1), d[i - 1][j - 1] + same);
                if (i > 1 && j > 1 && a.charAt(i - 1) == b.charAt(j - 2) && a.charAt(i - 2) == b.charAt(j - 1)) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
            }
        }
        return d[a.length()][b.length()];
    }
}
