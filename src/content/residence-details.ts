export type ResidenceDetails = {
  title: string;
  summary: string;
  facts: { value: string; label: string }[];
  chapters: { label: string; title: string; body: string; features: string[]; image: number }[];
};

// Paraphrased from each developer/architect page linked in residence-catalog.json.
// Checked 2026-09-28. These describe the actual project, not the demo inventory.
export const residenceDetails: Record<string, ResidenceDetails> = {
  "the-sky-vertex-sukhumvit": {
    title: "A quieter side of Sukhumvit.",
    summary: "เดอะ รูม สุขุมวิท 38 โดย Land & Houses ตั้งอยู่ในซอยสุขุมวิท 38 แขวงพระโขนง เขตคลองเตย เชื่อมต่อย่านทองหล่อและการเดินทางใจกลางกรุงเทพฯ",
    facts: [{ value: "750 m", label: "ถึง BTS ทองหล่อ" }, { value: "3 km", label: "ถึง MRT สุขุมวิท" }, { value: "2 km", label: "ถึงทางด่วน" }, { value: "LH", label: "Land & Houses" }],
    chapters: [
      { label: "Architecture", title: "Your Sukhumvit address.", body: "โครงการคอนโดมิเนียมในซอยสุขุมวิท 38 บนทำเลพระโขนง–คลองเตย ภาพจากโครงการเผยให้เห็นตัวอาคารและพื้นที่สีเขียวที่โอบล้อมส่วนพักอาศัย", features: ["Sukhumvit 38", "Phra Khanong", "Land & Houses"], image: 0 },
      { label: "Living", title: "Room for everyday life.", body: "ชมมุมมองพื้นที่พักอาศัยและส่วนกลางจากภาพที่โครงการเผยแพร่ รายละเอียดแบบห้องและยูนิตที่เสนอขายสามารถตรวจสอบต่อได้จากเว็บไซต์ Land & Houses", features: ["Residential spaces", "Project photography", "Official room information"], image: 3 },
      { label: "Connected", title: "The city, within reach.", body: "เว็บไซต์โครงการระบุระยะถึง BTS ทองหล่อประมาณ 750 เมตร MRT สุขุมวิท 3 กิโลเมตร และทางด่วน 2 กิโลเมตร", features: ["Thong Lo BTS", "Sukhumvit MRT", "Expressway access"], image: 2 },
    ],
  },
  "nimman-garden-residence": {
    title: "Modern Lanna. A new rhythm.",
    summary: "ดีคอนโด ริน โดยแสนสิริ นำแนวคิด Modern Lanna มาใช้กับการพักอาศัยในเชียงใหม่ บนถนนซูเปอร์ไฮเวย์ ย่านฟ้าฮ่าม ใกล้ Central Festival Chiang Mai",
    facts: [{ value: "411", label: "ยูนิตทั้งโครงการ" }, { value: "8", label: "ชั้นต่ออาคารพักอาศัย" }, { value: "2", label: "อาคารพักอาศัย" }, { value: "2019", label: "ปีที่แล้วเสร็จ" }],
    chapters: [
      { label: "Architecture", title: "Rooted in Chiang Mai.", body: "สถาปัตยกรรม Modern Lanna ประกอบด้วยอาคารพักอาศัย 2 อาคาร สูง 8 ชั้น และคลับเฮาส์ 2 ชั้น ผสานกลิ่นอายท้องถิ่นเข้ากับพื้นที่ใช้ชีวิตร่วมสมัย", features: ["Modern Lanna", "Two residential buildings", "Two-storey clubhouse"], image: 1 },
      { label: "Living", title: "A little more space to unwind.", body: "สระว่ายน้ำและจากุซซีอยู่ท่ามกลางสวน พร้อมฟิตเนส พื้นที่ทำงานร่วมกัน และครัวส่วนกลาง แบบห้องที่ผู้พัฒนาระบุมีสตูดิโอ 28 ตร.ม. หนึ่งห้องนอน 32 ตร.ม. และสองห้องนอน 52 ตร.ม.", features: ["Pool & Jacuzzi", "Co-working & co-kitchen", "28 / 32 / 52 m²"], image: 0 },
      { label: "Connected", title: "Discover the northern capital.", body: "ทำเลบนถนนซูเปอร์ไฮเวย์ช่วยเชื่อมต่อเมืองเชียงใหม่ เว็บไซต์โครงการระบุว่าสามารถเดินถึง Central Festival Chiang Mai ได้ และเดินทางต่อไปยังสนามบินหรือย่านอื่นของเมืองได้", features: ["Fa Ham", "Superhighway Road", "Central Festival Chiang Mai"], image: 2 },
    ],
  },
  "the-straits": {
    title: "Architecture meets the horizon.",
    summary: "Reflections at Keppel Bay เป็นโครงการพักอาศัยริมน้ำของ Keppel ออกแบบโดย Daniel Libeskind โดดเด่นด้วยรูปทรงอาคารโค้งและมุมมองสู่อ่าวทางใต้ของสิงคโปร์",
    facts: [{ value: "1,129", label: "ยูนิตทั้งโครงการ" }, { value: "6", label: "อาคารสูง" }, { value: "11", label: "อาคาร Villa apartments" }, { value: "24–41", label: "ช่วงจำนวนชั้นของอาคารสูง" }],
    chapters: [
      { label: "Architecture", title: "A skyline by Daniel Libeskind.", body: "อาคารสูง 6 อาคารวางคู่กับอาคาร Villa apartments 11 อาคาร เป็นโครงการพักอาศัยแห่งแรกในเอเชียที่ Daniel Libeskind ออกแบบตามข้อมูลของผู้พัฒนา", features: ["Daniel Libeskind", "Sculptural towers", "Waterfront residences"], image: 0 },
      { label: "Living", title: "Life along the water.", body: "พื้นที่พักผ่อนประกอบด้วยสระว่ายน้ำความยาวมาตรฐานโอลิมปิก ฟิตเนส และคลับเฮาส์ ทางเดินริมน้ำเปิดมุมมองไปยังทะเลและ Sentosa", features: ["Swimming pool", "Gym & clubhouse", "Waterfront promenade"], image: 1 },
      { label: "Connected", title: "Singapore’s southern waterfront.", body: "โครงการอยู่บน Keppel Bay View ใกล้ย่าน HarbourFront และ VivoCity โดยเว็บไซต์ระบุสถานี Telok Blangah และ HarbourFront เป็นจุดเชื่อมต่อระบบขนส่งในบริเวณใกล้เคียง", features: ["Telok Blangah MRT", "HarbourFront MRT", "VivoCity"], image: 2 },
    ],
  },
  "aoyama-house": {
    title: "Tokyo, on another level.",
    summary: "Toranomon Hills Residential Tower โดย Mori Building ตั้งอยู่ที่ Atago เขต Minato กรุงโตเกียว ผสานพื้นที่พักอาศัย ศิลปะ และบริการสำหรับผู้อยู่อาศัยไว้ในอาคารเดียว",
    facts: [{ value: "54", label: "ชั้นเหนือพื้นดิน" }, { value: "220 m", label: "ความสูงโดยประมาณ" }, { value: "547", label: "ยูนิตพักอาศัย" }, { value: "2022", label: "ปีที่แล้วเสร็จ" }],
    chapters: [
      { label: "Architecture", title: "A dialogue with the city.", body: "Christoph Ingenhoven ออกแบบภายนอกให้สัมพันธ์กับกลุ่มอาคาร Toranomon Hills และพื้นที่สีเขียว Atagoyama ส่วน Tony Chi ร่วมสร้างพื้นที่ภายในที่ผสานแนวคิดญี่ปุ่นกับการใช้ชีวิตร่วมสมัย", features: ["ingenhoven associates", "Tony Chi", "Atagoyama greenery"], image: 0 },
      { label: "Living", title: "Art, wellness and everyday rituals.", body: "สิ่งอำนวยความสะดวกที่ผู้พัฒนาระบุประกอบด้วย HILLS SPA พร้อมสระ 25 เมตร ห้องสมุด แกลเลอรี ห้องรับรองแขก และพื้นที่รับประทานอาหารสำหรับผู้อยู่อาศัย", features: ["25 m pool & spa", "Library & gallery", "Residents’ dining"], image: 2 },
      { label: "Connected", title: "At home in central Tokyo.", body: "ตั้งอยู่ที่ 1-1-1 Atago, Minato-ku เป็นส่วนหนึ่งของย่าน Toranomon Hills มีทั้งพื้นที่พักอาศัย ร้านค้า และบริการดูแลสุขภาพในโครงการ", features: ["Minato, Tokyo", "Toranomon Hills district", "Health clinic"], image: 1 },
    ],
  },
  "seoul-garden": {
    title: "Between forest and city.",
    summary: "ACRO Seoul Forest เป็นโครงการแบบผสมผสานในเขต Seongdong ของโซล เชื่อมชีวิตพักอาศัยเข้ากับบริบทของ Seoul Forest แม่น้ำฮัน และพื้นที่วัฒนธรรม",
    facts: [{ value: "2", label: "อาคารพักอาศัย" }, { value: "49", label: "ชั้นสูงสุดตามข้อมูลสถาปนิก" }, { value: "2020", label: "ปีที่แล้วเสร็จ" }, { value: "2022", label: "Korean Architecture Merit Award" }],
    chapters: [
      { label: "Architecture", title: "A composed urban silhouette.", body: "ตามข้อมูล JUNGLIM โครงการประกอบด้วยอาคารพักอาศัย 2 อาคาร พร้อมอาคารสำนักงาน พื้นที่จัดการแสดง และร้านค้า โดยให้ความสำคัญกับความเรียบง่ายและการใช้งาน", features: ["JUNGLIM / KUNWON", "Mixed-use development", "Completed 2020"], image: 0 },
      { label: "Living", title: "Culture at your doorstep.", body: "ผังโครงการรวมพื้นที่อยู่อาศัยเข้ากับพื้นที่การแสดงและการค้า สร้างจุดหมายด้านวัฒนธรรมในบริเวณเดียวกับกลุ่มอาคารพักอาศัย", features: ["Residential towers", "Performance venue", "Retail spaces"], image: 3 },
      { label: "Connected", title: "Forest, river, Seoul.", body: "ตั้งอยู่ในย่าน Ttukseom ใกล้ Seoul Forest และแม่น้ำฮัน พร้อมการเชื่อมต่อผ่านสถานี Seoul Forest ตามข้อมูลทำเลจากสถาปนิกโครงการ", features: ["Seoul Forest", "Han River setting", "Seoul Forest Station"], image: 1 },
    ],
  },
};
