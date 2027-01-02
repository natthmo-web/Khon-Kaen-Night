# HANDOFF_LATEST — Khon Kaen Night web MVP

อัปเดต: 2027-01-02  
สถานะ: แก้บั๊ก P1/P2 จากรายงานรอบที่ 2 แล้วในโค้ด (ลิงก์ร้านตรง, รีเฟรชแดชบอร์ดร้าน, ชิปมู้ด, ปุ่ม LINE/Facebook, เวลาเริ่มตอนแก้โปร, สำเนาเส้นทาง GitHub Pages) ไม่มี migration ใหม่ เว็บ PWA และแอป Capacitor ยังบิลด์ได้

## 0. อ่านอันนี้ก่อน

- ผลิตภัณฑ์: ค้นหาร้านกลางคืนขอนแก่น + **ขอจองโต๊ะ** (ร้านยืนยัน/ปฏิเสธ) ไม่มีชำระเงิน ภาษาไทยเป็นค่าเริ่มต้น สลับอังกฤษได้ เวลา `Asia/Bangkok`
- แอปที่ส่งมอบคือ **TanStack Start + React 19 + Tailwind 4** ในโฟลเดอร์ `web-mvp/` เป็น PWA ใช้บน iPhone Safari และ Android Chrome ได้
- **ห้าม** แตกแพ็กเว็บทับรูท เพราะรูทยังมีซอร์ส Flutter
- สคีมาอ้างอิง: `supabase/schema.sql` และ `supabase/schema_snapshot_2026-12-28.sql`
- รีวิวความปลอดภัย: `SECURITY_REVIEW.md`
- migration ที่ยัง **ไม่ได้รันบนฐานจริง** (เจ้าของรีวิวแล้วค่อยรัน):
  1. `supabase/migrations/20261228071500_public_read_and_security_fixes.sql` — เปิดอ่านสาธารณะ + ปิดนโยบายเก่า
  2. `supabase/migrations/20261230040000_venue_facts_and_watches.sql` — คอลัมน์ข้อมูลร้าน + ตารางติดตามโปร
  3. `supabase/migrations/20270102090000_qa_booking_inbox_onboarding.sql` — อ่านชั่วโมงแบบข้อความ, ไม่ถือว่าร้านชั่วโมงว่างเปิดตลอด, แจ้งลูกค้าตอนส่งคำขอ, แจ้งแชท, สมัครร้าน, เช็คอิน/ไม่มา, รีวิวหลังไปร้าน, ตั้งร้านแนะนำ **ใหม่รอบนี้ ยังไม่รันบนฐานจริง**

จนกว่าจะรันข้อ 1 ผู้เยี่ยมชมอาจถอยไปข้อมูลทดลอง ถ้าร้านจริงโหลดได้แล้ว แอปอ่านชั่วโมงแบบ `{ "mon": "17:00-01:00" }` หรือ `"closed"` ได้แล้ว ไม่พังหน้าเว็บ

## 1. รัน / ตรวจ / บิลด์

```bash
cd web-mvp
npm install
npm run dev          # http://127.0.0.1:8080
npm run typecheck
npm run build        # Vercel/Nitro ตามของเดิม
npm run build:pages  # SPA คงที่สำหรับ GitHub Pages, base /Khon-Kaen-Night/
npm run build:native # SPA คงที่สำหรับแอปมือถือ, base /
```

คีย์ในไคลเอนต์มีแค่ publishable key ที่ `web-mvp/src/lib/kkn/live.ts`  
ห้ามใส่ service role

ทดลองโดยไม่ใช้รหัสผ่าน:
- ลูกค้า: `/login` แล้วกด「ทดลองในฐานะลูกค้า」
- ร้าน: `/venue/login` แล้วกด「ทดลองในฐานะพนักงานร้าน」ได้แดชบอร์ดบ้านเหล้า

## 2. ดีไซน์ซิสเต็ม (Liquid Glass มิดไนท์)

โทเคนอยู่ใน `web-mvp/src/styles.css`

| โทเคน | ค่า | ใช้ทำอะไร |
|---|---|---|
| `--color-bg` | `#07060d` | พื้นมิดไนท์ ตรงกับ `theme-color` และ manifest |
| `--color-fg` | `#f6f1ff` | ตัวอักษรหลัก |
| `--color-muted` / `--color-faint` | `#b7aec9` / `#8d84a3` | ข้อความรอง |
| `--color-champagne` | `#f0c36a` | ราคา เวลา สถานะรอ |
| `--color-neon` | `#ff4ecd` | ไฮไลต์ หัวใจ ป้ายแจ้ง |
| `--color-cyan` | `#5ce1ff` | ระยะทาง สถานะตอบแล้ว |
| `--color-violet` | `#9b7bff` | ไล่สีรอง |
| `--color-ok` / `--color-bad` | `#7dffc3` / `#ff8a9a` | เปิด / ปิด / ผิดพลาด |
| `--font-sans` | Prompt 400 / 500 / 600 | เนื้อหา ป้าย ปุ่ม |
| `--font-display` | Kanit 600 / 700 | หัวข้อใหญ่ คลาส `.font-display` |
| `--tracking-display` | `-0.03em` | หัวข้อขนาดกลาง |
| `--tracking-display-lg` | `-0.04em` | หัวข้อ `text-2xl` ขึ้นไป และ `h1` |

ฟอนต์ self-host ใน `web-mvp/src/fonts/` เฉพาะชุดไทย+ละติน โหลดด้วย `font-display: swap` และ preload น้ำหนักที่ใช้ตอนเปิดหน้า เนื้อหาใช้ Prompt 400 ป้ายใช้ 500 จุดเน้นใช้ 600 หัวข้อใหญ่ใช้ Kanit 700 พร้อม tracking แคบ

คลาสแก้ว:
- `.glass` หัวเว็บ — มี `backdrop-filter`
- `.glass-bar` แถบล่างและปุ่มจองติดจอ — มี `backdrop-filter`
- `.glass-card` การ์ด — โปร่งแสง **ไม่มี** blur เพื่อไม่ซ้อนเบลอ
- `.glow-cta` ปุ่มหลักไล่ชมพู-ม่วง-ฟ้า
- `.light-wash` แสงคลับทับรูปปก
- `.tile-pub` … `.tile-entertainment` ชิปหมวดสีสด

รองรับ `prefers-reduced-transparency` และ `prefers-reduced-motion`  
safe-area: หัวเว็บใช้ `env(safe-area-inset-top)` แถบล่างใช้ `env(safe-area-inset-bottom)`

## 3. แผนที่คอมโพเนนต์

| ที่ | หน้าที่ |
|---|---|
| `web-mvp/src/styles.css` | โทเคน ฟอนต์ แก้ว แสง หมวดสี |
| `web-mvp/src/fonts.css` | `@font-face` ของ Prompt และ Kanit |
| `web-mvp/src/fonts/` | ไฟล์ woff2 ไทย+ละติน น้ำหนักที่ใช้จริง |
| `web-mvp/src/components/kkn/night-app.tsx` | UI ลูกค้าทั้งแอป: คืนนี้ ร้าน จอง แชท แจ้ง โปรไฟล์ สตอรี่ร้าน |
| `web-mvp/src/components/kkn/login-screen.tsx` | ล็อกอินลูกค้า / ร้าน |
| `web-mvp/src/components/kkn/venue-dashboard.tsx` | คิวร้าน โต๊ะ โปร สรุปคืนนี้ |
| `web-mvp/src/components/kkn/provider.tsx` | สถานะ โหมดทดลอง/ไลฟ์ รายการโปรด ติดตามโปร |
| `web-mvp/src/components/ui/button.tsx` | ปุ่มเรืองแสง ช่องกรอก |
| `web-mvp/src/lib/kkn/live.ts` | Supabase, แคตตาล็อก, RPC, watches แบบไม่พังถ้ายังไม่มีตาราง |
| `web-mvp/src/lib/kkn/time.ts` | เวลาไทย + `normalizeHours` อ่านได้ทั้งสตริงและอาร์เรย์ |
| `web-mvp/src/lib/kkn/venue-facts.ts` | ขั้นต่ำ เดรสโค้ด บรรยากาศ สำรองตาม slug, ระยะทาง, ความแน่นของโต๊ะ |
| `web-mvp/src/lib/kkn/share.ts` | แชร์ระบบ / คัดลอก / LINE ชวนเพื่อน |
| `web-mvp/src/lib/kkn/catalog.ts` | ร้านทดลอง 9 แห่ง |
| `web-mvp/src/lib/kkn/engine.ts` | กฎจองทดลอง รวม `venueIsOpen` ที่ใช้ชั่วโมงที่ normalize แล้ว |
| `web-mvp/src/lib/kkn/i18n.ts` | ข้อความ TH/EN |
| `web-mvp/src/lib/kkn/chat.ts` | สรุปจองไป LINE / Facebook |
| `web-mvp/public/manifest.webmanifest` | PWA พื้นและธีม `#07060d` |
| `web-mvp/src/routes/__root.tsx` | preload ฟอนต์, theme-color, apple-mobile-web-app |
| `.github/workflows/deploy-web.yml` | บิลด์ `web-mvp` แล้วขึ้น GitHub Pages |

เส้นทาง: `/` `/login` `/venue/login` `/venue` `/venue/onboard` `/admin` `/v/$slug` `/chat` `/chat/$venueId` `/bookings` `/alerts` `/profile`

## 4. ฟีเจอร์ที่เพิ่มรอบนี้

ลูกค้า
- หน้าแรกเป็นมุม **คืนนี้**: ร้านแนะนำ, อีเวนต์, ร้านที่เปิดอยู่, ค้นหา, ชิปหมวดสี, ใกล้ฉัน, กรองร้านที่บันทึก
- การ์ดร้านใช้รูปปกเป็นฮีโร่ มีป้ายเปิด/ปิด ระยะทางเมื่อกดใกล้ฉัน และปุ่มบันทึก
- หน้าร้าน: แตะรูปเปิดสตอรี่แสงในร้าน, ขั้นต่ำ, เดรสโค้ด, ที่จอด, ความแน่นจากโต๊ะว่าง, กดเตือนโปร, ชวนเพื่อน
- จองเร็ว: เลือกโต๊ะว่างให้อัตโนมัติ ปุ่ม「จองโต๊ะนี้」ติดล่างจอ
- รายการจอง: ไทม์ไลน์สถานะ, นับถอยหลังถือโต๊ะ, จองอีกครั้ง, ชวนเพื่อนทาง LINE, ยกเลิก
- แจ้งเตือนโชว์โปรของร้านที่กดติดตาม
- โปรไฟล์โชว์ร้านที่บันทึก
- ปุ่มติดตั้ง PWA / คำแนะนำเพิ่มลงหน้าจอโฮมบน iPhone
- LINE และ Facebook ยังเป็นทางสำรองเหมือนเดิม

ร้าน
- แดชบอร์ดมีสรุปคืนนี้: จำนวนรอตอบ และจำนวนที่ยืนยันแล้ว
- คิวยืนยัน/ปฏิเสธ เปิดปิดโต๊ะ โปรโมชัน ยังใช้ได้

ข้อมูล
- ชั่วโมงร้านจากฐานจริงเป็นสตริง `"17:00-01:00"` หรือ `"closed"` แอปแปลงก่อนโชว์และก่อนเช็กเปิดร้าน
- ถ้ายังไม่มีคอลัมน์ขั้นต่ำ/เดรสโค้ด ใช้ค่าสำรองตาม slug ของร้านทดลอง หรือค่าประมาณจากระดับราคา

ยังใช้ของเดิม: ล็อกอินแยกฝั่ง, กันลูกค้าออกจาก `/venue`, โหมดทดลองเมื่อยังไม่ล็อกอินหรือฐานยังไม่พร้อม, จองผ่าน RPC เท่านั้น

## 5. ฐานข้อมูลที่ต้องรีวิวแล้วรันเอง

**ยังไม่ได้ apply บนโปรเจกต์จริง** ตามที่สั่ง

ไฟล์: `supabase/migrations/20261230040000_venue_facts_and_watches.sql`  
เนื้อหาเดียวกันต่อท้าย `supabase/schema.sql`

สิ่งที่เพิ่ม:
- `venues.min_spend_thb` `dress_code_th` `dress_code_en` `vibe_th` `vibe_en`
- ตาราง `venue_watches (user_id, venue_id)` + RLS ให้เจ้าของแถวอ่าน/เขียนของตัวเอง
- ให้ `authenticated` อัปเดตคอลัมน์ข้อมูลร้านชุดใหม่ได้

รันใน SQL editor ของโปรเจกต์ `xhmlirjwkndvtvjgkwbe` หลังรีวิว  
แอปไม่พังถ้ายังไม่รัน: การติดตามโปรจะเก็บในเครื่อง, ข้อมูลร้านใช้ค่าสำรอง

migration เก่ายังค้างอยู่เช่นกัน: `20261228071500_public_read_and_security_fixes.sql`

ตัวอย่างใส่ข้อมูลร้านหลังรัน:

```sql
update public.venues
set min_spend_thb = 600,
    dress_code_th = 'สมาร์ทแคชชวล',
    dress_code_en = 'Smart casual',
    vibe_th = 'ไฟในร้านและวิวเมือง',
    vibe_en = 'In-room lights and city view'
where slug = 'brooklyn-bar';
```

สร้างบัญชีพนักงานร้าน (หลังสมัครและยืนยันอีเมล):

```sql
insert into public.venue_members (venue_id, user_id, role)
select v.id, u.id, 'owner'
from auth.users u
join public.venues v on v.slug = 'brooklyn-bar'
where u.email = 'staff@example.com'
on conflict (venue_id, user_id) do update set role = excluded.role;

update public.profiles
set role = 'venue_owner'
where id = (select id from auth.users where email = 'staff@example.com');
```

## 6. พฤติกรรมที่ผู้ใช้เห็น

- เปิดแอปแล้วพยายามโหลดร้านจาก Supabase แบบไม่ล็อกอิน
- ถ้าฐานยังไม่รัน migration อ่านสาธารณะ คิวรีร้านของ anon อาจได้ `42501` แอปถอยไปข้อมูลทดลอง
- หลังรันแล้ว ผู้เยี่ยมชมเห็นร้าน approved จริง เช่น บรูคลิน บาร์ พิกเซล สการ์เล็ต
- จอง / แชท / บันทึกร้าน / รีวิว ต้องเข้าสู่ระบบเมื่ออยู่โหมดไลฟ์
- ลูกค้าล็อกอินที่ `/login` ร้านค้าที่ `/venue/login` แล้วไป `/venue`
- บัญชีลูกค้าที่เปิด `/venue` เห็น「บัญชีนี้ไม่มีสิทธิ์จัดการร้าน」แล้วกลับฟีด
- ปุ่ม LINE / Facebook ยังเปิดแชทร้านพร้อมสรุปภาษาไทย

แคช: รายการร้าน `localStorage` 5 นาที, โต๊ะว่าง 30 วินาที, ติดตามโปร `kkn-watch-v1`, ซ่อนคำใบ้ติดตั้ง `kkn-install-hide`

## 7. ทดลองบนมือถือ

แอปเนทีฟห่อเว็บชุดเดียวกันด้วย Capacitor รหัสแอป `com.khonkaennight.app` ชื่อ `Khon Kaen Night`  
เว็บ GitHub Pages ยังใช้ทางเดิม ไม่ได้เปลี่ยน base path

### ดาวน์โหลด Android

หลัง workflow `Android debug APK` บน `main` สำเร็จ จะมีไฟล์ทดลองที่:

- หน้า Release: https://github.com/natthmo-web/Khon-Kaen-Night/releases/tag/android-latest
- ไฟล์ตรง: https://github.com/natthmo-web/Khon-Kaen-Night/releases/download/android-latest/khon-kaen-night-debug.apk

ติดตั้งบนเครื่อง Android:

1. เปิดลิงก์ด้านบนใน Chrome ของมือถือ แล้วดาวน์โหลด `khon-kaen-night-debug.apk`
2. ถ้าเครื่องถาม ให้อนุญาตติดตั้งจากแหล่งที่ไม่รู้จัก / อนุญาตให้ Chrome ติดตั้งแอปที่ไม่รู้จัก
3. เปิดไฟล์ที่ดาวน์โหลด แล้วกดติดตั้ง
4. นี่เป็นบิลด์ debug สำหรับทดลอง ยังไม่ได้ขึ้น Play Store

ลิงก์ LINE, Facebook และแผนที่จะเปิดในเบราว์เซอร์หรือแอปของเครื่อง

### iPhone ตอนนี้ ยังไม่ต้องมีบัญชีนักพัฒนา

ทางที่เร็วที่สุดคือ PWA:

1. เปิด https://natthmo-web.github.io/Khon-Kaen-Night/ ใน Safari
2. กดปุ่มแชร์ แล้วเลือก **เพิ่มไปยังหน้าจอโฮม**
3. เปิดจากไอคอนบนหน้าโฮม จะได้โหมดเต็มจอคล้ายแอป

### iPhone ผ่าน Xcode ด้วย Apple ID ฟรี

ต้องมี Mac และ Xcode 27 ขึ้นไป ใช้ Personal Team ได้ แอปจะหมดอายุประมาณ 7 วัน แล้วต้องติดตั้งใหม่

1. บน Mac ติดตั้ง Node 24 และ Xcode จาก App Store แล้วเปิด Xcode ครั้งแรกให้ติดตั้งส่วนประกอบ
2. เสียบ iPhone ปลดล็อก แล้วกดเชื่อถือคอมพิวเตอร์นี้
3. ในเทอร์มินัล:

```bash
cd web-mvp
npm install
npm run cap:ios
npx cap open ios
```

4. ใน Xcode เลือกโปรเจกต์ **App** → แท็บ **Signing & Capabilities**
5. ติ๊ก **Automatically manage signing**
6. ที่ **Team** เลือก Apple ID ของตัวเอง ถ้ายังไม่มี ให้ Add Account แล้วใช้ Personal Team
7. ถ้าขึ้นว่า Bundle ID ซ้ำ ให้เปลี่ยนเป็นรหัสที่ไม่ซ้ำชั่วคราว เช่น `com.khonkaennight.app.yourname` แล้วซิงก์ใหม่ถ้าจำเป็น
8. เลือกเครื่อง iPhone จริงที่แถบด้านบน แล้วกด Run
9. บน iPhone ไปที่ **การตั้งค่า → ทั่วไป → VPN และการจัดการอุปกรณ์** แล้วเชื่อถือผู้พัฒนาที่เป็น Apple ID นั้น
10. เปิดแอป **Khon Kaen Night** จากหน้าโฮม

ถ้าบิลด์ไม่ผ่านเพราะยังไม่ได้ซิงก์ ให้รัน `npm run cap:ios` ก่อนเปิด Xcode ทุกครั้งหลังดึงโค้ดใหม่

### iPhone ผ่าน TestFlight

ต้องมีบัญชี **Apple Developer Program** ค่าประมาณ US$99 ต่อปี และเครื่อง Mac

1. สมัครที่ https://developer.apple.com/programs/
2. ใน Xcode ใช้ Team ของบัญชีที่จ่ายแล้ว ตั้ง Bundle ID `com.khonkaennight.app` ให้ตรงกับ App ID ในพอร์ทัล
3. สร้างแอปใน App Store Connect ชื่อ Khon Kaen Night
4. ใน Xcode เลือก **Product → Archive** แล้ว **Distribute App → App Store Connect → Upload**
5. รอประมวลผลใน App Store Connect แล้วเปิด TestFlight เชิญอีเมลผู้ทดลอง
6. ผู้ทดลองติดตั้งแอป TestFlight จาก App Store แล้วรับคำเชิญ

บัญชีฟรีใช้ TestFlight ไม่ได้

### บิลด์ใหม่เอง

```bash
cd web-mvp
npm install
npm run build:native          # ได้โฟลเดอร์ native-dist base /
npx cap sync                  # คัดลอกเว็บเข้า android/ และ ios/
npx cap sync android
npx cap open android          # เปิด Android Studio แล้ว Run หรือ Build APK
npx cap sync ios
npx cap open ios              # เปิด Xcode
```

สร้างไอคอนและสแปลชใหม่จากโลโก้ PWA:

```bash
cd web-mvp
npx @capacitor/assets generate --iconBackgroundColor '#07060d' --iconBackgroundColorDark '#07060d' --splashBackgroundColor '#000000' --splashBackgroundColorDark '#000000' --logoSplashScale 0.28 --android --ios
```

อย่าใส่ธงที่ให้สร้างไอคอน PWA ทับชุดเว็บเดิม

### ที่อยู่ค่าตั้ง

| ที่ | หน้าที่ |
|---|---|
| `web-mvp/capacitor.config.ts` | appId, ชื่อแอป, พื้นดำ, สแปลช, แถบสถานะ |
| `web-mvp/src/lib/kkn/native.ts` | เปิดลิงก์นอกแอป, ซ่อนสแปลช, แถบสถานะตอนรัน |
| `web-mvp/scripts/prepare-native.mjs` | รวมไฟล์เว็บเข้า `native-dist/` |
| `web-mvp/assets/logo.png` | ต้นฉบับไอคอน/สแปลช จาก `public/icons/icon-512.png` |
| `web-mvp/android/` | โปรเจกต์ Android |
| `web-mvp/ios/` | โปรเจกต์ iOS แบบ Swift Package Manager |
| `.github/workflows/android-apk.yml` | บิลด์ APK debug แล้วอัปเดต Release `android-latest` |
| `.github/workflows/ios-simulator.yml` | บิลด์ซิมูเลเตอร์แบบไม่เซ็น เพื่อเช็กว่าคอมไพล์ได้ |
| `.github/workflows/deploy-web.yml` | ขึ้น GitHub Pages ตามเดิม |

บิลด์เนทีฟใช้ Node 24 ส่วน Pages ยังใช้ Node 22 ตาม workflow เดิม

## 8. ขึ้น GitHub Pages

URL: https://natthmo-web.github.io/Khon-Kaen-Night/

1. Settings → Pages → Source = **GitHub Actions**
2. ไม่ต้องใส่ service role
3. หลังเข้า `main` workflow รันเอง หรือกด workflow_dispatch

Deep link ใช้ `404.html` สำเนาของ `index.html` และมี `.nojekyll`  
ตอนบิลด์ `build:pages` จะคัดลอกเชลล์ไปที่เส้นทางคงที่ (`login`, `venue`, `venue/login`, `venue/onboard`, `admin`, `chat`, `bookings`, `alerts`, `profile`) และ `v/<slug>` ของร้านทดลองกับร้านที่อนุมัติในฐาน เพื่อให้เปิดลิงก์ตรงได้สถานะ 200 เมื่อโฮสต์มีไฟล์นั้น เส้นทางที่ไม่รู้จักยังใช้ `404.html`

## 8.1 แก้รอบที่ 2

- ลิงก์ `/v/<slug>` รอแคตตาล็อก แล้วเปิดหน้าร้าน ฮุกใน `VenueScreen` อยู่ก่อน early return
- แดชบอร์ดร้าน หน้าแอดมิน และหน้าลงร้าน รอ `authReady` ก่อนตัดสินว่ายังไม่ล็อกอิน
- ชิปมู้ดจับคู่หมวด บรรยากาศ สิ่งอำนวยความสะดวก และคำอธิบาย ชิปที่ไม่มีร้านตรงจะจางและกดไม่ได้
- หน้าร้านที่ยังไม่มี LINE/Facebook ใช้จองและแชทในแอปเป็นปุ่มหลัก ไม่โชว์ปุ่มปิดของ LINE/Facebook
- กดแก้ไขโปรแล้วใส่เวลาเริ่มจากอีเวนต์เดิม ฟอร์มมีแค่เวลาเริ่ม ไม่มีเวลาจบในตารางอีเวนต์

## 9. สิ่งที่ยังไม่ได้ทำในรอบนี้

- ยังไม่ได้รัน migration ทั้งสามไฟล์บนฐานจริง รวม `20270102090000_qa_booking_inbox_onboarding.sql`
- หลังรันแล้ว เทสจองบรูคลิน/พิกเซล/สการ์เล็ตอีกครั้ง ต้องได้รหัสจอง และร้านตอบแชทจากแดชบอร์ดได้
- ยังไม่ได้ล็อกอินบัญชีจริงเพื่อยิง RPC จองบนฐานสด
- ยังไม่มีแผนที่ในแอป มีแค่เปิด Google Maps และเรียงใกล้ฉัน
- ยังไม่มีพุชจริงของระบบปฏิบัติการ มีแค่รายการในแอปและคำใบ้ติดตั้ง PWA
- ร้านจริงยังไม่มีรูปปกของตัวเอง แอปใช้รูปสำรอง 4 ใบวนตามรหัสร้าน
- ไอคอน PNG ของ PWA ยังเป็นชุดเดิม เปลี่ยนแค่ favicon และสีธีม

## 10. ทำต่อตามลำดับ

1. รีวิวแล้วรัน `20261228071500_public_read_and_security_fixes.sql` ถ้ายังไม่รัน แล้วเช็กว่าผู้เยี่ยมชมเห็นร้านจริง
2. รีวิวแล้วรัน `20261230040000_venue_facts_and_watches.sql` แล้วใส่ขั้นต่ำ เดรสโค้ด บรรยากาศ ให้ร้านจริง
3. อัปโหลดรูปปกและรูปในร้านขึ้นบัคเก็ต `venue-covers` / `venue-images` แล้วใส่ `cover_image_url`
4. ให้เจ้าของร้านแก้ขั้นต่ำ เดรสโค้ด จากแดชบอร์ด (คอลัมน์พร้อมแล้ว ยังไม่มีฟอร์ม)
5. ทำเครื่องหมายร้านแนะนำ (`is_sponsored`) ให้ฟีดไลฟ์มีแถบร้านแนะนำเหมือนโหมดทดลอง
6. รีวิวแล้วรัน `20270102090000_qa_booking_inbox_onboarding.sql` แล้วตั้ง `profiles.role = 'admin'` ให้บัญชีผู้ดูแลเพื่อเปิด `/admin`
7. จ๊อบหมดอายุ hold อัตโนมัติยังใช้ของเดิม หน้าแอดมินอนุมัติร้านมีแล้วที่ `/admin` หลังมีบัญชี admin

## 11. คำแนะนำฟีเจอร์ที่ยังไม่ทำ

เรียงจากคุ้มต่อลูกค้าและร้าน:
- มัดจำหรือกัน no-show แบบไม่ตัดเงินในแอป แต่ให้ร้านตั้งเงื่อนไขชัด
- แชร์ตำแหน่งกลุ่มแบบเรียลไทม์ก่อนถึงร้าน
- ระดับความแน่นจากจำนวนจองจริงทั้งร้าน ไม่ใช่แค่โต๊ะว่างช่วงที่เลือก
- รีวิวหลังเช็คเอาท์เท่านั้น เพื่อกันรีวิวปลอม
- ชุดโปรวันเกิด / แพ็กกลุ่ม พร้อมราคาบนการ์ด
- แผนที่ในแอปแบบคลัสเตอร์ร้านย่านศรีจันทร์ บึง มข.
- พนักงานสแกนรหัสจองที่ประตู
- แจ้งเตือนเว็บพุชเมื่อร้านยืนยันหรือมีโปรของร้านที่ติดตาม
- ภาษาที่สาม และโหมดตัวอักษรใหญ่ตอนกลางคืน
