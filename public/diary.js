(() => {
  "use strict";

  // =========================================================================
  // PHASE 1 — SỔ PHẢN TƯ (ZOHO STICKY NOTES · MOOD METER 144 · SQLITE BACKEND)
  // Modular Vanilla JS addon running alongside Local-ToDo (app.js + i18n.js + nlp.js)
  // =========================================================================

  const I18n = window.TodoI18n;

  function todayISO() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function addDays(iso, delta) {
    const [y, m, d] = iso.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + delta));
    return dt.toISOString().slice(0, 10);
  }

  // ISO-8601 Week math (handles 53-week years like 2026-W53 accurately)
  function isoWeekParts(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    const dayNum = dt.getUTCDay() || 7;
    dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
    const isoYear = dt.getUTCFullYear();
    const yearStart = new Date(Date.UTC(isoYear, 0, 1));
    const week = Math.ceil(((dt - yearStart) / 86400000 + 1) / 7);
    return { isoYear, week, key: `${isoYear}-W${String(week).padStart(2, "0")}` };
  }

  function isoWeekRange(weekKey) {
    const m = /^(\d{4})-W(\d{2})$/.exec(weekKey);
    if (!m) {
      const cur = todayISO();
      return { start: cur, end: cur };
    }
    const yr = Number(m[1]);
    const wk = Number(m[2]);
    const jan4 = new Date(Date.UTC(yr, 0, 4));
    const jan4Dow = jan4.getUTCDay() || 7;
    const mon1 = new Date(jan4);
    mon1.setUTCDate(jan4.getUTCDate() - (jan4Dow - 1));
    const mon = new Date(mon1);
    mon.setUTCDate(mon1.getUTCDate() + (wk - 1) * 7);
    const sun = new Date(mon);
    sun.setUTCDate(mon.getUTCDate() + 6);
    return { start: mon.toISOString().slice(0, 10), end: sun.toISOString().slice(0, 10) };
  }

  function shiftWeekKey(weekKey, deltaWeeks) {
    const { start } = isoWeekRange(weekKey);
    return isoWeekParts(addDays(start, deltaWeeks * 7)).key;
  }

  const PAPER_COLORS = [
    { id: "cream",    vi: "Kem ấm",     en: "Warm Cream",  swatchLight: "#FAF4E4", swatchDark: "#2B271F" },
    { id: "sage",     vi: "Xanh trà",   en: "Tea Sage",    swatchLight: "#EAF3EA", swatchDark: "#1E2921" },
    { id: "rose",     vi: "Hồng đất",   en: "Dusty Rose",  swatchLight: "#F8ECEE", swatchDark: "#2D2023" },
    { id: "sky",      vi: "Xanh sương", en: "Mist Sky",    swatchLight: "#EBF2FA", swatchDark: "#1D2631" },
    { id: "peach",    vi: "Cát đào",    en: "Warm Peach",  swatchLight: "#FAEEE2", swatchDark: "#2D241C" },
    { id: "lavender", vi: "Tím khói",   en: "Smoky Lilac", swatchLight: "#F1ECF9", swatchDark: "#25202F" }
  ];

  const THEME_HEX = {
    blue: "#2564cf", purple: "#744da9", pink: "#b83b6e", red: "#c43e3e",
    green: "#2b884b", teal: "#0f7d82", orange: "#c9621e", slate: "#4c5b6e"
  };

  const MOOD_QUADRANTS = [
    { id: "red",    vi: "Vùng Đỏ",         en: "Red Zone",    subVi: "Năng lượng cao · Khó chịu",  subEn: "High Energy · Unpleasant" },
    { id: "yellow", vi: "Vùng Vàng",       en: "Yellow Zone", subVi: "Năng lượng cao · Dễ chịu",   subEn: "High Energy · Pleasant" },
    { id: "blue",   vi: "Vùng Xanh dương", en: "Blue Zone",   subVi: "Năng lượng thấp · Khó chịu", subEn: "Low Energy · Unpleasant" },
    { id: "green",  vi: "Vùng Xanh lá",    en: "Green Zone",  subVi: "Năng lượng thấp · Dễ chịu",  subEn: "Low Energy · Pleasant" }
  ];

  // Canonical 144 Bilingual Mood Meter Presets ("How We Feel" style: 36/quadrant × 4 quadrants)
  const PRESET_MOOD_WORDS = [
    // ==================== 🟥 RED (36) ====================
    { id: "restless",    quadrant: "red", tier: "mild",     label_vi: "Bồn chồn",          label_en: "Restless",     hint_vi: "Khó ngồi yên vì tâm trí đang vướng một việc chưa khép lại.",       hint_en: "Hard to settle because your mind is tugged by something unfinished." },
    { id: "impatient",   quadrant: "red", tier: "mild",     label_vi: "Sốt ruột",          label_en: "Impatient",    hint_vi: "Mong mọi thứ diễn ra nhanh hơn nhịp thực tế đang có.",              hint_en: "Wishing things moved faster than they currently are." },
    { id: "uneasy",      quadrant: "red", tier: "mild",     label_vi: "Bất an",            label_en: "Uneasy",       hint_vi: "Có cảm giác gợn nhẹ như điều gì đó chưa thật sự ổn.",               hint_en: "A subtle sense that something isn't quite right." },
    { id: "hesitant",    quadrant: "red", tier: "mild",     label_vi: "Ngại ngần",         label_en: "Hesitant",     hint_vi: "Chần chừ chưa muốn bước tới vì còn e dè rủi ro.",                   hint_en: "Holding back from moving forward due to quiet doubt." },
    { id: "peeved",      quadrant: "red", tier: "mild",     label_vi: "Khó chịu",          label_en: "Peeved",       hint_vi: "Hơi gai người vì một chi tiết nhỏ không đúng ý.",                   hint_en: "Mildly irritated by a small friction or annoyance." },
    { id: "annoyed",     quadrant: "red", tier: "mild",     label_vi: "Cáu nhẹ",           label_en: "Annoyed",      hint_vi: "Bị ngắt nhịp liên tục khiến kiên nhẫn mỏng dần đi.",                hint_en: "Patience wearing thin from repeated minor disruptions." },
    { id: "concerned",   quadrant: "red", tier: "mild",     label_vi: "Bận tâm",           label_en: "Concerned",    hint_vi: "Đang dành sự chú ý lo nghĩ cho một vấn đề quan trọng.",             hint_en: "Holding care and quiet worry about something meaningful." },
    { id: "jittery",     quadrant: "red", tier: "mild",     label_vi: "Xao động",          label_en: "Jittery",      hint_vi: "Cơ thể và suy nghĩ hơi run nhịp, khó tập trung sâu.",              hint_en: "Restless, buzzing energy that makes it hard to focus." },
    { id: "flustered",   quadrant: "red", tier: "mild",     label_vi: "Lúng túng",         label_en: "Flustered",    hint_vi: "Hơi cuống lên khi tình huống xảy ra bất ngờ ngoài dự tính.",        hint_en: "Briefly rattled by an unexpected turn or spotlight." },
    { id: "triggered",   quadrant: "red", tier: "mild",     label_vi: "Nhạy cảm",          label_en: "Triggered",    hint_vi: "Một lời nói hay cảnh tượng chạm trúng điểm dễ tổn thương cũ.",      hint_en: "Something struck an old nerve and spiked your alertness." },
    { id: "tense",       quadrant: "red", tier: "mild",     label_vi: "Gượng gạo",         label_en: "Tense",        hint_vi: "Vai gáy và tâm lý chưa thả lỏng được, như đang giữ thế.",           hint_en: "Body and mind feeling tight, unable to fully unwind." },
    { id: "guarded",     quadrant: "red", tier: "mild",     label_vi: "Đề phòng",          label_en: "Guarded",      hint_vi: "Chủ động thu gọn cởi mở để tự bảo vệ mình trước.",                  hint_en: "Keeping walls up to protect yourself from potential hurt." },
    { id: "worried",     quadrant: "red", tier: "moderate", label_vi: "Lo lắng",           label_en: "Worried",      hint_vi: "Tâm trí liên tục dự đoán các kịch bản bất lợi sắp tới.",            hint_en: "Mind looping on what might go wrong ahead." },
    { id: "anxious",     quadrant: "red", tier: "moderate", label_vi: "Lo âu",             label_en: "Anxious",      hint_vi: "Tim đập nhanh và căng thẳng trước điều chưa rõ ràng.",              hint_en: "Heightened unease and bodily tension facing uncertainty." },
    { id: "stressed",    quadrant: "red", tier: "moderate", label_vi: "Căng thẳng",        label_en: "Stressed",     hint_vi: "Cảm thấy đòi hỏi hiện tại đang vượt nhẹ khỏi sức chứa.",            hint_en: "Feeling stretched by demands that outpace your margin." },
    { id: "pressured",   quadrant: "red", tier: "moderate", label_vi: "Áp lực",            label_en: "Pressured",    hint_vi: "Như có sức nặng buộc phải hoàn thành nhanh và chuẩn chỉnh.",        hint_en: "Weighed down by expectations to perform fast and well." },
    { id: "frustrated",  quadrant: "red", tier: "moderate", label_vi: "Bực bội",           label_en: "Frustrated",   hint_vi: "Muốn giải quyết xong nhưng cứ bị cản trở hoặc lặp lỗi.",            hint_en: "Blocked from progress despite putting in real effort." },
    { id: "defensive",   quadrant: "red", tier: "moderate", label_vi: "Phòng thủ",         label_en: "Defensive",    hint_vi: "Muốn giải thích hoặc phản bác ngay khi cảm thấy bị đánh giá.",      hint_en: "Urge to protect your image when feeling criticized." },
    { id: "agitated",    quadrant: "red", tier: "moderate", label_vi: "Bức bối",           label_en: "Agitated",     hint_vi: "Năng lượng bồn chồn dâng cao, khó giữ bình tĩnh lâu.",              hint_en: "Stirred up inside with restless, sharp discomfort." },
    { id: "troubled",    quadrant: "red", tier: "moderate", label_vi: "Trăn trở",          label_en: "Troubled",     hint_vi: "Một nỗi lo âm ỉ kéo dài chưa tìm ra lời giải thỏa đáng.",           hint_en: "Disturbed by a lingering problem with no easy answer." },
    { id: "envious",     quadrant: "red", tier: "moderate", label_vi: "So sánh / Ghen tị", label_en: "Envious",      hint_vi: "Chạnh lòng khi nhìn thấy điều người khác có mà mình đang khao khát.", hint_en: "Stung by longing for what someone else seems to have." },
    { id: "offended",    quadrant: "red", tier: "moderate", label_vi: "Tự ái",             label_en: "Offended",     hint_vi: "Cảm thấy không được tôn trọng hoặc bị đánh giá thiếu công bằng.",   hint_en: "Feeling disrespected or unfairly judged by others." },
    { id: "resentful",   quadrant: "red", tier: "moderate", label_vi: "Bất mãn",           label_en: "Resentful",    hint_vi: "Giữ cảm giác ấm ức vì thấy sự trao đi và nhận lại chưa cân.",       hint_en: "Holding quiet bitterness over an unfair imbalance." },
    { id: "alarmed",     quadrant: "red", tier: "moderate", label_vi: "Hoang mang",        label_en: "Alarmed",      hint_vi: "Bật chế độ cảnh giác mạnh khi nghe tin bất lợi bất ngờ.",           hint_en: "Startled into high alert by sudden troubling news." },
    { id: "overwhelmed", quadrant: "red", tier: "intense",  label_vi: "Quá tải",           label_en: "Overwhelmed",  hint_vi: "Quá nhiều việc và cảm xúc ập tới cùng lúc khiến đầu quay cuồng.",   hint_en: "Too many demands hitting at once to process clearly." },
    { id: "angry",       quadrant: "red", tier: "intense",  label_vi: "Tức giận",          label_en: "Angry",        hint_vi: "Phản ứng mạnh khi một ranh giới hoặc giá trị quan trọng bị vượt.",  hint_en: "Strong heat rising when an important boundary is crossed." },
    { id: "furious",     quadrant: "red", tier: "intense",  label_vi: "Nóng giận",         label_en: "Furious",      hint_vi: "Cơn giận bùng lớn, khó giữ lời nói và hành động điềm đạm.",         hint_en: "Intense anger making calm restraint feel very hard." },
    { id: "panicked",    quadrant: "red", tier: "intense",  label_vi: "Hoảng loạn",        label_en: "Panicked",     hint_vi: "Nỗi sợ tăng vọt làm suy nghĩ đứt quãng và tim đập dồn dập.",        hint_en: "Sudden surge of fear flooding thought and breath." },
    { id: "frightened",  quadrant: "red", tier: "intense",  label_vi: "Sợ hãi",            label_en: "Frightened",   hint_vi: "Cảm thấy rõ rệt sự thiếu an toàn trước mối đe dọa nào đó.",         hint_en: "Deeply scared in the face of perceived danger." },
    { id: "stung",       quadrant: "red", tier: "intense",  label_vi: "Tổn thương gắt",    label_en: "Stung",        hint_vi: "Đau nhói tức thì sau một lời nói hoặc hành động lạnh lùng.",        hint_en: "Sharp emotional smarting after a cutting remark or act." },
    { id: "outraged",    quadrant: "red", tier: "intense",  label_vi: "Phẫn nộ",           label_en: "Outraged",     hint_vi: "Bất bình dữ dội trước điều bạn thấy rõ là sai trái hoặc vô lý.",    hint_en: "Fierce anger at something blatantly unjust or wrong." },
    { id: "trapped",     quadrant: "red", tier: "intense",  label_vi: "Bế tắc",            label_en: "Trapped",      hint_vi: "Ngột ngạt như đang đứng trong lối hẹp không thấy cửa thoát.",       hint_en: "Cornered with no clear way out of a tense situation." },
    { id: "shocked",     quadrant: "red", tier: "intense",  label_vi: "Sốc",               label_en: "Shocked",      hint_vi: "Bất ngờ quá lớn khiến tâm trí tạm thời khựng lại vài nhịp.",        hint_en: "Momentarily stunned by a jarring, unexpected event." },
    { id: "frazzled",    quadrant: "red", tier: "intense",  label_vi: "Rối bời",           label_en: "Frazzled",     hint_vi: "Thần kinh căng như dây đàn sau quá nhiều xao nhãng liên tiếp.",     hint_en: "Nerves frayed thin after relentless mental strain." },
    { id: "bitter",      quadrant: "red", tier: "intense",  label_vi: "Cay đắng",          label_en: "Bitter",       hint_vi: "Chua chát kéo dài vì cảm giác thất vọng chưa thể buông bỏ.",        hint_en: "Sharp, lingering sourness from unresolved disappointment." },
    { id: "enraged",     quadrant: "red", tier: "intense",  label_vi: "Bùng nổ",           label_en: "Enraged",      hint_vi: "Cơn giận chạm đỉnh cực đại, cần dừng lại ngay để hạ nhiệt.",        hint_en: "Peak rage where pausing to cool down matters most." },

    // ==================== 🟨 YELLOW (36) ====================
    { id: "curious",      quadrant: "yellow", tier: "mild",     label_vi: "Tò mò",               label_en: "Curious",      hint_vi: "Hứng thú muốn tìm hiểu sâu hơn cách mọi thứ vận hành.",            hint_en: "Drawn to explore and understand how something works." },
    { id: "interested",   quadrant: "yellow", tier: "mild",     label_vi: "Hứng thú",            label_en: "Interested",   hint_vi: "Chú tâm tự nhiên vào một chủ đề hay ý tưởng đang mở ra.",          hint_en: "Naturally engaged by an appealing topic or idea." },
    { id: "alert",        quadrant: "yellow", tier: "mild",     label_vi: "Tỉnh táo",            label_en: "Alert",        hint_vi: "Đầu óc sáng rõ, nhận biết nhạy bén những gì quanh mình.",          hint_en: "Awake, clear-headed, and attuned to the moment." },
    { id: "ready",        quadrant: "yellow", tier: "mild",     label_vi: "Sẵn sàng",            label_en: "Ready",        hint_vi: "Cảm thấy mình đã chuẩn bị đủ để bắt đầu bước tiếp theo.",          hint_en: "Prepared and steady to step into what comes next." },
    { id: "pleasant",     quadrant: "yellow", tier: "mild",     label_vi: "Dễ chịu",             label_en: "Pleasant",     hint_vi: "Trạng thái nhẹ nhàng, thoải mái và dễ mở lời kết nối.",            hint_en: "Light, agreeable mood that feels easy to be in." },
    { id: "cheerful",     quadrant: "yellow", tier: "mild",     label_vi: "Vui tươi",            label_en: "Cheerful",     hint_vi: "Năng lượng sáng sủa, mỉm cười dễ dàng với những điều nhỏ.",        hint_en: "Upbeat and bright with effortless warmth." },
    { id: "hopeful",      quadrant: "yellow", tier: "mild",     label_vi: "Hy vọng",             label_en: "Hopeful",      hint_vi: "Nhìn thấy tín hiệu tích cực cho những điều phía trước.",           hint_en: "Seeing real possibility for good things ahead." },
    { id: "open",         quadrant: "yellow", tier: "mild",     label_vi: "Cởi mở",              label_en: "Open",         hint_vi: "Sẵn lòng lắng nghe góc nhìn mới mà không vội phán xét.",           hint_en: "Receptive to new ideas and perspectives without guard." },
    { id: "playful",      quadrant: "yellow", tier: "mild",     label_vi: "Hóm hỉnh",            label_en: "Playful",      hint_vi: "Muốn pha chút nhẹ nhàng, sáng tạo và tiếng cười vào việc làm.",    hint_en: "Lighthearted urge to bring humor and ease into play." },
    { id: "refreshed",    quadrant: "yellow", tier: "mild",     label_vi: "Tươi mới",            label_en: "Refreshed",    hint_vi: "Như vừa được nạp lại pin sau một quãng nghỉ đúng nghĩa.",          hint_en: "Renewed and crisp after genuine rest or fresh air." },
    { id: "proactive",    quadrant: "yellow", tier: "mild",     label_vi: "Chủ động",            label_en: "Proactive",    hint_vi: "Muốn tự tay tạo đà thay vì chờ hoàn cảnh đẩy đi.",                hint_en: "Energized to initiate rather than wait on events." },
    { id: "receptive",    quadrant: "yellow", tier: "mild",     label_vi: "Đón nhận",            label_en: "Receptive",    hint_vi: "Thấy lòng rộng mở để tiếp nhận phản hồi và cơ hội mới.",           hint_en: "Willing to take in feedback, support, or new chances." },
    { id: "optimistic",   quadrant: "yellow", tier: "moderate", label_vi: "Lạc quan",            label_en: "Optimistic",   hint_vi: "Tin tưởng rằng nỗ lực hiện tại sẽ dẫn tới kết quả tốt.",           hint_en: "Confident that current effort leads somewhere good." },
    { id: "focused",      quadrant: "yellow", tier: "moderate", label_vi: "Tập trung cao",       label_en: "Focused",      hint_vi: "Tâm trí gom trọn vào một việc, không bị nhiễu bên ngoài.",         hint_en: "Locked cleanly onto one task with minimal distraction." },
    { id: "engaged",      quadrant: "yellow", tier: "moderate", label_vi: "Cuốn hút",            label_en: "Engaged",      hint_vi: "Hòa mình trọn vẹn vào việc đang làm, quên cả thời gian.",          hint_en: "Deeply absorbed in what you are doing right now." },
    { id: "happy",        quadrant: "yellow", tier: "moderate", label_vi: "Vui vẻ",              label_en: "Happy",        hint_vi: "Niềm vui rõ rệt lan tỏa trong suy nghĩ và năng lượng.",            hint_en: "Clear, warm gladness lifting your whole mood." },
    { id: "confident",    quadrant: "yellow", tier: "moderate", label_vi: "Tự tin",              label_en: "Confident",    hint_vi: "Vững vàng với năng lực và lựa chọn của chính mình.",               hint_en: "Assured in your capability and chosen direction." },
    { id: "excited",      quadrant: "yellow", tier: "moderate", label_vi: "Hào hứng",            label_en: "Excited",      hint_vi: "Mong chờ điều thú vị sắp diễn ra với nhịp tim rộn ràng.",          hint_en: "Eagerly anticipating something rewarding ahead." },
    { id: "proud",        quadrant: "yellow", tier: "moderate", label_vi: "Tự hào",              label_en: "Proud",        hint_vi: "Trân trọng thành quả đạt được bằng công sức thực sự.",              hint_en: "Quietly pleased by effort you genuinely earned." },
    { id: "motivated",    quadrant: "yellow", tier: "moderate", label_vi: "Có động lực",         label_en: "Motivated",    hint_vi: "Cảm thấy rõ lý do muốn bắt tay làm ngay và làm tới nơi.",          hint_en: "Driven by a clear reason to act and follow through." },
    { id: "enthusiastic", quadrant: "yellow", tier: "moderate", label_vi: "Nhiệt tình",          label_en: "Enthusiastic", hint_vi: "Sẵn sàng dồn tâm huyết và năng lượng tươi sáng cho việc chung.",   hint_en: "Showing wholehearted energy and eagerness to help." },
    { id: "creative",     quadrant: "yellow", tier: "moderate", label_vi: "Sáng tạo",            label_en: "Creative",     hint_vi: "Ý tưởng mới nảy nở liên tục, muốn kết nối và thử nghiệm.",         hint_en: "Ideas flowing freely, eager to connect and experiment." },
    { id: "empowered",    quadrant: "yellow", tier: "moderate", label_vi: "Làm chủ",             label_en: "Empowered",    hint_vi: "Cảm thấy mình có đầy đủ tiếng nói và quyền chủ động.",             hint_en: "Feeling capable and firmly in command of your choices." },
    { id: "energized",    quadrant: "yellow", tier: "moderate", label_vi: "Tràn năng lượng",     label_en: "Energized",    hint_vi: "Thân tâm đầy sinh lực, sẵn sàng cho một ngày năng suất.",          hint_en: "Charged with lively stamina and momentum." },
    { id: "inspired",     quadrant: "yellow", tier: "intense",  label_vi: "Đầy cảm hứng",        label_en: "Inspired",     hint_vi: "Một tia sáng lớn thôi thúc bạn sáng tạo hoặc sống đẹp hơn.",       hint_en: "Lit up by a spark that urges you to create or grow." },
    { id: "joyful",       quadrant: "yellow", tier: "intense",  label_vi: "Hân hoan",            label_en: "Joyful",       hint_vi: "Niềm vui dâng tràn sâu từ bên trong, rạng rỡ tự nhiên.",           hint_en: "Deep, radiant delight bubbling up from within." },
    { id: "thrilled",     quadrant: "yellow", tier: "intense",  label_vi: "Phấn khích",          label_en: "Thrilled",     hint_vi: "Cảm giác hồi hộp sung sướng khi chạm tới điều đặc biệt.",          hint_en: "Electric delight at an exciting turn or milestone." },
    { id: "exhilarated",  quadrant: "yellow", tier: "intense",  label_vi: "Thăng hoa",           label_en: "Exhilarated",  hint_vi: "Lâng lâng đầy sống động như vừa vượt qua giới hạn cũ.",            hint_en: "Alive and soaring after a bold leap or breakthrough." },
    { id: "radiant",      quadrant: "yellow", tier: "intense",  label_vi: "Rạng rỡ",             label_en: "Radiant",      hint_vi: "Tinh thần tỏa sáng rõ rệt, lan năng lượng ấm sang người khác.",    hint_en: "Glowing with bright warmth that lifts those around you." },
    { id: "passionate",   quadrant: "yellow", tier: "intense",  label_vi: "Đam mê",              label_en: "Passionate",   hint_vi: "Lửa yêu thích cháy mạnh, muốn sống trọn cho điều mình theo đuổi.", hint_en: "Deeply fired up about something you truly care for." },
    { id: "moved",        quadrant: "yellow", tier: "intense",  label_vi: "Xúc động đẹp",        label_en: "Moved",        hint_vi: "Trái tim rung lên trước một cử chỉ đẹp hay khoảnh khắc ý nghĩa.",  hint_en: "Heart stirred warmly by beauty, kindness, or meaning." },
    { id: "awestruck",    quadrant: "yellow", tier: "intense",  label_vi: "Choáng ngợp",         label_en: "Awestruck",    hint_vi: "Ngỡ ngàng trước vẻ đẹp hoặc quy mô vượt ngoài sức tưởng tượng.",   hint_en: "Breath caught in wonder before something vast or rare." },
    { id: "elated",       quadrant: "yellow", tier: "intense",  label_vi: "Vỡ òa",               label_en: "Elated",       hint_vi: "Hạnh phúc bật lên mạnh mẽ sau một tin vui hoặc kết quả lớn.",      hint_en: "Bursting with triumph and bright celebration." },
    { id: "unstoppable",  quadrant: "yellow", tier: "intense",  label_vi: "Bứt phá",             label_en: "Unstoppable",  hint_vi: "Đà tiến lên quá mạnh, mọi rào cản đều trông có thể vượt qua.",     hint_en: "Riding fierce momentum where obstacles feel solvable." },
    { id: "blissful",     quadrant: "yellow", tier: "intense",  label_vi: "Ngập tràn hạnh phúc", label_en: "Blissful",     hint_vi: "Cảm giác viên mãn rực sáng hiếm có trong từng hơi thở.",           hint_en: "Overflowing with luminous, effortless happiness." },
    { id: "ecstatic",     quadrant: "yellow", tier: "intense",  label_vi: "Cực kỳ sung sức",     label_en: "Ecstatic",     hint_vi: "Đỉnh cao của niềm phấn khởi và sinh lực rực rỡ.",                  hint_en: "Peak joy brimming with exuberant vitality." },

    // ==================== 🟦 BLUE (36) ====================
    { id: "tired",        quadrant: "blue", tier: "mild",     label_vi: "Hơi mệt",         label_en: "Tired",        hint_vi: "Năng lượng thể chất hạ xuống, cơ thể nhắc mình cần nghỉ.",         hint_en: "Energy dipping as your body asks for genuine rest." },
    { id: "sluggish",     quadrant: "blue", tier: "mild",     label_vi: "Uể oải",          label_en: "Sluggish",     hint_vi: "Nhịp cử động và suy nghĩ chậm lại, hơi ngại bắt đầu việc.",        hint_en: "Moving and thinking slowly, resistant to starting." },
    { id: "sleepy",       quadrant: "blue", tier: "mild",     label_vi: "Buồn ngủ",        label_en: "Sleepy",       hint_vi: "Mí mắt nặng dần, cơ thể sẵn sàng cho một giấc nghỉ ngắn.",         hint_en: "Heavy-lidded and ready to drift into recovery." },
    { id: "bored",        quadrant: "blue", tier: "mild",     label_vi: "Chán",            label_en: "Bored",        hint_vi: "Thiếu kích thích hoặc cảm giác ý nghĩa từ việc đang làm.",          hint_en: "Under-stimulated and longing for something engaging." },
    { id: "apathetic",    quadrant: "blue", tier: "mild",     label_vi: "Thờ ơ",           label_en: "Apathetic",    hint_vi: "Lòng tạm thời không còn mặn mà phản ứng trước sự việc.",           hint_en: "Muted indifference toward what is happening around you." },
    { id: "down",         quadrant: "blue", tier: "mild",     label_vi: "Chùng xuống",     label_en: "Down",         hint_vi: "Tâm trạng tụt nhẹ vài nhịp, ít muốn trò chuyện hơn thường lệ.",    hint_en: "A gentle dip in spirits, quieter than usual." },
    { id: "disconnected", quadrant: "blue", tier: "mild",     label_vi: "Lơ đãng",         label_en: "Disconnected", hint_vi: "Ngồi đây nhưng tâm trí như trôi ra khỏi cuộc trò chuyện.",         hint_en: "Physically present while your mind drifts away." },
    { id: "shy",          quadrant: "blue", tier: "mild",     label_vi: "Ngại giao tiếp",  label_en: "Shy",          hint_vi: "Muốn lùi nhẹ lại quan sát trước khi mở lời kết nối.",              hint_en: "Quietly hesitant to step forward socially." },
    { id: "unmotivated",  quadrant: "blue", tier: "mild",     label_vi: "Thiếu động lực",  label_en: "Unmotivated",  hint_vi: "Biết việc cần làm nhưng chưa thấy lực đẩy bên trong.",             hint_en: "Knowing what matters without feeling the spark to act." },
    { id: "uncertain",    quadrant: "blue", tier: "mild",     label_vi: "Lưỡng lự",        label_en: "Uncertain",    hint_vi: "Đứng giữa vài ngã rẽ mà chưa rõ hướng nào thật sự đúng.",          hint_en: "Unsure which path feels right amid mixed signals." },
    { id: "regretful",    quadrant: "blue", tier: "mild",     label_vi: "Tiếc nuối",       label_en: "Regretful",    hint_vi: "Chạnh lòng khi nghĩ mình đã có thể chọn hoặc làm khác đi.",        hint_en: "Quiet ache wishing a past choice had gone differently." },
    { id: "unsettled",    quadrant: "blue", tier: "mild",     label_vi: "Chông chênh",     label_en: "Unsettled",    hint_vi: "Thiếu điểm tựa quen thuộc nên lòng chưa thật sự yên vị.",           hint_en: "Mildly off-balance, missing your usual footing." },
    { id: "disappointed", quadrant: "blue", tier: "moderate", label_vi: "Thất vọng",       label_en: "Disappointed", hint_vi: "Thực tế diễn ra thấp hơn điều bạn đã kỳ vọng và tin tưởng.",       hint_en: "Reality fell short of what you genuinely hoped for." },
    { id: "sad",          quadrant: "blue", tier: "moderate", label_vi: "Buồn bã",         label_en: "Sad",          hint_vi: "Cảm giác mất mát hoặc hụt hẫng khiến lòng dịu buồn sâu lắng.",      hint_en: "Heavy tenderness from loss or an unfulfilled wish." },
    { id: "lonely",       quadrant: "blue", tier: "moderate", label_vi: "Cô đơn",          label_en: "Lonely",       hint_vi: "Thấy thiếu sự thấu hiểu và hiện diện gắn kết thật sự.",             hint_en: "Aching for genuine connection and being truly seen." },
    { id: "withdrawn",    quadrant: "blue", tier: "moderate", label_vi: "Thu mình",        label_en: "Withdrawn",    hint_vi: "Muốn khép lại khoảng riêng để khỏi phải giải thích nhiều.",         hint_en: "Pulling inward to conserve what little energy remains." },
    { id: "discouraged",  quadrant: "blue", tier: "moderate", label_vi: "Nản lòng",        label_en: "Discouraged",  hint_vi: "Mất dần niềm tin vào tiến bộ sau vài lần chưa như ý.",             hint_en: "Losing heart after setbacks slowed your momentum." },
    { id: "guilty",       quadrant: "blue", tier: "moderate", label_vi: "Tự trách",        label_en: "Guilty",       hint_vi: "Day dứt vì thấy hành động của mình chưa đúng với giá trị riêng.",  hint_en: "Feeling you fell short of your own standards or care." },
    { id: "ashamed",      quadrant: "blue", tier: "moderate", label_vi: "Xấu hổ",          label_en: "Ashamed",      hint_vi: "Muốn giấu mình đi vì sợ người khác nhìn thấy điểm chưa ổn.",       hint_en: "Shrinking back under harsh fear of being seen as flawed." },
    { id: "neglected",    quadrant: "blue", tier: "moderate", label_vi: "Tủi thân",        label_en: "Neglected",    hint_vi: "Cảm giác công sức hay sự hiện diện của mình chưa được để tâm.",    hint_en: "Hurting quietly from feeling overlooked or uncared for." },
    { id: "fatigued",     quadrant: "blue", tier: "moderate", label_vi: "Mệt nhoài",       label_en: "Fatigued",     hint_vi: "Cả thể chất lẫn tinh thần đều mỏi rã sau một chặng kéo dài.",      hint_en: "Worn down across both body and mind after sustained effort." },
    { id: "pessimistic",  quadrant: "blue", tier: "moderate", label_vi: "Bi quan",         label_en: "Pessimistic",  hint_vi: "Lăng kính nghiêng hẳn về phía khó khăn và rủi ro sắp tới.",        hint_en: "Defaulting to expect the worst possible outcome." },
    { id: "alienated",    quadrant: "blue", tier: "moderate", label_vi: "Lạc lõng",        label_en: "Alienated",    hint_vi: "Đứng giữa đám đông nhưng thấy mình không thật sự thuộc về.",       hint_en: "Feeling out of place even when surrounded by people." },
    { id: "heavy",        quadrant: "blue", tier: "moderate", label_vi: "Nặng trĩu",       label_en: "Heavy",        hint_vi: "Như mang một khối nặng âm ỉ trong ngực chưa nói thành lời.",       hint_en: "Carrying a dense, unspoken weight in your chest." },
    { id: "exhausted",    quadrant: "blue", tier: "intense",  label_vi: "Kiệt sức",        label_en: "Exhausted",    hint_vi: "Pin đã về đáy, ngay cả việc nhỏ cũng cần rất nhiều sức.",          hint_en: "Completely depleted; even small tasks feel monumental." },
    { id: "drained",      quadrant: "blue", tier: "intense",  label_vi: "Cạn kiệt",        label_en: "Drained",      hint_vi: "Không còn dư năng lượng cảm xúc để trao đi hay xử lý thêm.",       hint_en: "Emptied out emotionally with nothing left to pour." },
    { id: "empty",        quadrant: "blue", tier: "intense",  label_vi: "Trống rỗng",      label_en: "Empty",        hint_vi: "Cảm giác hụt sâu bên trong, không buồn rõ cũng chẳng vui.",        hint_en: "Hollow inside where feeling and color seem absent." },
    { id: "helpless",     quadrant: "blue", tier: "intense",  label_vi: "Bất lực",         label_en: "Helpless",     hint_vi: "Thấy mình không còn cách nào tác động lên tình huống hiện tại.",   hint_en: "Feeling powerless to change a painful circumstance." },
    { id: "heartbroken",  quadrant: "blue", tier: "intense",  label_vi: "Đau lòng",        label_en: "Heartbroken",  hint_vi: "Nỗi đau sâu sắc sau một sự chia xa hoặc đổ vỡ quan trọng.",       hint_en: "Deep ache after a significant loss or rupture." },
    { id: "hopeless",     quadrant: "blue", tier: "intense",  label_vi: "Tuyệt vọng",      label_en: "Hopeless",     hint_vi: "Tạm thời không nhìn thấy ánh sáng hay lối ra nào phía trước.",     hint_en: "Unable to see a path forward right now." },
    { id: "despondent",   quadrant: "blue", tier: "intense",  label_vi: "Suy sụp",         label_en: "Despondent",   hint_vi: "Tinh thần chìm rất sâu, cần sự nâng đỡ nhẹ nhàng từ bên ngoài.",   hint_en: "Low and defeated, deeply needing gentle support." },
    { id: "numb",         quadrant: "blue", tier: "intense",  label_vi: "Tê liệt cảm xúc", label_en: "Numb",         hint_vi: "Tâm trí tự ngắt cảm giác để bảo vệ khỏi sự quá tải kéo dài.",      hint_en: "Shutting down feeling as a shield against overload." },
    { id: "isolated",     quadrant: "blue", tier: "intense",  label_vi: "Cô độc",          label_en: "Isolated",     hint_vi: "Cảm thấy hoàn toàn tách biệt, khó chạm tới ai để chia sẻ.",        hint_en: "Feeling profoundly cut off from everyone around you." },
    { id: "wounded",      quadrant: "blue", tier: "intense",  label_vi: "Tổn thương sâu",  label_en: "Wounded",      hint_vi: "Một vết chạm đau sâu cần thời gian và sự dịu dàng để lành.",       hint_en: "Carrying a deep emotional bruise needing tender care." },
    { id: "spent",        quadrant: "blue", tier: "intense",  label_vi: "Quá sức",         label_en: "Spent",        hint_vi: "Đã dùng hết nguồn lực cuối cùng sau một đợt gắng sức dài.",        hint_en: "Having given the very last reserve of your strength." },
    { id: "despair",      quadrant: "blue", tier: "intense",  label_vi: "Bế tắc sâu",      label_en: "Despair",      hint_vi: "Cơn trũng nặng nhất — hãy tìm một người tin cậy ở cạnh bạn.",      hint_en: "At a deep low—reaching out for someone steady helps." },

    // ==================== 🟩 GREEN (36) ====================
    { id: "relieved",      quadrant: "green", tier: "mild",     label_vi: "Nhẹ nhõm",         label_en: "Relieved",      hint_vi: "Thở phào vì một gánh lo hoặc áp lực vừa được đặt xuống.",          hint_en: "Breathing easier now that a worry or burden passed." },
    { id: "at-ease",       quadrant: "green", tier: "mild",     label_vi: "Dễ thở",           label_en: "At ease",       hint_vi: "Không còn gồng mình, nhịp sống quanh bạn trở nên vừa vặn.",        hint_en: "Unrushed comfort with no need to brace yourself." },
    { id: "comfortable",   quadrant: "green", tier: "mild",     label_vi: "Thoải mái",        label_en: "Comfortable",   hint_vi: "Thấy an lành trong chính không gian và con người hiện tại.",       hint_en: "Settled snugly in your body, place, and company." },
    { id: "mellow",        quadrant: "green", tier: "mild",     label_vi: "Thả lỏng",         label_en: "Mellow",        hint_vi: "Dịu dàng hạ tốc độ, để mọi thứ trôi qua mềm mại hơn.",             hint_en: "Softly relaxed and unbothered by minor ripples." },
    { id: "grounded",      quadrant: "green", tier: "mild",     label_vi: "Vững chân",        label_en: "Grounded",      hint_vi: "Đứng vững trong hiện tại, không bị suy nghĩ kéo bay đi.",          hint_en: "Rooted firmly in the present rather than racing thoughts." },
    { id: "calm",          quadrant: "green", tier: "mild",     label_vi: "Êm ả",             label_en: "Calm",          hint_vi: "Nhịp tim và hơi thở đều đặn, lòng ít sóng gió.",                   hint_en: "Even breath and quiet nerves without inner turbulence." },
    { id: "unhurried",     quadrant: "green", tier: "mild",     label_vi: "Không vội vã",     label_en: "Unhurried",     hint_vi: "Cho phép mình làm từng việc thong dong đúng nhịp tự nhiên.",       hint_en: "Moving gently at a pace that honors your breath." },
    { id: "soothed",       quadrant: "green", tier: "mild",     label_vi: "Dịu lại",          label_en: "Soothed",       hint_vi: "Cơn căng thẳng vừa được vỗ về và lắng xuống rõ rệt.",              hint_en: "Softened and comforted after a tense moment." },
    { id: "accepting",     quadrant: "green", tier: "mild",     label_vi: "Chấp nhận",        label_en: "Accepting",     hint_vi: "Thôi kháng cự với những điều vốn nằm ngoài tầm kiểm soát.",        hint_en: "Making quiet peace with what simply is right now." },
    { id: "satisfied",     quadrant: "green", tier: "mild",     label_vi: "Vừa đủ",           label_en: "Satisfied",     hint_vi: "Thấy ổn và đủ với kết quả hiện tại, không cần cố thêm nữa.",       hint_en: "Content with what is done, without chasing more." },
    { id: "quiet",         quadrant: "green", tier: "mild",     label_vi: "Tĩnh lặng",        label_en: "Quiet",         hint_vi: "Ưa chuộng khoảng không ít tiếng ồn để lắng nghe bên trong.",       hint_en: "Resting in gentle stillness free of outside noise." },
    { id: "easygoing",     quadrant: "green", tier: "mild",     label_vi: "Thong thả",        label_en: "Easygoing",     hint_vi: "Nhẹ nhàng đón nhận thay đổi nhỏ mà không bị căng cứng.",           hint_en: "Taking small shifts in stride with soft flexibility." },
    { id: "relaxed",       quadrant: "green", tier: "moderate", label_vi: "Thư thái",         label_en: "Relaxed",       hint_vi: "Cơ thể buông hết căng thẳng, đầu óc nhẹ như mây.",                hint_en: "Muscles unclenched and mind resting wide open." },
    { id: "reflective",    quadrant: "green", tier: "moderate", label_vi: "Lắng đọng",        label_en: "Reflective",    hint_vi: "Muốn chậm lại để soi chiếu và hiểu sâu hơn điều vừa qua.",        hint_en: "Pausing thoughtfully to understand what just unfolded." },
    { id: "thoughtful",    quadrant: "green", tier: "moderate", label_vi: "Chiêm nghiệm",     label_en: "Thoughtful",    hint_vi: "Đang ấp ủ những suy nghĩ chín chắn và tinh tế cho bản thân.",      hint_en: "Turning ideas over with gentle, unhurried depth." },
    { id: "content",       quadrant: "green", tier: "moderate", label_vi: "Hài lòng",         label_en: "Content",       hint_vi: "Thấy trọn vẹn yên ổn với cuộc sống mình đang có hôm nay.",         hint_en: "Quietly happy with life just as it sits today." },
    { id: "warm",          quadrant: "green", tier: "moderate", label_vi: "Ấm áp",            label_en: "Warm",          hint_vi: "Có cảm giác gần gũi, dễ mến lan nhẹ trong lồng ngực.",             hint_en: "Tender glow of affection and simple human closeness." },
    { id: "secure",        quadrant: "green", tier: "moderate", label_vi: "An tâm",           label_en: "Secure",        hint_vi: "Tin tưởng mình có đủ điểm tựa để đi qua những thay đổi.",          hint_en: "Steady assurance that you are supported and okay." },
    { id: "balanced",      quadrant: "green", tier: "moderate", label_vi: "Cân bằng",         label_en: "Balanced",      hint_vi: "Công việc, nghỉ ngơi và cảm xúc đang ở điểm giao hài hòa.",        hint_en: "Effort, rest, and feeling sitting in healthy harmony." },
    { id: "compassionate", quadrant: "green", tier: "moderate", label_vi: "Thấu cảm",         label_en: "Compassionate", hint_vi: "Mềm lòng nhìn nỗi khó của mình và người khác bằng sự dịu dàng.",   hint_en: "Meeting pain—yours or another's—with gentle kindness." },
    { id: "connected",     quadrant: "green", tier: "moderate", label_vi: "Gần gũi",          label_en: "Connected",     hint_vi: "Cảm nhận rõ sợi dây đồng điệu với người thân hoặc chính mình.",    hint_en: "Feeling truly in tune with someone or yourself." },
    { id: "appreciative",  quadrant: "green", tier: "moderate", label_vi: "Trân trọng",       label_en: "Appreciative",  hint_vi: "Nhìn rõ giá trị của những điều giản dị đang hiện diện.",           hint_en: "Noticing the quiet worth of ordinary blessings." },
    { id: "centered",      quadrant: "green", tier: "moderate", label_vi: "Vững chãi",        label_en: "Centered",      hint_vi: "Tâm không bị xô lệch dù xung quanh có bận rộn tới đâu.",           hint_en: "Anchored inside even while life hums loudly around you." },
    { id: "restful",       quadrant: "green", tier: "moderate", label_vi: "Được hồi phục",    label_en: "Restful",       hint_vi: "Thật sự được chữa lành và nạp sâu từ bên trong.",                  hint_en: "Soaking in deep, restorative quietude." },
    { id: "peaceful",      quadrant: "green", tier: "intense",  label_vi: "Bình an",          label_en: "Peaceful",      hint_vi: "Sâu trong lòng hoàn toàn yên tĩnh, không vướng bận hay kháng cự.", hint_en: "Deep inner stillness free from struggle or noise." },
    { id: "grateful",      quadrant: "green", tier: "intense",  label_vi: "Biết ơn",          label_en: "Grateful",      hint_vi: "Lòng tràn đầy cảm kích trước những gì cuộc sống đã trao tặng.",    hint_en: "Heart brimming with thankfulness for what is here." },
    { id: "loving",        quadrant: "green", tier: "intense",  label_vi: "Yêu thương",       label_en: "Loving",        hint_vi: "Mở rộng trái tim trao đi sự nâng niu không điều kiện.",            hint_en: "Overflowing with tender care and deep affection." },
    { id: "fulfilled",     quadrant: "green", tier: "intense",  label_vi: "Đủ đầy",           label_en: "Fulfilled",     hint_vi: "Cảm giác cuộc sống đang chạm đúng ý nghĩa sâu xa nhất.",           hint_en: "Rich sense that your days match what matters most." },
    { id: "serene",        quadrant: "green", tier: "intense",  label_vi: "Tĩnh tại",         label_en: "Serene",        hint_vi: "Mặt hồ tâm trí phẳng lặng tuyệt đối và trong vắt.",                hint_en: "Glass-calm clarity untouched by passing clouds." },
    { id: "tranquil",      quadrant: "green", tier: "intense",  label_vi: "Thanh thản",       label_en: "Tranquil",      hint_vi: "Nhẹ tênh, không còn điều gì níu kéo sự yên bình lúc này.",         hint_en: "Unburdened tranquility wrapping mind and breath." },
    { id: "safe",          quadrant: "green", tier: "intense",  label_vi: "An toàn trọn vẹn", label_en: "Safe",          hint_vi: "Được che chở hoàn toàn để là chính mình mà không sợ hãi.",         hint_en: "Wholly protected to be yourself without armor." },
    { id: "whole",         quadrant: "green", tier: "intense",  label_vi: "Trọn vẹn",         label_en: "Whole",         hint_vi: "Cảm thấy mọi mảnh ghép bên trong đều đang hòa hợp làm một.",       hint_en: "Complete inside, with nothing missing or split." },
    { id: "carefree",      quadrant: "green", tier: "intense",  label_vi: "Thảnh thơi",       label_en: "Carefree",      hint_vi: "Khoảng thời gian hiếm hoi không lo toan, nhẹ như gió.",            hint_en: "Floating lightly free of obligation or worry." },
    { id: "harmonious",    quadrant: "green", tier: "intense",  label_vi: "Hòa hợp",          label_en: "Harmonious",    hint_vi: "Mọi vai trò và mối quan hệ đang ngân cùng một nhịp đẹp.",          hint_en: "Inner life and surroundings humming in gentle accord." },
    { id: "present",       quadrant: "green", tier: "intense",  label_vi: "Hiện diện sâu",    label_en: "Present",       hint_vi: "Đang sống trọn 100% ở ngay giây phút này, không quá khứ hay tương lai.", hint_en: "Fully anchored in this single breath and moment." },
    { id: "blessed",       quadrant: "green", tier: "intense",  label_vi: "Phúc lành",        label_en: "Blessed",       hint_vi: "Cảm giác được ưu ái một cách khiêm nhường và sâu lắng.",           hint_en: "Humbled warmth at feeling deeply fortunate." }
  ];

  const SVGS = {
    checkBox: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3.2" y="3.2" width="13.6" height="13.6" rx="3"/><path d="M6.8 10.2l2.3 2.3 4.4-4.8"/></svg>`,
    journal: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5.2 3.2h9.6a1.4 1.4 0 011.4 1.4v10.8a1.4 1.4 0 01-1.4 1.4H5.2a1.4 1.4 0 01-1.4-1.4V4.6a1.4 1.4 0 011.4-1.4z"/><path d="M7.2 3.2v13.6M9.8 7.2h3.8M9.8 10.4h3.8"/></svg>`,
    reviewWeek: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="14" height="13" rx="2.2"/><path d="M3 8h14M6.8 2.5v2.6M13.2 2.5v2.6M7.6 8v9M12.4 8v9"/></svg>`,
    reviewMonth: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15.6 12.5A6.3 6.3 0 017.5 4.4a6.4 6.4 0 108.1 8.1z"/></svg>`,
    reviewQuarter: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="10" r="7"/><path d="M10 3v14M3 10h14"/><path d="M10 3a7 7 0 017 7h-7z" fill="currentColor" fill-opacity="0.22" stroke="none"/></svg>`,
    reviewYear: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2.4l1.9 5.3 5.3 1.9-5.3 1.9-1.9 5.3-1.9-5.3-5.3-1.9 5.3-1.9z"/><path d="M15.8 3.2v2.2M14.7 4.3h2.2"/></svg>`,
    star: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M10 2.7l2.2 4.5 5 .7-3.6 3.5.9 4.9L10 14l-4.5 2.3.9-4.9-3.6-3.5 5-.7z"/></svg>`,
    starFill: `<svg class="ui-svg" viewBox="0 0 20 20" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"><path d="M10 2.7l2.2 4.5 5 .7-3.6 3.5.9 4.9L10 14l-4.5 2.3.9-4.9-3.6-3.5 5-.7z"/></svg>`,
    grid: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="5.5" height="5.5" rx="1.2"/><rect x="11.5" y="3" width="5.5" height="5.5" rx="1.2"/><rect x="3" y="11.5" width="5.5" height="5.5" rx="1.2"/><rect x="11.5" y="11.5" width="5.5" height="5.5" rx="1.2"/></svg>`,
    plus: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M10 4.5v11M4.5 10h11"/></svg>`,
    chevronLeft: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5.5L7.5 10l4.5 4.5"/></svg>`,
    chevronRight: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M8 5.5l4.5 4.5L8 14.5"/></svg>`,
    chevronDown: `<svg class="ui-svg fluent-select-chevron" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8l4 4 4-4"/></svg>`,
    expand: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12.5 3.5h4v4M7.5 16.5h-4v-4M16.5 3.5L11.5 8.5M3.5 16.5l5-5"/></svg>`,
    shrink: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M11.5 8.5h4v-4M8.5 11.5h-4v4M15.5 4.5l-4 4M4.5 15.5l4-4"/></svg>`,
    trash: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3.8 5.5h12.4M7.8 5.5V4a1 1 0 011-1h2.4a1 1 0 011 1v1.5M5.5 5.5l.8 10.5a1.2 1.2 0 001.2 1.1h5a1.2 1.2 0 001.2-1.1l.8-10.5"/></svg>`,
    mic: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="7.4" y="3" width="5.2" height="8.5" rx="2.6"/><path d="M4.8 9.8a5.2 5.2 0 0010.4 0M10 15v2.4M7.4 17.4h5.2"/></svg>`,
    image: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3.8" width="14" height="12.4" rx="2"/><circle cx="7.4" cy="8" r="1.3"/><path d="M4.2 14.4l3.8-3.8 2.6 2.5 2.4-2.4 2.8 3.7"/></svg>`,
    arrowUpRight: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 14L14 6M7.5 6H14v6.5"/></svg>`,
    sparkle: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2.5l1.6 4.4L16 8.5l-4.4 1.6L10 14.5l-1.6-4.4L4 8.5l4.4-1.6z"/><path d="M15.5 13l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/></svg>`,
    copy: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="7" width="9.5" height="9.5" rx="1.8"/><path d="M13 7V5.2A1.7 1.7 0 0011.3 3.5H5.2A1.7 1.7 0 003.5 5.2v6.1A1.7 1.7 0 005.2 13H7"/></svg>`,
    wheel: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="10" r="7"/><path d="M10 3v14M3 10h14M5 5l10 10M15 5L5 15"/></svg>`,
    edit: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M13.8 3.5a1.8 1.8 0 012.5 2.5L7 15.3l-3.5.9.9-3.5 9.4-9.2z"/></svg>`,
    heart: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 16.2s-6-3.7-6-8a3.4 3.4 0 016-2.2 3.4 3.4 0 016 2.2c0 4.3-6 8-6 8z"/></svg>`,
    compass: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="10" r="7"/><polygon points="12.8,7.2 11.2,11.2 7.2,12.8 8.8,8.8"/></svg>`,
    close: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5.5 5.5l9 9M14.5 5.5l-9 9"/></svg>`,
    target: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="10" r="7"/><circle cx="10" cy="10" r="4"/><circle cx="10" cy="10" r="1.4" fill="currentColor" stroke="none"/></svg>`,
    trophy: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3.5h8v4.2a4 4 0 01-8 0V3.5z"/><path d="M6 5H3.5v1.6a2.5 2.5 0 002.5 2.5M14 5h2.5v1.6a2.5 2.5 0 01-2.5 2.5"/><path d="M10 11.7v3.8M7.2 15.5h5.6"/></svg>`,
    sliders: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 6h3.5M11 6h5.5M3.5 14h6.5M14 14h2.5"/><circle cx="9" cy="6" r="1.8"/><circle cx="12" cy="14" r="1.8"/></svg>`,
    inbox: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3.2 11.5L5.2 4.5h9.6l2 7v4a1.4 1.4 0 01-1.4 1.4H4.6a1.4 1.4 0 01-1.4-1.4v-4z"/><path d="M3.2 11.5h4l1.3 2h3l1.3-2h4"/></svg>`,
    mirror: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="10" cy="9.2" rx="5.2" ry="6.2"/><path d="M8 6.8l2.6-2.4M7.6 10.2l4.4-4M7.2 17h5.6M10 15.4V17"/></svg>`,
    shield: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2.8l5.8 2.4v4.4c0 3.7-2.4 6.4-5.8 7.6-3.4-1.2-5.8-3.9-5.8-7.6V5.2L10 2.8z"/></svg>`,
    moon: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15.8 12.6A6.5 6.5 0 017.4 4.2a6.6 6.6 0 108.4 8.4z"/></svg>`,
    sunset: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3.2v3.2M8.3 5l1.7 1.7L11.7 5"/><path d="M5.4 13.4a4.6 4.6 0 019.2 0"/><path d="M2.8 13.4h14.4M5.2 16.4h9.6"/><path d="M4.2 8.2l1.1 1.1M15.8 8.2l-1.1 1.1"/></svg>`,
    sprout: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 16.8V9.2"/><path d="M10 9.6C10 6.2 7.2 4 3.8 4c0 3.4 2.2 5.6 6.2 5.6z"/><path d="M10 11.4c0-3 2.5-5.2 6.2-5.2 0 3.2-2.2 5.2-6.2 5.2z"/></svg>`,
    pin: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12.4 3.6l4 4-2.2 2.2.8 3.6-2.4-1.2-3.4 3.4-1.2-1.2 3.4-3.4-1.2-2.4 3.6.8z"/><path d="M6.8 13.2L3.5 16.5"/></svg>`
  };

  const TODAY = todayISO();
  const state = {
    mode: "work", // "work" | "reflect"
    reflectView: "daily", // daily | week | month | quarter | year | lessons | pixels
    currentDate: TODAY,
    pixelYear: Number(TODAY.slice(0, 4)),
    reviewCursors: {
      week: isoWeekParts(TODAY).key,
      month: TODAY.slice(0, 7),
      quarter: `${TODAY.slice(0, 4)}-Q${Math.ceil(Number(TODAY.slice(5, 7)) / 3)}`,
      year: TODAY.slice(0, 4)
    },
    dayBundle: null,
    monthDays: {},
    customEmotions: [],
    todayQuadrant: "",
    todayNoteCount: 0,
    starredCount: 0,
    totalDays: 0,
    migrationPreview: null,
    migrateBannerDismissed: false,
    expandedNoteId: null,
    searchQuery: "",
    searchResults: null,
    searchTimer: null,
    reflectLoadSeq: 0,
    taskBarNoteId: null,
    drawerOpen: false,
    lessonsQuery: "",
    lessonsArea: "all",
    lessonsQuadrant: "all",
    lessonsCache: [],
    pixelsCache: null,
    dirtyDate: null,
    saveTimer: null,
    isSaving: false,
    lastPaperColor: "cream",
    eveningWrapupOpen: false,
    eveningPromptEditorOpen: false
  };

  // =========================================================================
  // CORE HELPERS & API
  // =========================================================================
  function bridge() { return window.LocalTodoBridge || null; }
  function isEn() { return window.TodoI18n ? window.TodoI18n.getLang() === "en" : (document.documentElement.lang !== "vi"); }
  function L(vi, en) { return isEn() ? en : vi; }
  function isDark() { return document.body.dataset.theme === "dark"; }
  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function normSearch(str) {
    return String(str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase()
      .trim();
  }
  function getAreaLabel(areaOrId) {
    const id = typeof areaOrId === "string" ? areaOrId : (areaOrId && areaOrId.id);
    if (id && bridge()?.getGoalAreaLabel) {
      return bridge().getGoalAreaLabel(id);
    }
    if (areaOrId && typeof areaOrId === "object" && areaOrId.name) return areaOrId.name;
    return String(id || "");
  }
  function getLifeAreas() {
    const raw = bridge()?.getState()?.lifeAreas || [];
    return raw.map((a) => ({ ...a, name: getAreaLabel(a) }));
  }
  function getAreaColor(a) {
    return THEME_HEX[a?.color] || a?.color || "#2564cf";
  }
  function showToast(msg, isError = false) {
    if (bridge()?.showToast) {
      bridge().showToast(msg, isError);
      return;
    }
    const host = document.getElementById("toast-container");
    if (!host) return;
    const el = document.createElement("div");
    el.className = "toast" + (isError ? " error" : "");
    el.textContent = msg;
    host.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  function isCloudMode() {
    return Boolean(window.PersonalOSAuth && window.PersonalOSAuth.isCloudMode());
  }

  async function diaryApi(path, opts = {}) {
    const isFormData = typeof FormData !== "undefined" && opts.body instanceof FormData;
    const baseHeaders = isFormData ? {} : { "Content-Type": "application/json" };
    const fetchOpts = {
      ...opts,
      headers: { ...baseHeaders, ...(opts.headers || {}) }
    };
    const res = window.PersonalOSAuth && typeof window.PersonalOSAuth.authenticatedFetch === "function"
      ? await window.PersonalOSAuth.authenticatedFetch(path, fetchOpts)
      : await fetch(path, fetchOpts);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    return data;
  }

  function allMoodWords() {
    const seen = new Set(PRESET_MOOD_WORDS.map((w) => w.id));
    const extras = (state.customEmotions || []).filter((c) => c && c.id && !seen.has(c.id));
    return [...PRESET_MOOD_WORDS, ...extras];
  }

  function emoLabel(em) {
    if (!em) return "";
    const preset = PRESET_MOOD_WORDS.find((w) => w.id === em.id);
    if (preset) return isEn() ? preset.label_en : preset.label_vi;
    return isEn()
      ? (em.label_en || em.label || em.label_vi || "")
      : (em.label_vi || em.label || em.label_en || "");
  }

  function emoHint(em) {
    if (!em) return "";
    return isEn() ? (em.hint_en || em.hint_vi || "") : (em.hint_vi || em.hint_en || "");
  }

  function assetUrl(src) {
    const s = String(src || "");
    if (!s) return "";
    if (s.startsWith("data:") || s.startsWith("blob:") || s.startsWith("http://") || s.startsWith("https://")) return s;
    const apiPath = s.startsWith("/api/") ? s : `/api/diary/assets/${s.replace(/^\/+/, "")}`;
    return window.PersonalOSStatic && typeof window.PersonalOSStatic.resolveAssetUrl === "function"
      ? window.PersonalOSStatic.resolveAssetUrl(apiPath)
      : apiPath;
  }

  function isNoteMeaningful(n) {
    if (!n) return false;
    return Boolean(
      (n.title || "").trim() ||
      (n.content_md || "").trim() ||
      (n.lesson_text || "").trim() ||
      (n.emotions && n.emotions.length) ||
      (n.images && n.images.length)
    );
  }

  function autoResize(ta) {
    if (!ta) return;
    const isLesson = ta.classList.contains("note-lesson-input");
    ta.style.height = "auto";
    ta.style.height = `${Math.max(ta.scrollHeight + 2, isLesson ? 40 : 64)}px`;
  }

  function focusLiteEditor(selector) {
    const el = document.querySelector(selector);
    if (!el) return;
    if (typeof el.__lmdEnterEdit === "function") el.__lmdEnterEdit();
    else el.focus();
  }

  function formatDateHeading(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    const compact = window.innerWidth <= 768;
    const sameYear = String(y) === TODAY.slice(0, 4);
    if (isEn()) {
      const days = compact
        ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
        : ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
      const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      return compact
        ? `${days[dt.getUTCDay()]}, ${months[m - 1]} ${d}${sameYear ? "" : `, ${y}`}`
        : `${days[dt.getUTCDay()]}, ${months[m - 1]} ${d}, ${y}`;
    }
    const days = compact
      ? ["CN", "T2", "T3", "T4", "T5", "T6", "T7"]
      : ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
    if (compact) {
      return `${days[dt.getUTCDay()]}, ${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}${sameYear ? "" : `/${y}`}`;
    }
    return `${days[dt.getUTCDay()]}, ${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${y}`;
  }

  function pickNextPaperColor(excludedColors) {
    const allIds = PAPER_COLORS.map((p) => p.id);
    const rawList = Array.isArray(excludedColors)
      ? excludedColors
      : excludedColors
        ? [excludedColors]
        : [];
    const excluded = new Set(
      rawList
        .map((c) => (typeof c === "string" ? c.trim().toLowerCase() : ""))
        .filter((c) => allIds.includes(c))
    );
    let pool = allIds.filter((id) => !excluded.has(id));
    if (!pool.length) {
      const first = rawList.find((c) => allIds.includes(c));
      pool = first ? allIds.filter((id) => id !== first) : allIds;
    }
    const picked = pool[Math.floor(Math.random() * pool.length)] || "cream";
    state.lastPaperColor = picked;
    return picked;
  }

  function getAdjacentNoteColorsForInsert(existing) {
    if (!existing || !existing.length) {
      return state.lastPaperColor ? [state.lastPaperColor] : [];
    }
    const colors = [];
    if (existing[0]?.paper_color) colors.push(existing[0].paper_color);

    const deskEl = document.querySelector(".notes-desk:not(.single-note)");
    if (deskEl) {
      const cols = getComputedStyle(deskEl)
        .gridTemplateColumns.split(" ")
        .filter((t) => t && t !== "none").length;
      if (cols > 1 && existing[cols - 1]?.paper_color) {
        colors.push(existing[cols - 1].paper_color);
      }
    }
    return colors;
  }

  // =========================================================================
  // AUTO-SAVE (600ms debounce + Ctrl+S + Safe Flush + beforeunload sendBeacon)
  // =========================================================================
  function updateSaveStatusIndicator(text, saving = false) {
    const el = document.getElementById("diary-save-pill");
    if (!el) return;
    el.textContent = text;
    el.classList.toggle("is-saving", saving);
  }

  function scheduleDaySave() {
    if (!state.dayBundle) return;
    state.dirtyDate = state.dayBundle.date;
    updateSaveStatusIndicator(I18n ? I18n.t("diarySaving") : L("Đang lưu...", "Saving..."), true);
    if (state.saveTimer) clearTimeout(state.saveTimer);
    state.saveTimer = setTimeout(() => {
      flushDaySave();
    }, 600);
  }

  async function flushDaySave() {
    if (state.saveTimer) {
      clearTimeout(state.saveTimer);
      state.saveTimer = null;
    }
    if (!state.dirtyDate || !state.dayBundle || state.dayBundle.date !== state.dirtyDate) {
      state.dirtyDate = null;
      return;
    }
    const targetDate = state.dirtyDate;
    const notesSnapshot = (state.dayBundle.notes || []).filter(isNoteMeaningful);
    state.dirtyDate = null;
    state.isSaving = true;
    try {
      const res = await diaryApi(`/api/diary/day/${targetDate}`, {
        method: "PUT",
        body: JSON.stringify({ notes: notesSnapshot })
      });
      if (res.day_summary) {
        state.monthDays[targetDate] = res.day_summary;
      } else {
        delete state.monthDays[targetDate];
      }
      if (targetDate === TODAY) {
        state.todayQuadrant = res.day_summary?.primary_quadrant || "";
        state.todayNoteCount = res.day_summary?.note_count || 0;
      }
      refreshCountsFromNotes();
      window.DiaryReviews?.invalidateCache?.();
      updateSaveStatusIndicator(I18n ? I18n.t("diarySaved") : L("Đã lưu", "Saved"), false);
      mountSidebarSwitcherAndNav();
      syncMyDayReflectChip();
    } catch (err) {
      updateSaveStatusIndicator(L("Lỗi lưu", "Save error"), false);
      showToast(err.message, true);
    } finally {
      state.isSaving = false;
    }
  }

  function refreshCountsFromNotes() {
    if (!state.dayBundle) return;
    if (state.dayBundle.date === TODAY) {
      state.todayNoteCount = (state.dayBundle.notes || []).filter(isNoteMeaningful).length;
    }
  }

  window.addEventListener("beforeunload", () => {
    if (state.dirtyDate && state.dayBundle && state.dayBundle.date === state.dirtyDate && navigator.sendBeacon) {
      const meaningful = (state.dayBundle.notes || []).filter(isNoteMeaningful);
      const blob = new Blob([JSON.stringify({ notes: meaningful })], { type: "application/json" });
      navigator.sendBeacon(`/api/diary/day/${state.dirtyDate}`, blob);
      state.dirtyDate = null;
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      if (state.dirtyDate) flushDaySave();
      window.DiaryReviews?.flushReviewSave?.();
    }
  });

  // =========================================================================
  // LITE MARKDOWN PARSER & SHARED CLICK-TO-EDIT EDITOR BAR
  // =========================================================================
  function renderLiteInline(raw) {
    let s = esc(raw);
    const codes = [];
    s = s.replace(/`([^`\n]+)`/g, (_, code) => {
      const idx = codes.push(`<code class="lmd-code">${code}</code>`) - 1;
      return `\u0000CODE${idx}\u0000`;
    });
    s = s.replace(/\[([^\]]+)\]\(((?:https?:\/\/|mailto:)[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    s = s.replace(/==([^=\n]+)==/g, '<mark class="paper-hl">$1</mark>');
    s = s.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, "$1<em>$2</em>");
    s = s.replace(/\u0000CODE(\d+)\u0000/g, (_, i) => codes[Number(i)] || "");
    return s;
  }

  function renderLiteMarkdown(md) {
    const src = String(md || "");
    if (!src.trim()) return "";
    const lines = src.split(/\r?\n/);
    const out = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) { i++; continue; }

      const hMatch = line.match(/^\s*#{1,6}\s+(.+)$/);
      if (hMatch) {
        out.push(`<h3 class="lmd-h3">${renderLiteInline(hMatch[1])}</h3>`);
        i++;
        continue;
      }

      if (/^\s*>\s?/.test(line)) {
        const qLines = [];
        while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
          qLines.push(renderLiteInline(lines[i].replace(/^\s*>\s?/, "")));
          i++;
        }
        out.push(`<blockquote class="lmd-quote">${qLines.join("<br>")}</blockquote>`);
        continue;
      }

      if (/^\s*-\s+\[[ xX]\]\s*/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*-\s+\[[ xX]\]\s*/.test(lines[i])) {
          const m = lines[i].match(/^\s*-\s+\[([ xX])\]\s*(.*)$/);
          const checked = m[1].toLowerCase() === "x";
          items.push(
            `<li class="lmd-todo-item ${checked ? "done" : ""}">` +
              `<button type="button" class="lmd-chk-btn ${checked ? "checked" : ""}" data-lmd-line="${i}" aria-pressed="${checked}">${checked ? "✓" : ""}</button>` +
              `<span class="lmd-todo-txt">${renderLiteInline(m[2])}</span>` +
            `</li>`
          );
          i++;
        }
        out.push(`<ul class="lmd-todo-list">${items.join("")}</ul>`);
        continue;
      }

      if (/^\s*[-*]\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*[-*]\s+/.test(lines[i]) && !/^\s*-\s+\[[ xX]\]\s*/.test(lines[i])) {
          items.push(`<li>${renderLiteInline(lines[i].replace(/^\s*[-*]\s+/, ""))}</li>`);
          i++;
        }
        out.push(`<ul class="lmd-ul">${items.join("")}</ul>`);
        continue;
      }

      if (/^\s*\d+\.\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
          items.push(`<li>${renderLiteInline(lines[i].replace(/^\s*\d+\.\s+/, ""))}</li>`);
          i++;
        }
        out.push(`<ol class="lmd-ol">${items.join("")}</ol>`);
        continue;
      }

      const pLines = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^\s*(#{1,6}\s+|>\s?|-\s+\[[ xX]\]\s*|[-*]\s+|\d+\.\s+)/.test(lines[i])
      ) {
        pLines.push(renderLiteInline(lines[i]));
        i++;
      }
      out.push(`<p>${pLines.join("<br>")}</p>`);
    }
    return out.join("");
  }

  function renderInlineMarkdownPreview(md, maxLen = 175) {
    const cleanedLines = String(md || "")
      .split(/\r?\n/)
      .map((ln) =>
        ln.trim()
          .replace(/^#{1,6}\s+/, "")
          .replace(/^>\s?/, "")
          .replace(/^-\s+\[[xX]\]\s+/, "☑ ")
          .replace(/^-\s+\[\s\]\s+/, "☐ ")
          .replace(/^[-*]\s+/, "• ")
          .replace(/^\d+\.\s+/, "")
      )
      .filter(Boolean);
    let joined = cleanedLines.join(" ");
    let truncated = false;
    if (joined.length > maxLen) {
      joined = joined.slice(0, maxLen).replace(/\s+\S*$/, "");
      truncated = true;
    }
    if (((joined.match(/\*\*/g) || []).length % 2) === 1) joined += "**";
    if (((joined.match(/==/g) || []).length % 2) === 1) joined += "==";
    const html = renderLiteInline(joined).replace(/\*\*|==/g, "");
    return `<span class="lmd-preview">${html}${truncated ? "…" : ""}</span>`;
  }

  function attachLiteMarkdownEditor(ta, { variant = "body", onChange } = {}) {
    if (!ta || !ta.parentNode) return null;

    const wrap = document.createElement("div");
    wrap.className = `lite-md-wrap is-${variant}`;
    ta.parentNode.insertBefore(wrap, ta);

    const bar = document.createElement("div");
    bar.className = "lite-md-bar";
    bar.innerHTML = `
      <div class="lite-md-bar-group">
        <button type="button" class="lmd-btn" data-lmd-act="bold" title="${L("In đậm (Ctrl+B)", "Bold (Ctrl+B)")}"><strong>B</strong></button>
        <button type="button" class="lmd-btn" data-lmd-act="italic" title="${L("In nghiêng (Ctrl+I)", "Italic (Ctrl+I)")}"><em style="font-family:Georgia,serif">I</em></button>
        <button type="button" class="lmd-btn" data-lmd-act="heading" title="${L("Tiêu đề mục (### )", "Heading (### )")}">H</button>
        <span class="lmd-sep"></span>
        <button type="button" class="lmd-btn" data-lmd-act="bullet" title="${L("Danh sách gạch đầu dòng (- )", "Bullet list (- )")}">•</button>
        <button type="button" class="lmd-btn" data-lmd-act="check" title="${L("Checklist (- [ ] )", "Checklist (- [ ] )")}">☑</button>
        <button type="button" class="lmd-btn" data-lmd-act="quote" title="${L("Trích dẫn (> )", "Quote (> )")}">❝</button>
        <button type="button" class="lmd-btn" data-lmd-act="hl" title="${L("Tô sáng (==text==)", "Highlight (==text==)")}">🖍</button>
      </div>
      <button type="button" class="lmd-btn lmd-done-btn" data-lmd-act="done" title="${L("Xem bản format (Esc)", "Preview formatted (Esc)")}">👁 ${L("Xem", "Done")}</button>
    `;

    const rendered = document.createElement("div");
    rendered.className = "lite-md-rendered";
    rendered.tabIndex = 0;

    wrap.append(bar, ta, rendered);

    const emitValue = () => {
      if (typeof onChange === "function") onChange(ta.value);
    };

    const renderView = () => {
      const val = ta.value || "";
      if (!val.trim()) {
        rendered.innerHTML = `<span class="lite-md-placeholder">${esc(ta.getAttribute("placeholder") || "")}</span>`;
      } else {
        rendered.innerHTML = renderLiteMarkdown(val);
      }
    };

    const enterEdit = (caretPos = null) => {
      wrap.classList.add("is-editing");
      autoResize(ta);
      ta.focus();
      const pos = caretPos === null ? ta.value.length : caretPos;
      try { ta.setSelectionRange(pos, pos); } catch (_) {}
    };

    const exitEdit = () => {
      if (!wrap.classList.contains("is-editing")) return;
      wrap.classList.remove("is-editing");
      renderView();
    };

    const wrapSelection = (marker, sample) => {
      const s = ta.selectionStart ?? ta.value.length;
      const e = ta.selectionEnd ?? s;
      const val = ta.value;
      const sel = val.slice(s, e);
      const mLen = marker.length;
      if (sel && val.slice(s - mLen, s) === marker && val.slice(e, e + mLen) === marker) {
        ta.value = val.slice(0, s - mLen) + sel + val.slice(e + mLen);
        ta.setSelectionRange(s - mLen, e - mLen);
      } else if (sel) {
        ta.value = val.slice(0, s) + marker + sel + marker + val.slice(e);
        ta.setSelectionRange(s + mLen, e + mLen);
      } else {
        const inner = sample || "";
        ta.value = val.slice(0, s) + marker + inner + marker + val.slice(e);
        ta.setSelectionRange(s + mLen, s + mLen + inner.length);
      }
      emitValue();
      autoResize(ta);
      ta.focus();
    };

    const toggleLinePrefix = (prefix) => {
      const val = ta.value;
      const s = ta.selectionStart ?? val.length;
      const e = ta.selectionEnd ?? s;
      const lineStart = val.lastIndexOf("\n", s - 1) + 1;
      const nextNl = val.indexOf("\n", e);
      const lineEnd = nextNl === -1 ? val.length : nextNl;
      const block = val.slice(lineStart, lineEnd);
      const lines = block.split("\n");
      const allHave = lines.every((ln) => ln.startsWith(prefix));
      const updated = lines.map((ln) => (allHave ? ln.slice(prefix.length) : prefix + ln)).join("\n");
      ta.value = val.slice(0, lineStart) + updated + val.slice(lineEnd);
      const newEnd = lineStart + updated.length;
      ta.setSelectionRange(newEnd, newEnd);
      emitValue();
      autoResize(ta);
      ta.focus();
    };

    bar.querySelectorAll("[data-lmd-act]").forEach((btn) => {
      btn.addEventListener("mousedown", (e) => e.preventDefault());
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const act = btn.dataset.lmdAct;
        if (act === "done") { ta.blur(); exitEdit(); return; }
        if (act === "bold") wrapSelection("**", L("chữ đậm", "bold"));
        else if (act === "italic") wrapSelection("*", L("chữ nghiêng", "italic"));
        else if (act === "hl") wrapSelection("==", L("ý quan trọng", "highlight"));
        else if (act === "heading") toggleLinePrefix("### ");
        else if (act === "bullet") toggleLinePrefix("- ");
        else if (act === "check") toggleLinePrefix("- [ ] ");
        else if (act === "quote") toggleLinePrefix("> ");
      });
    });

    rendered.addEventListener("click", (e) => {
      const chkBtn = e.target.closest("[data-lmd-line]");
      if (chkBtn) {
        e.stopPropagation();
        const lineIdx = Number(chkBtn.dataset.lmdLine);
        const lines = (ta.value || "").split(/\r?\n/);
        if (lines[lineIdx] !== undefined) {
          if (/^\s*-\s+\[\s\]/.test(lines[lineIdx])) {
            lines[lineIdx] = lines[lineIdx].replace(/^(\s*-\s+\[)\s(\])/, "$1x$2");
            bridge()?.playCompleteSound?.();
          } else if (/^\s*-\s+\[[xX]\]/.test(lines[lineIdx])) {
            lines[lineIdx] = lines[lineIdx].replace(/^(\s*-\s+\[)[xX](\])/, "$1 $2");
          }
          ta.value = lines.join("\n");
          emitValue();
          renderView();
        }
        return;
      }
      if (e.target.closest("a")) return;
      enterEdit();
    });
    rendered.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); enterEdit(); }
    });

    ta.addEventListener("keydown", (e) => {
      if (e.isComposing || e.keyCode === 229) return;
      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        const k = e.key.toLowerCase();
        if (k === "b") { e.preventDefault(); wrapSelection("**", L("chữ đậm", "bold")); return; }
        if (k === "i") { e.preventDefault(); wrapSelection("*", L("chữ nghiêng", "italic")); return; }
      }
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        ta.blur();
        exitEdit();
        return;
      }
      if (e.key === "Enter" && !e.shiftKey) {
        const pos = ta.selectionStart ?? 0;
        if (pos !== (ta.selectionEnd ?? pos)) return;
        const val = ta.value;
        const lineStart = val.lastIndexOf("\n", pos - 1) + 1;
        const curLine = val.slice(lineStart, pos);

        const mCheck = curLine.match(/^(\s*)(-\s+\[[ xX]\]\s)(.*)$/);
        const mBullet = !mCheck && curLine.match(/^(\s*)(-\s)(.*)$/);
        const mNum = !mCheck && !mBullet && curLine.match(/^(\s*)(\d+)\.\s(.*)$/);

        if (mCheck || mBullet || mNum) {
          e.preventDefault();
          const content = mCheck ? mCheck[3] : mBullet ? mBullet[3] : mNum[3];
          if (!content.trim()) {
            ta.value = val.slice(0, lineStart) + val.slice(pos);
            ta.setSelectionRange(lineStart, lineStart);
          } else {
            const nextPrefix = mCheck
              ? `${mCheck[1]}- [ ] `
              : mBullet
                ? `${mBullet[1]}- `
                : `${mNum[1]}${Number(mNum[2]) + 1}. `;
            const ins = `\n${nextPrefix}`;
            ta.value = val.slice(0, pos) + ins + val.slice(pos);
            const np = pos + ins.length;
            ta.setSelectionRange(np, np);
          }
          emitValue();
          autoResize(ta);
        }
      }
    });

    ta.addEventListener("input", () => {
      emitValue();
      autoResize(ta);
    });

    ta.addEventListener("blur", (e) => {
      const next = e.relatedTarget;
      if (next && wrap.contains(next)) return;
      if (next && portalEl && portalEl.contains(next) && portalAnchor) {
        const card = wrap.closest(".sticky-note");
        if (card && card.contains(portalAnchor)) return;
      }
      exitEdit();
    });

    const api = {
      wrap,
      rendered,
      enterEdit,
      exitEdit,
      sync(newVal) {
        if (newVal !== undefined) ta.value = newVal;
        renderView();
        if (wrap.classList.contains("is-editing")) autoResize(ta);
      },
      insertPromptBlock(promptMd) {
        if (!wrap.classList.contains("is-editing")) enterEdit();
        const base = ta.value.replace(/\s+$/, "");
        const cleanPrompt = promptMd.trimStart();
        const nextVal = base ? `${base}\n\n${cleanPrompt}` : cleanPrompt;
        const newCaret = nextVal.length;
        ta.value = nextVal;
        emitValue();
        autoResize(ta);
        ta.focus();
        try { ta.setSelectionRange(newCaret, newCaret); } catch (_) {}
      }
    };
    ta.__lmdEnterEdit = enterEdit;
    ta.__lmdApi = api;

    renderView();
    return api;
  }

  // =========================================================================
  // POPOVER PORTAL & CUSTOM SELECT (ZERO NATIVE <select>!)
  // =========================================================================
  const portalEl = document.getElementById("diary-portal-popover");
  let portalAnchor = null;

  function closePortal() {
    if (!portalEl) return;
    const prevAnchor = portalAnchor;
    portalEl.classList.add("hidden");
    portalEl.classList.remove("is-mood-popover");
    portalAnchor = null;
    if (prevAnchor) {
      const card = prevAnchor.closest(".sticky-note");
      if (card) {
        card.querySelectorAll(".lite-md-wrap.is-editing").forEach((w) => {
          const ta = w.querySelector("textarea");
          if (ta && document.activeElement !== ta) {
            ta.__lmdApi?.exitEdit?.();
          }
        });
      }
    }
  }

  if (portalEl) {
    portalEl.addEventListener("mousedown", (e) => {
      if (e.target.closest("button")) e.preventDefault();
    });
  }

  function positionPortal(anchorEl) {
    if (!portalEl || !anchorEl) return;
    const rect = anchorEl.getBoundingClientRect();
    const popW = portalEl.offsetWidth || 260;
    const popH = portalEl.offsetHeight || 220;
    const left = Math.max(10, Math.min(rect.left, window.innerWidth - popW - 10));
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    let top;
    if (spaceBelow >= popH || spaceBelow >= spaceAbove) {
      top = Math.min(rect.bottom + 6, Math.max(10, window.innerHeight - popH - 10));
    } else {
      top = Math.max(10, rect.top - popH - 6);
    }
    portalEl.style.left = `${left}px`;
    portalEl.style.top = `${top}px`;
  }

  function openPortal(anchorEl, renderFn, opts = {}) {
    if (!portalEl || !anchorEl) return;
    if (portalAnchor === anchorEl && !portalEl.classList.contains("hidden")) {
      closePortal();
      return;
    }
    portalAnchor = anchorEl;
    portalEl.classList.toggle("is-mood-popover", Boolean(opts.isMoodPopover));
    portalEl.innerHTML = "";
    renderFn(portalEl, () => positionPortal(anchorEl));
    portalEl.classList.remove("hidden");
    positionPortal(anchorEl);
  }

  function openCustomSelect(anchorEl, { options = [], value = "", onSelect, footerAction = null }) {
    closePortal();
    if (bridge()?.openFluentSelectPopover) {
      bridge().openFluentSelectPopover(anchorEl, { groups: [{ options }], value, onSelect, footerAction });
      return;
    }
    const pop = document.getElementById("fluent-select-popover");
    if (!pop || !anchorEl) return;
    pop.textContent = "";
    options.forEach((opt) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "fsp-option" + (opt.value === value ? " active" : "");
      if (opt.color) { const dot = document.createElement("span"); dot.className = "fsp-color-dot"; dot.style.background = opt.color; btn.appendChild(dot); }
      if (opt.icon) { const ic = document.createElement("span"); ic.className = "fsp-opt-icon"; ic.textContent = opt.icon; btn.appendChild(ic); }
      const lbl = document.createElement("span"); lbl.className = "fsp-opt-label"; lbl.textContent = opt.label;
      const chk = document.createElement("span"); chk.className = "fsp-check"; chk.textContent = "✓";
      btn.append(lbl, chk);
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        pop.classList.add("hidden");
        if (onSelect) onSelect(opt.value);
      });
      pop.appendChild(btn);
    });
    if (footerAction && typeof footerAction.onClick === "function") {
      const div = document.createElement("div");
      div.className = "fsp-footer-divider";
      const fBtn = document.createElement("button");
      fBtn.type = "button";
      fBtn.className = "fsp-option fsp-footer-action";
      fBtn.textContent = footerAction.label;
      fBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        pop.classList.add("hidden");
        footerAction.onClick();
      });
      pop.append(div, fBtn);
    }
    pop.classList.remove("hidden");
    const r = anchorEl.getBoundingClientRect();
    const w = Math.max(pop.offsetWidth || 200, r.width);
    const h = pop.offsetHeight || 200;
    pop.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - w - 10))}px`;
    pop.style.top = `${r.bottom + 6 + h > window.innerHeight ? Math.max(8, r.top - h - 6) : r.bottom + 6}px`;
  }

  document.addEventListener("click", (e) => {
    if (portalEl && !portalEl.classList.contains("hidden") && !portalEl.contains(e.target) && (!portalAnchor || !portalAnchor.contains(e.target))) {
      closePortal();
    }
  });

  // =========================================================================
  // 1. SIDEBAR 2-MODE SWITCHER + EXECUTION MODE BRIDGES
  // =========================================================================
  const NATIVE_HDR_IDS = ["goals-header-controls", "cal-header-controls", "header-tools-capsule", "view-mode-wrap", "sort-wrap", "bg-picker-wrap", "list-options-wrap", "btn-suggestions", "mobile-more-wrap"];

  function syncSettingsMigrateLabels() {
    const tEl = document.getElementById("diary-migrate-sec-title");
    const sEl = document.getElementById("diary-migrate-sec-sub");
    const bEl = document.getElementById("diary-migrate-open-text");
    const ztEl = document.getElementById("diary-export-zip-title");
    const zsEl = document.getElementById("diary-export-zip-sub");
    const zbEl = document.getElementById("diary-export-zip-btn-text");
    const migBox = document.getElementById("diary-migrate-settings-box");
    if (migBox) migBox.classList.toggle("hidden", isCloudMode());
    if (I18n) {
      if (tEl) tEl.textContent = I18n.t("diaryMigrateSecTitle");
      if (sEl) sEl.textContent = I18n.t("diaryMigrateSecSub");
      if (bEl) bEl.textContent = I18n.t("diaryMigrateOpenBtn");
      if (ztEl) ztEl.textContent = I18n.t("diaryExportZipTitle");
      if (zsEl) zsEl.textContent = I18n.t("diaryExportZipSub");
      if (zbEl) zbEl.textContent = I18n.t("diaryExportZipBtn");
    }
  }

  function syncSearchPlaceholder() {
    const inp = document.getElementById("search-input");
    if (!inp) return;
    const isMob = window.innerWidth <= 768;
    if (state.mode === "reflect") {
      inp.placeholder = I18n
        ? I18n.t(isMob ? "mobileDiarySearchPlaceholder" : "diarySearchPlaceholder")
        : (isMob ? L("Tìm nhật ký & tổng kết...", "Search notes & reviews...") : L("Tìm nhật ký... (Ctrl+K)", "Search journal... (Ctrl+K)"));
    } else {
      inp.placeholder = I18n
        ? I18n.t(isMob ? "mobileSearchPlaceholder" : "searchPlaceholder")
        : (isMob ? L("Tìm kiếm...", "Search...") : L("Tìm kiếm... (Ctrl+K)", "Search... (Ctrl+K)"));
    }
  }

  function mountSidebarSwitcherAndNav() {
    syncSettingsMigrateLabels();
    const sidebarTop = document.querySelector(".sidebar-top");
    const sidebarNav = document.querySelector(".sidebar-nav");
    if (!sidebarTop || !sidebarNav) return;

    // Hide scattered "Báo cáo tuần" item in Work mode
    const wrLi = document.querySelector('#smart-lists [data-view="weekly-report"]')?.closest("li");
    if (wrLi) wrLi.style.display = "none";

    let sw = document.getElementById("sidebar-mode-switcher");
    if (!sw) {
      sw = document.createElement("div");
      sw.id = "sidebar-mode-switcher";
      sw.className = "sidebar-mode-switcher";
      sidebarTop.appendChild(sw);
    }
    const swLang = isEn() ? "en" : "vi";
    const swKey = `${state.mode}:${swLang}`;
    if (sw.dataset.renderKey !== swKey) {
      sw.dataset.renderKey = swKey;
      sw.innerHTML = `
        <div class="fluent-segmented" role="tablist" aria-label="Workspace mode">
          <button type="button" class="fluent-seg-btn ${state.mode === "work" ? "active" : ""}" data-ws-mode="work">${SVGS.checkBox} <span>${I18n ? I18n.t("diaryModeTasks") : L("Công việc", "Tasks")}</span></button>
          <button type="button" class="fluent-seg-btn ${state.mode === "reflect" ? "active" : ""}" data-ws-mode="reflect">${SVGS.journal} <span>${I18n ? I18n.t("diaryModeReflect") : L("Sổ phản tư", "Reflection")}</span></button>
        </div>
      `;
      sw.querySelectorAll("[data-ws-mode]").forEach((btn) => {
        btn.addEventListener("click", () => setWorkspaceMode(btn.dataset.wsMode));
      });
    }

    let rNav = document.getElementById("reflection-nav-container");
    if (!rNav) {
      rNav = document.createElement("div");
      rNav.id = "reflection-nav-container";
      sidebarNav.insertBefore(rNav, sidebarNav.firstChild);
    }
    rNav.classList.toggle("hidden", state.mode !== "reflect");

    const ladder = [
      { id: "daily",   icon: SVGS.journal,       cls: "sun-icon",      label: I18n ? I18n.t("diaryNavDaily") : L("Hôm nay & Dòng ngày", "Today & Daily Desk"), count: state.todayNoteCount || "" },
      { id: "week",    icon: SVGS.reviewWeek,    cls: "calendar-icon", label: I18n ? I18n.t("diaryNavWeek") : L("Tổng kết Tuần", "Weekly Review"), count: "" },
      { id: "month",   icon: SVGS.reviewMonth,   cls: "home-icon",     label: I18n ? I18n.t("diaryNavMonth") : L("Tổng kết Tháng", "Monthly Review"), count: "" },
      { id: "quarter", icon: SVGS.reviewQuarter, cls: "report-icon",   label: I18n ? I18n.t("diaryNavQuarter") : L("Tổng kết Quý", "Quarterly Review"), count: "" },
      { id: "year",    icon: SVGS.reviewYear,    cls: "goal-icon",     label: I18n ? I18n.t("diaryNavYear") : L("Tổng kết Năm", "Yearly Review"), count: "" }
    ];
    const shelves = [
      { id: "lessons", icon: SVGS.starFill, cls: "star-icon", label: I18n ? I18n.t("diaryNavLessons") : L("Kho bài học", "Lessons Vault"), count: state.starredCount || "" },
      { id: "pixels",  icon: SVGS.grid,     cls: "goal-icon", label: I18n ? I18n.t("diaryNavPixels") : L("Nhịp cảm xúc năm", "Year in Pixels"), count: "" }
    ];

    const renderNavItems = (list) => list.map((it) => `
      <li>
        <button type="button" class="nav-item ${state.reflectView === it.id ? "active" : ""}" data-rview="${it.id}">
          <span class="nav-icon ${it.cls}" aria-hidden="true">${it.icon}</span>
          <span class="nav-label">${esc(it.label)}</span>
          <span class="nav-count">${esc(it.count)}</span>
        </button>
      </li>
    `).join("");

    rNav.innerHTML = `
      <div class="reflection-nav-section-lbl">${esc(I18n ? I18n.t("diaryNavLadder") : L("Trục phản tư", "Reflection Ladder"))}</div>
      <ul class="reflection-nav-list">${renderNavItems(ladder)}</ul>
      <div class="sidebar-divider"></div>
      <div class="reflection-nav-section-lbl">${esc(I18n ? I18n.t("diaryNavShelves") : L("Kệ tra cứu", "Shelves"))}</div>
      <ul class="reflection-nav-list">${renderNavItems(shelves)}</ul>
    `;
    rNav.querySelectorAll("[data-rview]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const nextView = btn.dataset.rview;
        if (state.reflectView === nextView && !state.searchQuery.trim()) {
          bridge()?.closeMobileSidebar?.();
          return;
        }
        // Highlight selected tab immediately before any network/flush awaits
        state.reflectView = nextView;
        state.drawerOpen = false;
        clearReflectionSearch(false);
        rNav.querySelectorAll("[data-rview]").forEach((el) => {
          el.classList.toggle("active", el.dataset.rview === nextView);
        });
        bridge()?.closeMobileSidebar?.();
        const scroller = document.getElementById("main-scroll");
        if (scroller) scroller.scrollTop = 0;

        await Promise.all([
          flushDaySave(),
          window.DiaryReviews?.flushReviewSave?.()
        ]);
        if (state.reflectView !== nextView) return;
        await loadAndRenderReflectionMode();
      });
    });
  }

  async function setWorkspaceMode(mode, targetReflectView = null, opts = {}) {
    closePortal();
    await bridge()?.flushNorthStarSave?.();
    await flushDaySave();
    await window.DiaryReviews?.flushReviewSave?.();
    state.mode = mode;
    if (targetReflectView) state.reflectView = targetReflectView;
    document.body.classList.toggle("reflection-mode", mode === "reflect");
    if (mode !== "reflect") {
      document.body.classList.remove("allow-detail-panel");
    }
    clearReflectionSearch(true);
    syncSearchPlaceholder();

    const ws = document.getElementById("diary-workspace");
    const tasksCont = document.getElementById("tasks-container");
    const diaryDrawer = document.getElementById("diary-review-drawer");

    if (mode === "work") {
      state.drawerOpen = false;
      ws?.classList.add("hidden");
      diaryDrawer?.classList.add("hidden");
      tasksCont?.classList.remove("hidden");
      document.getElementById("diary-hdr-custom-left")?.remove();
      document.getElementById("diary-hdr-custom-right")?.remove();
      document.querySelector(".header-title-group")?.classList.remove("hidden");
      NATIVE_HDR_IDS.forEach((id) => { const el = document.getElementById(id); if (el) el.style.display = ""; });

      if (!opts.skipAutoNav) {
        const activeWorkBtn = document.querySelector("#smart-lists .nav-item.active, #custom-lists .nav-item.active") || document.querySelector('#smart-lists .nav-item[data-view="my-day"]');
        if (activeWorkBtn) activeWorkBtn.click();
      }
      mountSidebarSwitcherAndNav();
      bridge()?.closeMobileSidebar?.();
      bridge()?.syncMobileBottomNav?.();
      bridge()?.syncMobileFab?.();
      bridge()?.updateMobileThemeColor?.();
      bridge()?.loadBootstrap?.();
      setTimeout(() => { syncMyDayReflectChip(); syncWeeklyFocusInSuggestions(); }, 40);
    } else {
      document.getElementById("btn-myday-reflect-chip")?.remove();
      const strayWrap = document.getElementById("btn-myday-wrapup-chip");
      if (strayWrap) {
        strayWrap.classList.add("hidden");
        strayWrap.remove();
      }
      document.getElementById("add-task-section")?.classList.add("hidden");
      document.getElementById("detail-panel")?.classList.add("hidden");
      document.getElementById("suggestions-drawer")?.classList.add("hidden");
      tasksCont?.classList.add("hidden");
      document.getElementById("cal-header-controls")?.remove();
      document.getElementById("main-header")?.classList.remove("is-cal-timegrid");
      document.getElementById("main-area")?.classList.remove("is-cal-timegrid");
      NATIVE_HDR_IDS.forEach((id) => { const el = document.getElementById(id); if (el) el.style.display = "none"; });
      ws?.classList.remove("hidden");
      mountSidebarSwitcherAndNav();
      bridge()?.closeMobileSidebar?.();
      bridge()?.syncMobileBottomNav?.();
      bridge()?.syncMobileFab?.();
      bridge()?.updateMobileThemeColor?.();
      await loadAndRenderReflectionMode();
    }
  }

  function syncMyDayReflectChip() {
    // Always remove legacy standalone Reflect chip on My Day header (Sidebar already has Tasks|Reflect switcher; Alt+J remains)
    document.getElementById("btn-myday-reflect-chip")?.remove();

    const actionsEl = document.querySelector(".header-actions");
    const isMyDay = Boolean(document.querySelector('#smart-lists .nav-item[data-view="my-day"].active'));
    let wrapChip = document.getElementById("btn-myday-wrapup-chip");

    if (state.mode !== "work" || !isMyDay || !actionsEl) {
      if (wrapChip) {
        wrapChip.classList.add("hidden");
        wrapChip.remove();
      }
      return;
    }

    if (!wrapChip) {
      wrapChip = document.createElement("button");
      wrapChip.type = "button";
      wrapChip.id = "btn-myday-wrapup-chip";
      wrapChip.className = "myday-wrapup-chip";
      wrapChip.title = "Alt + E";
      wrapChip.addEventListener("click", () => openEveningWrapup(TODAY));
    }
    const compassWrap = document.getElementById("life-compass-wrap");
    if (compassWrap && compassWrap.parentElement === actionsEl) {
      if (compassWrap.nextElementSibling !== wrapChip) {
        compassWrap.insertAdjacentElement("afterend", wrapChip);
      }
    } else if (wrapChip.parentElement !== actionsEl) {
      actionsEl.insertBefore(wrapChip, actionsEl.firstChild);
    }

    wrapChip.classList.remove("hidden");
    const wrapLbl = I18n ? I18n.t("eveningWrapupBtn") : L("Khép ngày", "Wrap Up");
    if (wrapChip.dataset.renderKey !== wrapLbl) {
      wrapChip.dataset.renderKey = wrapLbl;
      wrapChip.innerHTML = `<span class="wrapup-moon-ic" aria-hidden="true">${SVGS.sunset}</span><span>${esc(wrapLbl)}</span>`;
    }
  }

  // Weekly Focus is now rendered natively by app.js/myday.js inside #suggestions-list
  // (deduplicated & strictly date-scoped). Keep this stub to clean up any legacy node.
  function syncWeeklyFocusInSuggestions() {
    const drawer = document.getElementById("suggestions-drawer");
    if (!drawer) return;
    const prevBlock = drawer.querySelector("#weekly-focus-sug-block");
    if (prevBlock) prevBlock.remove();
  }

  // =========================================================================
  // 2. DATA LOADING FOR REFLECTION VIEWS
  // =========================================================================
  async function loadDayData(dateStr) {
    const monthStr = dateStr.slice(0, 7);
    const migPromise = isCloudMode()
      ? Promise.resolve(null)
      : (state.migrationPreview ? Promise.resolve(state.migrationPreview) : diaryApi("/api/diary/migrate/preview").catch(() => null));
    const [dayRes, monthRes, migRes] = await Promise.all([
      diaryApi(`/api/diary/day/${dateStr}`),
      diaryApi(`/api/diary/month?month=${monthStr}`).catch(() => ({ days: {} })),
      migPromise
    ]);
    state.dayBundle = dayRes;
    state.monthDays = monthRes.days || {};
    state.customEmotions = dayRes.custom_emotions || state.customEmotions;
    if (migRes) state.migrationPreview = migRes;
    if (dateStr === TODAY) {
      state.todayQuadrant = dayRes.day_summary?.primary_quadrant || "";
      state.todayNoteCount = dayRes.day_summary?.note_count || 0;
    }
  }

  async function loadAndRenderReflectionMode() {
    const rv = state.reflectView;
    const seq = ++state.reflectLoadSeq;
    const ws = document.getElementById("diary-workspace");

    try {
      if (rv === "daily") {
        await loadDayData(state.currentDate);
        if (seq !== state.reflectLoadSeq) return;
      } else if (rv === "lessons") {
        const params = new URLSearchParams();
        if (state.lessonsQuery.trim()) params.set("q", state.lessonsQuery.trim());
        if (state.lessonsArea !== "all") params.set("area", state.lessonsArea);
        if (state.lessonsQuadrant !== "all") params.set("quadrant", state.lessonsQuadrant);
        const res = await diaryApi(`/api/diary/lessons?${params.toString()}`);
        if (seq !== state.reflectLoadSeq) return;
        state.lessonsCache = res.lessons || [];
        if (state.lessonsArea === "all" && state.lessonsQuadrant === "all" && !state.lessonsQuery.trim()) {
          state.starredCount = state.lessonsCache.length;
        }
      } else if (rv === "pixels") {
        const pxRes = await diaryApi(`/api/diary/year-pixels?year=${state.pixelYear}`);
        if (seq !== state.reflectLoadSeq) return;
        state.pixelsCache = pxRes;
      } else if (["week", "month", "quarter", "year"].includes(rv)) {
        const pk = state.reviewCursors[rv];
        const reviewsApi = window.DiaryReviews;
        if (reviewsApi?.loadPeriodicReview) {
          const cached = reviewsApi.getCachedBundle?.(rv, pk);
          if (cached) {
            // Instant render from memory cache (0ms), then silently refresh in background
            await reviewsApi.loadPeriodicReview(rv, pk);
            if (seq !== state.reflectLoadSeq) return;
            renderReflectionUI();
            reviewsApi.revalidatePeriodicReview?.(rv, pk, () => {
              if (seq !== state.reflectLoadSeq || state.reflectView !== rv || state.reviewCursors[rv] !== pk) return;
              const activeEl = document.activeElement;
              const wsEl = document.getElementById("diary-workspace");
              if (wsEl && activeEl && wsEl.contains(activeEl) && /^(INPUT|TEXTAREA)$/.test(activeEl.tagName)) return;
              renderReflectionUI();
            });
            return;
          }
          // First load: show header + loading skeleton immediately so click feels responsive
          renderReflectionHeader();
          mountSidebarSwitcherAndNav();
          if (ws && reviewsApi.renderReviewLoadingSkeleton) {
            reviewsApi.renderReviewLoadingSkeleton(ws);
          }
          const loaded = await reviewsApi.loadPeriodicReview(rv, pk);
          if (!loaded || seq !== state.reflectLoadSeq) return;
        }
      }
    } catch (err) {
      if (seq !== state.reflectLoadSeq) return;
      showToast(err.message, true);
    }
    if (seq !== state.reflectLoadSeq) return;
    renderReflectionUI();
  }

  // =========================================================================
  // 3. REFLECTION HEADER, DRAWER & WORKSPACE RENDERER
  // =========================================================================
  function createDraftStickyNote(dateStr, prefill = {}) {
    if (!state.dayBundle || state.dayBundle.date !== dateStr) return null;
    const existing = state.dayBundle.notes || [];
    const adjColors = getAdjacentNoteColorsForInsert(existing);
    const note = {
      id: `dn-${Math.random().toString(36).slice(2, 12)}`,
      date: dateStr,
      sort_order: existing.length ? Math.min(...existing.map((x) => x.sort_order ?? 0)) - 1 : 0,
      paper_color: prefill.paper_color || pickNextPaperColor(adjColors),
      title: prefill.title || "",
      time_label: prefill.time_label || new Date().toTimeString().slice(0, 5),
      content_md: prefill.content_md || "",
      lesson_text: prefill.lesson_text || "",
      is_starred: Boolean(prefill.is_starred),
      emotions: prefill.emotions || [],
      area_ids: prefill.area_ids || [],
      images: prefill.images || [],
      linked_task_id: prefill.linked_task_id || null,
      linked_goal_id: prefill.linked_goal_id || null,
      source_ref: prefill.source_ref || null,
      _goalPrompt: Boolean(prefill._goalPrompt)
    };
    state.dayBundle.notes.unshift(note);
    if (isNoteMeaningful(note)) scheduleDaySave();
    return note;
  }

  function getActiveGoalsForPicker() {
    return (bridge()?.getState?.()?.goals || []).filter((g) => g.status !== "archived");
  }

  function renderLinkedGoalPillHtml(note) {
    if (!note || !note.linked_goal_id) return "";
    const goal = getActiveGoalsForPicker().find((g) => g.id === note.linked_goal_id);
    if (!goal) return "";
    return `<span class="note-meta-pill is-goal-pill" data-open-goal-pick title="${esc(L("Đổi mục tiêu gắn kèm", "Change linked goal"))}"><span class="goal-pill-label">🎯 ${esc(goal.title)}</span><button type="button" class="goal-pill-unlink" data-unlink-goal title="${esc(L("Gỡ mục tiêu", "Unlink goal"))}" aria-label="${esc(L("Gỡ mục tiêu", "Unlink goal"))}">×</button></span>`;
  }

  function renderReflectionHeader() {
    const hdrLeft = document.querySelector(".header-left");
    const titleGrp = document.querySelector(".header-title-group");
    const actionsEl = document.querySelector(".header-actions");
    if (!hdrLeft || !actionsEl) return;

    document.getElementById("diary-hdr-custom-left")?.remove();
    document.getElementById("diary-hdr-custom-right")?.remove();
    document.getElementById("btn-myday-reflect-chip")?.remove();
    const strayWrapHdr = document.getElementById("btn-myday-wrapup-chip");
    if (strayWrapHdr) {
      strayWrapHdr.classList.add("hidden");
      strayWrapHdr.remove();
    }

    const rv = state.reflectView;
    document.body.dataset.accent = (rv === "daily" || rv === "pixels") ? "teal" : rv === "lessons" ? "orange" : "purple";

    if (rv === "daily") {
      titleGrp?.classList.add("hidden");
      const leftWrap = document.createElement("div");
      leftWrap.id = "diary-hdr-custom-left";
      leftWrap.className = "diary-hdr-nav";
      leftWrap.innerHTML = `
        <button type="button" class="icon-btn" id="btn-d-prev" title="${L("Hôm trước", "Previous day")}">${SVGS.chevronLeft}</button>
        <button type="button" class="diary-hdr-date-btn" id="btn-d-cal-pick" title="${L("Mở lịch tháng", "Pick date")}">
          <span>${esc(formatDateHeading(state.currentDate))}</span>
          ${SVGS.chevronDown}
        </button>
        <button type="button" class="icon-btn" id="btn-d-next" title="${L("Hôm sau", "Next day")}">${SVGS.chevronRight}</button>
        <button type="button" class="diary-hdr-today-btn ${state.currentDate === TODAY ? "is-today" : ""}" id="btn-d-today">${L("Hôm nay", "Today")}</button>
        <span class="diary-save-pill" id="diary-save-pill">${state.dayBundle?.exists ? esc(I18n ? I18n.t("diarySaved") : L("Đã lưu", "Saved")) : ""}</span>
      `;
      hdrLeft.appendChild(leftWrap);

      const doneTodayCnt = (state.dayBundle?.day_context?.completed_tasks || []).length;
      const wrapHasDone = hasDayWrapupProgress(state.currentDate);
      const wrapBtnLbl = I18n ? I18n.t("eveningWrapupBtn") : L("Khép ngày", "Wrap Up");
      const rightWrap = document.createElement("div");
      rightWrap.id = "diary-hdr-custom-right";
      rightWrap.className = "diary-hdr-daily-actions";
      rightWrap.innerHTML = `
        <button type="button" class="diary-btn diary-wrapup-hdr-btn ${state.eveningWrapupOpen ? "active" : ""}" id="btn-d-evening-wrapup" title="Alt + E">
          <span aria-hidden="true">${SVGS.sunset}</span>
          <span>${esc(wrapBtnLbl)}</span>
          ${wrapHasDone ? `<span class="diary-wrapup-done-tick" title="${esc(L("Đã có Khép ngày / MITs ngày mai", "Wrap-up or tomorrow's MITs ready"))}">✓</span>` : ""}
        </button>
        <button type="button" class="diary-btn primary" id="btn-d-new-note" title="Alt + Q">${SVGS.plus} <span>${esc(I18n ? I18n.t("diaryNewNoteBtn") : L("Tờ ghi chú mới", "New Note"))}</span></button>
        <button type="button" class="diary-hdr-drawer-btn ${state.drawerOpen ? "active" : ""}" id="btn-d-open-drawer" aria-label="${esc(I18n ? I18n.t("diaryContextBtn") : L("Dò lại hôm nay", "Today's Context"))}" title="${esc(I18n ? I18n.t("diaryContextBtn") : L("Dò lại hôm nay", "Today's Context"))}">
          ${SVGS.checkBox}
          <span>${esc(I18n ? I18n.t("diaryContextBtn") : L("Dò lại hôm nay", "Today's Context"))}</span>
          <span class="diary-hdr-badge">${doneTodayCnt}</span>
        </button>
      `;
      actionsEl.appendChild(rightWrap);

      leftWrap.querySelector("#btn-d-prev").addEventListener("click", async () => {
        await flushDaySave();
        state.currentDate = addDays(state.currentDate, -1);
        state.expandedNoteId = null;
        await loadAndRenderReflectionMode();
      });
      leftWrap.querySelector("#btn-d-next").addEventListener("click", async () => {
        await flushDaySave();
        state.currentDate = addDays(state.currentDate, 1);
        state.expandedNoteId = null;
        await loadAndRenderReflectionMode();
      });
      leftWrap.querySelector("#btn-d-today").addEventListener("click", async () => {
        await flushDaySave();
        state.currentDate = TODAY;
        state.expandedNoteId = null;
        await loadAndRenderReflectionMode();
      });
      leftWrap.querySelector("#btn-d-cal-pick").addEventListener("click", (e) => {
        e.stopPropagation();
        openMiniCalPopover(e.currentTarget);
      });

      rightWrap.querySelector("#btn-d-evening-wrapup").addEventListener("click", () => {
        state.eveningWrapupOpen = !state.eveningWrapupOpen;
        if (!state.eveningWrapupOpen) state.eveningPromptEditorOpen = false;
        renderReflectionUI();
      });
      rightWrap.querySelector("#btn-d-new-note").addEventListener("click", () => {
        const n = createDraftStickyNote(state.currentDate);
        if (!n) return;
        state.expandedNoteId = null;
        renderReflectionUI();
        setTimeout(() => focusLiteEditor(`[data-note-id="${n.id}"] .note-body-textarea`), 40);
      });
      rightWrap.querySelector("#btn-d-open-drawer").addEventListener("click", () => {
        state.drawerOpen = !state.drawerOpen;
        renderDiaryReviewDrawer();
        renderReflectionHeader();
        bridge()?.syncMobileFab?.();
      });
      bridge()?.syncMobileFab?.();
      return;
    }

    titleGrp?.classList.remove("hidden");
    const iconEl = document.getElementById("view-icon");
    const titleEl = document.getElementById("view-title");
    const subEl = document.getElementById("view-subtitle");

    if (rv === "pixels") {
      if (iconEl) iconEl.innerHTML = SVGS.grid;
      if (titleEl) titleEl.textContent = I18n ? I18n.t("diaryNavPixels") : L("Nhịp cảm xúc năm", "Year in Pixels");
      if (subEl) subEl.textContent = L(`${state.pixelsCache?.total_days || 0} ngày đã ghi nhận trong năm ${state.pixelYear}`, `${state.pixelsCache?.total_days || 0} days recorded in ${state.pixelYear}`);
      const rightWrap = document.createElement("div");
      rightWrap.id = "diary-hdr-custom-right";
      rightWrap.className = "diary-hdr-period-nav";
      const curYr = Number(TODAY.slice(0, 4));
      rightWrap.innerHTML = `
        <button type="button" class="icon-btn" id="btn-px-prev">${SVGS.chevronLeft}</button>
        <span class="diary-hdr-period-label">${state.pixelYear}</span>
        <button type="button" class="icon-btn" id="btn-px-next">${SVGS.chevronRight}</button>
        <button type="button" class="diary-hdr-today-btn ${state.pixelYear === curYr ? "is-today" : ""}" id="btn-px-cur">${L("Năm nay", "This Year")}</button>
      `;
      actionsEl.appendChild(rightWrap);
      rightWrap.querySelector("#btn-px-prev").addEventListener("click", () => { state.pixelYear -= 1; loadAndRenderReflectionMode(); });
      rightWrap.querySelector("#btn-px-next").addEventListener("click", () => { state.pixelYear += 1; loadAndRenderReflectionMode(); });
      rightWrap.querySelector("#btn-px-cur").addEventListener("click", () => { state.pixelYear = curYr; loadAndRenderReflectionMode(); });
      bridge()?.syncMobileFab?.();
      return;
    }

    if (rv === "lessons") {
      if (iconEl) iconEl.innerHTML = SVGS.starFill;
      if (titleEl) titleEl.textContent = I18n ? I18n.t("diaryNavLessons") : L("Kho bài học", "Lessons Vault");
      if (subEl) subEl.textContent = L("Bảng ghim những nhận thức đắt giá nhất", "Pinned insights & life lessons");
      bridge()?.syncMobileFab?.();
      return;
    }

    // Periodic Review Header with Period Switcher Cluster ◀ [Nhãn kỳ + khoảng ngày] ▶ [Kỳ này] on #main-header
    const metaMap = {
      week:    [SVGS.reviewWeek,    I18n ? I18n.t("diaryNavWeek") : L("Tổng kết Tuần", "Weekly Review"), L("Tuần này", "This Week")],
      month:   [SVGS.reviewMonth,   I18n ? I18n.t("diaryNavMonth") : L("Tổng kết Tháng", "Monthly Review"), L("Tháng này", "This Month")],
      quarter: [SVGS.reviewQuarter, I18n ? I18n.t("diaryNavQuarter") : L("Tổng kết Quý", "Quarterly Review"), L("Quý này", "This Quarter")],
      year:    [SVGS.reviewYear,    I18n ? I18n.t("diaryNavYear") : L("Tổng kết Năm", "Yearly Review"), L("Năm nay", "This Year")]
    };
    const [ic, tt, curBtnLbl] = metaMap[rv] || metaMap.week;
    const curKey = state.reviewCursors[rv];
    const pInfo = window.DiaryReviews?.formatPeriodHeaderInfo
      ? window.DiaryReviews.formatPeriodHeaderInfo(rv, curKey)
      : { label: curKey, range: "" };
    if (iconEl) iconEl.innerHTML = ic;
    if (titleEl) titleEl.textContent = tt;
    if (subEl) subEl.textContent = pInfo.label;

    const nowKey = {
      week: isoWeekParts(TODAY).key,
      month: TODAY.slice(0, 7),
      quarter: `${TODAY.slice(0, 4)}-Q${Math.ceil(Number(TODAY.slice(5, 7)) / 3)}`,
      year: TODAY.slice(0, 4)
    }[rv];

    const rightWrap = document.createElement("div");
    rightWrap.id = "diary-hdr-custom-right";
    rightWrap.className = "diary-hdr-period-nav";
    rightWrap.innerHTML = `
      <button type="button" class="icon-btn" id="btn-rev-prev" title="${L("Kỳ trước", "Previous period")}">${SVGS.chevronLeft}</button>
      <span class="diary-hdr-period-label">${esc(pInfo.label)}</span>
      <button type="button" class="icon-btn" id="btn-rev-next" title="${L("Kỳ sau", "Next period")}">${SVGS.chevronRight}</button>
      <button type="button" class="diary-hdr-today-btn ${curKey === nowKey ? "is-today" : ""}" id="btn-rev-now">${esc(I18n ? I18n.t("revThisPeriod") : curBtnLbl)}</button>
    `;
    actionsEl.appendChild(rightWrap);

    const stepPeriod = async (delta) => {
      await window.DiaryReviews?.flushReviewSave?.();
      const k = state.reviewCursors[rv];
      if (rv === "week") state.reviewCursors.week = shiftWeekKey(k, delta);
      else if (rv === "month") {
        const [y, m] = k.split("-").map(Number);
        const tot = y * 12 + (m - 1) + delta;
        const ny = Math.floor(tot / 12);
        const nm = ((tot % 12) + 12) % 12 + 1;
        state.reviewCursors.month = `${ny}-${String(nm).padStart(2, "0")}`;
      } else if (rv === "quarter") {
        const [y, qPart] = k.split("-Q");
        const tot = Number(y) * 4 + (Number(qPart) - 1) + delta;
        const ny = Math.floor(tot / 4);
        const nq = ((tot % 4) + 4) % 4 + 1;
        state.reviewCursors.quarter = `${ny}-Q${nq}`;
      } else if (rv === "year") {
        state.reviewCursors.year = String(Number(k) + delta);
      }
      await loadAndRenderReflectionMode();
    };
    rightWrap.querySelector("#btn-rev-prev").addEventListener("click", () => stepPeriod(-1));
    rightWrap.querySelector("#btn-rev-next").addEventListener("click", () => stepPeriod(1));
    rightWrap.querySelector("#btn-rev-now").addEventListener("click", async () => {
      await window.DiaryReviews?.flushReviewSave?.();
      state.reviewCursors[rv] = nowKey;
      await loadAndRenderReflectionMode();
    });
  }

  function openMiniCalPopover(anchor) {
    let viewYm = state.currentDate.slice(0, 7);
    let monthCache = state.monthDays || {};

    const renderCal = (box, reposition) => {
      const [y, m] = viewYm.split("-").map(Number);
      const first = new Date(Date.UTC(y, m - 1, 1));
      const offset = (first.getUTCDay() + 6) % 7;
      const dim = new Date(Date.UTC(y, m, 0)).getUTCDate();
      const dows = isEn() ? ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"] : ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
      let cells = dows.map((d) => `<div class="mini-cal-dow">${d}</div>`).join("");
      for (let i = 0; i < offset; i++) cells += `<span></span>`;
      for (let d = 1; d <= dim; d++) {
        const iso = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        const info = monthCache[iso];
        const q = info?.primary_quadrant || (info?.note_count > 0 ? "green" : "");
        cells += `<button type="button" class="mini-cal-day ${iso === TODAY ? "today" : ""} ${iso === state.currentDate ? "active" : ""}" data-pick-iso="${iso}">${d}${q ? `<span class="mini-cal-dot" data-q="${esc(q)}"></span>` : ""}</button>`;
      }
      box.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
          <button type="button" class="note-icon-btn" id="mc-prev">${SVGS.chevronLeft}</button>
          <strong style="font-size:13.5px">${L(`Tháng ${m}/${y}`, `${m}/${y}`)}</strong>
          <button type="button" class="note-icon-btn" id="mc-next">${SVGS.chevronRight}</button>
        </div>
        <div class="mini-cal-grid">${cells}</div>
      `;
      const shiftYm = async (delta) => {
        const tot = y * 12 + (m - 1) + delta;
        const ny = Math.floor(tot / 12);
        const nm = ((tot % 12) + 12) % 12 + 1;
        viewYm = `${ny}-${String(nm).padStart(2, "0")}`;
        try {
          const res = await diaryApi(`/api/diary/month?month=${viewYm}`);
          monthCache = res.days || {};
        } catch (_) { monthCache = {}; }
        renderCal(box, reposition);
        if (reposition) requestAnimationFrame(reposition);
      };
      box.querySelector("#mc-prev").addEventListener("click", (ev) => { ev.stopPropagation(); shiftYm(-1); });
      box.querySelector("#mc-next").addEventListener("click", (ev) => { ev.stopPropagation(); shiftYm(1); });
      box.querySelectorAll("[data-pick-iso]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          await flushDaySave();
          state.currentDate = btn.dataset.pickIso;
          state.expandedNoteId = null;
          closePortal();
          await loadAndRenderReflectionMode();
        });
      });
    };
    openPortal(anchor, renderCal);
  }

  function renderDiaryReviewDrawer() {
    const drawer = document.getElementById("diary-review-drawer");
    const listEl = document.getElementById("diary-drawer-list");
    const titleEl = document.getElementById("diary-drawer-title");
    if (!drawer || !listEl) return;

    const show = state.mode === "reflect" && state.reflectView === "daily" && state.drawerOpen;
    drawer.classList.toggle("hidden", !show);
    if (!show) return;

    if (titleEl) titleEl.textContent = I18n ? I18n.t("diaryContextBtn") : L("Dò lại hôm nay", "Today's Context");
    const ctx = state.dayBundle?.day_context || { completed_tasks: [], habits: [], external_events: [] };
    const memories = state.dayBundle?.memories || [];

    listEl.innerHTML = `
      <div>
        <div class="drawer-sec-title">✓ ${L("Việc đã hoàn thành", "Completed Tasks")} (${ctx.completed_tasks.length})</div>
        ${ctx.completed_tasks.length ? ctx.completed_tasks.map((tk) => `
          <div class="drawer-item-row">
            <span style="flex:1;min-width:0">${esc(tk.title)}</span>
            <button type="button" class="drawer-write-btn" data-drop-note="${esc(tk.title)}" data-drop-area="${esc(tk.area_id || "")}" data-drop-task="${esc(tk.id)}">+ ${L("Viết note", "Write")}</button>
          </div>
        `).join("") : `<div style="font-size:12.5px;color:var(--text-muted)">${L("Chưa có việc hoàn thành trong ngày này.", "No completed tasks on this day.")}</div>`}
      </div>
      <div>
        <div class="drawer-sec-title">🔥 ${L("Thói quen lối sống", "Lifestyle Habits")}</div>
        ${ctx.habits.length ? ctx.habits.map((hb) => `
          <div class="drawer-item-row">
            <span style="flex:1;min-width:0">${hb.checked ? "✅" : "⬜"} ${esc(hb.title)}</span>
            <button type="button" class="drawer-write-btn" data-drawer-habit="${esc(hb.id)}">${hb.checked ? L("Đã tick", "Done") : L("Check-in", "Check")}</button>
          </div>
        `).join("") : `<div style="font-size:12.5px;color:var(--text-muted)">${L("Chưa tạo thói quen lối sống trong Mục tiêu.", "No lifestyle habits set under Goals yet.")}</div>`}
      </div>
      <div>
        <div class="drawer-sec-title"><svg class="meta-svg-ic" viewBox="0 0 24 24" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg> ${L("Lịch sự kiện (.ics)", "Calendar Events (.ics)")}</div>
        ${ctx.external_events.length ? ctx.external_events.map((ev) => `
          <div class="drawer-item-row">
            <span style="flex:1;min-width:0">${ev.start_time ? `<strong>${esc(ev.start_time)}</strong> ` : ""}${esc(ev.title)}</span>
            <button type="button" class="drawer-write-btn" data-drop-note="${esc(ev.title)}" data-drop-area="">+ ${L("Viết note", "Write")}</button>
          </div>
        `).join("") : `<div style="font-size:12.5px;color:var(--text-muted)">${L("Không có lịch .ics trong ngày.", "No .ics events on this day.")}</div>`}
      </div>
      <div>
        <div class="drawer-sec-title">🕰️ ${L("Ký ức ngày này kỳ trước", "On This Day")}</div>
        ${memories.length ? memories.map((mem) => `
          <div class="drawer-item-row" style="flex-direction:column;align-items:flex-start;gap:4px;cursor:pointer" data-mem-jump="${esc(mem.date)}">
            <div style="display:flex;align-items:center;gap:6px;width:100%;justify-content:space-between">
              <strong style="font-size:12px;color:var(--accent-text)">${esc(isEn() ? mem.label_en : mem.label_vi)} (${esc(mem.date)})</strong>
              ${mem.primary_quadrant ? `<span class="mm-dot" data-q="${esc(mem.primary_quadrant)}"></span>` : ""}
            </div>
            <span style="font-size:12.5px;color:var(--text-secondary)">${esc(mem.snippet)}</span>
            ${mem.lesson_text ? `<span style="font-size:11.5px;font-style:italic;color:var(--amber)">⭐ ${esc(mem.lesson_text)}</span>` : ""}
          </div>
        `).join("") : `<div style="font-size:12.5px;color:var(--text-muted)">${L("Chưa có ký ức ngày này ở các kỳ trước.", "No past memories on this calendar day yet.")}</div>`}
      </div>
    `;

    listEl.querySelectorAll("[data-drop-note]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const n = createDraftStickyNote(state.currentDate, {
          title: btn.dataset.dropNote,
          area_ids: btn.dataset.dropArea ? [btn.dataset.dropArea] : [],
          linked_task_id: btn.dataset.dropTask || null
        });
        if (!n) return;
        state.drawerOpen = false;
        renderReflectionUI();
        showToast(L("🗒️ Đã thả 1 tờ giấy mới lên bàn!", "🗒️ Dropped a new sticky note on the desk!"));
        setTimeout(() => focusLiteEditor(`[data-note-id="${n.id}"] .note-body-textarea`), 40);
      });
    });

    listEl.querySelectorAll("[data-drawer-habit]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          const res = await diaryApi(`/api/sub-goals/${btn.dataset.drawerHabit}/checkin`, {
            method: "POST",
            body: JSON.stringify({ date: state.currentDate })
          });
          if (res.checked) bridge()?.playCompleteSound?.();
          await loadDayData(state.currentDate);
          renderDiaryReviewDrawer();
          bridge()?.loadBootstrap?.();
        } catch (err) {
          showToast(err.message, true);
        }
      });
    });

    listEl.querySelectorAll("[data-mem-jump]").forEach((row) => {
      row.addEventListener("click", async () => {
        await flushDaySave();
        state.currentDate = row.dataset.memJump;
        state.drawerOpen = false;
        await loadAndRenderReflectionMode();
      });
    });
  }

  document.getElementById("btn-close-diary-drawer")?.addEventListener("click", () => {
    state.drawerOpen = false;
    renderDiaryReviewDrawer();
    renderReflectionHeader();
  });

  function renderReflectionUI() {
    mountSidebarSwitcherAndNav();
    renderReflectionHeader();
    renderDiaryReviewDrawer();
    bridge()?.syncMobileFab?.();

    const ws = document.getElementById("diary-workspace");
    if (!ws) return;
    ws.innerHTML = "";

    const rv = state.reflectView;
    if (state.searchQuery.trim() || rv !== "week") {
      ws.classList.remove("is-weekly-planning-mode");
      if (document.body.classList.contains("allow-detail-panel")) {
        document.body.classList.remove("allow-detail-panel");
        bridge()?.closeDetailPanel?.();
      }
    }

    if (state.searchQuery.trim()) {
      renderDiarySearchResults(ws);
      return;
    }

    if (rv === "daily") renderDailyDesk(ws);
    else if (rv === "lessons") renderLessonsShelf(ws);
    else if (rv === "pixels") renderPixelsShelf(ws);
    else if (["week", "month", "quarter", "year"].includes(rv)) {
      if (window.DiaryReviews?.renderPeriodicReview) {
        window.DiaryReviews.renderPeriodicReview(ws, rv, state.reviewCursors[rv]);
      }
    }
  }

  // =========================================================================
  // 3B. REFLECTION GLOBAL SEARCH (Ctrl+K) & ZIP EXPORT
  // =========================================================================
  function clearReflectionSearch(resetInput = false) {
    if (state.searchTimer) {
      clearTimeout(state.searchTimer);
      state.searchTimer = null;
    }
    state.searchQuery = "";
    state.searchResults = null;
    if (resetInput) {
      const inp = document.getElementById("search-input");
      const clr = document.getElementById("btn-clear-search");
      if (inp) inp.value = "";
      if (clr) clr.classList.add("hidden");
    }
  }

  function renderDiarySearchResults(root) {
    const res = state.searchResults;
    const wrap = document.createElement("div");
    wrap.className = "diary-search-results";

    if (!res) {
      wrap.innerHTML = `<div class="diary-card" style="color:var(--text-muted);font-size:13.5px">${esc(L("Đang tìm kiếm trong Sổ phản tư...", "Searching journal & reviews..."))}</div>`;
      root.appendChild(wrap);
      return;
    }

    const notes = res.notes || [];
    const reviews = res.reviews || [];
    const areas = getLifeAreas();

    if (!notes.length && !reviews.length) {
      wrap.innerHTML = `
        <div class="diary-card" style="text-align:center;padding:32px 20px">
          <strong style="font-size:15px">${esc(L(`Không tìm thấy kết quả cho "${res.query}"`, `No matches for "${res.query}"`))}</strong>
          <p class="muted-small" style="margin:6px 0 0">${esc(L("Thử gõ từ khóa khác (hỗ trợ tìm tiếng Việt không dấu).", "Try another keyword (accent-insensitive VI/EN supported)."))}</p>
        </div>
      `;
      root.appendChild(wrap);
      return;
    }

    wrap.innerHTML = `
      <div class="diary-search-header">
        <strong>${esc(L(`Tìm thấy ${res.total} kết quả cho "${res.query}"`, `Found ${res.total} match(es) for "${res.query}"`))}</strong>
        <button type="button" class="diary-btn" id="btn-diary-search-reset">${esc(L("Đóng tìm kiếm", "Clear search"))}</button>
      </div>
      ${notes.length ? `
        <div class="diary-search-group">
          <div class="review-col-title" style="margin-bottom:8px">📔 ${esc(L("Sticky Notes ngày", "Daily Sticky Notes"))} (${notes.length})</div>
          <div class="material-stack">
            ${notes.map((n) => `
              <button type="button" class="diary-search-hit is-paper" data-paper="${esc(n.paper_color || "cream")}" data-hit-date="${esc(n.date)}">
                <div class="material-card-top" style="width:100%">
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0">
                    <span class="note-meta-pill">${esc(n.date)}</span>
                    <strong style="font-size:13.5px">${esc(n.title || L("Ghi chú", "Note"))}</strong>
                  </div>
                  ${n.is_starred ? `<span style="color:var(--amber);font-size:12px">⭐</span>` : ""}
                </div>
                <div class="diary-search-snip">${renderInlineMarkdownPreview(n.snippet || n.lesson_text || "", 180)}</div>
                <div class="note-attached-pills">
                  ${(n.emotions || []).map((em) => `<span class="note-meta-pill" data-q="${esc(em.quadrant || "green")}"><span class="mm-dot" data-q="${esc(em.quadrant || "green")}"></span>${esc(emoLabel(em))}</span>`).join("")}
                  ${(n.area_ids || []).map((id) => { const a = areas.find((x) => x.id === id); return a ? `<span class="note-meta-pill">${esc(a.icon)} ${esc(a.name)}</span>` : ""; }).join("")}
                </div>
              </button>
            `).join("")}
          </div>
        </div>
      ` : ""}
      ${reviews.length ? `
        <div class="diary-search-group">
          <div class="review-col-title" style="margin-bottom:8px">☸ ${esc(L("Tổng kết định kỳ", "Periodic Reviews"))} (${reviews.length})</div>
          <div class="material-stack">
            ${reviews.map((rv) => `
              <button type="button" class="diary-search-hit" data-hit-rtype="${esc(rv.period_type)}" data-hit-rkey="${esc(rv.period_key)}">
                <div class="material-card-top" style="width:100%">
                  <strong style="font-size:14px">${esc(isEn() ? rv.label_en : rv.label_vi)}</strong>
                  ${rv.score_avg != null ? `<span class="note-meta-pill">TB ${rv.score_avg}/10</span>` : ""}
                </div>
                <div class="diary-search-snip">${renderInlineMarkdownPreview(rv.snippet || "", 180)}</div>
              </button>
            `).join("")}
          </div>
        </div>
      ` : ""}
    `;

    wrap.querySelector("#btn-diary-search-reset")?.addEventListener("click", () => {
      clearReflectionSearch(true);
      renderReflectionUI();
    });
    wrap.querySelectorAll("[data-hit-date]").forEach((btn) => btn.addEventListener("click", async () => {
      clearReflectionSearch(true);
      state.currentDate = btn.dataset.hitDate;
      state.reflectView = "daily";
      await loadAndRenderReflectionMode();
    }));
    wrap.querySelectorAll("[data-hit-rkey]").forEach((btn) => btn.addEventListener("click", async () => {
      clearReflectionSearch(true);
      state.reviewCursors[btn.dataset.hitRtype] = btn.dataset.hitRkey;
      state.reflectView = btn.dataset.hitRtype;
      await loadAndRenderReflectionMode();
    }));
    root.appendChild(wrap);
  }

  document.getElementById("search-input")?.addEventListener("input", (e) => {
    if (state.mode !== "reflect") return;
    const val = e.target.value;
    state.searchQuery = val;
    clearTimeout(state.searchTimer);
    if (!val.trim()) {
      state.searchResults = null;
      renderReflectionUI();
      return;
    }
    state.searchTimer = setTimeout(async () => {
      try {
        const res = await diaryApi(`/api/diary/search?q=${encodeURIComponent(val.trim())}`);
        if (state.searchQuery.trim() === val.trim()) {
          state.searchResults = res;
          renderReflectionUI();
        }
      } catch (err) {
        showToast(err.message, true);
      }
    }, 200);
  });

  document.getElementById("btn-clear-search")?.addEventListener("click", () => {
    if (state.mode !== "reflect") return;
    clearReflectionSearch(false);
    renderReflectionUI();
  });

  document.getElementById("btn-export-diary-zip")?.addEventListener("click", async (ev) => {
    const btn = ev.currentTarget;
    btn.disabled = true;
    try {
      const res = window.PersonalOSAuth && typeof window.PersonalOSAuth.authenticatedFetch === "function"
        ? await window.PersonalOSAuth.authenticatedFetch("/api/diary/export-zip", { method: "GET" })
        : await fetch("/api/diary/export-zip");
      if (!res.ok) throw new Error(L("Không thể xuất file ZIP.", "Failed to export ZIP."));
      const disp = res.headers.get("Content-Disposition") || "";
      const match = /filename="?([^";]+)"?/i.exec(disp);
      const filename = match ? match[1] : `SoPhanTu-Export-${TODAY}.zip`;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast(I18n ? I18n.t("diaryExportZipToast") : L("✓ Đã xuất file ZIP Sổ phản tư!", "✓ Exported Reflection Journal ZIP!"));
    } catch (err) {
      showToast(err.message, true);
    } finally {
      btn.disabled = false;
    }
  });

  // =========================================================================
  // 4A. EVENING WRAP-UP & TOMORROW'S 3 MITs (5-15m Closing Ritual)
  // =========================================================================
  const DEFAULT_DAILY_WRAPUP_PROMPTS = [
    {
      id: "highlight",
      vi: "1. Hôm nay có sự kiện nổi bật nào bạn nhớ nhất? Vì sao? Cảm xúc, suy nghĩ, hành động của bạn là gì, và có nhu cầu hay thông điệp gì ẩn phía dưới?",
      en: "1. What standout moment from today stays with you most? Why — what were your feelings, thoughts, and actions, and what underlying need or message sat beneath it?"
    },
    {
      id: "different",
      vi: "2. Có bất kỳ điều gì bạn đã có thể làm khác đi trong ngày hôm nay?",
      en: "2. Is there anything you could have done differently today?"
    },
    {
      id: "lesson",
      isLesson: true,
      vi: "3. Có bài học hay nhận thức nào bạn muốn neo lại từ hôm nay?",
      en: "3. What lesson or insight do you want to anchor from today?"
    }
  ];

  function getWrapupSourceRef(dateStr) {
    return `daily-wrapup:${dateStr}`;
  }

  function findWrapupNote(dateStr) {
    if (!state.dayBundle || state.dayBundle.date !== dateStr) return null;
    const sr = getWrapupSourceRef(dateStr);
    return (state.dayBundle.notes || []).find((n) => n && n.source_ref === sr) || null;
  }

  function ensureWrapupNote(dateStr) {
    const existing = findWrapupNote(dateStr);
    if (existing) return existing;
    return createDraftStickyNote(dateStr, {
      source_ref: getWrapupSourceRef(dateStr),
      paper_color: "lavender",
      title: L("🌙 Khép ngày", "🌙 Evening Wrap-up"),
      time_label: new Date().toTimeString().slice(0, 5)
    });
  }

  function getMitSlotsSafe(dateStr) {
    const appState = bridge()?.getState?.();
    if (!appState || !window.MyDay) {
      return [{ rank: 1, task: null }, { rank: 2, task: null }, { rank: 3, task: null }];
    }
    const archivedIds = bridge()?.getArchivedListIdsSet?.() || new Set();
    return window.MyDay.getMitSlotsForDate(appState.tasks || [], dateStr, archivedIds);
  }

  function hasDayWrapupProgress(dateStr) {
    const wn = findWrapupNote(dateStr);
    if (wn && isNoteMeaningful(wn)) return true;
    const tomorrow = addDays(dateStr, 1);
    const tSlots = getMitSlotsSafe(tomorrow);
    return tSlots.some((s) => Boolean(s.task));
  }

  function getDailyWrapupPromptConfig() {
    const cp = (bridge()?.getState?.()?.coachingPrompts || {}).daily_wrapup || {};
    const overrides = (cp.overrides && typeof cp.overrides === "object") ? cp.overrides : {};
    const hidden = new Set(Array.isArray(cp.hidden) ? cp.hidden.map(String) : []);
    const custom = Array.isArray(cp.custom)
      ? cp.custom.filter((c) => c && typeof c === "object" && c.id && String(c.label || "").trim())
      : [];
    return { overrides, hidden, custom };
  }

  function getResolvedDailyWrapupPrompts(includeHidden = false) {
    const { overrides, hidden, custom } = getDailyWrapupPromptConfig();
    const lang = isEn() ? "en" : "vi";
    const items = [];
    for (const def of DEFAULT_DAILY_WRAPUP_PROMPTS) {
      const isHidden = hidden.has(def.id);
      if (!includeHidden && isHidden) continue;
      items.push({
        id: def.id,
        label: String(overrides[def.id] || def[lang] || def.vi),
        isLesson: Boolean(def.isLesson),
        isCustom: false,
        hidden: isHidden
      });
    }
    for (const c of custom) {
      const isHidden = hidden.has(c.id);
      if (!includeHidden && isHidden) continue;
      items.push({
        id: String(c.id),
        label: String(c.label || ""),
        isLesson: false,
        isCustom: true,
        hidden: isHidden
      });
    }
    return items;
  }

  async function saveDailyWrapupPromptConfig(nextCfg) {
    if (!bridge()?.saveCoachingPrompts) return;
    try {
      await bridge().saveCoachingPrompts({ daily_wrapup: nextCfg });
      showToast(L("✓ Đã lưu câu hỏi Khép ngày", "✓ Saved evening wrap-up prompts"));
      renderReflectionUI();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function openEveningWrapup(dateStr = TODAY) {
    await flushDaySave();
    state.currentDate = dateStr || TODAY;
    state.eveningWrapupOpen = true;
    await setWorkspaceMode("reflect", "daily");
    renderReflectionUI();
    setTimeout(() => {
      document.querySelector(".evening-wrapup-card")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  }

  function openMoodMeterPortalForNote(anchorEl, note, onChanged) {
    let activeQ = (note.emotions && note.emotions[0]?.quadrant) || "green";
    let activeTier = "all";
    let searchQ = "";
    let hoveredWord = null;

    const tierMeta = [
      { id: "mild",     vi: "Nhẹ",        en: "Mild" },
      { id: "moderate", vi: "Rõ nét",     en: "Moderate" },
      { id: "intense",  vi: "Sâu / Mạnh", en: "Intense" }
    ];
    const quadObj = (qId) => MOOD_QUADRANTS.find((q) => q.id === qId) || MOOD_QUADRANTS[3];

    const updateDefBar = (box, word) => {
      const defEl = box.querySelector("#mm-def-bar");
      if (!defEl) return;
      if (word && emoHint(word)) {
        defEl.innerHTML = `<span class="mm-dot" data-q="${esc(word.quadrant || "green")}"></span><span><strong>${esc(emoLabel(word))}:</strong> ${esc(emoHint(word))}</span>`;
      } else {
        defEl.innerHTML = `<span style="color:var(--text-muted)">${L("Chạm hoặc di chuột lên một từ cảm xúc để xem giải nghĩa nhanh.", "Hover or tap any emotion word to see its brief nuance.")}</span>`;
      }
    };

    const renderMoodPop = (box, reposition) => {
      const wordsPool = allMoodWords();
      const selIds = new Set((note.emotions || []).map((em) => em.id));
      const qNorm = normSearch(searchQ);
      const isSearching = qNorm.length > 0;

      let listHtml = "";
      if (isSearching) {
        const matches = wordsPool.filter((w) =>
          normSearch(w.label_vi).includes(qNorm) ||
          normSearch(w.label_en).includes(qNorm) ||
          normSearch(w.hint_vi).includes(qNorm) ||
          normSearch(w.hint_en).includes(qNorm)
        );
        const hasExact = wordsPool.some((w) => normSearch(w.label_vi) === qNorm || normSearch(w.label_en) === qNorm);
        if (matches.length) {
          listHtml = `<div class="emo-pop-wrap">${matches.map((w) => `
            <button type="button" class="mm-word-chip ${selIds.has(w.id) ? "selected" : ""}" data-q="${esc(w.quadrant)}" data-toggle-mm="${esc(w.id)}">
              <span class="mm-dot" data-q="${esc(w.quadrant)}"></span>
              <span>${esc(emoLabel(w))}</span>
            </button>
          `).join("")}</div>`;
        } else {
          listHtml = `<div style="font-size:12px;color:var(--text-muted);padding:6px 2px">${L("Không thấy từ khớp trong bộ 144 cảm xúc.", "No matching word in the 144 preset list.")}</div>`;
        }
        if (!hasExact) {
          const qName = isEn() ? quadObj(activeQ).en : quadObj(activeQ).vi;
          listHtml += `<button type="button" class="mm-add-custom-btn" id="mm-add-custom-btn"><span class="mm-dot" data-q="${esc(activeQ)}"></span> ${esc(L(`+ Thêm "${searchQ.trim()}" vào ${qName}`, `+ Add "${searchQ.trim()}" to ${qName}`))}</button>`;
        }
      } else {
        const quadWords = wordsPool.filter((w) => w.quadrant === activeQ);
        const tiersToShow = activeTier === "all" ? tierMeta : tierMeta.filter((t) => t.id === activeTier);
        listHtml = tiersToShow.map((t) => {
          const tw = quadWords.filter((w) => (w.tier || "moderate") === t.id);
          if (!tw.length) return "";
          return `
            <div>
              <div class="mm-tier-lbl">${esc(isEn() ? t.en : t.vi)} · ${tw.length}</div>
              <div class="emo-pop-wrap">
                ${tw.map((w) => `
                  <button type="button" class="mm-word-chip ${selIds.has(w.id) ? "selected" : ""}" data-q="${esc(w.quadrant)}" data-toggle-mm="${esc(w.id)}">
                    <span class="mm-dot" data-q="${esc(w.quadrant)}"></span>
                    <span>${esc(emoLabel(w))}</span>
                  </button>
                `).join("")}
              </div>
            </div>
          `;
        }).join("");
      }

      const qTotal = wordsPool.filter((w) => w.quadrant === activeQ).length;
      const tierLbl = (tid) => {
        if (tid === "all") return L(`Tất cả (${qTotal})`, `All (${qTotal})`);
        if (tid === "mild") return L("Nhẹ", "Mild");
        if (tid === "moderate") return L("Rõ", "Mod");
        return L("Mạnh", "Deep");
      };

      box.innerHTML = `
        <div class="mm-search-wrap">
          <input type="text" class="mm-quick-input" id="mm-search-add-inp" placeholder="${L("Tìm trong 144 cảm xúc (không dấu VI/EN)...", "Search 144 emotions (VI/EN)...")}" value="${esc(searchQ)}" />
          ${isSearching ? `<button type="button" class="note-icon-btn" id="mm-clear-search" title="${L("Xóa tìm kiếm", "Clear")}">${SVGS.close}</button>` : ""}
        </div>
        ${isSearching ? "" : `
          <div class="mm-matrix">
            ${MOOD_QUADRANTS.map((q) => `
              <button type="button" class="mm-quad-btn ${activeQ === q.id ? "active" : ""}" data-q="${q.id}" data-pick-q="${q.id}">
                <span class="mm-quad-title"><span class="mm-dot" data-q="${q.id}"></span>${esc(isEn() ? q.en : q.vi)}</span>
                <span class="mm-quad-sub">${esc(isEn() ? q.subEn : q.subVi)}</span>
              </button>
            `).join("")}
          </div>
          <div class="mm-tier-filter" role="tablist">
            ${["all", "mild", "moderate", "intense"].map((tid) => `
              <button type="button" class="mm-tier-btn ${activeTier === tid ? "active" : ""}" data-pick-tier="${tid}">${esc(tierLbl(tid))}</button>
            `).join("")}
          </div>
        `}
        <div class="mm-words-scroll">${listHtml}</div>
        <div class="mm-def-bar" id="mm-def-bar"></div>
      `;
      updateDefBar(box, hoveredWord);

      box.querySelectorAll("[data-pick-q]").forEach((btn) => btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        activeQ = btn.dataset.pickQ;
        activeTier = "all";
        hoveredWord = null;
        renderMoodPop(box, reposition);
      }));
      box.querySelectorAll("[data-pick-tier]").forEach((btn) => btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        activeTier = btn.dataset.pickTier;
        renderMoodPop(box, reposition);
      }));
      box.querySelectorAll("[data-toggle-mm]").forEach((btn) => {
        const wid = btn.dataset.toggleMm;
        const wordObj = allMoodWords().find((x) => x.id === wid);
        btn.addEventListener("mouseenter", () => { hoveredWord = wordObj; updateDefBar(box, wordObj); });
        btn.addEventListener("focus", () => { hoveredWord = wordObj; updateDefBar(box, wordObj); });
        btn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          hoveredWord = wordObj;
          note.emotions = note.emotions || [];
          const idx = note.emotions.findIndex((x) => x.id === wid);
          if (idx >= 0) note.emotions.splice(idx, 1);
          else if (wordObj) {
            note.emotions.push({
              id: wordObj.id,
              label: wordObj.label_vi,
              label_vi: wordObj.label_vi,
              label_en: wordObj.label_en,
              quadrant: wordObj.quadrant
            });
          }
          renderMoodPop(box, reposition);
          if (typeof onChanged === "function") onChanged();
        });
      });

      const inp = box.querySelector("#mm-search-add-inp");
      inp?.addEventListener("input", () => {
        searchQ = inp.value;
        hoveredWord = null;
        renderMoodPop(box, reposition);
        const ni = box.querySelector("#mm-search-add-inp");
        if (ni) { ni.focus(); ni.setSelectionRange(ni.value.length, ni.value.length); }
      });
      box.querySelector("#mm-clear-search")?.addEventListener("click", (ev) => {
        ev.stopPropagation();
        searchQ = "";
        renderMoodPop(box, reposition);
        box.querySelector("#mm-search-add-inp")?.focus();
      });
      box.querySelector("#mm-add-custom-btn")?.addEventListener("click", async (ev) => {
        ev.stopPropagation();
        const txt = searchQ.trim();
        if (!txt) return;
        try {
          const created = await diaryApi("/api/diary/custom-emotions", {
            method: "POST",
            body: JSON.stringify({ label: txt, quadrant: activeQ, tier: "moderate" })
          });
          state.customEmotions.push(created);
          note.emotions = note.emotions || [];
          note.emotions.push({
            id: created.id,
            label: created.label_vi,
            label_vi: created.label_vi,
            label_en: created.label_en,
            quadrant: created.quadrant
          });
          searchQ = "";
          hoveredWord = created;
          renderMoodPop(box, reposition);
          if (typeof onChanged === "function") onChanged();
        } catch (err) {
          showToast(err.message, true);
        }
      });

      if (typeof reposition === "function") requestAnimationFrame(reposition);
    };
    openPortal(anchorEl, renderMoodPop, { isMoodPopover: true });
  }

  function openAreaPortalForNote(anchorEl, note, onChanged) {
    const renderAreaPop = (box) => {
      const curAreas = getLifeAreas();
      box.innerHTML = `<div class="emo-pop-lbl">${L("Gắn lĩnh vực", "Tag Life Areas")}</div><div class="emo-pop-wrap">${curAreas.map((a) => {
        const sel = (note.area_ids || []).includes(a.id);
        return `<button type="button" class="emo-pop-pill ${sel ? "selected" : ""}" data-pa="${esc(a.id)}">${esc(a.icon)} ${esc(a.name)}</button>`;
      }).join("")}</div><div class="emo-pop-footer"><button type="button" class="emo-pop-manage-btn" data-manage-areas>${SVGS.sliders} ${L("Quản lý lĩnh vực...", "Manage areas...")}</button></div>`;
      box.querySelectorAll("[data-pa]").forEach((b) => b.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const id = b.dataset.pa;
        note.area_ids = note.area_ids || [];
        const i = note.area_ids.indexOf(id);
        if (i >= 0) note.area_ids.splice(i, 1); else note.area_ids.push(id);
        renderAreaPop(box);
        if (typeof onChanged === "function") onChanged();
      }));
      box.querySelector("[data-manage-areas]")?.addEventListener("click", (ev) => {
        ev.stopPropagation();
        closePortal();
        bridge()?.openLifeAreasModal?.();
      });
    };
    openPortal(anchorEl, renderAreaPop);
  }

  function buildEveningWrapupTomorrowMitsBlock(dateStr) {
    const tomorrow = addDays(dateStr, 1);
    const todaySlots = getMitSlotsSafe(dateStr);
    const tomorrowSlots = getMitSlotsSafe(tomorrow);
    const unfinishedTodayMits = todaySlots
      .map((s) => s.task)
      .filter((tk) => tk && !tk.completed);
    const goals = bridge()?.getState?.()?.goals || [];
    const goalById = new Map(goals.map((g) => [g.id, g]));

    const sec = document.createElement("div");
    sec.className = "ew-mits-block";
    sec.dataset.tomorrowDate = tomorrow;

    const hdr = document.createElement("div");
    hdr.className = "ew-mits-hdr";
    const tLabel = formatDateHeading(tomorrow);
    hdr.innerHTML = `
      <div class="ew-mits-title">${SVGS.target} ${esc(L("4. Ngày mai, 3 MITs của bạn là gì?", "4. What are your 3 MITs for tomorrow?"))}</div>
      <span class="ew-mits-date-pill">${esc(tLabel)}</span>
    `;
    sec.appendChild(hdr);

    if (unfinishedTodayMits.length > 0) {
      const carryRow = document.createElement("div");
      carryRow.className = "ew-carryover-row";
      const carryLbl = document.createElement("span");
      carryLbl.className = "ew-carryover-lbl";
      carryLbl.textContent = L("MIT hôm nay chưa xong:", "Unfinished MITs today:");
      carryRow.appendChild(carryLbl);

      for (const tk of unfinishedTodayMits) {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "ew-carryover-chip";
        chip.textContent = `↪ ${L("Chuyển tiếp", "Carry over")}: ${tk.title}`;
        chip.title = L("Chuyển tiếp sang MIT ngày mai", "Move to tomorrow's MIT");
        chip.addEventListener("click", (e) => {
          e.stopPropagation();
          bridge()?.openMitReplaceOrAssign?.(tk, chip, tomorrow, {
            onDone: () => refreshEveningWrapupMitsOnly()
          });
        });
        carryRow.appendChild(chip);
      }
      sec.appendChild(carryRow);
    }

    const slotsWrap = document.createElement("div");
    slotsWrap.className = "ew-mits-slots";

    for (const slot of tomorrowSlots) {
      const card = document.createElement("div");
      if (!slot.task) {
        card.className = "ew-mit-slot is-empty";
        card.setAttribute("role", "button");
        card.tabIndex = 0;
        card.innerHTML = `
          <span class="ew-mit-rank is-empty">${slot.rank}</span>
          <span class="ew-mit-empty-txt">+ ${esc(L(`Chọn hoặc gõ nhanh MIT #${slot.rank} cho ngày mai`, `Pick or quick-add MIT #${slot.rank} for tomorrow`))}</span>
        `;
        const openPick = (e) => {
          e.stopPropagation();
          bridge()?.openMitPickerPopover?.(card, {
            dateIso: tomorrow,
            rank: slot.rank,
            onDone: () => refreshEveningWrapupMitsOnly()
          });
        };
        card.addEventListener("click", openPick);
        card.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openPick(e);
          }
        });
      } else {
        const tk = slot.task;
        const gObj = tk.goal_id ? goalById.get(tk.goal_id) : null;
        card.className = "ew-mit-slot is-filled";
        card.innerHTML = `
          <span class="ew-mit-rank">${slot.rank}</span>
          <div class="ew-mit-info">
            <div class="ew-mit-title">${esc(tk.title)}</div>
            ${(gObj || tk.scheduled_time) ? `<div class="ew-mit-meta">${gObj ? `<span>🎯 ${esc(gObj.title)}</span>` : ""}${tk.scheduled_time ? `<span>🕒 ${esc(tk.scheduled_time)}</span>` : ""}</div>` : ""}
          </div>
          <div class="ew-mit-acts">
            <button type="button" class="ew-mit-act-btn btn-ew-swap" title="${esc(L("Đổi vị trí 1 · 2 · 3", "Switch slot 1 · 2 · 3"))}">⇅</button>
            <button type="button" class="ew-mit-act-btn danger btn-ew-rm" title="${esc(L("Gỡ khỏi MIT ngày mai", "Remove from tomorrow's MIT"))}">×</button>
          </div>
        `;
        card.querySelector(".btn-ew-swap").addEventListener("click", (e) => {
          e.stopPropagation();
          bridge()?.openMitSlotSwitchPopover?.(tk, e.currentTarget, tomorrow, () => refreshEveningWrapupMitsOnly());
        });
        card.querySelector(".btn-ew-rm").addEventListener("click", async (e) => {
          e.stopPropagation();
          await bridge()?.removeTaskFromMit?.(tk.id, tomorrow, {
            keepInMyDay: false,
            onDone: () => refreshEveningWrapupMitsOnly()
          });
        });
      }
      slotsWrap.appendChild(card);
    }

    sec.appendChild(slotsWrap);
    return sec;
  }

  function refreshEveningWrapupMitsOnly() {
    const existingBlock = document.querySelector(".evening-wrapup-card .ew-mits-block");
    if (existingBlock && state.eveningWrapupOpen) {
      const fresh = buildEveningWrapupTomorrowMitsBlock(state.currentDate);
      existingBlock.replaceWith(fresh);
    }
    const hdrBtn = document.getElementById("btn-d-evening-wrapup");
    if (hdrBtn && state.reflectView === "daily") {
      const hasTick = hdrBtn.querySelector(".diary-wrapup-done-tick");
      const done = hasDayWrapupProgress(state.currentDate);
      if (done && !hasTick) {
        const sp = document.createElement("span");
        sp.className = "diary-wrapup-done-tick";
        sp.textContent = "✓";
        hdrBtn.appendChild(sp);
      } else if (!done && hasTick) {
        hasTick.remove();
      }
    }
  }

  function renderEveningWrapupPromptEditor(host) {
    const cfg = getDailyWrapupPromptConfig();
    const resolved = getResolvedDailyWrapupPrompts(true);
    const box = document.createElement("div");
    box.className = "ew-prompt-editor";
    box.innerHTML = `
      <div class="ew-pe-hdr">
        <strong>✎ ${esc(L("Tùy chỉnh câu hỏi Khép ngày", "Customize Evening Wrap-up Questions"))}</strong>
        <button type="button" class="diary-btn" id="btn-ew-pe-reset" style="font-size:11.5px;padding:3px 9px">${esc(L("Khôi phục mặc định", "Reset defaults"))}</button>
      </div>
      <div class="ew-pe-list">
        ${resolved.map((p) => `
          <div class="ew-pe-row" data-pe-id="${esc(p.id)}">
            <label class="ew-pe-vis" title="${esc(L("Hiện / Ẩn câu hỏi", "Show / Hide question"))}">
              <input type="checkbox" class="ew-pe-show-cb" ${p.hidden ? "" : "checked"} />
            </label>
            <input type="text" class="ew-pe-input" value="${esc(p.label)}" maxlength="280" />
            ${p.isCustom ? `<button type="button" class="note-icon-btn danger ew-pe-del" title="${esc(L("Xóa câu hỏi", "Delete question"))}">${SVGS.trash}</button>` : ""}
          </div>
        `).join("")}
      </div>
      <div class="ew-pe-add-row">
        <input type="text" class="ew-pe-add-input" id="inp-ew-pe-new" placeholder="${esc(L("+ Thêm câu hỏi riêng của bạn...", "+ Add your own closing question..."))}" maxlength="280" />
        <button type="button" class="diary-btn" id="btn-ew-pe-add">${esc(L("Thêm", "Add"))}</button>
      </div>
      <div class="ew-pe-foot">
        <button type="button" class="diary-btn" id="btn-ew-pe-cancel">${esc(L("Đóng", "Close"))}</button>
        <button type="button" class="diary-btn primary" id="btn-ew-pe-save">${esc(L("Lưu câu hỏi", "Save Questions"))}</button>
      </div>
    `;

    const workingCustom = cfg.custom.map((c) => ({ ...c }));

    box.querySelectorAll(".ew-pe-del").forEach((btn) => {
      btn.addEventListener("click", () => {
        const row = btn.closest(".ew-pe-row");
        const id = row?.dataset.peId;
        const idx = workingCustom.findIndex((c) => c.id === id);
        if (idx >= 0) workingCustom.splice(idx, 1);
        row?.remove();
      });
    });

    const addCustomPromptRow = () => {
      const inp = box.querySelector("#inp-ew-pe-new");
      const val = (inp?.value || "").trim();
      if (!val) return;
      const newId = `ew_${Date.now().toString(36)}`;
      workingCustom.push({ id: newId, label: val });
      const row = document.createElement("div");
      row.className = "ew-pe-row";
      row.dataset.peId = newId;
      row.innerHTML = `
        <label class="ew-pe-vis"><input type="checkbox" class="ew-pe-show-cb" checked /></label>
        <input type="text" class="ew-pe-input" value="${esc(val)}" maxlength="280" />
        <button type="button" class="note-icon-btn danger ew-pe-del" title="${esc(L("Xóa câu hỏi", "Delete question"))}">${SVGS.trash}</button>
      `;
      row.querySelector(".ew-pe-del").addEventListener("click", () => {
        const idx = workingCustom.findIndex((c) => c.id === newId);
        if (idx >= 0) workingCustom.splice(idx, 1);
        row.remove();
      });
      box.querySelector(".ew-pe-list").appendChild(row);
      inp.value = "";
    };

    box.querySelector("#btn-ew-pe-add").addEventListener("click", addCustomPromptRow);
    box.querySelector("#inp-ew-pe-new").addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.isComposing) {
        e.preventDefault();
        addCustomPromptRow();
      }
    });

    box.querySelector("#btn-ew-pe-reset").addEventListener("click", async () => {
      state.eveningPromptEditorOpen = false;
      await saveDailyWrapupPromptConfig(null);
    });
    box.querySelector("#btn-ew-pe-cancel").addEventListener("click", () => {
      state.eveningPromptEditorOpen = false;
      renderReflectionUI();
    });
    box.querySelector("#btn-ew-pe-save").addEventListener("click", async () => {
      const overrides = {};
      const hidden = [];
      const customOut = [];
      const defIds = new Set(DEFAULT_DAILY_WRAPUP_PROMPTS.map((d) => d.id));
      const lang = isEn() ? "en" : "vi";

      box.querySelectorAll(".ew-pe-row").forEach((row) => {
        const id = row.dataset.peId;
        const visible = row.querySelector(".ew-pe-show-cb")?.checked;
        const text = (row.querySelector(".ew-pe-input")?.value || "").trim();
        if (!visible) hidden.push(id);
        if (defIds.has(id)) {
          const def = DEFAULT_DAILY_WRAPUP_PROMPTS.find((d) => d.id === id);
          if (text && def && text !== def[lang]) overrides[id] = text;
        } else if (text) {
          customOut.push({ id, label: text });
        }
      });

      state.eveningPromptEditorOpen = false;
      await saveDailyWrapupPromptConfig({ overrides, hidden, custom: customOut });
    });

    host.appendChild(box);
  }

  function renderEveningWrapupCard(root) {
    const dateStr = state.currentDate;
    const existingNote = findWrapupNote(dateStr);
    const todaySlots = getMitSlotsSafe(dateStr);
    const mitDoneCnt = todaySlots.filter((s) => s.task && s.task.completed).length;
    const ctx = state.dayBundle?.day_context || { completed_tasks: [], habits: [] };
    const tasksDoneCnt = (ctx.completed_tasks || []).length;
    const habitsDoneCnt = (ctx.habits || []).length;

    const prompts = getResolvedDailyWrapupPrompts(false);
    const bodyPrompts = prompts.filter((p) => !p.isLesson);
    const lessonPrompt = prompts.find((p) => p.isLesson) || null;
    const areas = getLifeAreas();

    const card = document.createElement("section");
    card.className = "evening-wrapup-card";

    card.innerHTML = `
      <div class="ew-header">
        <div class="ew-header-left">
          <h3 class="ew-title">${SVGS.sunset} ${esc(L("Khép ngày & Chốt 3 MITs ngày mai", "Evening Wrap-up & Tomorrow's 3 MITs"))}</h3>
          <span class="ew-sub">${esc(L("Nghi thức 5–15 phút · Tự động lưu thành tờ ghi chú ngày này", "5–15 min closing ritual · Auto-saved as today's wrap-up note"))}</span>
        </div>
        <div class="ew-header-actions">
          <button type="button" class="diary-btn ew-edit-prompts-btn" id="btn-ew-edit-prompts">✎ ${esc(L("Tùy chỉnh câu hỏi", "Customize questions"))}</button>
          <button type="button" class="note-icon-btn" id="btn-ew-close" title="${esc(L("Thu gọn khung Khép ngày", "Collapse wrap-up"))}">${SVGS.close}</button>
        </div>
      </div>

      <div class="ew-summary-strip">
        <span>${SVGS.target} ${esc(L(`MITs hôm nay: ${mitDoneCnt}/3 hoàn thành`, `Today's MITs: ${mitDoneCnt}/3 done`))}</span>
        <span class="ew-dot">·</span>
        <span>✓ ${esc(L(`Việc đã xong: ${tasksDoneCnt}`, `Tasks done: ${tasksDoneCnt}`))}</span>
        <span class="ew-dot">·</span>
        <span>🔥 ${esc(L(`Thói quen: ${habitsDoneCnt}`, `Habits: ${habitsDoneCnt}`))}</span>
      </div>

      <div id="ew-prompt-editor-host"></div>

      <div class="ew-reflection-block">
        ${bodyPrompts.length ? `
          <div class="ew-guiding-prompts">
            <div class="ew-gp-hdr">
              <span class="ew-gp-lbl">${esc(L("Câu hỏi gợi mở (chạm để chèn vào bài viết)", "Guiding prompts (tap to insert)"))}</span>
              <button type="button" class="ew-insert-all-btn" id="btn-ew-insert-all">+ ${esc(L("Chèn khung câu hỏi", "Insert prompt outline"))}</button>
            </div>
            <div class="ew-gp-chips">
              ${bodyPrompts.map((p) => `<button type="button" class="ew-gp-chip" data-ew-prompt="${esc(p.label)}">${esc(p.label)}</button>`).join("")}
            </div>
          </div>
        ` : ""}

        <textarea class="ew-body-textarea" placeholder="${esc(L("Ghi lại sự kiện nổi bật, tầng cảm xúc / nhu cầu bên dưới và điều bạn có thể làm khác đi... (Hỗ trợ Lite Markdown)", "Capture today's standout moment, feelings/needs beneath it, and what you could do differently... (Lite Markdown supported)"))}">${esc(existingNote?.content_md || "")}</textarea>

        ${lessonPrompt ? `
          <div class="ew-lesson-box">
            <div class="ew-lesson-lbl">⭐ ${esc(lessonPrompt.label)}</div>
            <textarea class="ew-lesson-textarea" placeholder="${esc(L("Ghi 1–2 câu bài học / nhận thức đắt giá → tự ghim vào Kho bài học...", "Capture 1–2 lines to auto-pin into your Lessons Vault..."))}">${esc(existingNote?.lesson_text || "")}</textarea>
          </div>
        ` : ""}

        <div class="ew-meta-bar">
          <div class="ew-attached-pills"></div>
          <div class="ew-meta-actions">
            <button type="button" class="note-chip-btn" id="btn-ew-emo">${SVGS.heart} ${esc(L("+ Cảm xúc", "+ Emotion"))}</button>
            <button type="button" class="note-chip-btn" id="btn-ew-area">${SVGS.compass} ${esc(L("+ Lĩnh vực", "+ Area"))}</button>
          </div>
        </div>
      </div>
    `;

    const peHost = card.querySelector("#ew-prompt-editor-host");
    if (state.eveningPromptEditorOpen && peHost) {
      renderEveningWrapupPromptEditor(peHost);
    }

    card.querySelector("#btn-ew-edit-prompts").addEventListener("click", () => {
      state.eveningPromptEditorOpen = !state.eveningPromptEditorOpen;
      renderReflectionUI();
    });
    card.querySelector("#btn-ew-close").addEventListener("click", async () => {
      await flushDaySave();
      state.eveningWrapupOpen = false;
      state.eveningPromptEditorOpen = false;
      renderReflectionUI();
    });

    const pillsHost = card.querySelector(".ew-attached-pills");
    const renderWrapupPills = () => {
      const wn = findWrapupNote(dateStr);
      if (!pillsHost) return;
      if (!wn) {
        pillsHost.innerHTML = "";
        return;
      }
      pillsHost.innerHTML =
        (wn.emotions || []).map((em) => `<span class="note-meta-pill" data-q="${esc(em.quadrant || "green")}"><span class="mm-dot" data-q="${esc(em.quadrant || "green")}"></span>${esc(emoLabel(em))}</span>`).join("") +
        (wn.area_ids || []).map((id) => {
          const a = areas.find((x) => x.id === id);
          return a ? `<span class="note-meta-pill">${esc(a.icon)} ${esc(a.name)}</span>` : "";
        }).join("");
    };
    renderWrapupPills();

    const bodyTa = card.querySelector(".ew-body-textarea");
    const bodyEditor = attachLiteMarkdownEditor(bodyTa, {
      variant: "body",
      onChange: (val) => {
        const wn = ensureWrapupNote(dateStr);
        if (!wn) return;
        wn.content_md = val;
        scheduleDaySave();
      }
    });

    const insertPromptHeading = (promptText) => {
      const cur = bodyEditor.getValue() || "";
      const snippet = `${cur.trim() ? "\n\n" : ""}**${promptText}**\n`;
      bodyEditor.insert(snippet);
      const wn = ensureWrapupNote(dateStr);
      if (wn) {
        wn.content_md = bodyEditor.getValue();
        scheduleDaySave();
      }
    };

    card.querySelectorAll("[data-ew-prompt]").forEach((btn) => {
      btn.addEventListener("click", () => insertPromptHeading(btn.dataset.ewPrompt));
    });

    card.querySelector("#btn-ew-insert-all")?.addEventListener("click", () => {
      const cur = bodyEditor.getValue() || "";
      const outline = bodyPrompts.map((p) => `**${p.label}**\n`).join("\n");
      const next = cur.trim() ? `${cur.trimEnd()}\n\n${outline}` : outline;
      bodyEditor.setValue(next);
      bodyEditor.focus();
      const wn = ensureWrapupNote(dateStr);
      if (wn) {
        wn.content_md = next;
        scheduleDaySave();
      }
    });

    const lessonTa = card.querySelector(".ew-lesson-textarea");
    if (lessonTa) {
      attachLiteMarkdownEditor(lessonTa, {
        variant: "lesson",
        onChange: (val) => {
          const wn = ensureWrapupNote(dateStr);
          if (!wn) return;
          wn.lesson_text = val;
          wn.is_starred = Boolean(val.trim()) || wn.is_starred;
          scheduleDaySave();
        }
      });
    }

    card.querySelector("#btn-ew-emo").addEventListener("click", (e) => {
      e.stopPropagation();
      const wn = ensureWrapupNote(dateStr);
      if (!wn) return;
      openMoodMeterPortalForNote(e.currentTarget, wn, () => {
        renderWrapupPills();
        scheduleDaySave();
      });
    });

    card.querySelector("#btn-ew-area").addEventListener("click", (e) => {
      e.stopPropagation();
      const wn = ensureWrapupNote(dateStr);
      if (!wn) return;
      openAreaPortalForNote(e.currentTarget, wn, () => {
        renderWrapupPills();
        scheduleDaySave();
      });
    });

    // Closing section: 4. Tomorrow's 3 MITs
    card.appendChild(buildEveningWrapupTomorrowMitsBlock(dateStr));

    root.appendChild(card);
  }

  // =========================================================================
  // 4. DAILY STICKY NOTES DESK & SHARED NOTE COMPONENT
  // =========================================================================
  function renderDailyDesk(root) {
    const mig = isCloudMode() ? null : state.migrationPreview;
    if (mig && mig.available && mig.local_diary_empty && mig.pending_notes_count > 0 && !state.migrateBannerDismissed) {
      const banner = document.createElement("div");
      banner.className = "diary-migrate-banner";
      banner.innerHTML = `
        <div class="diary-migrate-banner-info">
          <strong>${SVGS.journal} ${L("Phát hiện dữ liệu từ Nhật Ký Cảm Xúc (15. Diary)", "Found Existing Data from Emotion Diary (15. Diary)")}</strong>
          <span>${L(`Có ${mig.daily_days_count} ngày nhật ký (${mig.daily_notes_count} ghi chú) và ${mig.goals_candidates.length} mục tiêu năm sẵn sàng gộp an toàn.`, `${mig.daily_days_count} diary days (${mig.daily_notes_count} notes) and ${mig.goals_candidates.length} yearly goals ready for safe merge.`)}</span>
        </div>
        <div style="display:flex;gap:8px;align-items:center">
          <button type="button" class="diary-btn primary" id="btn-banner-migrate">${L("Xem trước & Gộp ngay", "Preview & Merge")}</button>
          <button type="button" class="note-icon-btn" id="btn-banner-dismiss" title="${L("Ẩn", "Dismiss")}">${SVGS.close}</button>
        </div>
      `;
      banner.querySelector("#btn-banner-migrate").addEventListener("click", () => openMigrationWizard());
      banner.querySelector("#btn-banner-dismiss").addEventListener("click", () => {
        state.migrateBannerDismissed = true;
        banner.remove();
      });
      root.appendChild(banner);
    }

    const wrapRef = getWrapupSourceRef(state.currentDate);
    const allNotes = state.dayBundle?.notes || [];
    const notes = state.eveningWrapupOpen
      ? allNotes.filter((n) => n && n.source_ref !== wrapRef)
      : allNotes;

    if (state.eveningWrapupOpen) {
      const split = document.createElement("div");
      split.className = "daily-desk-split " + (notes.length > 0 ? "has-notes" : "no-notes");

      if (notes.length > 0) {
        const notesPane = document.createElement("div");
        notesPane.className = "daily-split-notes";
        const notesHdr = document.createElement("div");
        notesHdr.className = "daily-split-notes-hdr";
        notesHdr.textContent = L(`Ghi chú hôm nay (${notes.length})`, `Today's Notes (${notes.length})`);
        notesPane.appendChild(notesHdr);

        const desk = document.createElement("div");
        desk.className = "notes-desk in-split";
        notes.forEach((note) => desk.appendChild(buildStickyNoteElement(note, { mode: "daily" })));
        notesPane.appendChild(desk);
        split.appendChild(notesPane);
      }

      const wrapPane = document.createElement("div");
      wrapPane.className = "daily-split-wrapup";
      renderEveningWrapupCard(wrapPane);
      split.appendChild(wrapPane);

      root.appendChild(split);
      return;
    }

    if (!notes.length) {
      const empty = document.createElement("div");
      empty.className = "notes-desk single-note";
      empty.innerHTML = `
        <div class="sticky-note" data-paper="cream" style="text-align:center;padding:42px 24px;align-items:center">
          <div style="font-size:17px;font-weight:700;margin-bottom:6px">${L("Trang giấy ngày này đang trống", "A fresh blank desk for this day")}</div>
          <p style="font-size:13.5px;color:var(--paper-ink-soft);max-width:420px;margin:0 0 16px">${L("Viết tự do bất kỳ điều gì đang trong đầu — không biểu mẫu, không áp lực.", "Write freely whatever is on your mind — no rigid forms, zero friction.")}<span class="kbd-hint"> ${L("(Bấm Alt + Q bất cứ lúc nào)", "(Press Alt + Q anytime)")}</span></p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center">
            <button type="button" class="diary-btn primary" id="btn-empty-new-note">${SVGS.plus} ${L("Mở tờ giấy đầu tiên", "Start First Note")}</button>
            <button type="button" class="diary-btn" id="btn-empty-wrapup">${SVGS.sunset} ${L("Khép ngày & Chốt 3 MITs ngày mai", "Evening Wrap-up & Tomorrow's MITs")}</button>
          </div>
        </div>
      `;
      empty.querySelector("#btn-empty-new-note").addEventListener("click", () => {
        const n = createDraftStickyNote(state.currentDate);
        if (!n) return;
        renderReflectionUI();
        setTimeout(() => focusLiteEditor(`[data-note-id="${n.id}"] .note-body-textarea`), 40);
      });
      empty.querySelector("#btn-empty-wrapup").addEventListener("click", () => {
        state.eveningWrapupOpen = true;
        renderReflectionUI();
      });
      root.appendChild(empty);
      return;
    }

    const desk = document.createElement("div");
    desk.className = "notes-desk" + (notes.length === 1 ? " single-note" : "");
    notes.forEach((note) => desk.appendChild(buildStickyNoteElement(note, { mode: "daily" })));
    root.appendChild(desk);
  }

  function buildStickyNoteElement(note, opts = {}) {
    const isShelf = opts.mode === "lessons";
    const areas = getLifeAreas();
    const isExp = !isShelf && state.expandedNoteId === note.id;
    const colorObj = PAPER_COLORS.find((c) => c.id === note.paper_color) || PAPER_COLORS[0];
    const dotBg = isDark() ? colorObj.swatchDark : colorObj.swatchLight;
    const hasLessonBox = Boolean(note.is_starred || (note.lesson_text || "").trim());

    const persistChange = async () => {
      if (isShelf) {
        try {
          await diaryApi(`/api/diary/notes/${encodeURIComponent(note.id)}`, {
            method: "PATCH",
            body: JSON.stringify({
              paper_color: note.paper_color,
              title: note.title,
              content_md: note.content_md,
              lesson_text: note.lesson_text,
              is_starred: note.is_starred,
              emotions: note.emotions,
              area_ids: note.area_ids,
              images: note.images,
              linked_goal_id: note.linked_goal_id || null
            })
          });
        } catch (err) {
          showToast(err.message, true);
        }
      } else {
        scheduleDaySave();
      }
    };

    const card = document.createElement("article");
    card.className = "sticky-note" + (isExp ? " is-expanded" : "");
    card.dataset.paper = note.paper_color || "cream";
    card.dataset.noteId = note.id;

    card.innerHTML = `
      <div class="note-head">
        ${isShelf ? `<span class="note-meta-pill" style="cursor:pointer" data-jump-date="${esc(note.date)}" title="${L("Mở ngày này", "Jump to date")}">${esc(note.date)}</span>` : ""}
        <input type="text" class="note-title-input" value="${esc(note.title)}" placeholder="${L("Tiêu đề ngắn (tùy chọn)...", "Short title (optional)...")}" />
        <span class="note-time-lbl">${esc(note.time_label || "")}</span>
        <button type="button" class="note-color-dot-btn" style="background:${dotBg}" title="${L("Đổi màu giấy", "Change paper color")}"></button>
        <label class="note-icon-btn" title="${L("Đính kèm ảnh (hoặc dán Ctrl+V)", "Attach image (or paste Ctrl+V)")}">
          ${SVGS.image}
          <input type="file" class="inp-note-photo-file" accept="image/png,image/jpeg,image/webp,image/gif" hidden />
        </label>
        <button type="button" class="note-icon-btn btn-note-voice" title="${L("Nhập giọng nói (vi-VN)", "Voice dictation")}">${SVGS.mic}</button>
        ${!isShelf ? `<button type="button" class="note-icon-btn btn-note-expand" title="${isExp ? L("Thu về lưới", "Collapse") : L("Phóng rộng để viết sâu", "Focus expand")}">${isExp ? SVGS.shrink : SVGS.expand}</button>` : ""}
        ${!isShelf ? `<button type="button" class="note-icon-btn danger btn-note-del" title="${L("Xóa tờ giấy", "Delete note")}">${SVGS.trash}</button>` : ""}
      </div>

      <textarea class="note-body-textarea" placeholder="${note._goalPrompt || note.linked_goal_id ? L("Ghi lại cảm xúc, trở ngại hoặc bước tiến của bạn với mục tiêu này...", "Capture your feelings, obstacles, or progress on this goal...") : L("Viết tự do dòng suy nghĩ, cảm xúc hay điều đáng nhớ... (Dán ảnh Ctrl+V)", "Write freely about what happened, how you feel, or what matters... (Paste images Ctrl+V)")}">${esc(note.content_md || "")}</textarea>

      <div class="note-soft-prompts" aria-label="Soft writing prompts">
        <button type="button" class="soft-prompt-chip" data-sp="\n\n**${esc(L("Cảm xúc & Suy nghĩ", "Feelings & Thoughts"))}:** ">+ ${L("Cảm xúc & Suy nghĩ", "Feelings & Thoughts")}</button>
        <button type="button" class="soft-prompt-chip" data-sp="\n\n**${esc(L("Nhu cầu & Thông điệp bên dưới", "Underlying Need & Message"))}:** ">+ ${L("Nhu cầu & Thông điệp bên dưới", "Underlying Need & Message")}</button>
        <button type="button" class="soft-prompt-chip" data-sp="\n\n**${esc(L("Điều có thể làm khác", "What I Could Do Differently"))}:** ">+ ${L("Điều có thể làm khác", "What I Could Do Differently")}</button>
        <button type="button" class="soft-prompt-chip" data-sp="\n\n**${esc(L("Hành động tiếp theo", "Next Action"))}:** ">+ ${L("Hành động tiếp theo", "Next Action")}</button>
      </div>

      <div class="note-photo-strip ${note.images && note.images.length ? "" : "hidden"}">
        ${(note.images || []).map((src, i) => `<div class="note-photo-frame"><img src="${esc(assetUrl(src))}" data-lb="${esc(assetUrl(src))}" alt="" /><button type="button" class="note-photo-rm" data-rm-img="${i}">×</button></div>`).join("")}
      </div>

      ${
        hasLessonBox
          ? `<div class="note-lesson-callout">
              <div class="note-lesson-lbl">
                <span>⭐ ${L("Bài học / Nhận thức rút ra", "Key Lesson / Insight")}</span>
              </div>
              <textarea class="note-lesson-input" placeholder="${L("Ghi lại 1–2 câu nhận thức đắt giá để ghim vào Kho bài học...", "Capture 1–2 lines to pin to Lessons Vault...")}">${esc(note.lesson_text || "")}</textarea>
            </div>`
          : ""
      }

      ${
        state.taskBarNoteId === note.id
          ? `<div class="note-inline-task-bar">
              <input type="text" class="inp-note-task-nlp" placeholder="${L("Gõ NLP → VD: Chốt ngân sách sáng mai p1 45p", "NLP task → e.g. Review budget tomorrow 45m p1")}" />
              <button type="button" class="diary-btn primary btn-confirm-note-task" style="padding:4px 11px">${L("Tạo Task", "Create")}</button>
              <button type="button" class="note-icon-btn btn-cancel-note-task">${SVGS.close}</button>
            </div>`
          : ""
      }

      <div class="note-footer">
        <div class="note-attached-pills">
          ${renderLinkedGoalPillHtml(note)}
          ${(note.emotions || []).map((em) => `<span class="note-meta-pill" data-q="${esc(em.quadrant || "green")}"><span class="mm-dot" data-q="${esc(em.quadrant || "green")}"></span>${esc(emoLabel(em))}</span>`).join("")}
          ${(note.area_ids || []).map((id) => { const a = areas.find((x) => x.id === id); return a ? `<span class="note-meta-pill">${a.icon} ${esc(a.name)}</span>` : ""; }).join("")}
        </div>
        <div class="note-actions-row">
          <button type="button" class="note-chip-btn btn-pop-emo">${SVGS.heart} ${L("+ Cảm xúc", "+ Emotion")}</button>
          <button type="button" class="note-chip-btn btn-pop-area">${SVGS.compass} ${L("+ Lĩnh vực", "+ Area")}</button>
          <button type="button" class="note-chip-btn btn-pop-goal">${SVGS.target} ${L("Mục tiêu", "Goal")}</button>
          <button type="button" class="note-chip-btn btn-toggle-lesson ${hasLessonBox ? "starred" : ""}">${hasLessonBox ? SVGS.starFill : SVGS.star} ${L("Bài học", "Lesson")}</button>
          <button type="button" class="note-chip-btn btn-open-taskbar">${SVGS.arrowUpRight} ${L("Tạo Task", "Task")}</button>
        </div>
      </div>
    `;

    const titleInp = card.querySelector(".note-title-input");
    const bodyTa = card.querySelector(".note-body-textarea");
    const lessonTa = card.querySelector(".note-lesson-input");

    titleInp.addEventListener("input", () => {
      note.title = titleInp.value;
      persistChange();
    });

    const bodyEditor = attachLiteMarkdownEditor(bodyTa, {
      variant: "body",
      onChange: (val) => {
        note.content_md = val;
        persistChange();
      }
    });
    if (lessonTa) {
      attachLiteMarkdownEditor(lessonTa, {
        variant: "lesson",
        onChange: (val) => {
          note.lesson_text = val;
          note.is_starred = Boolean(val.trim()) || note.is_starred;
          persistChange();
        }
      });
    }

    // Upload image helper (used by both Ctrl+V paste and file picker)
    const uploadAndAttachImageFile = (file) => {
      if (!file) return;
      if (file.size > 10 * 1024 * 1024) {
        showToast(L("Ảnh vượt quá giới hạn 10MB.", "Image exceeds 10MB limit."), true);
        return;
      }
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const uploaded = await diaryApi("/api/diary/assets", {
            method: "POST",
            body: JSON.stringify({ date: note.date, data_url: reader.result })
          });
          note.images = note.images || [];
          note.images.push(uploaded.rel_path);
          await persistChange();
          if (!isShelf) await flushDaySave();
          renderReflectionUI();
          showToast(L("🖼️ Đã lưu ảnh lên mặt giấy!", "🖼️ Saved photo onto sticky note!"));
        } catch (err) {
          showToast(err.message, true);
        }
      };
      reader.readAsDataURL(file);
    };

    bodyTa.addEventListener("paste", (e) => {
      const items = e.clipboardData?.items || [];
      for (const it of items) {
        if (it.type && it.type.startsWith("image/")) {
          e.preventDefault();
          uploadAndAttachImageFile(it.getAsFile());
          break;
        }
      }
    });
    card.querySelector(".inp-note-photo-file")?.addEventListener("change", (e) => {
      const f = e.target.files?.[0];
      if (f) uploadAndAttachImageFile(f);
      e.target.value = "";
    });

    // Keep active lite-md editor from collapsing on mousedown before card action clicks fire
    card.querySelectorAll(".note-chip-btn, .note-color-dot-btn, .note-icon-btn").forEach((btn) => {
      btn.addEventListener("mousedown", (e) => e.preventDefault());
    });

    // Soft Prompts
    card.querySelectorAll("[data-sp]").forEach((chip) => {
      chip.addEventListener("mousedown", (e) => e.preventDefault());
      chip.addEventListener("click", (e) => {
        e.stopPropagation();
        bodyEditor?.insertPromptBlock(chip.dataset.sp);
      });
    });

    // Voice Dictation (Web Speech API)
    card.querySelector(".btn-note-voice").addEventListener("click", () => {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) {
        showToast(L("🎤 Trình duyệt này không hỗ trợ Web Speech API.", "🎤 Web Speech API not supported in this browser."), true);
        return;
      }
      const rec = new SR();
      rec.lang = isEn() ? "en-US" : "vi-VN";
      rec.onresult = (ev) => {
        const txt = ev.results?.[0]?.[0]?.transcript;
        if (txt) {
          note.content_md = (note.content_md ? note.content_md + " " : "") + txt;
          bodyEditor?.sync(note.content_md);
          persistChange();
        }
      };
      rec.start();
      showToast(L("🎤 Đang nghe giọng nói...", "🎤 Listening..."));
    });

    // Paper Color Picker
    card.querySelector(".note-color-dot-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      openPortal(e.currentTarget, (box) => {
        box.innerHTML = `<div class="emo-pop-lbl">${L("Màu giấy", "Paper Color")}</div><div class="paper-swatch-row">${PAPER_COLORS.map((p) => `<button type="button" class="paper-swatch-btn ${note.paper_color === p.id ? "active" : ""}" style="background:${isDark() ? p.swatchDark : p.swatchLight}" data-pick-paper="${p.id}" title="${isEn() ? p.en : p.vi}">${note.paper_color === p.id ? "✓" : ""}</button>`).join("")}</div>`;
        box.querySelectorAll("[data-pick-paper]").forEach((b) => b.addEventListener("click", () => {
          note.paper_color = b.dataset.pickPaper;
          card.dataset.paper = note.paper_color;
          const co = PAPER_COLORS.find((c) => c.id === note.paper_color) || PAPER_COLORS[0];
          card.querySelector(".note-color-dot-btn").style.background = isDark() ? co.swatchDark : co.swatchLight;
          persistChange();
          closePortal();
        }));
      });
    });

    card.querySelector(".btn-note-expand")?.addEventListener("click", () => {
      state.expandedNoteId = isExp ? null : note.id;
      renderReflectionUI();
    });

    card.querySelector(".btn-note-del")?.addEventListener("click", async () => {
      if (state.dayBundle?.notes) {
        state.dayBundle.notes = state.dayBundle.notes.filter((x) => x.id !== note.id);
        if (state.expandedNoteId === note.id) state.expandedNoteId = null;
        state.dirtyDate = state.dayBundle.date;
        await flushDaySave();
        renderReflectionUI();
      }
    });

    // 144-Word Mood Meter Popover
    card.querySelector(".btn-pop-emo").addEventListener("click", (e) => {
      e.stopPropagation();
      openMoodMeterPortalForNote(e.currentTarget, note, () => {
        refreshCardFooterOnly(card, note);
        persistChange();
      });
    });

    // Life Area Picker Popover
    card.querySelector(".btn-pop-area").addEventListener("click", (e) => {
      e.stopPropagation();
      openAreaPortalForNote(e.currentTarget, note, () => {
        refreshCardFooterOnly(card, note);
        persistChange();
      });
    });

    // Goal Picker Popover + Linked Goal Pill interactions
    const openGoalPickerForNote = (anchorEl) => {
      const renderGoalPop = (box) => {
        const goals = getActiveGoalsForPicker();
        box.innerHTML = `<div class="emo-pop-lbl">${L("Gắn với Mục tiêu (Vision)", "Link to a Vision Goal")}</div>` +
          (goals.length === 0
            ? `<div style="font-size:12.5px;color:var(--text-muted);padding:4px 2px">${L("Chưa có mục tiêu nào.", "No active goals yet.")}</div>`
            : `<div class="emo-pop-wrap" style="flex-direction:column;align-items:stretch">${goals.map((g) => {
                const sel = note.linked_goal_id === g.id;
                return `<button type="button" class="emo-pop-pill ${sel ? "selected" : ""}" data-pg="${esc(g.id)}" style="justify-content:space-between;width:100%"><span>${esc(g.icon || "🎯")} ${esc(g.title)}</span><span style="opacity:0.65;font-size:11px">${g.year}</span></button>`;
              }).join("")}</div>`) +
          (note.linked_goal_id
            ? `<div class="emo-pop-footer"><button type="button" class="emo-pop-manage-btn" data-pg-clear>✕ ${L("Gỡ liên kết mục tiêu", "Unlink goal")}</button></div>`
            : "");
        box.querySelectorAll("[data-pg]").forEach((b) => b.addEventListener("click", (ev) => {
          ev.stopPropagation();
          const gid = b.dataset.pg;
          const picked = goals.find((x) => x.id === gid);
          note.linked_goal_id = note.linked_goal_id === gid ? null : gid;
          if (note.linked_goal_id && picked && picked.area) {
            note.area_ids = note.area_ids || [];
            if (!note.area_ids.includes(picked.area)) note.area_ids.push(picked.area);
          }
          closePortal();
          refreshCardFooterOnly(card, note, persistChange, openGoalPickerForNote);
          persistChange();
        }));
        box.querySelector("[data-pg-clear]")?.addEventListener("click", (ev) => {
          ev.stopPropagation();
          note.linked_goal_id = null;
          closePortal();
          refreshCardFooterOnly(card, note, persistChange, openGoalPickerForNote);
          persistChange();
        });
      };
      openPortal(anchorEl, renderGoalPop);
    };

    card._persistChange = persistChange;
    card._openGoalPicker = openGoalPickerForNote;
    bindGoalPillEvents(card, note, persistChange, openGoalPickerForNote);

    card.querySelector(".btn-pop-goal")?.addEventListener("click", (e) => {
      e.stopPropagation();
      openGoalPickerForNote(e.currentTarget);
    });

    // Toggle Starred Lesson Callout
    card.querySelector(".btn-toggle-lesson").addEventListener("click", async () => {
      note.is_starred = !hasLessonBox;
      if (!note.is_starred) note.lesson_text = "";
      await persistChange();
      if (isShelf && !note.is_starred) {
        await loadAndRenderReflectionMode();
        return;
      }
      renderReflectionUI();
      if (note.is_starred) {
        setTimeout(() => focusLiteEditor(`[data-note-id="${note.id}"] .note-lesson-input`), 40);
      }
    });

    // Inline Create Task NLP
    card.querySelector(".btn-open-taskbar").addEventListener("click", () => {
      state.taskBarNoteId = state.taskBarNoteId === note.id ? null : note.id;
      renderReflectionUI();
      if (state.taskBarNoteId) setTimeout(() => document.querySelector(`[data-note-id="${note.id}"] .inp-note-task-nlp`)?.focus(), 40);
    });
    card.querySelector(".btn-cancel-note-task")?.addEventListener("click", () => { state.taskBarNoteId = null; renderReflectionUI(); });
    const submitNoteTask = async () => {
      const raw = card.querySelector(".inp-note-task-nlp")?.value.trim();
      if (!raw) return;
      state.taskBarNoteId = null;
      try {
        if (bridge()?.createTaskWithSmartDefaults) {
          await bridge().createTaskWithSmartDefaults(raw, { my_day_date: TODAY });
        } else {
          await diaryApi("/api/tasks", { method: "POST", body: JSON.stringify({ title: raw, my_day_date: TODAY }) });
        }
        renderReflectionUI();
        showToast(L(`✓ Đã tạo Task thật trong Personal OS: "${raw}"`, `✓ Created real task in Personal OS: "${raw}"`));
      } catch (err) {
        showToast(err.message, true);
      }
    };
    card.querySelector(".btn-confirm-note-task")?.addEventListener("click", submitNoteTask);
    card.querySelector(".inp-note-task-nlp")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); submitNoteTask(); }
      else if (e.key === "Escape") { e.stopPropagation(); state.taskBarNoteId = null; renderReflectionUI(); }
    });

    // Photo Lightbox & Remove (removes image -> triggers orphan cleanup on backend!)
    card.querySelectorAll("[data-lb]").forEach((img) => img.addEventListener("click", () => {
      const lb = document.createElement("div");
      lb.className = "diary-lightbox";
      lb.innerHTML = `<img src="${esc(img.dataset.lb)}" alt="" />`;
      lb.addEventListener("click", () => lb.remove());
      document.body.appendChild(lb);
    }));
    card.querySelectorAll("[data-rm-img]").forEach((b) => b.addEventListener("click", async () => {
      note.images.splice(Number(b.dataset.rmImg), 1);
      await persistChange();
      if (!isShelf) await flushDaySave();
      renderReflectionUI();
    }));

    card.querySelector("[data-jump-date]")?.addEventListener("click", async (e) => {
      await flushDaySave();
      state.currentDate = e.currentTarget.dataset.jumpDate;
      state.reflectView = "daily";
      await loadAndRenderReflectionMode();
    });

    return card;
  }

  function bindGoalPillEvents(card, note, persistChange, openGoalPicker) {
    const pill = card.querySelector("[data-open-goal-pick]");
    if (pill) {
      pill.addEventListener("click", (e) => {
        if (e.target.closest("[data-unlink-goal]")) return;
        e.stopPropagation();
        if (typeof openGoalPicker === "function") openGoalPicker(pill);
      });
    }
    const unlinkBtn = card.querySelector("[data-unlink-goal]");
    if (unlinkBtn) {
      unlinkBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        note.linked_goal_id = null;
        refreshCardFooterOnly(card, note, persistChange, openGoalPicker);
        if (typeof persistChange === "function") persistChange();
      });
    }
  }

  function refreshCardFooterOnly(card, note, persistChange, openGoalPicker) {
    const pillsHost = card.querySelector(".note-attached-pills");
    if (!pillsHost) return;
    const areas = getLifeAreas();
    pillsHost.innerHTML =
      renderLinkedGoalPillHtml(note) +
      (note.emotions || []).map((em) => `<span class="note-meta-pill" data-q="${esc(em.quadrant || "green")}"><span class="mm-dot" data-q="${esc(em.quadrant || "green")}"></span>${esc(emoLabel(em))}</span>`).join("") +
      (note.area_ids || []).map((id) => { const a = areas.find((x) => x.id === id); return a ? `<span class="note-meta-pill">${esc(a.icon)} ${esc(a.name)}</span>` : ""; }).join("");
    bindGoalPillEvents(card, note, persistChange || card._persistChange, openGoalPicker || card._openGoalPicker);
  }

  // =========================================================================
  // 5. SHELVES: ⭐ KHO BÀI HỌC & 🟩 NHỊP CẢM XÚC NĂM + PHASE 1 PERIODIC PREVIEW
  // =========================================================================
  function renderLessonsShelf(root) {
    const areas = getLifeAreas();
    const curArea = areas.find((a) => a.id === state.lessonsArea);

    const bar = document.createElement("div");
    bar.className = "lessons-filter-bar";
    bar.innerHTML = `
      <input id="shelf-lesson-q" type="search" enterkeyhint="search" class="goal-text-input lessons-search-input" placeholder="${L("Tìm trong kho bài học (không dấu VI/EN)...", "Search pinned lessons...")}" value="${esc(state.lessonsQuery)}" />
      <button type="button" class="fluent-select-btn" id="shelf-lesson-area"><span class="fluent-select-value">${curArea ? `${esc(curArea.icon)} ${esc(curArea.name)}` : L("Tất cả lĩnh vực", "All Life Areas")}</span>${SVGS.chevronDown}</button>
      <div style="display:inline-flex;gap:5px;align-items:center">
        ${["red", "yellow", "blue", "green"].map((q) => `<button type="button" class="mm-q-filter-btn ${state.lessonsQuadrant === q ? "active" : ""}" data-lq="${q}" title="${q}"><span class="mm-dot" data-q="${q}" style="width:11px;height:11px"></span></button>`).join("")}
        ${state.lessonsQuadrant !== "all" ? `<button type="button" class="diary-btn" id="btn-clear-lq" style="padding:3px 9px;font-size:11.5px">${L("Bỏ lọc màu", "Reset color")}</button>` : ""}
      </div>
    `;
    let qTimer = null;
    bar.querySelector("#shelf-lesson-q").addEventListener("input", (e) => {
      state.lessonsQuery = e.target.value;
      clearTimeout(qTimer);
      qTimer = setTimeout(async () => {
        await loadAndRenderReflectionMode();
        const inp = document.getElementById("shelf-lesson-q");
        if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
      }, 220);
    });
    bar.querySelector("#shelf-lesson-area").addEventListener("click", (e) => {
      e.stopPropagation();
      openCustomSelect(e.currentTarget, {
        value: state.lessonsArea,
        options: [
          { value: "all", label: L("Tất cả lĩnh vực", "All Life Areas") },
          ...areas.map((a) => ({ value: a.id, icon: a.icon, label: a.name, color: getAreaColor(a) }))
        ],
        onSelect: (v) => { state.lessonsArea = v; loadAndRenderReflectionMode(); },
        footerAction: {
          label: `⚙ ${L("Quản lý lĩnh vực...", "Manage areas...")}`,
          onClick: () => bridge()?.openLifeAreasModal?.()
        }
      });
    });
    bar.querySelectorAll("[data-lq]").forEach((btn) => btn.addEventListener("click", () => {
      state.lessonsQuadrant = state.lessonsQuadrant === btn.dataset.lq ? "all" : btn.dataset.lq;
      loadAndRenderReflectionMode();
    }));
    bar.querySelector("#btn-clear-lq")?.addEventListener("click", () => {
      state.lessonsQuadrant = "all";
      loadAndRenderReflectionMode();
    });
    root.appendChild(bar);

    const list = state.lessonsCache || [];
    const desk = document.createElement("div");
    desk.className = "notes-desk";
    list.forEach((n) => desk.appendChild(buildStickyNoteElement(n, { mode: "lessons" })));
    if (!list.length) {
      desk.innerHTML = `<div class="diary-card" style="color:var(--text-muted);font-size:13.5px">${L("Chưa có bài học được ghim ⭐ khớp bộ lọc. Hãy bấm nút [☆ Bài học] ở chân bất kỳ tờ ghi chú nào để ghim nhận thức vào đây.", "No pinned ⭐ lessons match yet. Click [☆ Lesson] on any sticky note to pin insights here.")}</div>`;
    }
    root.appendChild(desk);
  }

  function renderPixelsShelf(root) {
    const px = state.pixelsCache || { year: state.pixelYear, days: {}, months: [] };
    const yr = px.year || state.pixelYear;
    const enMonths = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const rows = [];

    const curYr = Number(TODAY.slice(0, 4));
    const totalWritten = Number(px.total_days || Object.keys(px.days || {}).length || 0);
    if (yr === curYr && totalWritten <= 5) {
      const prevYr = yr - 1;
      const hintBanner = document.createElement("div");
      hintBanner.className = "rev-recent-ended-banner";
      hintBanner.innerHTML = `
        <span>⏪ ${esc(L(`Năm ${yr} mới bắt đầu (${totalWritten} ngày). Xem trọn bức tranh năm ${prevYr}?`, `${yr} just started (${totalWritten} days). View full ${prevYr} Year in Pixels?`))}</span>
        <button type="button" class="rev-recent-ended-btn" id="btn-px-jump-prev-year">${esc(L(`Xem năm ${prevYr} →`, `View ${prevYr} →`))}</button>
      `;
      hintBanner.querySelector("#btn-px-jump-prev-year")?.addEventListener("click", () => {
        state.pixelYear = prevYr;
        loadAndRenderReflectionMode();
      });
      root.appendChild(hintBanner);
    }

    const dayMarks = new Set([1, 5, 10, 15, 20, 25, 31]);
    let headerCells = "";
    for (let d = 1; d <= 31; d++) {
      headerCells += `<span class="pixel-day-num">${dayMarks.has(d) ? d : ""}</span>`;
    }
    rows.push(`<div class="pixel-row pixel-header-row" aria-hidden="true"><span class="pixel-month-lbl"></span><div class="pixel-days">${headerCells}</div></div>`);

    for (let m = 1; m <= 12; m++) {
      const dim = new Date(Date.UTC(yr, m, 0)).getUTCDate();
      let cells = "";
      for (let d = 1; d <= 31; d++) {
        if (d > dim) { cells += `<span class="pixel-cell empty"></span>`; continue; }
        const iso = `${yr}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        const info = px.days?.[iso];
        const q = info?.primary_quadrant || (info?.note_count > 0 ? "green" : "");
        if (q) {
          const tip = `${d}/${m}/${yr}${info?.top_emotion ? ` · ${info.top_emotion}` : ""}${info?.title_preview ? ` — ${info.title_preview}` : ""}`;
          cells += `<button type="button" class="pixel-cell filled" data-q="${esc(q)}" data-px="${iso}" title="${esc(tip)}"></button>`;
        } else {
          cells += `<button type="button" class="pixel-cell" data-px="${iso}" title="${d}/${m}/${yr}"></button>`;
        }
      }
      const mLbl = isEn() ? enMonths[m - 1] : `T${m}`;
      rows.push(`<div class="pixel-row"><span class="pixel-month-lbl">${mLbl}</span><div class="pixel-days">${cells}</div></div>`);
    }

    const c1 = document.createElement("section");
    c1.className = "diary-card";
    c1.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px">
        <strong style="font-size:15.5px">${L(`Lịch nhiệt Mood Meter cả năm (Year in Pixels ${yr})`, `Mood Meter Year in Pixels (${yr})`)}</strong>
        <div style="display:flex;gap:12px;flex-wrap:wrap;font-size:12px;color:var(--text-secondary)">
          <span><span class="mm-dot" data-q="yellow"></span> ${L("Vàng: Cao & Dễ chịu", "Yellow: High & Pleasant")}</span>
          <span><span class="mm-dot" data-q="green"></span> ${L("Xanh lá: Thấp & Dễ chịu", "Green: Low & Pleasant")}</span>
          <span><span class="mm-dot" data-q="red"></span> ${L("Đỏ: Cao & Khó chịu", "Red: High & Unpleasant")}</span>
          <span><span class="mm-dot" data-q="blue"></span> ${L("Xanh dương: Thấp & Khó chịu", "Blue: Low & Unpleasant")}</span>
        </div>
      </div>
      <div class="pixel-grid-scroll"><div class="pixel-grid">${rows.join("")}</div></div>
    `;
    c1.querySelectorAll("[data-px]").forEach((btn) => btn.addEventListener("click", async () => {
      state.currentDate = btn.dataset.px;
      state.reflectView = "daily";
      await loadAndRenderReflectionMode();
    }));

    const monthsArr = px.months?.length ? px.months : Array.from({ length: 12 }, (_, idx) => ({ month: idx + 1, days_written: 0, quadrants: { yellow: 0, green: 0, red: 0, blue: 0 } }));
    const c2 = document.createElement("section");
    c2.className = "diary-card";
    c2.innerHTML = `
      <strong style="font-size:15.5px;display:block;margin-bottom:12px">${L(`Tỷ lệ 4 vùng Mood Meter 12 tháng (${yr})`, `12-Month Mood Meter Balance (${yr})`)}</strong>
      ${monthsArr.map((mt) => {
        const qd = mt.quadrants || {};
        const tot = (qd.yellow || 0) + (qd.green || 0) + (qd.red || 0) + (qd.blue || 0);
        const yp = tot ? Math.round(((qd.yellow || 0) / tot) * 100) : 0;
        const gp = tot ? Math.round(((qd.green || 0) / tot) * 100) : 0;
        const rp = tot ? Math.round(((qd.red || 0) / tot) * 100) : 0;
        const bp = tot ? Math.max(0, 100 - yp - gp - rp) : 0;
        const moDisp = isEn() ? enMonths[mt.month - 1] : `Tháng ${mt.month}`;
        return `<div class="month-balance-row"><span style="font-size:12.5px;font-weight:600;min-width:68px">${moDisp}</span><div class="month-stacked-bar"><span style="width:${yp}%;background:var(--mm-yellow)"></span><span style="width:${gp}%;background:var(--mm-green)"></span><span style="width:${rp}%;background:var(--mm-red)"></span><span style="width:${bp}%;background:var(--mm-blue)"></span></div><span style="font-size:12px;color:var(--text-muted);min-width:62px;text-align:right">${mt.days_written || 0} ${L("ngày", "d")}</span></div>`;
      }).join("")}
    `;
    root.append(c1, c2);
  }

  function renderPhase1PeriodicPreview(root, pType) {
    const key = state.reviewCursors[pType];
    let startIso = "0000-01-01", endIso = "9999-12-31";
    if (pType === "week") {
      const r = isoWeekRange(key);
      startIso = r.start; endIso = r.end;
    } else if (pType === "month") {
      startIso = `${key}-01`; endIso = `${key}-31`;
    } else if (pType === "quarter") {
      const [y, qp] = key.split("-Q");
      const sm = (Number(qp) - 1) * 3 + 1;
      startIso = `${y}-${String(sm).padStart(2, "0")}-01`;
      endIso = `${y}-${String(sm + 2).padStart(2, "0")}-31`;
    } else if (pType === "year") {
      startIso = `${key}-01-01`; endIso = `${key}-12-31`;
    }

    const periodLessons = (state.lessonsCache || []).filter((n) => n.date >= startIso && n.date <= endIso);
    const areas = getLifeAreas();

    const card = document.createElement("section");
    card.className = "diary-card";
    card.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:10px">
        <div>
          <strong style="font-size:15.5px">✨ ${L(`Không gian Tổng kết ${key}`, `Periodic Synthesis (${key})`)}</strong>
          <p style="margin:4px 0 0;font-size:13px;color:var(--text-secondary)">${L("Đang kết nối dữ liệu Tổng kết bậc thang 2 cột, Bánh Xe Cuộc Sống gập gọn & Trợ lý AI ở Pha 2. Dưới đây là các thẻ bài học & ghi chú đã ghi nhận trong kỳ:", "Connecting 2-column cascading reviews, collapsible Wheel of Life & AI Draft in Phase 2. Below are pinned notes recorded in this period:")}</p>
        </div>
        <button type="button" class="diary-btn tonal" id="btn-back-daily">${SVGS.journal} ${L("Về mặt bàn hôm nay", "Back to Today's Desk")}</button>
      </div>
      <div class="material-stack" style="margin-top:14px">
        ${periodLessons.length ? periodLessons.map((n) => `
          <div class="material-card is-paper" data-paper="${esc(n.paper_color || "cream")}">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
              <div style="display:flex;gap:6px;align-items:center">
                <span class="note-meta-pill" style="cursor:pointer" data-pjump="${esc(n.date)}">${esc(n.date)}</span>
                <strong style="font-size:13.5px">${esc(n.title || L("Ghi chú", "Note"))}</strong>
              </div>
            </div>
            <div style="font-size:13px;line-height:1.55;opacity:0.9">${renderInlineMarkdownPreview(n.content_md, 190)}</div>
            ${n.lesson_text ? `<div style="font-size:12.5px;font-style:italic;color:var(--amber)">⭐ ${renderInlineMarkdownPreview(n.lesson_text, 170)}</div>` : ""}
            <div class="note-attached-pills">
              ${(n.emotions || []).map((em) => `<span class="note-meta-pill" data-q="${esc(em.quadrant || "green")}"><span class="mm-dot" data-q="${esc(em.quadrant || "green")}"></span>${esc(emoLabel(em))}</span>`).join("")}
              ${(n.area_ids || []).map((id) => { const a = areas.find((x) => x.id === id); return a ? `<span class="note-meta-pill">${esc(a.icon)} ${esc(a.name)}</span>` : ""; }).join("")}
            </div>
          </div>
        `).join("") : `<div style="font-size:13px;color:var(--text-muted)">${L(`Chưa có thẻ bài học nào trong kỳ ${key} (${startIso} → ${endIso}).`, `No pinned notes in ${key} (${startIso} → ${endIso}) yet.`)}</div>`}
      </div>
    `;
    card.querySelector("#btn-back-daily").addEventListener("click", () => {
      state.reflectView = "daily";
      loadAndRenderReflectionMode();
    });
    card.querySelectorAll("[data-pjump]").forEach((b) => b.addEventListener("click", () => {
      state.currentDate = b.dataset.pjump;
      state.reflectView = "daily";
      loadAndRenderReflectionMode();
    }));
    root.appendChild(card);
  }

  // =========================================================================
  // 6. MIGRATION WIZARD (<dialog closedby="any"> + Modern Web Guidance Fallback)
  // =========================================================================
  const migDialog = document.getElementById("diary-migrate-dialog");
  if (migDialog && !("closedBy" in HTMLDialogElement.prototype)) {
    let pressedOutside = false;
    const isOutside = (e) => {
      const r = migDialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    migDialog.addEventListener("pointerdown", (e) => { pressedOutside = isOutside(e); });
    migDialog.addEventListener("pointerup", (e) => { if (pressedOutside && isOutside(e)) migDialog.close(); });
  }
  document.getElementById("btn-close-diary-migrate")?.addEventListener("click", () => migDialog?.close());
  document.getElementById("btn-open-diary-migrate")?.addEventListener("click", () => {
    document.getElementById("settings-modal")?.classList.add("hidden");
    openMigrationWizard();
  });

  async function openMigrationWizard() {
    if (!migDialog) return;
    const bodyEl = document.getElementById("diary-migrate-dialog-body");
    const titleEl = document.getElementById("diary-migrate-dialog-title");
    if (titleEl) titleEl.textContent = L("Xem trước & Gộp dữ liệu từ Nhật Ký Cảm Xúc (15. Diary)", "Preview & Merge from Emotion Diary (15. Diary)");
    if (bodyEl) bodyEl.innerHTML = `<p class="muted-small">${L("Đang đọc dữ liệu nguồn...", "Scanning source directory...")}</p>`;
    if (!migDialog.open) migDialog.showModal();

    try {
      const prev = await diaryApi("/api/diary/migrate/preview");
      state.migrationPreview = prev;
      if (!prev.available) {
        bodyEl.innerHTML = `
          <p style="font-size:13.5px;color:var(--text-secondary)">${L("Không tìm thấy thư mục dữ liệu nguồn tại:", "Source folder was not found at:")} <code>${esc(prev.source_dir)}</code></p>
          <div style="display:flex;justify-content:flex-end"><button type="button" class="secondary-btn" id="btn-mig-cancel">${L("Đóng", "Close")}</button></div>
        `;
        bodyEl.querySelector("#btn-mig-cancel").addEventListener("click", () => migDialog.close());
        return;
      }

      bodyEl.innerHTML = `
        <p class="muted-small" style="margin:0">
          ${L("Chế độ chỉ đọc (Read-only) trên thư mục gốc", "Read-only scan of")} <code>${esc(prev.source_dir)}</code>.
          ${L("Trước khi ghi, hệ thống tự động sao lưu", "Before writing, an automatic snapshot")} <code>todo.db.pre_diary_merge.bak</code> ${L("được tạo để an toàn 100%.", "is created automatically.")}
        </p>

        <div class="migrate-kpi-row">
          <div class="migrate-kpi-box">
            <span class="muted-small">${L("Ngày nhật ký", "Diary Days")}</span>
            <span class="migrate-kpi-val">${prev.daily_days_count}</span>
          </div>
          <div class="migrate-kpi-box">
            <span class="muted-small">${L("Tờ ghi chú mới", "Notes to Import")}</span>
            <span class="migrate-kpi-val">${prev.pending_notes_count} <span style="font-size:12px;font-weight:500;color:var(--text-muted)">/ ${prev.daily_notes_count}</span></span>
          </div>
          <div class="migrate-kpi-box">
            <span class="muted-small">${L("Tổng kết tuần có dữ liệu", "Weekly Reviews")}</span>
            <span class="migrate-kpi-val">${prev.weekly_with_content_count}</span>
          </div>
          <div class="migrate-kpi-box">
            <span class="muted-small">${L("Ảnh đính kèm", "Photo Assets")}</span>
            <span class="migrate-kpi-val">${prev.assets_count}</span>
          </div>
        </div>

        <div>
          <strong style="font-size:13px;display:block;margin-bottom:7px">${L("1. Ánh xạ Lĩnh vực cuộc sống (Life Areas)", "1. Life Areas Mapping")}</strong>
          <div class="migrate-area-grid">
            ${prev.area_mappings.map((am) => `
              <div class="migrate-area-item">
                <span>${esc(am.source_icon)} <strong>${esc(am.source_name)}</strong> → ${esc(am.target_icon)} ${esc(am.target_name)}</span>
                <span class="migrate-badge ${am.action}">${am.action === "reuse" ? L("Dùng chung", "Reuse") : L("Thêm mới", "Create")}</span>
              </div>
            `).join("")}
          </div>
        </div>

        <div>
          <strong style="font-size:13px;display:block;margin-bottom:4px">${L("2. Tick chọn Mục tiêu Năm muốn gộp sang Goals", "2. Select Yearly Goals to Import")}</strong>
          <p class="muted-small" style="margin:0 0 8px">${L("Mục tiêu năm 2026 tự động bỏ tick mặc định nếu Personal OS đã có mục tiêu 2026 để tránh trùng lặp.", "2026 goals are unchecked by default when Personal OS already has 2026 goals to avoid duplicates.")}</p>
          ${prev.goals_candidates.length ? prev.goals_candidates.map((g) => `
            <label class="migrate-goal-check-row">
              <input type="checkbox" class="chk-mig-goal" value="${esc(g.goal_key)}" ${g.default_checked ? "checked" : ""} ${g.already_imported ? "disabled" : ""} />
              <div style="flex:1;min-width:0">
                <div style="font-size:13.5px;font-weight:700">[${g.year}] ${esc(g.title)} ${g.already_imported ? `<span class="migrate-badge reuse">${L("Đã có", "Imported")}</span>` : ""}</div>
                <div class="muted-small">${esc(g.target_area_name)} · ${g.milestones_count} ${L("cột mốc con", "milestones")}${g.target_metric ? ` · ${esc(g.target_metric)}` : ""}</div>
              </div>
            </label>
          `).join("") : `<div class="muted-small">${L("Không có mục tiêu năm nào trong thư mục goals/.", "No yearly goals found.")}</div>`}
        </div>

        <div style="display:flex;justify-content:flex-end;gap:10px;padding-top:6px;border-top:1px solid var(--border-subtle)">
          <button type="button" class="secondary-btn" id="btn-mig-cancel">${L("Hủy", "Cancel")}</button>
          <button type="button" class="primary-btn" id="btn-mig-confirm">${L("Sao lưu .bak & Gộp dữ liệu ngay", "Backup .bak & Run Merge")}</button>
        </div>
      `;

      bodyEl.querySelector("#btn-mig-cancel").addEventListener("click", () => migDialog.close());
      bodyEl.querySelector("#btn-mig-confirm").addEventListener("click", async (ev) => {
        const btn = ev.currentTarget;
        btn.disabled = true;
        btn.textContent = L("Đang sao lưu & gộp...", "Backing up & merging...");
        const selectedKeys = Array.from(bodyEl.querySelectorAll(".chk-mig-goal:checked")).map((el) => el.value);
        try {
          const res = await diaryApi("/api/diary/migrate/run", {
            method: "POST",
            body: JSON.stringify({ selected_goal_keys: selectedKeys })
          });
          state.migrationPreview = null;
          migDialog.close();
          await bridge()?.loadBootstrap?.();
          if (state.mode === "reflect") {
            await loadAndRenderReflectionMode();
          }
          showToast(
            L(
              `✓ Đã gộp ${res.imported_notes} ghi chú (${res.touched_days} ngày) & ${res.imported_goals} mục tiêu! Bản sao lưu .bak an toàn.`,
              `✓ Merged ${res.imported_notes} notes (${res.touched_days} days) & ${res.imported_goals} goals! (.bak created)`
            )
          );
        } catch (err) {
          btn.disabled = false;
          btn.textContent = L("Sao lưu .bak & Gộp dữ liệu ngay", "Backup .bak & Run Merge");
          showToast(err.message, true);
        }
      });
    } catch (err) {
      bodyEl.innerHTML = `<p style="color:var(--danger)">${esc(err.message)}</p>`;
    }
  }

  // =========================================================================
  // 7. GLOBAL SHORTCUTS & LIVE SYNC HOOKS
  // =========================================================================
  document.addEventListener("keydown", async (e) => {
    if (e.key === "Escape" && portalEl && !portalEl.classList.contains("hidden")) {
      closePortal();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "s" && state.mode === "reflect") {
      e.preventDefault();
      await flushDaySave();
      await window.DiaryReviews?.flushReviewSave?.();
      showToast(L("✓ Đã lưu Sổ phản tư (Ctrl+S)", "✓ Journal saved (Ctrl+S)"));
      return;
    }
    if (e.altKey && !e.ctrlKey && !e.metaKey) {
      const k = e.key.toLowerCase();
      if (k === "j") {
        e.preventDefault();
        await setWorkspaceMode("reflect", "daily");
        showToast(L("⌨ Alt + J → Sổ phản tư", "⌨ Alt + J → Reflection Mode"));
      } else if (k === "q") {
        e.preventDefault();
        await flushDaySave();
        state.currentDate = TODAY;
        await setWorkspaceMode("reflect", "daily");
        const n = createDraftStickyNote(TODAY);
        if (n) {
          renderReflectionUI();
          setTimeout(() => focusLiteEditor(`[data-note-id="${n.id}"] .note-body-textarea`), 50);
        }
        showToast(L("⌨ Alt + Q → Tờ ghi chú mới", "⌨ Alt + Q → New Sticky Note"));
      } else if (k === "e") {
        e.preventDefault();
        const targetDate = state.mode === "reflect" && state.reflectView === "daily" ? state.currentDate : TODAY;
        await openEveningWrapup(targetDate);
        showToast(L("⌨ Alt + E → Khép ngày & Chốt 3 MITs ngày mai", "⌨ Alt + E → Evening Wrap-up & Tomorrow's MITs"));
      }
    }
  });

  window.addEventListener("localtodo:bootstrap", (ev) => {
    const meta = ev.detail?.diary_meta;
    if (meta) {
      state.todayQuadrant = meta.today_quadrant || "";
      state.todayNoteCount = meta.today_note_count || 0;
      state.starredCount = meta.starred_count || 0;
      state.totalDays = meta.total_days || 0;
      state.customEmotions = meta.custom_emotions || [];
    }
    mountSidebarSwitcherAndNav();
    syncMyDayReflectChip();
    syncWeeklyFocusInSuggestions();
  });

  let syncTimer = null;
  function scheduleWorkModeSync(mutations) {
    if (state.mode !== "work") return;
    if (Array.isArray(mutations) && mutations.length > 0) {
      const onlySelf = mutations.every((m) => {
        const t = m.target;
        if (!t || typeof t.closest !== "function") return false;
        return Boolean(
          t.closest("#btn-myday-reflect-chip") ||
          t.closest("#btn-myday-wrapup-chip") ||
          t.closest("#sidebar-mode-switcher") ||
          t.closest("#weekly-focus-sug-block")
        );
      });
      if (onlySelf) return;
    }
    if (syncTimer) return;
    syncTimer = setTimeout(() => {
      syncTimer = null;
      if (state.mode === "work") {
        const wrLi = document.querySelector('#smart-lists [data-view="weekly-report"]')?.closest("li");
        if (wrLi && wrLi.style.display !== "none") wrLi.style.display = "none";
        syncMyDayReflectChip();
        syncWeeklyFocusInSuggestions();
      }
    }, 60);
  }

  const appEl = document.getElementById("app");
  if (appEl) {
    new MutationObserver(scheduleWorkModeSync).observe(appEl, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class"]
    });
  }
  new MutationObserver(() => {
    syncSettingsMigrateLabels();
    if (state.mode === "reflect") renderReflectionUI();
    else { mountSidebarSwitcherAndNav(); syncMyDayReflectChip(); }
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  new MutationObserver(() => {
    if (state.mode === "reflect") renderReflectionUI();
  }).observe(document.body, { attributes: true, attributeFilter: ["data-theme", "data-style"] });

  window.addEventListener("localtodo:life-areas-changed", () => {
    const curAreas = getLifeAreas();
    if (state.lessonsArea !== "all" && !curAreas.some((a) => a.id === state.lessonsArea)) {
      state.lessonsArea = "all";
    }
    if (state.mode === "reflect") {
      renderReflectionUI();
    }
  });

  window.addEventListener("personalos:remote-sync-applied", () => {
    if (state.mode !== "reflect") return;
    if (state.saveTimer || (window.DiaryReviews && window.DiaryReviews.isEditingReview && window.DiaryReviews.isEditingReview())) {
      return;
    }
    loadAndRenderReflectionMode();
  });

  window.addEventListener("personalos:auth-changed", () => {
    syncSettingsMigrateLabels();
  });

  window.addEventListener("localtodo:mits-changed", () => {
    if (state.mode === "reflect" && state.reflectView === "daily") {
      refreshEveningWrapupMitsOnly();
    }
  });

  window.DiaryShared = {
    diaryApi,
    bridge,
    esc,
    L,
    isEn,
    isDark,
    TODAY,
    SVGS,
    THEME_HEX,
    MOOD_QUADRANTS,
    emoLabel,
    getLifeAreas,
    getAreaLabel,
    getAreaColor,
    showToast,
    attachLiteMarkdownEditor,
    renderLiteMarkdown,
    renderInlineMarkdownPreview,
    openCustomSelect,
    openPortal,
    closePortal,
    isoWeekParts,
    isoWeekRange,
    shiftWeekKey,
    addDays,
    navigateToDate: async (dateStr) => {
      await flushDaySave();
      state.currentDate = dateStr;
      state.reflectView = "daily";
      await loadAndRenderReflectionMode();
    },
    navigateToReview: async (periodType, periodKey) => {
      await flushDaySave();
      state.reviewCursors[periodType] = periodKey;
      state.reflectView = periodType;
      await loadAndRenderReflectionMode();
    },
    reflectOnGoal: async (goal) => {
      if (!goal || !goal.id) return;
      await flushDaySave();
      state.currentDate = TODAY;
      await setWorkspaceMode("reflect", "daily");
      const n = createDraftStickyNote(TODAY, {
        linked_goal_id: goal.id,
        area_ids: goal.area ? [goal.area] : [],
        _goalPrompt: true
      });
      if (n) {
        renderReflectionUI();
        setTimeout(() => focusLiteEditor(`[data-note-id="${n.id}"] .note-body-textarea`), 60);
      }
      showToast(L(`📔 Phản tư cho mục tiêu "${goal.title}"`, `📔 Reflecting on "${goal.title}"`));
    },
    openDateFromWork: async (dateStr) => {
      await flushDaySave();
      state.currentDate = dateStr || TODAY;
      await setWorkspaceMode("reflect", "daily");
    },
    openEveningWrapup,
    isEditingDiary: () => Boolean(state.saveTimer || state.dirtyDate || state.isSaving),
    switchToGoalsVisionYear: async (year) => {
      await setWorkspaceMode("work", null, { skipAutoNav: true });
      bridge()?.openGoalsVisionYear?.(year);
    },
    setWorkspaceMode,
    openReflectFromMobileNav: async () => {
      if (state.mode !== "reflect") {
        await setWorkspaceMode("reflect", state.reflectView || "daily");
      } else if (state.reflectView !== "daily") {
        await flushDaySave();
        state.reflectView = "daily";
        await loadAndRenderReflectionMode();
      }
      bridge()?.syncMobileFab?.();
    },
    createNoteFromFab: () => {
      if (state.mode !== "reflect" || state.reflectView !== "daily") return;
      const n = createDraftStickyNote(state.currentDate);
      if (!n) return;
      state.expandedNoteId = null;
      renderReflectionUI();
      setTimeout(() => focusLiteEditor(`[data-note-id="${n.id}"] .note-body-textarea`), 40);
    },
    getState: () => state
  };

  // Initial mount
  setTimeout(() => {
    const initMeta = bridge()?.getState()?.diaryMeta;
    if (initMeta) {
      state.todayQuadrant = initMeta.today_quadrant || "";
      state.todayNoteCount = initMeta.today_note_count || 0;
      state.starredCount = initMeta.starred_count || 0;
      state.totalDays = initMeta.total_days || 0;
      state.customEmotions = initMeta.custom_emotions || [];
    }
    mountSidebarSwitcherAndNav();
    syncMyDayReflectChip();
    syncSearchPlaceholder();
  }, 120);
})();
