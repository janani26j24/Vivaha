import '../models/quiz_question.dart';

/// Offline quiz bank. Each question is tied to a bundled custom so the quiz
/// can be filtered by region and the explanation can point back to the lesson.
const List<QuizQuestion> kQuizQuestions = <QuizQuestion>[
  QuizQuestion(
    id: "q_saptapadi_steps",
    customId: "saptapadi",
    prompt: "In the Hindu saptapadi ritual, what does the couple do seven times?",
    options: <String>[
      "Circle the sacred fire together",
      "Break a glass",
      "Share a cup of sake",
      "Jump over a broom",
    ],
    correctIndex: 0,
    explanation:
        "Saptapadi means seven steps; each step around the sacred fire seals one of seven vows.",
  ),
  QuizQuestion(
    id: "q_haldi_paste",
    customId: "haldi",
    prompt: "Which ingredient is at the heart of the haldi ceremony?",
    options: <String>[
      "Sandalwood oil only",
      "Turmeric paste",
      "Henna",
      "Rose petals only",
    ],
    correctIndex: 1,
    explanation:
        "Turmeric is believed to cleanse and bless the couple before the wedding.",
  ),
  QuizQuestion(
    id: "q_mehndi_hidden",
    customId: "mehndi",
    prompt: "What is sometimes hidden in the bride's mehndi pattern as a playful game?",
    options: <String>[
      "A gold coin",
      "A wedding ring",
      "The groom's name",
      "A red envelope",
    ],
    correctIndex: 2,
    explanation:
        "The groom's name is hidden in the henna, and he traditionally has to find it after the wedding.",
  ),
  QuizQuestion(
    id: "q_sansankudo_sips",
    customId: "sansankudo",
    prompt:
        "SanSanKudo involves three sips from each of three cups. How many sips is that in total?",
    options: <String>[
      "Six",
      "Nine",
      "Twelve",
      "Three",
    ],
    correctIndex: 1,
    explanation:
        "Three cups times three sips makes nine, an auspicious number in the ritual.",
  ),
  QuizQuestion(
    id: "q_paebaek_catch",
    customId: "paebaek",
    prompt: "In the Korean paebaek ceremony, what does the bride try to catch in her skirt?",
    options: <String>[
      "Dates and chestnuts",
      "Rice and coins",
      "Flowers and ribbons",
      "Candles",
    ],
    correctIndex: 0,
    explanation:
        "The number of dates and chestnuts she catches is said to predict how many children the couple will have.",
  ),
  QuizQuestion(
    id: "q_sofreh_mirror",
    customId: "sofreh_aghd",
    prompt: "On the Persian sofreh aghd, what reflects the couple's new life together?",
    options: <String>[
      "A bowl of honey",
      "A pomegranate",
      "A mirror",
      "A candle",
    ],
    correctIndex: 2,
    explanation:
        "The mirror on the spread symbolizes the couple's bright new life together.",
  ),
  QuizQuestion(
    id: "q_chuppah_sides",
    customId: "chuppah",
    prompt: "Why does the chuppah have four open sides?",
    options: <String>[
      "To welcome guests from every direction",
      "To let the wind through",
      "To show the couple has no home yet",
      "To make room for dancing",
    ],
    correctIndex: 0,
    explanation:
        "The open sides recall the tent of Abraham and Sarah, which welcomed travellers from all directions.",
  ),
  QuizQuestion(
    id: "q_glass_recall",
    customId: "breaking_the_glass",
    prompt: "What does breaking the glass at a Jewish wedding remember?",
    options: <String>[
      "The end of the celebration",
      "The fragility of glass only",
      "The number of children to come",
      "The destruction of the Temple in Jerusalem",
    ],
    correctIndex: 3,
    explanation:
        "The glass recalls the Temple's destruction, reminding the couple to remember sorrow even in joy.",
  ),
  QuizQuestion(
    id: "q_tea_ceremony",
    customId: "chinese_tea_ceremony",
    prompt: "What do the couple do during a Chinese wedding tea ceremony?",
    options: <String>[
      "Pour tea over each other for luck",
      "Offer tea to their parents and elders",
      "Drink nine cups of tea together",
      "Hide tea for the groom to find",
    ],
    correctIndex: 1,
    explanation:
        "Serving tea to parents and elders expresses gratitude and asks for their blessings.",
  ),
  QuizQuestion(
    id: "q_door_games",
    customId: "door_games",
    prompt: "Who usually sets the challenges in Chinese door games?",
    options: <String>[
      "The bride's bridesmaids",
      "The groom's groomsmen",
      "The officiant",
      "The groom's parents",
    ],
    correctIndex: 0,
    explanation:
        "The bride's friends guard the door and set playful tasks for the groom and his groomsmen.",
  ),
  QuizQuestion(
    id: "q_double_happiness_colour",
    customId: "double_happiness",
    prompt: "Which colour dominates Chinese wedding decorations and attire?",
    options: <String>[
      "White",
      "Blue",
      "Red",
      "Green",
    ],
    correctIndex: 2,
    explanation:
        "Red stands for luck, joy and prosperity, while white is associated with mourning.",
  ),
  QuizQuestion(
    id: "q_nikah_mahr",
    customId: "nikah",
    prompt: "In a nikah contract, what is the mahr?",
    options: <String>[
      "A gift or sum promised to the bride as her own property",
      "A fee for the officiant",
      "The wedding feast",
      "A gift from the bride's family to the groom",
    ],
    correctIndex: 0,
    explanation:
        "The mahr is given by the groom to the bride and becomes her own property.",
  ),
  QuizQuestion(
    id: "q_kina_when",
    customId: "kina_gecesi",
    prompt: "When is the Turkish kina gecesi (henna night) held?",
    options: <String>[
      "A week after the wedding",
      "On the couple's first anniversary",
      "The night before the wedding",
      "At the engagement only",
    ],
    correctIndex: 2,
    explanation:
        "The henna night is held before the wedding as a farewell to the bride's girlhood.",
  ),
  QuizQuestion(
    id: "q_handfasting_phrase",
    customId: "handfasting",
    prompt: "Which everyday phrase comes from handfasting?",
    options: <String>[
      "Biting the bullet",
      "Tying the knot",
      "Breaking the ice",
      "Spilling the beans",
    ],
    correctIndex: 1,
    explanation:
        "Tying the knot comes from the old custom of tying the couple's hands together.",
  ),
  QuizQuestion(
    id: "q_quaich_cup",
    customId: "quaich",
    prompt: "What is a quaich?",
    options: <String>[
      "A round wedding loaf",
      "A type of broom",
      "A two-handled sharing cup",
      "A crown worn by the priest",
    ],
    correctIndex: 2,
    explanation:
        "The quaich is a shallow two-handled cup shared at Scottish weddings.",
  ),
  QuizQuestion(
    id: "q_stefana_crowns",
    customId: "stefana",
    prompt: "In a Greek Orthodox wedding, what do the stefana represent?",
    options: <String>[
      "Crowns making the couple king and queen of their new home",
      "A reminder of sorrow",
      "The bridesmaids' gifts",
      "The couple's first meal",
    ],
    correctIndex: 0,
    explanation:
        "The linked crowns crown the couple as king and queen of their new household.",
  ),
  QuizQuestion(
    id: "q_karavai_shape",
    customId: "karavai",
    prompt: "What shape is the karavai wedding loaf?",
    options: <String>[
      "Square",
      "Heart-shaped",
      "Braided",
      "Round",
    ],
    correctIndex: 3,
    explanation:
        "Its round shape stands for a full and unending life.",
  ),
  QuizQuestion(
    id: "q_knocking_meaning",
    customId: "knocking_ceremony",
    prompt: "What happens at an Akan knocking ceremony?",
    options: <String>[
      "The couple jump over a broom",
      "The groom's family visits to ask for the bride's hand",
      "The bride's family visits the groom's home",
      "The couple knock on seven doors for luck",
    ],
    correctIndex: 1,
    explanation:
        "A spokesman for the groom's family knocks and formally asks the bride's family for her hand.",
  ),
  QuizQuestion(
    id: "q_igba_nkwu_cup",
    customId: "igba_nkwu",
    prompt: "In Igba Nkwu, what does the bride carry as she searches for her groom?",
    options: <String>[
      "A decorated broom",
      "A bowl of honey",
      "A cup of palm wine",
      "A box of coins",
    ],
    correctIndex: 2,
    explanation:
        "The bride offers palm wine to the groom once she finds him among the guests.",
  ),
  QuizQuestion(
    id: "q_jumping_broom_roots",
    customId: "jumping_the_broom",
    prompt: "Where does jumping the broom have roots?",
    options: <String>[
      "West Africa",
      "Scotland",
      "Japan",
      "Persia",
    ],
    correctIndex: 0,
    explanation:
        "The tradition has West African roots and was kept alive by enslaved African couples in the Americas.",
  ),
  QuizQuestion(
    id: "q_el_lazo_shape",
    customId: "el_lazo",
    prompt: "In el lazo, how is the lasso placed around the couple?",
    options: <String>[
      "In a single straight line",
      "In three separate loops",
      "Only around the groom's wrist",
      "In a figure eight",
    ],
    correctIndex: 3,
    explanation:
        "The lasso is draped in a figure eight, a symbol of infinity and union.",
  ),
  QuizQuestion(
    id: "q_las_arras_count",
    customId: "las_arras",
    prompt: "How many coins are usually given in las arras?",
    options: <String>[
      "Seven",
      "Thirteen",
      "Three",
      "Twenty-one",
    ],
    correctIndex: 1,
    explanation:
        "Thirteen coins are given, often explained as Christ and the twelve apostles.",
  ),
  QuizQuestion(
    id: "q_maile_open",
    customId: "maile_lei",
    prompt: "Why is the maile lei meaningful at a Hawaiian wedding?",
    options: <String>[
      "It is made of gold thread",
      "It is only worn by the groom's mother",
      "It is open-ended and the plant is sacred",
      "It is thrown into the sea at the end",
    ],
    correctIndex: 2,
    explanation:
        "The sacred maile is open-ended rather than tied in a loop, symbolizing open and ongoing love.",
  ),
  QuizQuestion(
    id: "q_veil_cord_sponsors",
    customId: "veil_and_cord",
    prompt: "Who usually place the veil and cord in a Filipino wedding?",
    options: <String>[
      "The bride's bridesmaids",
      "The priest alone",
      "The groom's parents only",
      "The couple's sponsors",
    ],
    correctIndex: 3,
    explanation:
        "Sponsors (ninong and ninang) usually perform the veil and cord ritual.",
  ),
  QuizQuestion(
    id: "q_anand_karaj_laavan",
    customId: "anand_karaj",
    prompt:
        "During the Sikh Anand Karaj, how many Laavan hymns are sung while the couple circles the Guru Granth Sahib?",
    options: <String>[
      "Four",
      "Two",
      "Seven",
      "Nine",
    ],
    correctIndex: 0,
    explanation:
        "Four Laavan are sung, and the couple walks around the Guru Granth Sahib during each one.",
  ),
  QuizQuestion(
    id: "q_baraat_meaning",
    customId: "baraat",
    prompt: "What is a baraat?",
    options: <String>[
      "The bride's departure from her childhood home",
      "The groom's celebratory procession to the wedding venue",
      "A seven-day wedding feast",
      "A henna pattern on the bride's hands",
    ],
    correctIndex: 1,
    explanation:
        "The baraat is the groom's lively procession to the wedding venue, welcomed by the bride's family.",
  ),
];
