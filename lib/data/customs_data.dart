import '../models/custom.dart';

/// All wedding customs bundled with the app, so it works fully offline.
///
/// Content is written as a respectful introduction to living traditions.
/// Families and communities adapt these customs in their own ways.
const List<WeddingCustom> kCustoms = <WeddingCustom>[
  // ---------------------------------------------------------------------------
  // South Asia
  // ---------------------------------------------------------------------------
  WeddingCustom(
    id: "haldi",
    title: "Haldi Ceremony",
    region: "South Asia",
    culture: "Hindu (India & Nepal)",
    category: "Pre-wedding",
    summary:
        "A joyful pre-wedding ritual in which family and friends apply turmeric paste to the bride and groom to bless them.",
    meaning:
        "Turmeric is prized in Ayurvedic tradition for its cleansing and skin-brightening qualities and is seen as a symbol of purity, prosperity and good health. The ceremony blesses the couple before the wedding and marks the start of the festivities.",
    howItIsPracticed: <String>[
      "Family and friends prepare a paste of turmeric, sandalwood or rosewater and apply it to the bride at her home, usually during a morning ceremony with songs.",
      "A separate haldi is held for the groom, and the bride's family often sends turmeric and gifts to his home to show the bond between the families.",
      "Guests dab a little paste on the couple's hands, arms or face, and the rest of the day is filled with music, dancing and sweets.",
    ],
    etiquette: <String>[
      "Wear clothes you do not mind staining with turmeric; yellow and light colours are popular, but any old outfit works.",
      "Apply the paste gently and let the couple's close relatives go first.",
      "Join the songs and dancing if invited, and keep the mood light and celebratory.",
    ],
    relatedIds: <String>["mehndi", "baraat"],
  ),
  WeddingCustom(
    id: "mehndi",
    title: "Mehndi (Henna Night)",
    region: "South Asia",
    culture: "South Asian (India, Pakistan, Bangladesh & Nepal)",
    category: "Pre-wedding",
    summary:
        "An evening of henna art, music and dancing before the wedding, when the bride's hands and feet are decorated with intricate henna designs.",
    meaning:
        "Henna is associated with joy, fertility and protection. Many families believe the darker the henna stains, the deeper the groom's love and the greater the bride's good fortune. The night brings the couple's families and friends together.",
    howItIsPracticed: <String>[
      "A henna artist draws detailed patterns on the bride's hands, forearms and feet, and often on the groom and guests too.",
      "The bride's side usually hosts with music, dancing and food; in some families the groom's side sends a decorated henna tray with gifts.",
      "As a playful modern game, the groom's name is sometimes hidden in the bride's henna pattern, and he has to find it after the wedding.",
    ],
    etiquette: <String>[
      "Keep the henna paste dry and let it stay on as long as the artist advises for the richest colour.",
      "If you are invited to have henna applied, offer to cover the artist's cost or tip, and thank the host.",
      "Compliment the designs and join the dancing rather than asking to see the hidden name right away.",
    ],
    relatedIds: <String>["haldi", "kina_gecesi"],
  ),
  WeddingCustom(
    id: "saptapadi",
    title: "Saptapadi (Seven Steps)",
    region: "South Asia",
    culture: "Hindu (India & Nepal)",
    category: "Ceremony ritual",
    summary:
        "The central ritual of a Hindu wedding, in which the couple walks seven steps together around the sacred fire, making a vow with each step.",
    meaning:
        "Each of the seven steps stands for a promise: nourishment, strength, prosperity, happiness, family, the changing seasons and lifelong friendship. The final step is traditionally said to make the marriage binding, so the ritual publicly seals the couple's partnership.",
    howItIsPracticed: <String>[
      "The priest chants mantras while the couple circles the sacred fire (agni) or moves toward it, taking seven steps in time.",
      "A corner of the bride's sari is often tied to the groom's shawl (gathbandhan) to show that their lives are joined.",
      "Families shower the couple with flowers or rice and offer blessings as the vows are completed.",
    ],
    etiquette: <String>[
      "Remove your shoes if the venue asks, and follow the priest's cues for standing, sitting and offering items.",
      "Do not walk between the couple and the fire or cross in front of them during the ritual.",
      "Accept prasad or gifts with your right hand (or both hands) and keep your phone silent during the vows.",
    ],
    relatedIds: <String>["anand_karaj", "stefana"],
  ),
  WeddingCustom(
    id: "anand_karaj",
    title: "Anand Karaj & the Four Laavan",
    region: "South Asia",
    culture: "Sikh (Punjab, India & worldwide)",
    category: "Ceremony ritual",
    summary:
        "The Sikh wedding ceremony, performed in the presence of the Guru Granth Sahib and centred on four hymns called the Laavan.",
    meaning:
        "The four Laavan describe the stages of married life and the soul's union with the Divine. As the couple circles the Guru Granth Sahib during each hymn, they commit to love, respect and shared responsibility, and the congregation witnesses their vows.",
    howItIsPracticed: <String>[
      "The ceremony takes place in a gurdwara or a hall where the Guru Granth Sahib is respectfully installed under a canopy (chandoa).",
      "The groom's stole (palla) is placed in the bride's hand, and the couple walks clockwise around the Guru Granth Sahib while each Laav is sung.",
      "The ceremony closes with the Anand Sahib hymn, Ardas (a prayer) and Karah Parshad, a sweet offering shared by everyone.",
    ],
    etiquette: <String>[
      "Cover your head and remove your shoes before entering the gurdwara or the hall.",
      "Sit on the floor with your feet not pointing toward the Guru Granth Sahib, and keep the space quiet during prayers.",
      "Accept Karah Parshad in cupped hands and do not bring alcohol or tobacco onto the premises.",
    ],
    relatedIds: <String>["saptapadi", "baraat"],
  ),
  WeddingCustom(
    id: "baraat",
    title: "Baraat (Groom's Procession)",
    region: "South Asia",
    culture: "North Indian, Punjabi & Pakistani",
    category: "Feast & celebration",
    summary:
        "A lively procession in which the groom travels to the wedding venue with family and friends, often dancing to dhol drums and music.",
    meaning:
        "The baraat announces the groom's arrival and celebrates the union of two families. The groom often arrives on horseback, in a decorated car or on a motorcycle, and the bride's family welcomes the party at the entrance (the milni) with garlands, sweets and embraces.",
    howItIsPracticed: <String>[
      "The groom dresses in traditional attire such as a sherwani, turban or sehra, and his friends and relatives gather to dance behind him.",
      "Dhol players and music set the pace as the procession moves from the groom's home or a meeting point to the venue.",
      "At the venue, the bride's family greets the groom and his relatives, exchanges garlands and offers refreshments before the ceremony.",
    ],
    etiquette: <String>[
      "Join the dancing and clapping in a respectful way, and follow the family's lead.",
      "Keep the path clear for the groom, elders and dancers, and avoid blocking the procession for photos.",
      "Greet the bride's family warmly when the milni happens; it is a moment of welcome for both sides.",
    ],
    relatedIds: <String>["haldi", "anand_karaj", "nikah"],
  ),

  // ---------------------------------------------------------------------------
  // East Asia
  // ---------------------------------------------------------------------------
  WeddingCustom(
    id: "chinese_tea_ceremony",
    title: "Chinese Tea Ceremony",
    region: "East Asia",
    culture: "Chinese (Han & diaspora)",
    category: "Ceremony ritual",
    summary:
        "The bride and groom kneel or bow and serve tea to their parents and elders to express gratitude and ask for their blessings.",
    meaning:
        "Tea stands for purity, harmony and respect. Serving it honours the elders who raised the couple and formally welcomes the new spouse into the family, while elders reply with blessings, red envelopes or jewellery.",
    howItIsPracticed: <String>[
      "The ceremony may be held at the bride's home, the groom's home or the wedding venue, with both families present.",
      "The couple kneel or bow and offer tea to each parent and elder in turn, starting with the bride's side in many families.",
      "Elders sip the tea, give blessings and present gifts or red envelopes (hongbao), and the couple may then serve the other side's family.",
    ],
    etiquette: <String>[
      "Dress smartly or in traditional clothing if the family requests it, and follow the order set by the families.",
      "Receive tea, gifts and red envelopes with both hands, and offer a few warm words of thanks or blessing.",
      "If you are an elder receiving tea, sip it before speaking your blessing.",
    ],
    relatedIds: <String>["double_happiness", "door_games", "paebaek"],
  ),
  WeddingCustom(
    id: "door_games",
    title: "Door Games (Gatecrashing)",
    region: "East Asia",
    culture: "Chinese (Han & diaspora)",
    category: "Feast & celebration",
    summary:
        "Playful challenges set by the bride's bridesmaids that the groom and his groomsmen must complete before they may see the bride.",
    meaning:
        "The games test the groom's devotion, patience and sense of humour, and give the bride's friends a chance to celebrate her. They are meant to be light-hearted and to fill the morning with laughter for both families.",
    howItIsPracticed: <String>[
      "When the groom's party arrives, bridesmaids block the door and set tasks such as riddles, push-ups, singing or taste tests.",
      "The groom and his groomsmen (the brothers) work through the tasks together; small red envelopes or treats are often offered for each clue.",
      "After the final challenge, the door opens, the groom greets the bride and the couple serve tea to the parents.",
    ],
    etiquette: <String>[
      "Keep jokes kind and safe, and agree on time limits so the day stays on schedule.",
      "Guests can cheer and laugh along, but never force anyone to do something they are uncomfortable with.",
      "If you are on the groom's team, help out cheerfully and let the bride's friends lead.",
    ],
    relatedIds: <String>["chinese_tea_ceremony", "double_happiness"],
  ),
  WeddingCustom(
    id: "double_happiness",
    title: "Double Happiness Symbol",
    region: "East Asia",
    culture: "Chinese (Han & diaspora)",
    category: "Attire & symbols",
    summary:
        "A red symbol that joins two happiness characters into one, used on wedding decorations, invitations and attire to wish the couple joy.",
    meaning:
        "Red represents luck, joy and prosperity in Chinese culture, and the double happiness symbol (shuang xi) represents two people's happiness joined into one. It is one of the most recognisable signs of a Chinese wedding.",
    howItIsPracticed: <String>[
      "The symbol appears on invitations, banners, lanterns, bedspreads, candles and sometimes on the bride's shoes or dress.",
      "Couples may wear a red qipao or an embroidered jacket and skirt (qun kwa) for the tea ceremony or reception, and some change into a second outfit later.",
      "Red envelopes (hongbao) containing money are exchanged as gifts, and sweets and tea are shared with guests.",
    ],
    etiquette: <String>[
      "Avoid black and white clothing at Chinese weddings, since they are associated with mourning; red, gold and other bright colours are welcome.",
      "Money gifts are often given in even amounts; avoid amounts containing four, which sounds like the word for death.",
      "Accept red envelopes and tea with both hands and thank the giver.",
    ],
    relatedIds: <String>["chinese_tea_ceremony", "door_games"],
  ),
  WeddingCustom(
    id: "sansankudo",
    title: "SanSanKudo (Three-Three-Nine Sips)",
    region: "East Asia",
    culture: "Japanese (Shinto)",
    category: "Ceremony ritual",
    summary:
        "A Shinto wedding ritual in which the couple, and sometimes their families, take three sips from three cups of sake for a total of nine sips.",
    meaning:
        "Sharing sake binds the two families together. Three is an auspicious number in Japanese tradition, and the ritual represents the couple becoming one. It is the heart of a traditional Japanese wedding ceremony (shinzen shiki).",
    howItIsPracticed: <String>[
      "Three nested cups (sakazuki) are used, starting with the smallest, and the couple sip from each in a set order.",
      "Parents or close relatives may join the final rounds so that both families share the sake.",
      "The ceremony continues with purification, Shinto prayers and an offering of a sacred branch (tamagushi).",
    ],
    etiquette: <String>[
      "Dress formally, in a kimono or a dark suit, and follow the priest's cues for bowing.",
      "If sake is offered and you do not drink alcohol, it is fine to touch the cup to your lips and set it down, or decline politely.",
      "Keep quiet and still during the prayers, and stand or sit when the family does.",
    ],
    relatedIds: <String>["chinese_tea_ceremony", "sofreh_aghd"],
  ),
  WeddingCustom(
    id: "paebaek",
    title: "Paebaek",
    region: "East Asia",
    culture: "Korean",
    category: "Ceremony ritual",
    summary:
        "A traditional Korean ceremony after the wedding in which the couple wear hanbok, bow to the groom's family and share symbolic food and drink.",
    meaning:
        "The couple express respect and gratitude to their elders. Catching jujubes (dates) and chestnuts tossed by the groom's father is said to predict how many children the couple will have, and the ritual strengthens the bond between the two families.",
    howItIsPracticed: <String>[
      "The couple change into hanbok, often the bride's red and blue robe with a hairpiece and the groom's traditional robe and hat.",
      "They kneel and bow to the groom's parents and relatives, who offer blessings, advice and drinks.",
      "Elders toss dates and chestnuts for the bride to catch in her skirt, the groom may give the bride a piggyback ride around the table as a playful test, and photos are taken.",
    ],
    etiquette: <String>[
      "Dress modestly with shoulders and knees covered, and remove your shoes where the family asks.",
      "If you are invited to give a blessing, keep it short and warm.",
      "Join the photos when invited and respect the elders' roles in the ceremony.",
    ],
    relatedIds: <String>["sansankudo", "chinese_tea_ceremony"],
  ),

  // ---------------------------------------------------------------------------
  // Middle East & Central Asia
  // ---------------------------------------------------------------------------
  WeddingCustom(
    id: "nikah",
    title: "Nikah",
    region: "Middle East & Central Asia",
    culture: "Islamic (global, including South Asia & the Middle East)",
    category: "Ceremony ritual",
    summary:
        "The Islamic marriage contract, in which the bride and groom give their consent before witnesses, usually followed by a celebratory feast called the walima.",
    meaning:
        "Nikah is a solemn covenant between two families as well as two people. The bride's free consent is essential, and the groom offers a mahr, a gift or sum of money that becomes the bride's own property. The walima publicly announces and celebrates the marriage.",
    howItIsPracticed: <String>[
      "An officiant (qazi or imam) leads the ceremony, often in a mosque or the bride's home, in the presence of two witnesses.",
      "The bride's guardian or the bride herself conveys acceptance (ijab) and the groom accepts (qubul), often repeated for clarity.",
      "The mahr is agreed and written into the nikah nama contract, prayers are offered, and the walima feast is hosted by the groom's family.",
    ],
    etiquette: <String>[
      "Dress modestly; many families ask guests to cover their heads, and seating is often arranged separately for men and women.",
      "Stay quiet during prayers and the reading of the contract, and wait until the nikah is complete before offering congratulations.",
      "Bring a gift for the couple's new home if you are close to the family, and accept food and drink when it is served.",
    ],
    relatedIds: <String>["mehndi", "baraat"],
  ),
  WeddingCustom(
    id: "sofreh_aghd",
    title: "Sofreh Aghd (Wedding Spread)",
    region: "Middle East & Central Asia",
    culture: "Persian (Iranian)",
    category: "Ceremony ritual",
    summary:
        "An elaborate ceremonial spread laid before the couple during a Persian wedding, filled with symbolic foods, a mirror, candles, flowers and spices.",
    meaning:
        "The sofreh aghd connects the couple to nature, abundance and blessing. The mirror reflects their new life together, candles stand for light and warmth, and foods such as honey, walnuts and pomegranates wish them sweetness and fertility.",
    howItIsPracticed: <String>[
      "The table is arranged with a mirror, two candelabras, honey, bread, cheese, walnuts, pomegranates, herbs, spices and flowers.",
      "The couple sit before the mirror while the officiant leads prayers and the marriage is blessed.",
      "The groom's family presents gifts to the bride, and the couple dip their fingers in honey and share it for a sweet life together.",
    ],
    etiquette: <String>[
      "Dress elegantly and remove your shoes if the ceremony is in a home, following the family's lead.",
      "Do not touch the ceremonial items on the sofreh without permission; they are carefully arranged for the ritual.",
      "Join the celebration with warm blessings, and enjoy the food and music when they are offered.",
    ],
    relatedIds: <String>["kalleh_qand", "nikah"],
  ),
  WeddingCustom(
    id: "kalleh_qand",
    title: "Kalleh Qand (Sugar Cone Rubbing)",
    region: "Middle East & Central Asia",
    culture: "Persian (Iranian)",
    category: "Gifts & blessings",
    summary:
        "A Persian wedding ritual in which two decorated sugar cones are rubbed together over the couple's heads to shower them with sweetness.",
    meaning:
        "The falling sugar represents sweetness poured over the couple's life together. The women who perform the ritual are often happily married relatives or friends who pass on their blessings and good wishes.",
    howItIsPracticed: <String>[
      "Two sugar cones are wrapped in decorative cloth or tulle and held upside down above the couple's heads.",
      "Married women in the family rub the cones together so that sugar falls gently over the bride and groom as they sit together.",
      "The ritual often takes place during the ceremony or just afterward, and the cones are sometimes kept as keepsakes.",
    ],
    etiquette: <String>[
      "If you are invited to take part, follow the family's lead about who performs the ritual.",
      "Keep the mood festive and respectful, and dress for photos since the moment is often captured.",
      "Avoid touching the couple's hair or head covering while the sugar is falling.",
    ],
    relatedIds: <String>["sofreh_aghd"],
  ),
  WeddingCustom(
    id: "kina_gecesi",
    title: "Kina Gecesi (Henna Night)",
    region: "Middle East & Central Asia",
    culture: "Turkish",
    category: "Pre-wedding",
    summary:
        "The bride's henna night, an evening of music, dancing and songs as henna is applied to the bride's hands before the wedding.",
    meaning:
        "Kina gecesi is a farewell to the bride's girlhood and a blessing for her new life. Traditional folk songs speak of love and longing, and the bride's tears are seen as a sign that she will be deeply loved in her new home.",
    howItIsPracticed: <String>[
      "The bride wears a red veil (duvak) and a traditional robe, and the henna is brought in by the groom's female relatives with candles and music.",
      "The bride's hands are decorated with henna, sometimes with the groom's initials, while older women sing folk songs.",
      "Guests dance, share food and give small gifts; coins or sweets may be scattered over the bride's head for good fortune.",
    ],
    etiquette: <String>[
      "Wear something festive and comfortable, and be ready to join the dancing.",
      "Wait to be invited before having henna applied, especially if you are not part of the close family.",
      "Keep the songs and tears warm and celebratory; crying with the bride is part of the tradition, not a sign of sadness.",
    ],
    relatedIds: <String>["mehndi", "haldi"],
  ),
  WeddingCustom(
    id: "chuppah",
    title: "Chuppah (Wedding Canopy)",
    region: "Middle East & Central Asia",
    culture: "Jewish (Israel & diaspora)",
    category: "Ceremony ritual",
    summary:
        "A canopy with four open sides under which a Jewish couple stands during their wedding ceremony.",
    meaning:
        "The chuppah symbolizes the home the couple will build together, and its open sides recall the tent of Abraham and Sarah, which welcomed guests from every direction. Standing beneath it marks the start of the marriage before God and the community.",
    howItIsPracticed: <String>[
      "The canopy may be held up by four poles, supported by friends and relatives, or formed from a tallit (prayer shawl).",
      "The couple enter together, sometimes escorted by both sets of parents, and the ceremony includes blessings, the ring, the ketubah and the seven blessings.",
      "Many couples hold the chuppah outdoors or decorate it with flowers, and guests gather around it for the ceremony.",
    ],
    etiquette: <String>[
      "Dress modestly and respectfully, and wear a kippah if the family provides one for guests.",
      "Stand or sit as the ushers direct, and keep the space around the canopy clear during the ceremony.",
      "Celebrate warmly when the ceremony ends, when guests often sing and dance toward the couple.",
    ],
    relatedIds: <String>["bedeken", "breaking_the_glass"],
  ),
  WeddingCustom(
    id: "breaking_the_glass",
    title: "Breaking the Glass",
    region: "Middle East & Central Asia",
    culture: "Jewish (Israel & diaspora)",
    category: "Ceremony ritual",
    summary:
        "At the climax of a Jewish wedding the groom breaks a glass with his foot, often wrapped in cloth, and guests shout Mazel Tov.",
    meaning:
        "The breaking glass recalls the destruction of the Temple in Jerusalem, reminding the couple to remember sorrow even in joy and to care for a broken world as they build their home. Some also see it as a reminder that love is precious and must be handled with care.",
    howItIsPracticed: <String>[
      "The glass is placed on the floor in front of the groom, often wrapped in a cloth or bag for safety.",
      "The officiant or the guests call out, and the groom steps on the glass to break it.",
      "Guests shout Mazel Tov, the couple may kiss or embrace, and the celebration continues.",
    ],
    etiquette: <String>[
      "Cheer Mazel Tov with the crowd and join the singing and dancing that follows, if invited.",
      "Do not touch or pick up the broken glass; it is gathered by the family or venue.",
      "In many families the bride or both partners also break a glass, so follow the couple's choice.",
    ],
    relatedIds: <String>["chuppah", "bedeken"],
  ),
  WeddingCustom(
    id: "bedeken",
    title: "Bedeken (The Veiling)",
    region: "Middle East & Central Asia",
    culture: "Jewish (Israel & diaspora)",
    category: "Ceremony ritual",
    summary:
        "Before the ceremony, the groom lowers the bride's veil over her face in a joyful ritual recalling the biblical veiling of Rebecca.",
    meaning:
        "The bedeken (Yiddish for covering) is rooted in the story of Jacob and Rachel and carries the idea that the couple marry for who they are, not for outward appearance. It is a warm moment of blessing and song before the chuppah.",
    howItIsPracticed: <String>[
      "The groom, accompanied by family and friends singing and dancing, goes to the bride to place the veil over her face.",
      "The bride's parents may bless her before the veil is lowered, and the couple then proceed to the chuppah together.",
      "The ritual is often brief and joyful, with music and dancing leading the way.",
    ],
    etiquette: <String>[
      "Join in the singing and dancing and give the family room around the bride.",
      "Keep the mood warm and celebratory, and avoid blocking the family's view for photos.",
      "Honour the couple's choice if they adapt or shorten the ritual.",
    ],
    relatedIds: <String>["chuppah", "breaking_the_glass"],
  ),

  // ---------------------------------------------------------------------------
  // Europe
  // ---------------------------------------------------------------------------
  WeddingCustom(
    id: "handfasting",
    title: "Handfasting",
    region: "Europe",
    culture: "Celtic revival, Scottish & modern pagan",
    category: "Ceremony ritual",
    summary:
        "A ritual in which the couple's hands or wrists are tied together with cord or ribbon as they exchange their vows.",
    meaning:
        "Handfasting is the origin of the phrase tying the knot. Historically it was a betrothal or trial marriage in parts of the British Isles, and today it is a popular way for couples to make their promises visible before their community.",
    howItIsPracticed: <String>[
      "The couple join or cross their hands while the officiant or a friend speaks about the vows and blessings.",
      "Cords or ribbons in colours the couple choose are wrapped around their hands, often with each guest adding a strand or a wish.",
      "The cord is removed after the vows and kept as a keepsake.",
    ],
    etiquette: <String>[
      "If invited to tie a cord, follow the officiant's instructions and keep the wrapping gentle.",
      "Dress for the setting of the wedding, which is often outdoors or rustic.",
      "Hold a quiet wish or blessing for the couple as the cord is tied.",
    ],
    relatedIds: <String>["quaich", "something_four"],
  ),
  WeddingCustom(
    id: "quaich",
    title: "Quaich (Sharing Cup)",
    region: "Europe",
    culture: "Scottish",
    category: "Feast & celebration",
    summary:
        "A shallow two-handled cup passed between the couple, and often their guests, at a Scottish wedding to symbolize the blending of two families.",
    meaning:
        "The quaich, or loving cup, has been used in Scotland for centuries to offer welcome, peace and hospitality. Sharing from it at a wedding shows trust and the joining of two lives.",
    howItIsPracticed: <String>[
      "The couple each hold one handle and drink from the cup together, often whisky, though non-alcoholic drinks are common today.",
      "Guests may be invited to share a sip or raise the cup in a toast to the couple.",
      "The quaich is a popular wedding gift and is sometimes engraved with the couple's names and date.",
    ],
    etiquette: <String>[
      "Accept the cup with both hands, and take a small sip or simply raise it in a toast if you do not drink alcohol.",
      "Say a few kind words of blessing when you hold the cup.",
      "Never rush the moment or refuse with a fuss; a smile and a wish are enough.",
    ],
    relatedIds: <String>["handfasting", "karavai"],
  ),
  WeddingCustom(
    id: "stefana",
    title: "Stefana (Crowning Ceremony)",
    region: "Europe",
    culture: "Greek Orthodox",
    category: "Ceremony ritual",
    summary:
        "In a Greek Orthodox wedding, the priest crowns the bride and groom with two linked crowns and leads them around the altar three times.",
    meaning:
        "The stefana crowns make the couple king and queen of their new home. The circle around the altar is an early Christian sign of rejoicing and shared journey, and the common cup they drink from echoes their promise to share life together.",
    howItIsPracticed: <String>[
      "The koumbaro or koumbarra, the couple's sponsor, holds and exchanges the crowns above the couple's heads.",
      "The priest blesses the couple, and they share sips from a common cup of wine.",
      "The couple process three times around the altar while the choir sings, and guests may throw rice or petals as they leave.",
    ],
    etiquette: <String>[
      "Follow the priest's cues for standing during the service, and dress modestly with shoulders covered in church.",
      "The koumbaro role is a serious honour; take it seriously and follow the family's guidance.",
      "Join the music and dancing at the reception that follows.",
    ],
    relatedIds: <String>["saptapadi", "chuppah"],
  ),
  WeddingCustom(
    id: "something_four",
    title: "Something Old, New, Borrowed, Blue",
    region: "Europe",
    culture: "Western (British & American)",
    category: "Attire & symbols",
    summary:
        "A popular English-language wedding rhyme listing four things a bride carries or wears for good luck: something old, new, borrowed and blue.",
    meaning:
        "The old stands for continuity with the bride's family, the new for optimism about the future, the borrowed for luck from a happily married person, and blue for love, fidelity and purity. An optional last line adds a silver sixpence in her shoe for prosperity.",
    howItIsPracticed: <String>[
      "Couples often pin a grandmother's ring, a piece of family lace or a small charm inside the dress.",
      "A new item might be the dress or shoes, a borrowed item a friend's veil or handkerchief, and the blue a ribbon, sapphire or embroidered heart.",
      "The rhyme is flexible, and many couples adapt it for any partner or combine it with other traditions.",
    ],
    etiquette: <String>[
      "Ask permission before borrowing an heirloom, and keep it safe during the day.",
      "As a guest, you can help by lending something meaningful or simply sharing in the fun of the rhyme.",
      "Do not feel bound by tradition; couples are free to choose what fits their story.",
    ],
    relatedIds: <String>["handfasting", "maile_lei"],
  ),
  WeddingCustom(
    id: "karavai",
    title: "Karavai (Wedding Loaf)",
    region: "Europe",
    culture: "Slavic (Russian, Ukrainian & Belarusian)",
    category: "Feast & celebration",
    summary:
        "A round, decorated loaf of bread presented to the couple by the groom's family, traditionally the mother, at the end of the wedding ceremony.",
    meaning:
        "The round shape stands for a full and unending life, and the decorated bread wishes the couple abundance, fertility and warmth for their new home. A playful belief says whoever takes the larger piece will be head of the household.",
    howItIsPracticed: <String>[
      "Parents greet the couple with the karavai on an embroidered cloth (rushnyk), sometimes with bread and salt.",
      "The couple take a bite or share a piece, often in three bites, and the rest of the loaf is shared with guests.",
      "Bread and salt are also offered as a sign of welcome and blessing.",
    ],
    etiquette: <String>[
      "Accept the loaf or a piece with both hands and say thank you.",
      "Do not refuse a taste; dipping the bread in salt is a traditional sign of welcome.",
      "If you are a guest, wait for the family to offer the loaf before taking a piece.",
    ],
    relatedIds: <String>["quaich", "stefana"],
  ),

  // ---------------------------------------------------------------------------
  // Africa
  // ---------------------------------------------------------------------------
  WeddingCustom(
    id: "knocking_ceremony",
    title: "Knocking Ceremony (Kokooko)",
    region: "Africa",
    culture: "Akan (Ghana)",
    category: "Pre-wedding",
    summary:
        "A traditional Akan engagement ritual in which the groom's family visits the bride's home to formally ask for her hand in marriage.",
    meaning:
        "The knocking is done by a spokesman (okyeame) who asks the bride's family whether they have a daughter the groom may marry. It shows respect for the bride's family and their role in giving her away, and it celebrates the joining of two extended families.",
    howItIsPracticed: <String>[
      "The groom's party arrives at the bride's home, often in the morning or evening, and the spokesman knocks to ask for entry.",
      "Gifts of drinks, cloth and money are presented, and the bride's family asks who is seeking their daughter and why.",
      "The bride is brought out, prayers and blessings are shared, and the families celebrate together.",
    ],
    etiquette: <String>[
      "Follow the lead of the elders and spokespersons, and let them do the talking.",
      "Contribute to the gifts if you are part of the groom's party, and dress neatly in traditional or formal clothes.",
      "Do not rush the greetings and rituals; they are the heart of the ceremony.",
    ],
    relatedIds: <String>["kente", "igba_nkwu"],
  ),
  WeddingCustom(
    id: "kente",
    title: "Kente Cloth",
    region: "Africa",
    culture: "Akan & Ewe (Ghana & Togo)",
    category: "Attire & symbols",
    summary:
        "A brightly coloured, handwoven cloth from Ghana and Togo, often worn for weddings, engagements and important ceremonies.",
    meaning:
        "Each colour and woven pattern has a name and meaning: gold for wealth, red for strong feeling and sacrifice, green for growth and harvest, blue for peace and harmony, and black for maturity and spiritual strength. Kente is a marker of heritage and pride for many African and diaspora couples.",
    howItIsPracticed: <String>[
      "Couples and guests wear kente as a wrap around the body or tailored into dresses, suits and waistcoats.",
      "In some Ghanaian weddings, the groom drapes a piece of kente over the bride's shoulders as part of the ceremony.",
      "Kente is also used for decor, ring pillows and gifts.",
    ],
    etiquette: <String>[
      "Wear kente respectfully and ask the tailor or family for help wrapping or styling it correctly.",
      "If kente is gifted to you, thank the giver and take good care of it.",
      "Avoid using kente as a costume or party prop; if you do not own kente, elegant attire in the wedding colours is welcome.",
    ],
    relatedIds: <String>["knocking_ceremony"],
  ),
  WeddingCustom(
    id: "igba_nkwu",
    title: "Igba Nkwu (Wine Carrying)",
    region: "Africa",
    culture: "Igbo (Nigeria)",
    category: "Ceremony ritual",
    summary:
        "The central moment of a traditional Igbo wedding, when the bride carries a cup of palm wine and offers it to her groom after searching for him among the guests.",
    meaning:
        "The ritual shows that the bride chooses her groom freely and publicly. The wine symbolizes blessing, life and the couple's new union, and the playful search for the groom brings laughter and joy to the ceremony.",
    howItIsPracticed: <String>[
      "The bride, often wearing traditional attire and coral beads, receives a cup of palm wine.",
      "With her bridesmaids she walks toward the groom's family and searches for him, while the groom's friends may playfully point her toward the wrong person.",
      "Once she finds her groom, she offers him the wine; he drinks, they share a moment of celebration, and blessings follow.",
    ],
    etiquette: <String>[
      "Dress in traditional attire or the colours chosen by the families.",
      "Cheer and celebrate when the wine is shared, and respect the elders and master of ceremonies.",
      "Do not rush the bride or crowd her during the search; the fun is in the journey.",
    ],
    relatedIds: <String>["knocking_ceremony", "kente"],
  ),

  // ---------------------------------------------------------------------------
  // Americas
  // ---------------------------------------------------------------------------
  WeddingCustom(
    id: "jumping_the_broom",
    title: "Jumping the Broom",
    region: "Americas",
    culture: "African-American (roots in West Africa)",
    category: "Ceremony ritual",
    summary:
        "A wedding tradition in which the couple jump together over a decorated broom, usually at the end of the ceremony, to mark the start of their new life.",
    meaning:
        "Broom-jumping has roots in West Africa, where a broom was used to sweep away the past and welcome a fresh start. In the Americas, enslaved African couples who could not legally marry used it as a symbol of love and commitment. Today it honours ancestors and celebrates a new beginning.",
    howItIsPracticed: <String>[
      "A broom decorated with ribbons, flowers or fabric in the couple's colours is placed on the floor.",
      "The couple hold hands and jump over it together, often to cheers and music.",
      "Guests may be invited to jump over the broom after the couple, and the broom is kept as a keepsake.",
    ],
    etiquette: <String>[
      "Honour the history of the tradition and treat it with warmth, not as a novelty or photo prop.",
      "If invited to jump, do so gently and only if you can do it safely.",
      "Cheer for the couple and join the celebration that follows.",
    ],
    relatedIds: <String>["kente", "igba_nkwu"],
  ),
  WeddingCustom(
    id: "el_lazo",
    title: "El Lazo (The Lasso)",
    region: "Americas",
    culture: "Mexican & Hispanic",
    category: "Ceremony ritual",
    summary:
        "A traditional Mexican and Hispanic wedding ritual in which a large loop of rosary beads or cord is placed around the couple in a figure eight.",
    meaning:
        "The lasso binds the couple together before God and the community, symbolizing union and shared responsibility. The figure eight also stands for infinity, and the ritual is often performed by a lasso sponsor (padrino or madrina) during the ceremony.",
    howItIsPracticed: <String>[
      "After the vows, the couple kneel or stand close together, and the lasso is placed over the groom's shoulders and around the bride's neck in a figure eight.",
      "A padrino or madrina places it while prayers are said, and the couple remain bound during a blessing or hymn.",
      "The lasso is removed at the end and kept as a family keepsake.",
    ],
    etiquette: <String>[
      "Stay quiet and respectful during the prayer and do not touch the lasso while it is in place.",
      "If you are asked to be a sponsor, accept gladly and follow the coordinator's instructions.",
      "Keep phones and cameras away from the couple during the ritual unless the family allows photos.",
    ],
    relatedIds: <String>["las_arras"],
  ),
  WeddingCustom(
    id: "las_arras",
    title: "Las Arras (Thirteen Coins)",
    region: "Americas",
    culture: "Mexican & Hispanic",
    category: "Gifts & blessings",
    summary:
        "A wedding ritual in which the groom presents the bride with thirteen coins, often in a decorated box or tray, as a promise to care for her and their future home.",
    meaning:
        "The thirteen coins are often explained as Christ and the twelve apostles, or as the twelve months of the year plus one for God. They symbolize the groom's pledge to provide for and share everything with his bride, and they are often blessed and kept as a keepsake.",
    howItIsPracticed: <String>[
      "The groom gives the box of arras to the bride during the ceremony, or the priest blesses them first.",
      "The bride may pour the coins into the groom's hands and back again, or hold them during the blessing.",
      "The coins are counted and blessed, then kept in the family as a keepsake.",
    ],
    etiquette: <String>[
      "Respect the solemn mood during the blessing and avoid talking or moving around.",
      "If you are asked to be an arras sponsor, accept and follow the family's wishes.",
      "Gifts for the couple are usually given at the reception, not during the ceremony.",
    ],
    relatedIds: <String>["el_lazo"],
  ),
  WeddingCustom(
    id: "unity_sand",
    title: "Unity Sand Ceremony",
    region: "Americas",
    culture: "Modern & interfaith (North America)",
    category: "Modern & interfaith",
    summary:
        "A modern ceremony in which the couple, and sometimes their children or parents, pour differently coloured sand into one vessel to blend their lives together.",
    meaning:
        "The blended sand shows that each person keeps their identity while forming something new together. It is a popular choice for interfaith, blended-family and outdoor weddings because it is quiet, visual and easy to include children in.",
    howItIsPracticed: <String>[
      "Two or more small vases of coloured sand are given to the couple or family members.",
      "The officiant explains the symbolism, and each person pours their colour into a central vase, sometimes in layers.",
      "The finished vase becomes a keepsake for the couple's home.",
    ],
    etiquette: <String>[
      "If you are asked to pour sand, wait for the officiant's invitation and follow their instructions.",
      "Do not move or shake the vase after the ceremony, and keep the moment quiet and phone-free.",
      "A gift of a shelf or stand for the vase is a thoughtful extra, but not required.",
    ],
    relatedIds: <String>["something_four", "handfasting"],
  ),

  // ---------------------------------------------------------------------------
  // Pacific
  // ---------------------------------------------------------------------------
  WeddingCustom(
    id: "maile_lei",
    title: "Maile Lei",
    region: "Pacific",
    culture: "Hawaiian",
    category: "Attire & symbols",
    summary:
        "A fragrant lei made from the leaves and vines of the maile plant, often exchanged at Hawaiian weddings as a symbol of love and respect.",
    meaning:
        "The maile is a sacred plant in Hawaiian tradition, linked with Laka, the goddess of hula, and used to signify peace, blessing and aloha. Because the lei is open-ended rather than tied in a closed loop, it is said to represent the couple's open and ongoing love.",
    howItIsPracticed: <String>[
      "The groom often wears an open-ended maile lei, sometimes worn over one shoulder, while the bride may wear a haku lei made of flowers.",
      "Couples may exchange leis during the ceremony or present leis to their parents and guests.",
      "The lei is often kept after the wedding and dried as a keepsake.",
    ],
    etiquette: <String>[
      "When receiving a lei, bow your head slightly and let the giver place it over your shoulders.",
      "It is fine to wear the lei all day; thank the giver warmly.",
      "For an outdoor or beach wedding, dress for the setting and follow the family's customs.",
    ],
    relatedIds: <String>["something_four", "veil_and_cord"],
  ),
  WeddingCustom(
    id: "veil_and_cord",
    title: "Veil and Cord (Belo at Kordon)",
    region: "Pacific",
    culture: "Filipino",
    category: "Ceremony ritual",
    summary:
        "A Filipino wedding ritual in which a veil is draped over the couple's shoulders and a cord is looped around them in a figure eight.",
    meaning:
        "The veil (belo) symbolizes the couple's unity and their care for each other, and the cord (kordon) stands for the bond of marriage and their shared faith. The ritual is usually performed by sponsors (ninong and ninang) who are close to the couple.",
    howItIsPracticed: <String>[
      "After the vows, often during the nuptial Mass, sponsors place the veil over the groom's shoulders and the bride's head.",
      "The cord is placed around the couple in a figure eight, and the couple remain draped during prayers.",
      "The veil and cord are removed at the end and kept as keepsakes.",
    ],
    etiquette: <String>[
      "Dress modestly for the church and stay seated and quiet during the ritual.",
      "If you are a sponsor, follow the coordinator's instructions about holding the veil or cord.",
      "Give gifts at the reception, and congratulate the couple after the ceremony.",
    ],
    relatedIds: <String>["el_lazo", "las_arras"],
  ),
  WeddingCustom(
    id: "ngatu",
    title: "Ngatu (Tongan Bark Cloth)",
    region: "Pacific",
    culture: "Tongan",
    category: "Gifts & blessings",
    summary:
        "Large sheets of decorated bark cloth (ngatu), traditionally made by women from the paper mulberry tree, given as precious gifts at Tongan weddings and other life events.",
    meaning:
        "Ngatu is a treasure passed down through generations and stands for family identity, respect and reciprocity. The patterns often draw on nature and Tongan tradition, and giving a large ngatu honours the couple and their families.",
    howItIsPracticed: <String>[
      "Women in the family and community beat and decorate the bark cloth with natural dyes.",
      "At weddings, ngatu are presented along with woven mats, food and other gifts from the families.",
      "The couple may wear ngatu or tapa around the waist, and the cloth is displayed and kept in the family.",
    ],
    etiquette: <String>[
      "Treat ngatu with respect; never place it on the floor or step over it.",
      "When gifts are presented, stay seated and quiet, and follow the family's lead on gift-giving.",
      "Dress modestly with shoulders and knees covered for church ceremonies.",
    ],
    relatedIds: <String>["maile_lei", "kente"],
  ),
];

/// Lookup table for the bundled customs, keyed by id.
final Map<String, WeddingCustom> kCustomsById = <String, WeddingCustom>{
  for (final WeddingCustom custom in kCustoms) custom.id: custom,
};

/// Returns the custom with [id], or null when it is unknown.
WeddingCustom? customById(String id) => kCustomsById[id];
