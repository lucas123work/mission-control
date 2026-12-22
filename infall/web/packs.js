/* packs.js: everything the app can suggest. Habits, side quests, workouts, phrases, prep, study, challenges, quotes and sources.
   Content only: no screen code and nothing about any one person. */
(function (root) {
  "use strict";

  /* ---------- habits. at: the part of the day they fit, in minutes. tiny: the version for a hard day ---------- */
  const H = (id, label, short, icon, area, at, tiny, d) => ({ id, label, short, icon, area, at, tiny, d });
  const HABITS = [
    H("wake", "Up without snoozing", "Up", "sun", "body", [330, 660], "Sit up and put both feet on the floor", "Phone across the room, feet on the floor."),
    H("move", "Move for 15 minutes", "Move", "bolt", "body", [360, 1260], "Ten squats, right where you are", "A room circuit, a swim or a long walk."),
    H("learn", "Learn for 20 minutes", "Learn", "book", "mind", [480, 1260], "One flashcard or one phrase", "Study, or five local phrases."),
    H("career", "One career step", "Career", "bag", "career", [600, 1200], "Write one line of one answer", "One small prep task or application step."),
    H("explore", "Explore something new", "Explore", "compass", "mind", [600, 1320], "Walk down one street you haven't", "Somewhere new, or someone new."),
    H("reflect", "One photo, one line", "Reflect", "camera", "mind", [1140, 1590], "One word about today", "Your day in one photo and one sentence."),
    H("read", "Read 20 minutes", "Read", "book", "mind", [420, 1410], "Read one page", "Paper beats a feed."),
    H("noscroll", "No scrolling in bed", "No scroll", "eye", "mind", [1260, 1590], "Put the phone out of reach", "Charge it away from the bed."),
    H("sleep", "Lights out on time", "Sleep", "moon", "body", [1290, 1590], "Set the alarm and lie down", "Same time most nights."),
    H("outreach", "Send your messages", "Outreach", "send", "money", [540, 1140], "Send one message", "Your daily outreach."),
    H("deep", "One deep work block", "Deep", "clock", "money", [480, 1140], "Open the file and write one line", "Ninety minutes, one thing, phone away."),
    H("stretch", "Stretch", "Stretch", "stretch", "body", [360, 1500], "Touch your toes for 20 seconds", "Eight minutes is plenty."),
    H("calm", "Five calm minutes", "Calm", "wind", "mind", [360, 1560], "Three slow breaths out", "Guided breathing in Progress."),
    H("people", "Talk to someone you love", "People", "heart", "mind", [600, 1320], "Send one voice note", "A call, a message or a proper chat."),
    H("eat", "Cook or eat well once", "Eat", "leaf", "body", [420, 1290], "Add one piece of fruit", "One proper meal."),
    H("tidy", "Reset your space", "Tidy", "spark", "mind", [480, 1410], "Clear one surface", "Ten minutes, then stop.")
  ];
  const DAYS = { travel: ["move", "learn", "career", "explore", "reflect"], work: ["wake", "move", "read", "noscroll", "sleep"], build: ["wake", "move", "learn", "career", "sleep"], off: ["move", "read", "people", "reflect", "sleep"] };

  /* ---------- side quests: one small thing to do where you are. k: kind, home: works without travelling ---------- */
  const Q = (t, d, k, home) => ({ t, d, k, home: !!home });
  const SIDE = [
    Q("Turn the other way", "Leave the door and walk ten minutes in a direction you've never taken.", "explore", 1),
    Q("Eat what you can't name", "Point at something on the menu you don't recognise. Order it.", "food"),
    Q("Learn their name", "Ask the name of someone who serves you today, and use it.", "people", 1),
    Q("Find the highest spot", "Get to the highest place you can reach on foot. Stay five minutes.", "explore", 1),
    Q("One stop too far", "Take a bus, boat or train one stop past where you need, then walk back.", "explore", 1),
    Q("Ask where they eat", "Ask a local where they'd take a friend for lunch. Go there.", "people"),
    Q("New fruit", "Buy a fruit you've never tried from a market or a cart.", "food"),
    Q("Say thank you properly", "Learn thank you in the local language and use it three times.", "people"),
    Q("Fifteen minutes, no phone", "Sit somewhere busy and just watch. Write down one thing you noticed.", "notice", 1),
    Q("What holds it up?", "Find a bridge, crane or roof. Work out where the load goes. Good interview material.", "build", 1),
    Q("Name that plane", "Spot an aircraft and work out what it is from its engines, wings and tail.", "build", 1),
    Q("Golden hour", "Be outside for the last thirty minutes of light. One photo.", "photo", 1),
    Q("Only here", "Photograph one thing that could only exist in this place.", "photo"),
    Q("Ask a traveller", "Ask another traveller for the best thing they've done nearby.", "people"),
    Q("Sound of the street", "Close your eyes for two minutes. Count how many different sounds you hear.", "notice", 1),
    Q("A temple, church or mosque", "Step inside one quietly, dressed right, and find out one thing about it.", "explore"),
    Q("The local paper", "Find out one thing that's in the news here this week.", "learn", 1),
    Q("Coffee without earphones", "Sit at a counter, not a corner table. See who talks to you.", "people", 1),
    Q("Pay it forward", "Buy a drink or snack for someone who's working outside.", "kind", 1),
    Q("Ten things", "Learn the local words for ten things in your room.", "learn"),
    Q("Find the water", "Walk to the nearest river, sea, canal or lake. Put a hand in if it's clean.", "explore", 1),
    Q("Three machines", "Find three clever machines or tools on one street. How does each one work?", "build", 1),
    Q("Trade recommendations", "Give someone one song, take one back.", "people", 1),
    Q("The slow way", "Walk somewhere you'd normally take a ride to.", "explore", 1),
    Q("A meal for less", "Eat well for half of what you spent yesterday.", "food"),
    Q("Write a postcard", "Write to someone at home. Post it if you can.", "kind"),
    Q("Watch it being made", "Find someone making something by hand and watch them work.", "notice"),
    Q("First light", "Be outside before most people are up.", "explore", 1),
    Q("Reuse one", "Refill a bottle or refuse a bag, all day.", "kind", 1),
    Q("Museum hour", "One hour, one museum, one thing you'd tell a friend.", "learn", 1),
    Q("Haggle kindly", "Practise asking for a better price. Smile, and walk away once.", "people"),
    Q("Cross a bridge", "On foot. Stop halfway.", "explore", 1),
    Q("Join a game", "Find a pitch, court or board game and ask to join.", "people", 1),
    Q("Star check", "Find three constellations after dark. One of them points towards a black hole.", "notice", 1),
    Q("The oldest thing", "Find the oldest building or tree near you and find out its age.", "learn", 1),
    Q("Voice note home", "Record one minute of where you are for someone who'd love it.", "kind"),
    Q("Swim somewhere", "Sea, lake or pool. Only where locals swim.", "move"),
    Q("Stairs only", "No lifts or escalators all day.", "move", 1),
    Q("Teach something", "Teach someone one word, trick or skill you know.", "people", 1),
    Q("The back streets", "Get from A to B without using a main road.", "explore", 1),
    Q("One brave question", "Ask someone what they do and what they like about it.", "people", 1),
    Q("Rain plan", "Find a covered market, arcade or café you'd go back to.", "explore", 1)
  ];

  /* ---------- workouts. Figures are drawn from two poses each: [head, neck, hip, elbow, hand, elbow2, hand2, knee, foot, knee2, foot2] ---------- */
  const P = s => s.split(" ").map(p => p.split(",").map(Number));
  const MOVES = {
    squat: { n: "Squat", how: "Sit back as if there's a chair. Heels down.", easy: "Sit onto the bed and stand up", hard: "Three seconds on the way down", a: P("50,18 50,28 50,56 59,38 68,36 59,38 68,36 53,73 50,90 53,73 50,90"), b: P("49,40 47,49 34,70 59,53 72,50 59,53 72,50 58,68 50,90 58,68 50,90") },
    pushup: { n: "Push-up", how: "One straight line from head to heels.", easy: "Hands on the edge of the bed", hard: "Pause at the bottom", a: P("86,49 77,55 50,69 77,72 77,88 77,72 77,88 31,78 11,88 31,78 11,88"), b: P("88,73 78,77 51,82 66,74 77,88 66,74 77,88 31,85 11,88 31,85 11,88") },
    lunge: { n: "Reverse lunge", how: "Step back, both knees to right angles. Swap legs.", easy: "Hold the wall", hard: "Lift the front knee as you stand", a: P("50,18 50,28 50,56 45,41 50,53 45,41 50,53 51,73 50,90 51,73 50,90"), b: P("50,31 50,41 50,67 45,54 50,66 45,54 50,66 68,69 68,90 43,87 25,86") },
    plank: { n: "Plank", how: "Elbows under shoulders. Squeeze everything.", easy: "Knees down", hard: "Lift one foot at a time", hold: 1, a: P("86,60 77,65 50,73 77,88 89,88 77,88 89,88 30,80 10,88 30,80 10,88"), b: P("86,58 77,64 50,70 77,88 89,88 77,88 89,88 30,79 10,88 30,79 10,88") },
    climber: { n: "Mountain climber", how: "Hands under shoulders. Drive one knee in, then the other.", easy: "Step it slowly", hard: "Twice as fast", quick: 1, a: P("86,49 77,55 50,65 77,72 77,88 77,72 77,88 61,75 46,82 31,78 11,88"), b: P("86,49 77,55 50,65 77,72 77,88 77,72 77,88 31,78 11,88 61,75 46,82") },
    bridge: { n: "Glute bridge", how: "Push the hips up, squeeze, lower slowly.", easy: "Smaller lift", hard: "One leg at a time", a: P("12,83 22,86 50,86 34,88 46,88 34,88 46,88 66,67 73,88 66,67 73,88"), b: P("12,84 22,85 48,66 34,88 46,88 34,88 46,88 67,61 73,88 67,61 73,88") },
    deadbug: { n: "Dead bug", how: "Lower back flat. Opposite arm and leg, slowly.", easy: "Legs only", hard: "Straight legs, hover", a: P("12,84 22,86 50,87 24,72 24,58 24,72 24,58 52,67 67,67 52,67 67,67"), b: P("12,84 22,86 50,87 11,75 2,70 24,72 24,58 52,67 67,67 71,80 92,82") },
    wall: { n: "Wall sit", how: "Back flat on the wall, thighs level.", easy: "Sit higher", hard: "Lift one heel", hold: 1, prop: "wall", a: P("37,28 34,38 34,66 42,53 52,63 42,53 52,63 59,66 59,90 59,66 59,90"), b: P("37,30 34,39 34,67 42,54 52,64 42,54 52,64 59,67 59,90 59,67 59,90") },
    taps: { n: "Shoulder taps", how: "High plank. Tap the opposite shoulder, hips still.", easy: "Knees down", hard: "Feet together", a: P("86,49 77,55 50,67 77,72 77,88 77,72 77,88 31,78 11,88 31,78 11,88"), b: P("86,49 77,55 50,67 77,72 77,88 66,67 75,58 31,78 11,88 31,78 11,88") },
    dips: { n: "Dips off the bed", how: "Hands on the edge, elbows back, lower slowly.", easy: "Bend your knees more", hard: "Legs straight", prop: "bed", a: P("43,25 41,35 42,59 37,48 35,62 37,48 35,62 62,63 71,88 62,63 71,88"), b: P("44,42 42,52 44,77 28,52 35,62 28,52 35,62 63,69 72,88 63,69 72,88") },
    superman: { n: "Superman", how: "Lift chest and legs together. Hold for a second.", easy: "Arms by your sides", hard: "Hold for three", a: P("82,83 73,86 48,87 85,88 97,88 85,88 97,88 28,88 9,88 28,88 9,88"), b: P("81,71 72,77 48,87 85,70 97,65 85,70 97,65 28,81 9,74 28,81 9,74") },
    birddog: { n: "Bird dog", how: "On all fours. Reach the opposite arm and leg.", easy: "Leg only", hard: "Elbow to knee between reps", a: P("82,59 72,63 42,63 72,75 72,88 72,75 72,88 42,88 23,88 42,88 23,88"), b: P("82,59 72,63 42,63 72,75 72,88 86,60 99,58 42,88 23,88 24,61 5,59") },
    side: { n: "Side plank", how: "Hips up, one straight line. Swap halfway.", easy: "Bottom knee down", hard: "Lift the top leg", hold: 1, a: P("83,59 74,66 46,75 74,88 87,88 71,50 71,35 28,82 9,88 28,82 9,88"), b: P("83,57 74,64 46,72 74,88 87,88 71,48 71,33 28,80 9,88 28,80 9,88") },
    knees: { n: "High knees", how: "On the spot. Knees to hip height.", easy: "March", hard: "Sprint the last ten", quick: 1, a: P("50,17 50,27 50,55 42,39 45,28 58,41 66,34 65,55 62,73 51,73 50,90"), b: P("50,17 50,27 50,55 58,41 66,34 42,39 45,28 51,73 50,90 65,55 62,73") },
    jack: { n: "Step jack", how: "Step wide, arms up, back in. No jumping needed.", easy: "Arms to shoulder height", hard: "Jump it", quick: 1, a: P("50,18 50,28 50,55 44,41 43,54 56,41 57,54 48,73 47,90 52,73 53,90"), b: P("50,20 50,30 50,56 36,22 42,8 64,22 58,8 40,73 31,90 60,73 69,90") },
    fold: { n: "Forward fold", how: "Soft knees. Let your head hang.", easy: "Hands on your shins", hard: "Palms flat", hold: 1, a: P("80,47 71,50 48,48 70,62 69,74 70,62 69,74 49,69 50,90 49,69 50,90"), b: P("63,83 62,73 47,50 61,82 59,90 61,82 59,90 49,70 50,90 49,70 50,90") },
    cobra: { n: "Cobra", how: "Hips stay down. Open your chest, breathe out.", easy: "Forearms on the floor", hard: "Straighten your arms", hold: 1, a: P("80,68 71,74 46,87 64,82 68,88 64,82 68,88 26,88 7,88 26,88 7,88"), b: P("73,50 67,59 46,86 63,74 66,88 63,74 66,88 26,88 7,88 26,88 7,88") },
    child: { n: "Child's pose", how: "Sit back on your heels and reach long.", easy: "Pillow under your chest", hard: "Walk your hands to each side", hold: 1, a: P("70,80 60,77 31,72 76,85 90,88 76,85 90,88 46,88 24,88 46,88 24,88"), b: P("68,83 58,80 28,74 74,86 89,88 74,86 89,88 45,88 23,88 45,88 23,88") },
    hip: { n: "Hip stretch", how: "One knee down, push the hips forward. Swap halfway.", easy: "Hold a chair", hard: "Arms up and lean back", hold: 1, a: P("44,25 44,35 44,62 46,22 48,10 46,22 48,10 66,66 66,90 26,88 8,88"), b: P("45,28 47,38 50,65 50,25 48,12 50,25 48,12 69,68 66,90 28,88 8,88") }
  };
  const WORKOUTS = [
    { id: "full", name: "Full body", d: "The all-rounder", moves: ["squat", "pushup", "lunge", "plank", "climber"], rounds: 3 },
    { id: "legs", name: "Legs and core", d: "For after a day of sitting", moves: ["squat", "bridge", "lunge", "deadbug", "wall"], rounds: 3 },
    { id: "push", name: "Push and core", d: "Chest, arms and middle", moves: ["pushup", "taps", "dips", "superman", "plank"], rounds: 3 },
    { id: "quiet", name: "Hostel quiet", d: "No jumping, no noise", moves: ["wall", "deadbug", "bridge", "birddog", "side"], rounds: 3 },
    { id: "sweat", name: "Get sweaty", d: "Fast feet, high heart rate", moves: ["knees", "squat", "jack", "climber", "pushup"], rounds: 3 },
    { id: "stretch", name: "Undo the travel", d: "Eight minutes of stretching", moves: ["fold", "cobra", "child", "hip"], rounds: 2 }
  ];

  /* ---------- phrases: [English, local, how to say it] ---------- */
  const LANG = {
    th: { name: "Thai", tag: "th-TH", note: "End with khráp if you're a man, khâ if you're a woman.", l: [["Hello", "สวัสดี", "sà-wàt-dee"], ["Thank you", "ขอบคุณ", "khàwp-khun"], ["Sorry, excuse me", "ขอโทษ", "khǎw-thôht"], ["Delicious", "อร่อย", "a-ròi"], ["How much?", "เท่าไหร่", "thâo-rài"], ["No problem", "ไม่เป็นไร", "mâi pen rai"], ["Not spicy", "ไม่เผ็ด", "mâi phèt"], ["A little spicy", "เผ็ดนิดหน่อย", "phèt nít nòi"], ["Where's the toilet?", "ห้องน้ำอยู่ที่ไหน", "hâwng náam yùu thîi nǎi"], ["The bill, please", "เช็คบิล", "chék bin"], ["Water", "น้ำเปล่า", "náam plào"], ["Yes", "ใช่", "châi"], ["No", "ไม่ใช่", "mâi châi"], ["Can you lower the price?", "ลดได้ไหม", "lót dâi mǎi"], ["I don't understand", "ไม่เข้าใจ", "mâi khâo jai"], ["What's your name?", "คุณชื่ออะไร", "khun chêu a-rai"], ["How are you?", "สบายดีไหม", "sà-baai dee mǎi"], ["Straight on", "ตรงไป", "trong pai"], ["Stop here", "จอดตรงนี้", "jàwt trong níi"], ["Beautiful", "สวย", "sǔai"], ["Good luck", "โชคดี", "chôhk dee"]] },
    vi: { name: "Vietnamese", tag: "vi-VN", l: [["Hello", "Xin chào", "sin chow"], ["Thank you", "Cảm ơn", "gahm uhn"], ["Sorry, excuse me", "Xin lỗi", "sin loy"], ["Delicious", "Ngon quá", "ngon kwah"], ["How much?", "Bao nhiêu tiền?", "bow nyew tee-en"], ["No problem", "Không sao", "khohm sow"], ["Not spicy", "Không cay", "khohm kai"], ["No ice", "Không đá", "khohm dah"], ["Where's the toilet?", "Nhà vệ sinh ở đâu?", "nyah veh sing uh dow"], ["The bill, please", "Tính tiền", "ting tee-en"], ["Water", "Nước", "nuh-uhk"], ["Yes", "Vâng", "vuhng"], ["No", "Không", "khohm"], ["Iced milk coffee", "Cà phê sữa đá", "cah feh soo-ah dah"], ["I don't understand", "Tôi không hiểu", "toy khohm hyew"], ["My name is", "Tôi tên là", "toy ten lah"], ["Goodbye", "Tạm biệt", "tahm byet"], ["Straight on", "Đi thẳng", "dee tahng"]] },
    lo: { name: "Lao", tag: "lo-LA", l: [["Hello", "ສະບາຍດີ", "sa-bai-dee"], ["Thank you", "ຂອບໃຈ", "khop jai"], ["Thank you very much", "ຂອບໃຈຫຼາຍໆ", "khop jai lai lai"], ["Sorry", "ຂໍໂທດ", "kho thoht"], ["Delicious", "ແຊບ", "saep"], ["How much?", "ເທົ່າໃດ", "thao dai"], ["No problem", "ບໍ່ເປັນຫຍັງ", "baw pen nyang"], ["Not spicy", "ບໍ່ເຜັດ", "baw phet"], ["Where's the toilet?", "ຫ້ອງນ້ຳຢູ່ໃສ", "hong nam yoo sai"], ["Water", "ນ້ຳ", "nam"], ["Yes", "ແມ່ນ", "maen"], ["No", "ບໍ່", "baw"], ["Goodbye", "ລາກ່ອນ", "laa kon"]] },
    km: { name: "Khmer", tag: "km-KH", l: [["Hello", "សួស្តី", "soo-a sdey"], ["Thank you", "អរគុណ", "aw koon"], ["Sorry", "សុំទោស", "som toh"], ["Delicious", "ឆ្ងាញ់", "chngang"], ["How much?", "ថ្លៃប៉ុន្មាន", "tlai pon-maan"], ["Water", "ទឹក", "teuk"], ["Yes, if you're a man", "បាទ", "baat"], ["Yes, if you're a woman", "ចាស", "jaa"], ["No", "ទេ", "teh"], ["The bill, please", "សូមគិតលុយ", "som kit loy"], ["Goodbye", "លាហើយ", "lee-a hao-y"]] },
    id: { name: "Indonesian", tag: "id-ID", l: [["Hello", "Halo", "hah-lo"], ["Thank you", "Terima kasih", "tuh-ree-mah kah-see"], ["You're welcome", "Sama-sama", "sah-mah sah-mah"], ["Sorry", "Maaf", "mah-ahf"], ["Excuse me", "Permisi", "per-mee-see"], ["Delicious", "Enak", "eh-nahk"], ["How much is it?", "Berapa harganya?", "buh-rah-pah har-gah-nyah"], ["No problem", "Tidak apa-apa", "tee-dahk ah-pah ah-pah"], ["Not spicy", "Tidak pedas", "tee-dahk puh-dahs"], ["Where's the toilet?", "Di mana toiletnya?", "dee mah-nah toy-let-nyah"], ["The bill, please", "Minta bon", "min-tah bon"], ["Drinking water", "Air putih", "ah-eer poo-tee"], ["Yes", "Ya", "yah"], ["No", "Tidak", "tee-dahk"], ["Can it be less?", "Boleh kurang?", "bo-leh koo-rahng"], ["I don't understand", "Saya tidak mengerti", "sah-yah tee-dahk muhng-er-tee"], ["My name is", "Nama saya", "nah-mah sah-yah"], ["Good morning", "Selamat pagi", "suh-lah-maht pah-gee"], ["See you", "Sampai jumpa", "sahm-pie joom-pah"], ["Take care", "Hati-hati", "hah-tee hah-tee"]] },
    ms: { name: "Malay", tag: "ms-MY", l: [["Hello", "Helo", "heh-lo"], ["Thank you", "Terima kasih", "tuh-ree-mah kah-see"], ["You're welcome", "Sama-sama", "sah-mah sah-mah"], ["Sorry", "Maaf", "mah-ahf"], ["Delicious", "Sedap", "suh-dahp"], ["How much is it?", "Berapa harganya?", "buh-rah-pah har-gah-nyah"], ["Not spicy", "Tak nak pedas", "tahk nahk puh-dahs"], ["Where's the toilet?", "Tandas di mana?", "tahn-dahs dee mah-nah"], ["The bill, please", "Boleh kira?", "bo-leh kee-rah"], ["Plain water", "Air kosong", "ah-yer ko-song"], ["Takeaway", "Bungkus", "boong-koos"], ["Yes", "Ya", "yah"], ["No", "Tidak", "tee-dahk"], ["I don't understand", "Saya tak faham", "sah-yah tahk fah-hahm"], ["Good morning", "Selamat pagi", "suh-lah-maht pah-gee"], ["See you", "Jumpa lagi", "joom-pah lah-gee"]] },
    fil: { name: "Filipino", tag: "fil-PH", l: [["Hello, how are you?", "Kumusta?", "koo-moos-tah"], ["Thank you", "Salamat", "sah-lah-maht"], ["You're welcome", "Walang anuman", "wah-lahng ah-noo-mahn"], ["Sorry", "Pasensya na", "pah-sen-shah nah"], ["Delicious", "Masarap", "mah-sah-rahp"], ["How much?", "Magkano?", "mahg-kah-no"], ["Where's the toilet?", "Nasaan ang CR?", "nah-sah-ahn ahng see-ar"], ["The bill, please", "Pa-bill po", "pah-bill poh"], ["Water", "Tubig", "too-big"], ["Yes", "Oo", "oh-oh"], ["No", "Hindi", "hin-dee"], ["I don't understand", "Hindi ko maintindihan", "hin-dee ko mah-in-tin-dee-hahn"], ["Good morning", "Magandang umaga", "mah-gahn-dahng oo-mah-gah"], ["Stop here (jeepney)", "Para po", "pah-rah poh"], ["Take care", "Ingat", "ee-ngaht"]] },
    ja: { name: "Japanese", tag: "ja-JP", l: [["Hello", "こんにちは", "kon-nichi-wa"], ["Thank you", "ありがとうございます", "arigatō gozaimasu"], ["Excuse me, sorry", "すみません", "sumimasen"], ["Delicious", "おいしい", "oishii"], ["How much is it?", "いくらですか", "ikura desu ka"], ["It's fine", "大丈夫です", "daijōbu desu"], ["Where's the toilet?", "トイレはどこですか", "toire wa doko desu ka"], ["The bill, please", "お会計お願いします", "okaikei onegai shimasu"], ["This one, please", "これをください", "kore o kudasai"], ["Water, please", "お水をください", "omizu o kudasai"], ["Yes", "はい", "hai"], ["No", "いいえ", "iie"], ["I don't understand", "わかりません", "wakarimasen"], ["Good morning", "おはようございます", "ohayō gozaimasu"], ["Good evening", "こんばんは", "konbanwa"], ["Cheers", "乾杯", "kanpai"], ["Thanks for the meal", "ごちそうさまでした", "gochisōsama deshita"]] },
    es: { name: "Spanish", tag: "es-ES", l: [["Hello", "Hola", "oh-la"], ["Thank you", "Gracias", "gra-syas"], ["Sorry", "Perdón", "per-don"], ["It's delicious", "Está buenísimo", "es-ta bweh-nee-see-mo"], ["How much is it?", "¿Cuánto cuesta?", "kwan-to kwes-ta"], ["No problem", "No pasa nada", "no pa-sa na-da"], ["Where's the toilet?", "¿Dónde está el baño?", "don-deh es-ta el ban-yo"], ["The bill, please", "La cuenta, por favor", "la kwen-ta por fa-vor"], ["Not spicy", "Sin picante", "seen pee-kan-teh"], ["Yes", "Sí", "see"], ["No", "No", "no"], ["I don't understand", "No entiendo", "no en-tyen-do"], ["My name is", "Me llamo", "meh ya-mo"], ["What do you recommend?", "¿Qué me recomienda?", "keh meh reh-ko-myen-da"], ["Good morning", "Buenos días", "bweh-nos dee-as"], ["See you later", "Hasta luego", "as-ta lweh-go"], ["Takeaway", "Para llevar", "pa-ra yeh-var"], ["Cheers", "Salud", "sa-lood"]] },
    fr: { name: "French", tag: "fr-FR", l: [["Hello", "Bonjour", "bon-zhoor"], ["Thank you", "Merci", "mehr-see"], ["Excuse me", "Pardon", "par-don"], ["It's delicious", "C'est délicieux", "seh day-lee-syuh"], ["How much is it?", "C'est combien ?", "seh kom-byan"], ["Where's the toilet?", "Où sont les toilettes ?", "oo son lay twa-let"], ["The bill, please", "L'addition, s'il vous plaît", "la-dee-syon seel voo pleh"], ["Yes", "Oui", "wee"], ["No", "Non", "non"], ["I don't understand", "Je ne comprends pas", "zhuh nuh kom-pron pah"], ["My name is", "Je m'appelle", "zhuh ma-pel"], ["Good evening", "Bonsoir", "bon-swar"], ["Goodbye", "Au revoir", "oh ruh-vwar"], ["Takeaway", "À emporter", "ah om-por-tay"], ["Cheers", "Santé", "son-tay"]] },
    it: { name: "Italian", tag: "it-IT", l: [["Hello", "Ciao", "chow"], ["Thank you", "Grazie", "grat-see-eh"], ["Excuse me", "Scusi", "skoo-zee"], ["It's delicious", "È buonissimo", "eh bwoh-nee-see-mo"], ["How much is it?", "Quanto costa?", "kwan-to kos-ta"], ["Where's the toilet?", "Dov'è il bagno?", "doh-veh eel ban-yo"], ["The bill, please", "Il conto, per favore", "eel kon-to per fa-vo-reh"], ["Yes", "Sì", "see"], ["No", "No", "no"], ["I don't understand", "Non capisco", "non ka-pees-ko"], ["My name is", "Mi chiamo", "mee kya-mo"], ["Good morning", "Buongiorno", "bwon-jor-no"], ["Goodbye", "Arrivederci", "a-ree-veh-der-chee"], ["Takeaway", "Da portare via", "da por-ta-reh vee-a"], ["Cheers", "Cin cin", "chin chin"]] },
    de: { name: "German", tag: "de-DE", l: [["Hello", "Hallo", "ha-lo"], ["Thank you", "Danke", "dan-kuh"], ["Excuse me", "Entschuldigung", "ent-shool-dee-goong"], ["That's delicious", "Das ist lecker", "das ist leh-ker"], ["How much is it?", "Was kostet das?", "vas kos-tet das"], ["Where's the toilet?", "Wo ist die Toilette?", "vo ist dee twa-let-uh"], ["The bill, please", "Die Rechnung, bitte", "dee rekh-noong bit-uh"], ["Yes", "Ja", "ya"], ["No", "Nein", "nine"], ["I don't understand", "Ich verstehe nicht", "ikh fer-shtay-uh nikht"], ["My name is", "Ich heiße", "ikh hy-suh"], ["Good morning", "Guten Morgen", "goo-ten mor-gen"], ["Bye", "Tschüss", "chooss"], ["Takeaway", "Zum Mitnehmen", "tsoom mit-nay-men"], ["Cheers", "Prost", "prohst"]] },
    pt: { name: "Portuguese", tag: "pt-PT", note: "Obrigado if you're a man, obrigada if you're a woman.", l: [["Hello", "Olá", "oh-la"], ["Thank you", "Obrigado", "oh-bree-ga-doo"], ["Sorry", "Desculpe", "desh-kool-puh"], ["It's delicious", "Está delicioso", "shta duh-lee-see-oh-zoo"], ["How much is it?", "Quanto custa?", "kwan-too koosh-ta"], ["The bill, please", "A conta, por favor", "a kon-ta poor fa-vor"], ["Yes", "Sim", "seem"], ["No", "Não", "nowng"], ["I don't understand", "Não entendo", "nowng en-ten-doo"], ["Good morning", "Bom dia", "bong dee-a"], ["Takeaway", "Para levar", "pa-ra leh-var"], ["Cheers", "Saúde", "sa-oo-duh"]] },
    zh: { name: "Mandarin", tag: "zh-CN", l: [["Hello", "你好", "nǐ hǎo"], ["Thank you", "谢谢", "xièxie"], ["Excuse me", "不好意思", "bù hǎo yìsi"], ["Tasty", "好吃", "hǎo chī"], ["How much?", "多少钱？", "duōshao qián"], ["Too expensive", "太贵了", "tài guì le"], ["No chilli", "不要辣", "bú yào là"], ["Where's the toilet?", "洗手间在哪里？", "xǐshǒujiān zài nǎlǐ"], ["The bill, please", "买单", "mǎi dān"], ["Water", "水", "shuǐ"], ["Yes", "是", "shì"], ["No", "不是", "bú shì"], ["I don't understand", "我听不懂", "wǒ tīng bu dǒng"], ["My name is", "我叫", "wǒ jiào"], ["Good morning", "早上好", "zǎoshang hǎo"], ["Goodbye", "再见", "zàijiàn"], ["Takeaway", "打包", "dǎbāo"], ["Cheers", "干杯", "gānbēi"]] },
    ko: { name: "Korean", tag: "ko-KR", l: [["Hello", "안녕하세요", "annyeonghaseyo"], ["Thank you", "감사합니다", "gamsahamnida"], ["Sorry", "죄송합니다", "joesonghamnida"], ["It's delicious", "맛있어요", "masisseoyo"], ["How much is it?", "얼마예요?", "eolmayeyo"], ["Not spicy, please", "안 맵게 해 주세요", "an maepge hae juseyo"], ["Where's the toilet?", "화장실이 어디예요?", "hwajangsiri eodiyeyo"], ["The bill, please", "계산해 주세요", "gyesanhae juseyo"], ["Water, please", "물 주세요", "mul juseyo"], ["Yes", "네", "ne"], ["No", "아니요", "aniyo"], ["Takeaway, please", "포장해 주세요", "pojanghae juseyo"], ["Goodbye, as you leave", "안녕히 계세요", "annyeonghi gyeseyo"], ["Cheers", "건배", "geonbae"]] },
    hi: { name: "Hindi", tag: "hi-IN", l: [["Hello", "नमस्ते", "namaste"], ["Thank you", "धन्यवाद", "dhanyavaad"], ["Sorry", "माफ़ कीजिए", "maaf kijiye"], ["Very tasty", "बहुत स्वादिष्ट", "bahut svaadisht"], ["How much is it?", "कितने का है?", "kitne ka hai"], ["Less chilli", "मिर्च कम", "mirch kam"], ["Water", "पानी", "paani"], ["Yes", "हाँ", "haan"], ["No", "नहीं", "nahin"], ["I didn't understand", "मुझे समझ नहीं आया", "mujhe samajh nahin aaya"], ["See you again", "फिर मिलेंगे", "phir milenge"]] },
    el: { name: "Greek", tag: "el-GR", l: [["Hello", "Γεια σας", "ya sas"], ["Thank you", "Ευχαριστώ", "ef-ha-ri-sto"], ["Sorry", "Συγγνώμη", "sig-no-mi"], ["Very tasty", "Πολύ νόστιμο", "po-li no-sti-mo"], ["How much is it?", "Πόσο κάνει;", "po-so ka-ni"], ["Where's the toilet?", "Πού είναι η τουαλέτα;", "poo ee-neh ee too-a-leh-ta"], ["The bill, please", "Τον λογαριασμό, παρακαλώ", "ton lo-ga-ri-az-mo pa-ra-ka-lo"], ["Water", "Νερό", "neh-ro"], ["Yes", "Ναι", "neh"], ["No", "Όχι", "o-hi"], ["I don't understand", "Δεν καταλαβαίνω", "then ka-ta-la-veh-no"], ["Good morning", "Καλημέρα", "ka-li-meh-ra"], ["Cheers", "Γεια μας", "ya mas"]] },
    tr: { name: "Turkish", tag: "tr-TR", l: [["Hello", "Merhaba", "mer-ha-ba"], ["Thank you", "Teşekkür ederim", "teh-shek-kewr eh-deh-reem"], ["Excuse me", "Affedersiniz", "af-feh-der-see-neez"], ["Very tasty", "Çok lezzetli", "chok lez-zet-lee"], ["How much?", "Ne kadar?", "neh ka-dar"], ["Where's the toilet?", "Tuvalet nerede?", "too-va-let neh-reh-deh"], ["The bill, please", "Hesap, lütfen", "heh-sap lewt-fen"], ["Water", "Su", "soo"], ["Yes", "Evet", "eh-vet"], ["No", "Hayır", "ha-yuhr"], ["I don't understand", "Anlamıyorum", "an-la-muh-yo-room"], ["Good morning", "Günaydın", "gew-nigh-duhn"], ["Cheers", "Şerefe", "sheh-reh-feh"]] },
    cy: { name: "Welsh", tag: "cy-GB", l: [["Good morning", "Bore da", "bo-reh dah"], ["How are you?", "Sut mae?", "shoo-my"], ["Thank you", "Diolch", "dee-olkh"], ["Please", "Os gwelwch yn dda", "oss gwel-ookh un thah"], ["Welcome", "Croeso", "kroy-so"], ["Very tasty", "Blasus iawn", "bla-siss yown"], ["Where's the toilet?", "Ble mae'r tŷ bach?", "bleh mire tee bahkh"], ["I don't understand", "Dw i ddim yn deall", "dween thim un deh-ahl"], ["Good night", "Nos da", "nohs dah"], ["Goodbye", "Hwyl", "hoo-eel"], ["Cheers", "Iechyd da", "yeh-khid dah"], ["Learning Welsh", "Dysgu Cymraeg", "dus-gee kum-rah-eeg"]] }
  };
  const SPEAKS = { TH: "th", VN: "vi", LA: "lo", KH: "km", ID: "id", MY: "ms", BN: "ms", PH: "fil", JP: "ja", FR: "fr", MC: "fr", IT: "it", DE: "de", AT: "de", PT: "pt", BR: "pt", CN: "zh", KR: "ko", IN: "hi", GR: "el", CY: "el", TR: "tr" };
  for (const c of "ES MX AR CO PE CL CR PA EC UY BO CU DO GT HN NI SV PY VE".split(" ")) SPEAKS[c] = "es";

  /* ---------- career prep: one a week. kind story | cv | skill ---------- */
  const PREP = [
    ["story", "A time a plan fell apart", "What you did next, and what you'd do now. Travel gives you plenty of these."],
    ["cv", "Put a number in one line", "Find the CV line with no figure in it. Add how many, how fast or how much."],
    ["skill", "Explain one idea simply", "Pick one idea from your field and explain it in five sentences, no jargon."],
    ["story", "A time you learned something fast", "What it was, how you went about it, how you knew it had worked."],
    ["cv", "Your two-line profile", "Who you are, what you're good at, what you want next. Two lines."],
    ["skill", "Why this field?", "Three honest reasons, each with something you've actually done."],
    ["story", "A time you worked with someone difficult", "What they wanted, what you did, how it ended."],
    ["cv", "Turn a duty into a result", "Take one 'responsible for' line. Say what changed because of you."],
    ["skill", "One employer, properly", "What do they make, for whom, and what are they building next?"],
    ["story", "A time you got it wrong", "Own it, say what changed, show it stayed changed."],
    ["cv", "Cut the weakest line", "Read your CV aloud and remove the line that says nothing."],
    ["skill", "Two questions for them", "Two questions you'd ask an interviewer that aren't on their website."],
    ["story", "A time you led without being in charge", "How you got people moving."],
    ["cv", "Three strengths with proof", "One strength per line, one piece of evidence each."],
    ["skill", "Practise out loud", "Answer 'tell me about yourself' in ninety seconds. Record it, listen once."],
    ["story", "A time you made something better", "What was slow or broken, what you changed, what it saved."],
    ["cv", "Get one pair of eyes on it", "Send your CV to one person and ask for the worst thing about it."],
    ["skill", "One thing in the news", "Find one story in your field this month and form an opinion on it."],
    ["story", "A time you kept to a hard deadline", "What you cut, what you protected."],
    ["cv", "Match one job advert", "Take five words from an advert you want. Are they in your CV?"],
    ["story", "A time safety mattered", "What you spotted, what you did, what could have happened."],
    ["skill", "Do one practice test", "One numerical or logical test, timed. Note what slowed you down."]
  ];
  const FIELD = { aerospace: { name: "Aerospace", l: ["how a wing makes lift", "what a stall is and how a pilot recovers", "how a turbofan makes thrust", "why airliner wings are swept back", "aluminium against carbon fibre", "how metal fatigue starts and gets caught", "what fly-by-wire changes", "why aircraft carry backup systems", "what happens near Mach 1", "how hydraulics move a control surface", "what a tolerance is and why it matters", "why parts are drawn in CAD before they're cut", "how a helicopter changes direction", "what lean manufacturing means on a shop floor", "how an aircraft is weighed and balanced", "what human factors means in maintenance"] } };
  const REPLIES = ["Interview", "Test", "Offer", "No"];
  const SKILLS = ["Teamwork", "Problem solving", "Leadership", "Learning fast", "Communication", "Deadlines", "Safety", "Initiative"];

  /* ---------- study. Unit names and weights: WJEC A level Maths. Topic names are a guide, check them against the specification ---------- */
  const T = (u, w, l) => l.map((n, i) => ({ id: u + "-" + i, u, name: n, w }));
  const STUDY = {
    wjec: { name: "A level Maths, WJEC", note: "Topic names are a guide. Check them against the WJEC specification.", units: { U1: "Unit 1, Pure A", U2: "Unit 2, Applied A", U3: "Unit 3, Pure B", U4: "Unit 4, Applied B" }, topics: [
      ...T("U1", .25, ["Proof", "Algebra and functions", "Coordinate geometry", "Binomial theorem", "Trigonometry", "Exponentials and logs", "Differentiation", "Integration", "Vectors"]),
      ...T("U2", .15, ["Sampling", "Data presentation", "Probability", "Distributions", "Hypothesis testing", "Quantities and units", "Kinematics", "Forces and Newton's laws", "Vectors"]),
      ...T("U3", .35, ["Proof", "Algebra and functions", "Coordinate geometry", "Sequences and series", "Trigonometry", "Differentiation", "Integration", "Numerical methods"]),
      ...T("U4", .25, ["Probability", "Distributions", "Hypothesis testing", "Differential equations", "Kinematics", "Forces and Newton's laws", "Moments", "Vectors"])] },
    maths: { name: "A level Maths, other boards", note: "A general list. Check it against your own specification.", units: { P: "Pure", S: "Statistics", M: "Mechanics" }, topics: [
      ...T("P", .67, ["Proof", "Algebra and functions", "Coordinate geometry", "Sequences and series", "Trigonometry", "Exponentials and logs", "Differentiation", "Integration", "Numerical methods", "Vectors"]),
      ...T("S", .17, ["Sampling", "Data presentation", "Probability", "Distributions", "Hypothesis testing"]), ...T("M", .16, ["Quantities and units", "Kinematics", "Forces and Newton's laws", "Moments"])] },
    gcse: { name: "GCSE Maths", note: "A general list. Check it against your own specification.", units: { N: "Number", A: "Algebra", R: "Ratio", G: "Geometry", S: "Probability and statistics" }, topics: [
      ...T("N", .2, ["Fractions, decimals, percentages", "Powers and roots", "Standard form", "Rounding and bounds"]), ...T("A", .28, ["Expanding and factorising", "Solving equations", "Simultaneous equations", "Sequences", "Graphs", "Inequalities"]),
      ...T("R", .2, ["Ratio", "Proportion", "Percentage change", "Speed, density, pressure"]), ...T("G", .2, ["Angles", "Area and volume", "Pythagoras and trigonometry", "Circle theorems", "Transformations", "Vectors"]), ...T("S", .12, ["Probability", "Averages", "Charts", "Tree and Venn diagrams"])] },
    own: { name: "My own topics", note: "", units: { M: "My topics" }, topics: [] }
  };

  /* flashcards: [topic, question, answer]. Between $ signs is maths, in a small TeX-like notation drawn by ui.js */
  const CARDS = [
    ["Algebra and functions", "Solutions of $ax^2+bx+c=0$", "$x=\\frac{-b±\\sqrt{b^2-4ac}}{2a}$"],
    ["Algebra and functions", "What does $b^2-4ac<0$ tell you?", "No real roots. The curve never touches the x-axis."],
    ["Algebra and functions", "What does $b^2-4ac=0$ tell you?", "One repeated root. The curve just touches the x-axis."],
    ["Algebra and functions", "Complete the square: $x^2+bx$", "$(x+\\frac{b}{2})^2-\\frac{b^2}{4}$"],
    ["Algebra and functions", "$f(a)=0$. What does the factor theorem say?", "$(x-a)$ is a factor of $f(x)$"],
    ["Algebra and functions", "What does $y=f(x+a)$ do to the graph?", "Moves it $a$ to the left"],
    ["Algebra and functions", "What does $y=f(ax)$ do to the graph?", "Squashes it sideways by a factor of $\\frac{1}{a}$"],
    ["Algebra and functions", "How do you find $f^{-1}(x)$?", "Write $y=f(x)$, swap $x$ and $y$, then make $y$ the subject. The graph reflects in $y=x$."],
    ["Coordinate geometry", "Circle with centre $(a,b)$ and radius $r$", "$(x-a)^2+(y-b)^2=r^2$"],
    ["Coordinate geometry", "Two lines are perpendicular when", "$m_1m_2=-1$"],
    ["Coordinate geometry", "Line with gradient $m$ through $(x_1,y_1)$", "$y-y_1=m(x-x_1)$"],
    ["Coordinate geometry", "Gradient of a parametric curve", "$\\frac{dy}{dx}=\\frac{dy}{dt}÷\\frac{dx}{dt}$"],
    ["Coordinate geometry", "The angle in a semicircle is", "$90°$"],
    ["Binomial theorem", "$\\binom{n}{r}$ as factorials", "$\\frac{n!}{r!(n-r)!}$"],
    ["Binomial theorem", "General term of $(a+b)^n$", "$\\binom{n}{r}a^{n-r}b^r$"],
    ["Sequences and series", "$(1+x)^n$ when $n$ isn't a whole number", "$1+nx+\\frac{n(n-1)}{2!}x^2+…$, valid for $|x|<1$"],
    ["Sequences and series", "nth term, arithmetic", "$u_n=a+(n-1)d$"],
    ["Sequences and series", "Sum of $n$ terms, arithmetic", "$S_n=\\frac{n}{2}(2a+(n-1)d)$"],
    ["Sequences and series", "nth term, geometric", "$u_n=ar^{n-1}$"],
    ["Sequences and series", "Sum of $n$ terms, geometric", "$S_n=\\frac{a(1-r^n)}{1-r}$"],
    ["Sequences and series", "Sum to infinity, and when it exists", "$S_∞=\\frac{a}{1-r}$ when $|r|<1$"],
    ["Exponentials and logs", "$log_a x+log_a y$", "$log_a(xy)$"],
    ["Exponentials and logs", "$log_a x-log_a y$", "$log_a\\frac{x}{y}$"],
    ["Exponentials and logs", "$log_a x^k$", "$k\\;log_a x$"],
    ["Exponentials and logs", "$y=ab^x$ as a straight line", "$log y=log a+x\\;log b$. Plot $log y$ against $x$."],
    ["Exponentials and logs", "$y=ax^n$ as a straight line", "$log y=log a+n\\;log x$. Plot $log y$ against $log x$."],
    ["Trigonometry", "$sin^2θ+cos^2θ$", "$1$"],
    ["Trigonometry", "$1+tan^2θ$", "$sec^2θ$"],
    ["Trigonometry", "$1+cot^2θ$", "$cosec^2θ$"],
    ["Trigonometry", "Sine rule", "$\\frac{a}{sin A}=\\frac{b}{sin B}=\\frac{c}{sin C}$"],
    ["Trigonometry", "Cosine rule for a side", "$a^2=b^2+c^2-2bc\\;cos A$"],
    ["Trigonometry", "Area of a triangle from two sides and the angle between", "$\\frac{1}{2}ab\\;sin C$"],
    ["Trigonometry", "Arc length and sector area, in radians", "$s=rθ$ and $A=\\frac{1}{2}r^2θ$"],
    ["Trigonometry", "$sin(A+B)$", "$sin A\\;cos B+cos A\\;sin B$"],
    ["Trigonometry", "$cos(A+B)$", "$cos A\\;cos B-sin A\\;sin B$"],
    ["Trigonometry", "$tan(A+B)$", "$\\frac{tan A+tan B}{1-tan A\\;tan B}$"],
    ["Trigonometry", "$sin 2A$", "$2\\;sin A\\;cos A$"],
    ["Trigonometry", "$cos 2A$, all three ways", "$cos^2A-sin^2A$, or $2cos^2A-1$, or $1-2sin^2A$"],
    ["Trigonometry", "Small angles: $sinθ$, $cosθ$, $tanθ$", "$θ$, $1-\\frac{θ^2}{2}$, $θ$. In radians only."],
    ["Differentiation", "First principles: $f'(x)$ is the limit as $h→0$ of", "$\\frac{f(x+h)-f(x)}{h}$"],
    ["Differentiation", "Differentiate $x^n$", "$nx^{n-1}$"],
    ["Differentiation", "Differentiate $e^{kx}$", "$ke^{kx}$"],
    ["Differentiation", "Differentiate $ln x$", "$\\frac{1}{x}$"],
    ["Differentiation", "Differentiate $sin kx$", "$k\\;cos kx$"],
    ["Differentiation", "Differentiate $cos kx$", "$-k\\;sin kx$"],
    ["Differentiation", "Differentiate $tan kx$", "$k\\;sec^2kx$"],
    ["Differentiation", "Differentiate $a^x$", "$a^x\\;ln a$"],
    ["Differentiation", "Product rule for $uv$", "$u\\frac{dv}{dx}+v\\frac{du}{dx}$"],
    ["Differentiation", "Quotient rule for $\\frac{u}{v}$", "$\\frac{v\\frac{du}{dx}-u\\frac{dv}{dx}}{v^2}$"],
    ["Differentiation", "At a stationary point, $\\frac{d^2y}{dx^2}<0$ means", "A maximum"],
    ["Differentiation", "Where is a point of inflection?", "Where $\\frac{d^2y}{dx^2}$ changes sign"],
    ["Integration", "$∫x^n\\;dx$, $n≠-1$", "$\\frac{x^{n+1}}{n+1}+c$"],
    ["Integration", "$∫\\frac{1}{x}\\;dx$", "$ln|x|+c$"],
    ["Integration", "$∫e^{kx}\\;dx$", "$\\frac{1}{k}e^{kx}+c$"],
    ["Integration", "$∫sin kx\\;dx$", "$-\\frac{1}{k}cos kx+c$"],
    ["Integration", "$∫cos kx\\;dx$", "$\\frac{1}{k}sin kx+c$"],
    ["Integration", "$∫\\frac{f'(x)}{f(x)}\\;dx$", "$ln|f(x)|+c$"],
    ["Integration", "Integration by parts", "$∫u\\frac{dv}{dx}\\;dx=uv-∫v\\frac{du}{dx}\\;dx$"],
    ["Integration", "Area between two curves", "$∫(top-bottom)\\;dx$ between where they cross"],
    ["Numerical methods", "Newton–Raphson", "$x_{n+1}=x_n-\\frac{f(x_n)}{f'(x_n)}$"],
    ["Numerical methods", "Trapezium rule", "$\\frac{h}{2}(y_0+2(y_1+…+y_{n-1})+y_n)$"],
    ["Numerical methods", "How do you show a root lies between $a$ and $b$?", "$f(a)$ and $f(b)$ have opposite signs, and $f$ is continuous between them."],
    ["Vectors", "Length of $\\binom{x}{y}$", "$\\sqrt{x^2+y^2}$"],
    ["Vectors", "$\\overrightarrow{AB}$ from position vectors", "$b-a$"],
    ["Probability", "$P(A∪B)$", "$P(A)+P(B)-P(A∩B)$"],
    ["Probability", "$A$ and $B$ are independent when", "$P(A∩B)=P(A)×P(B)$"],
    ["Probability", "$P(A|B)$", "$\\frac{P(A∩B)}{P(B)}$"],
    ["Distributions", "$X∼B(n,p)$. $P(X=x)$", "$\\binom{n}{x}p^x(1-p)^{n-x}$"],
    ["Distributions", "Mean and variance of $B(n,p)$", "$np$ and $np(1-p)$"],
    ["Distributions", "Turn $X∼N(μ,σ^2)$ into $Z$", "$Z=\\frac{X-μ}{σ}$"],
    ["Distributions", "Share of a normal distribution within one, two and three standard deviations", "About 68%, 95% and 99.7%"],
    ["Hypothesis testing", "What is the significance level?", "The chance of rejecting $H_0$ when it's true."],
    ["Hypothesis testing", "How do you finish a hypothesis test?", "Compare, decide, then say what it means in context. Never say it proves anything."],
    ["Kinematics", "$v$ from $u$, $a$, $t$", "$v=u+at$"],
    ["Kinematics", "$s$ from $u$, $a$, $t$", "$s=ut+\\frac{1}{2}at^2$"],
    ["Kinematics", "$v^2$ from $u$, $a$, $s$", "$v^2=u^2+2as$"],
    ["Kinematics", "Velocity and acceleration from displacement $s$", "$v=\\frac{ds}{dt}$ and $a=\\frac{dv}{dt}$"],
    ["Kinematics", "Projectile at speed $U$ and angle $θ$: the two parts", "Across: $U\\;cosθ$, constant. Up: $U\\;sinθ$, with $a=-g$."],
    ["Forces and Newton's laws", "Newton's second law", "$F=ma$, with $F$ the resultant force"],
    ["Forces and Newton's laws", "Friction, and when it's at its limit", "$F≤μR$, equal when sliding or about to slide"],
    ["Forces and Newton's laws", "Weight along and into a slope at angle $θ$", "$mg\\;sinθ$ down the slope, $mg\\;cosθ$ into it"],
    ["Moments", "Moment of a force", "$F×d$, with $d$ the perpendicular distance"],
    ["Moments", "A rigid body in equilibrium", "Resultant force is zero and total moment about any point is zero."],
    ["Differential equations", "Solve $\\frac{dy}{dx}=f(x)g(y)$", "Separate: $∫\\frac{1}{g(y)}\\;dy=∫f(x)\\;dx$"],
    ["Differential equations", "$\\frac{dN}{dt}=kN$ gives", "$N=N_0e^{kt}$"],
    ["Proof", "Proof by contradiction", "Assume it's false, follow the logic, reach something impossible."],
    ["Proof", "How do you disprove a statement?", "One counter-example is enough."],
    ["Sampling", "Simple random sample", "Every item has the same chance, and every group of that size is as likely as any other."],
    ["Data presentation", "When is a value an outlier, by quartiles?", "Beyond $1.5×IQR$ from the nearest quartile, unless the question gives its own rule."]
  ].map((c, i) => ({ id: "m" + i, topic: c[0], q: c[1], a: c[2] }));

  /* ---------- seven day challenges. rule: how a day counts by itself, or null to tick it ---------- */
  const CHALLENGES = [
    { id: "move7", name: "Move every day", d: "Any kind counts.", icon: "bolt", area: "body", rule: ["habit", "move"] },
    { id: "photo7", name: "Seven photos", d: "One photo and one line a night.", icon: "camera", area: "mind", rule: ["journal"] },
    { id: "cards7", name: "Card streak", d: "Ten flashcards a day.", icon: "cards", area: "mind", rule: ["cards"] },
    { id: "water7", name: "Water week", d: "Hit your glasses every day.", icon: "water", area: "body", rule: ["water"] },
    { id: "steps7", name: "On foot", d: "Hit your step goal every day.", icon: "walk", area: "body", rule: ["steps"] },
    { id: "calm7", name: "Five calm minutes", d: "One breathing session a day.", icon: "wind", area: "mind", rule: ["breathe"] },
    { id: "side7", name: "Say yes week", d: "Finish the side quest every day.", icon: "compass", area: "mind", rule: ["side"] },
    { id: "bed7", name: "Phone down", d: "No scrolling in bed.", icon: "eye", area: "mind", rule: ["habit", "noscroll"] },
    { id: "talk7", name: "Seven new people", d: "Talk to someone new every day.", icon: "heart", area: "mind", rule: null },
    { id: "food7", name: "Seven new foods", d: "One thing you've never eaten, every day.", icon: "leaf", area: "mind", rule: null }
  ];
  const REWARDS = [["A long breakfast somewhere nice", 300], ["A massage or a proper swim", 600], ["A day trip", 1000], ["A big dinner out", 1500], ["Something you've wanted for months", 4000]];

  /* ---------- quotes: only lines with a traceable source ---------- */
  const QUOTES = [
    ["It is possible to fly without motors, but not without knowledge and skill.", "Wilbur Wright", "Letter to Octave Chanute, 1900"],
    ["The dream of yesterday is the hope of today, and the reality of tomorrow.", "Robert Goddard", "Graduation speech, 1904"],
    ["We suffer more often in imagination than in reality.", "Seneca", "Letters to Lucilius, 13"],
    ["While we are postponing, life speeds by.", "Seneca", "Letters to Lucilius, 1"],
    ["Waste no more time arguing what a good man should be. Be one.", "Marcus Aurelius", "Meditations, 10.16"],
    ["No great thing is created suddenly.", "Epictetus", "Discourses, 1.15"],
    ["The credit belongs to the man who is actually in the arena.", "Theodore Roosevelt", "Sorbonne speech, 1910"],
    ["Do what you can, with what you've got, where you are.", "Squire Bill Widener", "Quoted by Theodore Roosevelt, 1913"],
    ["We choose to go to the moon, not because it is easy, but because it is hard.", "John F. Kennedy", "Rice University, 1962, shortened"],
    ["The first principle is that you must not fool yourself, and you are the easiest person to fool.", "Richard Feynman", "Caltech, 1974"],
    ["In the fields of observation, chance favours only the prepared mind.", "Louis Pasteur", "Lille, 1854"],
    ["If I have seen further it is by standing on the shoulders of giants.", "Isaac Newton", "Letter to Hooke, 1675"],
    ["Remember to look up at the stars and not down at your feet.", "Stephen Hawking", "70th birthday message, 2012"],
    ["Well done is better than well said.", "Benjamin Franklin", "Poor Richard's Almanack, 1737"],
    ["We are what we repeatedly do. Excellence, then, is not an act but a habit.", "Will Durant", "The Story of Philosophy, 1926, on Aristotle"],
    ["You miss 100 percent of the shots you never take.", "Wayne Gretzky", "1983 interview"]
  ];

  /* ---------- what the app is built on ---------- */
  const SCIENCE = [
    ["The ring and closest wins", "People speed up as a goal gets near, so you always see how little is left.", "Kivetz, Urminsky and Zheng, 2006", "https://business.columbia.edu/faculty/research/goal-gradient-hypothesis-resurrected-purchase-acceleration-illusionary-goal"],
    ["Decide when", "Fixing when and where you'll act makes follow-through more likely.", "Gollwitzer and Sheeran, 2006, 94 tests", "https://kops.uni-konstanz.de/entities/publication/2e749bfb-8533-437c-8203-7e788c910c5f"],
    ["Seeing progress", "Checking progress helps people reach goals, more so when it's written down.", "Harkin and others, 2016, 138 studies", "https://www.apa.org/news/press/releases/2015/10/progress-goals"],
    ["Shields", "A high goal with a little slack beat both a hard goal and an easy one.", "Sharif and Shu, 2017", "https://anderson-review.ucla.edu/emergency-reserves/"],
    ["Habit wiring", "New habits took about 66 days on average, from 18 up to about 254. One missed day barely mattered.", "Lally and others, 2010", "https://www.ucl.ac.uk/news/2009/aug/how-long-does-it-take-form-habit"],
    ["Fresh starts", "New weeks, months and birthdays make people more likely to begin again. The lift can be short, so the first task is small.", "Dai, Milkman and Riis, 2014", "https://econpapers.repec.org/RePEc:inm:ormnsc:v:60:y:2014:i:10:p:2563-2582"],
    ["Fifteen minutes", "People averaging about 15 minutes of exercise a day had a 14% lower risk of dying during the study than inactive people. It shows a link, not proof.", "Wen and others, 2011, 416,175 people", "https://pubmed.ncbi.nlm.nih.gov/21846575/"],
    ["The breathing timer", "Five minutes a day of long, slow breaths out lifted mood more than mindfulness did over a month.", "Balban and others, 2023, 111 people", "https://pmc.ncbi.nlm.nih.gov/articles/PMC9873947"],
    ["Flashcards", "Testing yourself, spread over days, beats rereading for remembering later.", "Roediger and Karpicke, 2006. Cepeda and others, 2006", null]
  ];

  /* ---------- first-time setup ---------- */
  const GOALS = [["Get the job or apprenticeship", "career"], ["Pass my exams", "study"], ["Get fitter", "body"], ["Grow my business", "clients"], ["Travel well", "travel"], ["Feel better day to day", "mind"]];
  const CURRENCY = { TH: "THB", VN: "VND", LA: "LAK", KH: "USD", ID: "IDR", MY: "MYR", PH: "PHP", SG: "SGD", JP: "JPY", CN: "CNY", HK: "HKD", TW: "TWD", KR: "KRW", IN: "INR", LK: "LKR", NP: "NPR", AU: "AUD", NZ: "NZD", US: "USD", CA: "CAD", MX: "MXN", BR: "BRL", AR: "ARS", CO: "COP", PE: "PEN", CL: "CLP", GB: "GBP", CH: "CHF", SE: "SEK", NO: "NOK", DK: "DKK", PL: "PLN", CZ: "CZK", HU: "HUF", TR: "TRY", MA: "MAD", ZA: "ZAR", EG: "EGP", AE: "AED", MM: "MMK", BD: "BDT", PK: "PKR", KE: "KES", TZ: "TZS", IS: "ISK", RO: "RON", IL: "ILS", FJ: "FJD" };
  for (const c of "FR DE ES IT PT NL IE BE AT FI GR HR EE LV LT SK SI MT CY LU ME XK".split(" ")) CURRENCY[c] = "EUR";
  const SPEND = [["food", "Food", "leaf"], ["bed", "Bed", "moon"], ["ride", "Transport", "plane"], ["fun", "Fun", "star"], ["other", "Other", "wallet"]];

  root.Packs = { HABITS, DAYS, SIDE, MOVES, WORKOUTS, LANG, SPEAKS, PREP, FIELD, REPLIES, SKILLS, STUDY, CARDS, CHALLENGES, REWARDS, QUOTES, SCIENCE, GOALS, CURRENCY, SPEND, habit: id => HABITS.find(x => x.id === id) };
})(typeof window === "undefined" ? globalThis : window);
