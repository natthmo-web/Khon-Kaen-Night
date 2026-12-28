# HANDOFF_LATEST — Khon Kaen Night web MVP

อัปเดต: 2026-12-28  
สถานะ: เว็บมือถืออยู่ใน `web-mvp/` ของ repo นี้ ซอร์ส Flutter เดิมยังอยู่ที่เดิมและไม่ได้ถูกทับ

## 0. อ่านอันนี้ก่อน

- ผลิตภัณฑ์: ค้นหาร้านกลางคืนขอนแก่น + **ขอจองโต๊ะ** (ร้านยืนยัน/ปฏิเสธ) ไม่มีชำระเงิน ภาษาไทยเป็นค่าเริ่มต้น สลับอังกฤษได้ เวลา `Asia/Bangkok`
- แอปที่ส่งมอบรอบนี้คือ **TanStack Start + React 19 + Tailwind 4** ในโฟลเดอร์ `web-mvp/`
- **ห้าม** แตกแพ็กเว็บทับรูท เพราะรูทยังมีซอร์ส Flutter ที่จัดวางไม่ครบจากรอบก่อน
- สคีมาอ้างอิง: `supabase/schema_snapshot_2026-12-28.sql` และ `supabase/schema.sql`
- รีวิวความปลอดภัย: `SECURITY_REVIEW.md`
- migration ที่ยัง **ไม่ได้รันบนฐานจริง**: `supabase/migrations/20261228071500_public_read_and_security_fixes.sql`

## 1. รัน / ตรวจ / บิลด์

```bash
cd web-mvp
npm install
npm run dev          # http://127.0.0.1:8080
npm run typecheck
npm run build        # Vercel/Nitro ตามของเดิม
npm run build:pages  # SPA คงที่สำหรับ GitHub Pages, base /Khon-Kaen-Night/
```

คีย์ในไคลเอนต์มีแค่ publishable key ที่ `web-mvp/src/lib/kkn/live.ts`  
ห้ามใส่ service role

## 2. โครงสร้าง

| ที่ | หน้าที่ |
|---|---|
| `web-mvp/src/components/kkn/night-app.tsx` | UI ทั้งแอป รวมแถบร้านแนะนำ, ปุ่ม LINE/Facebook, Liquid Glass |
| `web-mvp/src/components/kkn/provider.tsx` | สถานะ โหมดทดลอง/ไลฟ์ แคชรายการร้าน |
| `web-mvp/src/lib/kkn/live.ts` | ไคลเอนต์ Supabase, แคตตาล็อกสาธารณะ, RPC |
| `web-mvp/src/lib/kkn/catalog.ts` | ร้านทดลอง 9 แห่ง + ค่า LINE/Facebook/sponsored ทดลอง |
| `web-mvp/public/manifest.webmanifest` | PWA สำหรับเพิ่มลงหน้าจอโฮม |
| `supabase/migrations/20261228071500_public_read_and_security_fixes.sql` | เปิดอ่านสาธารณะ + ปิดนโยบายเก่า |
| `.github/workflows/deploy-web.yml` | บิลด์ `web-mvp` แล้วขึ้น GitHub Pages |

ไฟล์ `src/lib/auth/*`, `src/lib/db.ts`, `server/`, `scripts/` เป็นโครงแพลตฟอร์มของเครื่องมือที่สร้างแอปนี้ ไม่ใช่แบ็กเอนด์ของ Khon Kaen Night

## 3. พฤติกรรมที่ผู้ใช้เห็น

- เปิดแอปแล้วพยายามโหลดรายการร้านจาก Supabase แบบไม่ล็อกอิน
- ถ้าฐานยังไม่รัน migration นี้ คิวรีร้านของ anon จะได้ `42501` เพราะนโยบายเก่า `"Public read approved venues"` อ่าน `venue_members` แอปจะถอยไปข้อมูลทดลอง
- หลังรัน migration ผู้เยี่ยมชมเห็นร้านที่ approved, อีเวนต์ที่ published, ผังโต๊ะ และโต๊ะว่างผ่าน `get_available_tables`
- จอง / แชทในแอป / บันทึกร้าน / รีวิว ต้องเข้าสู่ระบบ
- ปุ่มส่งไป LINE ใช้ `https://line.me/R/oaMessage/@id/?text=...` พร้อมสรุปภาษาไทย ถ้ามีแค่ `line_url` จะเปิดลิงก์นั้น
- ปุ่ม Facebook เปิด `https://m.me/<page>` จาก `facebook_url`
- แถบบนสุดของฟีดคือ **ร้านแนะนำ (Sponsored)** จาก `is_sponsored` / `sponsored_rank` ร้านทดลองถูกติดป้ายไว้แล้ว
- ถ้าเรียก Supabase ไม่ได้ แอปยังใช้ข้อมูลทดลองได้

## 4. Supabase

- โปรเจกต์: Khon Kaen Night
- ref: `xhmlirjwkndvtvjgkwbe`
- URL: `https://xhmlirjwkndvtvjgkwbe.supabase.co`
- publishable: `sb_publishable_kxYweoPIdapnPFs4z3sTog_KB-k5ZeG`
- ไม่มี service role ใน repo นี้

ตารางที่ไคลเอนต์แตะ: `venues`, `venue_tables`, `floor_plans`, `events`, `venue_reviews`, `favorites`, `bookings` (อ่าน), `notifications`, `venue_messages`, `venue_members`, `profiles`

RPC:

- `get_available_tables` — หลัง migration ให้ anon เรียกได้ คืนเฉพาะแถวโต๊ะ ไม่คืนชื่อ/เบอร์ลูกค้า
- `create_booking_request`, `cancel_booking`, `update_booking_status` — ต้องล็อกอิน

แอปอื่นใช้แบ็กเอนด์นี้ได้โดยชี้ URL + publishable key แล้วอ่านตารางด้านบนตาม RLS และเขียนการจองผ่าน RPC เท่านั้น

แคชฝั่งเว็บ: รายการร้านใน `localStorage` 5 นาที, รวมคำขอแคตตาล็อกที่ซ้อนกัน, แคชผลโต๊ะว่าง 30 วินาที, debounce การเปลี่ยนเวลา 280ms, realtime เฉพาะตอนมีเซสชัน

## 5. ขึ้น GitHub Pages

URL ที่คาดไว้: https://natthmo-web.github.io/Khon-Kaen-Night/

เจ้าของต้องตั้ง:

1. Settings → Pages → Source = **GitHub Actions**
2. ไม่ต้องใส่ service role ใน Secrets
3. หลัง merge เข้า `main` workflow จะรันเอง หรือกด workflow_dispatch

ถ้าโฮสต์คงที่พัง สามารถใช้ `web-mvp/vercel.json` โดยตั้ง Root Directory เป็น `web-mvp`

Deep link ใช้ `404.html` สำเนาของ `index.html` และมี `.nojekyll`

## 6. สิ่งที่ยังไม่ได้ทำในรอบนี้

- ยังไม่ได้รัน migration บนฐานจริง ตามที่เจ้าของสั่งให้รีวิวก่อน
- ยังไม่ได้ล็อกอินบัญชีจริงเพื่อยิง RPC จอง
- จนกว่าจะรัน migration ผู้เยี่ยมชมจะเห็นข้อมูลทดลอง ไม่ใช่ร้านจริง 9 แห่ง
