# HANDOFF_LATEST — Khon Kaen Night web MVP

อัปเดต: 2026-12-28  
สถานะ: ใช้งานได้ในโหมดทดลองครบโฟลว์หลัก และต่อ Supabase จริงได้เมื่อมีบัญชีที่ยืนยันอีเมลแล้ว  
สิ่งนี้ **ไม่ใช่** โปรเจกต์ Flutter/Expo เดิม และ **ห้าม** แตกไฟล์นี้ทับรูทของ `natthmo-web/Khon-Kaen-Night` เพราะจะทับซอร์ส Flutter

## 0. อ่านอันนี้ก่อนทำต่อ

- ผลิตภัณฑ์: ค้นหาร้านกลางคืนขอนแก่น + **ขอจองโต๊ะ** (ร้านยืนยัน/ปฏิเสธ) ไม่มีชำระเงิน ภาษาไทยเป็นค่าเริ่มต้น สลับอังกฤษได้ เวลาแสดงผล `Asia/Bangkok`
- แอปที่รันอยู่คือเว็บมือถือ (TanStack Start + React 19 + Tailwind 4) กว้างประมาณโทรศัพท์ ใช้บน Safari/Chrome ของ iPhone และ Android ได้ทันที รวมถึงพรีวิวในแชทนี้
- ไม่ได้สร้างไบนารี Expo / Xcode / Android Studio ในรอบนี้ เพราะสภาพที่ส่งมอบรันได้คือเบราว์เซอร์ ไม่ใช่ตัวติดตั้งเนทีฟ
- โค้ด Flutter, Next.js admin, และไฟล์ migration `0001–0006` ต้นฉบับ **ไม่ได้อยู่ในแพ็กนี้** อยู่ที่ GitHub `https://github.com/natthmo-web/Khon-Kaen-Night` สาขา `main` (รอบนี้เข้า repo ไม่ได้)
- สคีมาที่เชื่อถือได้คือไฟล์ใน repo นี้: `supabase/schema_snapshot_2026-12-28.sql` และ `supabase/SECURITY_REVIEW.md`

## 1. รันบนเครื่องตัวเอง

```bash
npm install
npm run dev
```

เปิด `http://127.0.0.1:8080`  
ตรวจชนิด: `npm run typecheck` แล้ว `npm run build`

อย่าใส่ service role key ลงซอร์ส มีแค่ publishable key ใน `src/lib/kkn/live.ts`

## 2. โครงสร้างไฟล์ที่เกี่ยวกับผลิตภัณฑ์

| ไฟล์ | หน้าที่ |
|---|---|
| `src/routes/index.tsx` | หน้าเดียวของแอป |
| `src/routes/__root.tsx` | เปลือกเอกสาร ฟอนต์ Noto Sans Thai |
| `src/styles.css` | โทเคนสี: พื้นใกล้ดำ แชมเปญ `#e4d2b0` ม่วงทุติยภูมิ `#8d849c` |
| `src/components/kkn/night-app.tsx` | UI ทั้งหมด: ค้นหา ผังโต๊ะ จอง แชท แจ้งเตือน โปรไฟล์ |
| `src/components/kkn/provider.tsx` | สถานะ โหมดทดลอง/ไลฟ์ นำทาง |
| `src/lib/kkn/engine.ts` | กฎจองฝั่งทดลอง ให้ตรงกับ RPC ในสคีมา |
| `src/lib/kkn/catalog.ts` | ร้านทดลอง 9 แห่ง โต๊ะร้านละ 6 (รวม 54) |
| `src/lib/kkn/seed.ts` | คำขอตัวอย่าง: คิวเดินเข้า, จองยืนยันแล้ว, จองที่จบแล้ว |
| `src/lib/kkn/live.ts` | ไคลเอนต์ Supabase + RPC |
| `src/lib/kkn/i18n.ts` | ข้อความ TH/EN รวมคีย์ `notif.*` และ `err.*` |
| `src/lib/kkn/ids.ts` | รหัสผู้ใช้ทดลองและคีย์ localStorage `kkn-demo-v1` |
| `public/covers/*.jpg` | ภาพปก 4 ใบ ใช้วนกับร้านทดลอง |
| `supabase/schema_snapshot_2026-12-28.sql` | โครงสร้างฐานจริง ณ 2026-12-28 |
| `supabase/SECURITY_REVIEW.md` | ช่องโหว่นโยบายเก่า ยังไม่ถูกแก้ในรอบนี้ |

ไฟล์ `src/lib/auth/*`, `src/lib/db.ts`, `server/`, `scripts/` เป็นโครงแพลตฟอร์มของสภาพนี้ ไม่ใช่แบ็กเอนด์ของ Khon Kaen Night แอปนี้ไม่เขียนลง Postgres ของแพลตฟอร์ม

## 3. Supabase ที่เชื่อม

- โปรเจกต์: `Khon Kaen Night`
- ref: `xhmlirjwkndvtvjgkwbe`
- URL: `https://xhmlirjwkndvtvjgkwbe.supabase.co`
- region ณ วันที่สแนป: `ap-south-1` (เจ้าของตั้งใจย้ายสิงคโปร์ทีหลัง)
- คีย์ในโค้ด: publishable `sb_publishable_kxYweoPIdapnPFs4z3sTog_KB-k5ZeG` (ออกแบบมาให้ฝังไคลเอนต์) ที่ `src/lib/kkn/live.ts`
- ไม่มี service role ในแพ็กนี้

ตารางที่ไคลเอนต์แตะ:

| ตาราง | การใช้ |
|---|---|
| `venues` | รายการร้านที่ `status = approved` |
| `venue_tables` | ผังโต๊ะ + ความจุ |
| `floor_plans` | มีในสคีมา แอปทดลองไม่ได้อ่านแยก เพราะพิกัดอยู่ในโต๊ะ |
| `events` | แถบคืนนี้ เฉพาะ `published` |
| `venue_reviews` | อ่าน/เขียน upsert `(venue_id, user_id)` |
| `favorites` | บันทึกร้านของผู้ใช้ |
| `bookings` | อ่านอย่างเดียว เขียนผ่าน RPC |
| `notifications` | อ่าน + อัปเดต `is_read` ข้อความเป็นคีย์ i18n |
| `venue_messages` | แชทหนึ่งเธรดต่อ `(venue_id, customer_id)` |
| `venue_members` | รู้ว่ารายนี้เป็นพนักงานร้านไหน |
| `profiles` | ชื่อ โทรศัพท์ ภาษา บทบาท |

RPC ที่เรียกเมื่อล็อกอินแล้ว:

- `create_booking_request(p_table_id, p_starts_at, p_ends_at, p_guest_count, p_customer_name, p_customer_phone, p_customer_note)`
- `cancel_booking(p_booking_id, p_reason)`
- `update_booking_status(p_booking_id, p_new_status, p_note, p_rejection_reason)`

ไม่ได้ทำ UI สำหรับ `admin_set_venue_status`, `admin_set_account_status`, `admin_extend_venue_trial`, `admin_end_venue_trial`  
Realtime ที่สมัครไว้: `bookings`, `notifications`, `venue_messages`

ข้อเท็จจริงที่ตรวจกับฐานจริงวันที่ 2026-12-28:

- anon **อ่าน `venues` ไม่ได้** เพราะนโยบายเก่า `"Public read approved venues"` อ้าง `venue_members` แล้ว role anon ไม่มีสิทธิ์ SELECT ตารางนั้น คิวรีทั้งก้อน error `42501` แม้จะมีนโยบายที่ควรอ่านร้านที่ approved ได้
- anon อ่าน `venue_tables`, `floor_plans`, `events` ได้
- ดังนั้นโหมดไลฟ์จะโหลดร้านหลัง `signInWithPassword` เท่านั้น
- ถือคิวค้างจริงคือ 60 นาที (`platform_settings.pending_hold_minutes`) แต่ฟังก์ชันตกไป 15 ถ้าไม่มีแถวตั้งค่า
- การหมดเวลาถือโต๊ะเป็นแบบขี้เกียจ ทำงานใน `create_booking_request` ยังไม่ยืนยันว่ามี `pg_cron`

## 4. กติกาที่โหมดทดลองจำลองแล้ว

อยู่ใน `src/lib/kkn/engine.ts` ให้ตรงกับฟังก์ชันในสแนป:

- ช่วงเวลาต้องอยู่ในอนาคต และไม่เกิน 12 ชั่วโมง
- ต้องมีชื่อและเบอร์
- แขกต้องไม่เกินความจุโต๊ะ
- ร้านต้องเปิดช่วงนั้น (`opening_hours` ข้ามเที่ยงคืนได้ ปิด ≤ เปิด)
- แผน `expired` หรือ trial ที่เลย `trial_ends_at` → `trial_expired` (ร้านทดลอง **ห้องมืด**)
- โต๊ะที่ `pending` และยังไม่หมด hold หรือ `confirmed` ห้ามซ้อน → `table_unavailable`
- hold ทดลอง 60 นาที
- ลูกค้ายกเลิกได้เฉพาะ `pending` หรือ `confirmed` และถ้ายืนยันแล้วต้องก่อนเวลาเริ่มอย่างน้อย 2 ชั่วโมง
- พนักงาน: `pending → confirmed|rejected` (ปฏิเสธต้องมีเหตุผล), `confirmed → completed|cancelled`
- แจ้งเตือนใช้คีย์ `notif.<type>.title` / `.body` ไม่ใช่ประโยคสำเร็จ
- แชท: ลูกค้าส่งได้เฉพาะเธรดตัวเอง พนักงานต้องเป็นสมาชิกร้านและต้องใส่ `customer_id` ของเจ้าของเธรด

ผู้ใช้ทดลอง:

- ลูกค้า `demo-customer` ชื่อเริ่มต้น นัฐธารัตน์ ดีเอ็นจี / 0812345678
- พนักงาน `demo-staff` เป็น owner ของร้าน `v-baan-lao` (บ้านเหล้า) เท่านั้น
- แขกเดินเข้า `demo-walkin` มีคำขอ pending ที่โต๊ะ VIP ของบ้านเหล้า

ล็อกอินแยกฝั่ง: `/login` ลูกค้าไปฟีดร้าน, `/venue/login` ร้านค้าไปแดชบอร์ด `/venue` หลังตรวจ `profiles.role` และ `venue_members`  
บัญชีลูกค้าที่เปิดแดชบอร์ดจะได้ข้อความ「บัญชีนี้ไม่มีสิทธิ์จัดการร้าน」แล้วถูกพากลับ  
โหมดทดลอง: 「ทดลองในฐานะลูกค้า」และ「ทดลองในฐานะพนักงานร้าน」(`demo-staff` ของบ้านเหล้า)  
ข้อมูลทดลองอยู่ใน `localStorage` คีย์ `kkn-demo-v1` ปุ่มล้างอยู่ที่แท็บฉัน

## 5. สถานะที่ตรวจแล้วในรอบนี้

ตรวจด้วยเบราว์เซอร์จริง ไม่ใช่แค่เปิดไฟล์:

- หน้าแรกโชว์ 9 ร้าน ภาพปก ชิปประเภท แถบอีเวนต์ สถานะปิดตอนกลางวัน
- จองบ้านเหล้า โต๊ะ T1 วันนี้ 20:00–22:00 ได้รหัส `KKN-…` สถานะรอร้าน และมีเวลาถือโต๊ะ
- โต๊ะ VIP ถูกปิดเพราะชนคำขอเดินเข้าตอน 21:00
- สลับไปคิวร้านแล้วยืนยันคำขอได้ สถานะเป็นยืนยันแล้ว
- `npm run typecheck` ผ่าน
- `npm run build` ผ่าน
- พรีวิว dev และชุด production ไม่มี console error และไม่ล้นแนวนอนทั้งจอเดสก์ท็อปและจอ 390px

ยังไม่ได้ทำ / ยังไม่ควรพูดว่าผ่าน:

- ไม่ได้ล็อกอินฐานจริงในรอบนี้ (ไม่มีรหัสผ่านของผู้ใช้) จึงยังไม่ยืนยัน RPC สด end-to-end
- ไม่ได้รันหรือแก้ SQL ใน `SECURITY_REVIEW.md` ข้อ 1 และ 2 ยังอันตรายถ้ามีผู้ใช้ล็อกอิน: แทรกตัวเองเป็น owner ร้านใดก็ได้ และเจ้าของร้านแก้ `status` / `plan` / trial ได้
- ไม่มีแอป Flutter, ไม่มีเทสฐานข้อมูล, ไม่มีแอดมิน Next.js
- สมัครใหม่บน Supabase อาจค้างที่ยืนยันอีเมล แอปจะบอกให้ยืนยันก่อน

## 6. ทางที่ควรทำต่อ

1. อย่าเพิ่ง drop นโยบายเก่าบนโปรเจกต์สด จนกว่าจะทดบนสาขา/โปรเจกต์สเตจจิ้ง ตาม `supabase/SECURITY_REVIEW.md`
2. ถ้าจะให้ anon เห็นรายการร้าน ต้องเลิกให้นโยบาย SELECT อ้าง `venue_members` ตรง ๆ หรือให้สิทธิ์อย่างระวัง แล้วค่อยทดสอบว่าร้านไม่ approved ยังไม่หลุด
3. ถ้าจะกลับไปทาง Flutter ให้ใช้ repo เดิมเป็นหลัก แล้วเทียบพฤติกรรมใน `engine.ts` กับไคลเอนต์ Dart ไม่ใช่แทนที่ทั้ง repo ด้วยแพ็กเว็บนี้
4. ถ้าจะให้เว็บนี้เป็นไคลเอนต์ถาวร ให้แยก repo หรือสาขา `web-mvp` แล้วใส่เฉพาะโฟลเดอร์นี้
5. งานที่ยังไม่มีใน UI: แอดมินอนุมัติร้าน, อัปโหลดรูปขึ้นบัคเก็ต `venue-covers` / `avatars`, จ๊อบหมดอายุ hold ทุกนาที, ย้าย region ไป `ap-southeast-1` ด้วยสคริปต์ SQL ก้อนเดียว
