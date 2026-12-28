# Supabase security & consistency review — Khon Kaen Night

อัปเดตเอกสาร: 2026-12-28  
ฐานที่อ่านอย่างเดียว: `xhmlirjwkndvtvjgkwbe`  
**migration ใน PR นี้ยังไม่ได้รันบนฐานจริง**

ต้นทางของช่องโหว่ส่วนใหญ่: โปรเจกต์เริ่มจากเว็บโปรโตไทป์ที่ใช้นโยบายหลวม (`FIX_*.sql`) แล้วจึงใส่ 0001–0006 นโยบาย RLS ของ Postgres ถูก **OR** กัน นโยบายเก่าจึงยังเปิดอยู่

ชื่อนโยบายตรวจกับ `supabase/schema_snapshot_2026-12-28.sql`

## Critical — ยังอยู่บนฐานจริงจนกว่าจะรัน migration

### 1. ผู้ใช้ที่ล็อกอินตั้งตัวเองเป็น owner ของร้านใดก็ได้
นโยบาย `"Insert self as owner"` บน `venue_members`: `WITH CHECK (user_id = auth.uid())` ไม่จำกัด `venue_id` หรือ `role`

### 2. ผู้สร้าง/เจ้าของร้านอนุมัติร้านตัวเองและแก้แผนได้
- `"Auth insert venue"` ไม่เช็ก `status`
- `"Owner update venue"` ให้แก้ได้ทุกคอลัมน์ที่ grant ไว้ รวม `status`, `plan`, `trial_*`, `created_by`
- บนฐานจริง `authenticated` มีสิทธิ์ UPDATE คอลัมน์เหล่านี้ด้วย

## Medium

### 3. นโยบายโต๊ะเก่ารั่ว
- `"Members manage tables"` ให้ staff และผู้สร้างร้านเขียนโต๊ะได้
- `"Public read active tables"` เปิดโต๊ะของร้านที่ยังไม่ approved

### 4. ผู้เยี่ยมชมอ่านรายการร้านไม่ได้
ตรวจ REST ด้วย publishable key เมื่อ 2026-12-28: `GET /venues` ของ anon ได้ `42501 permission denied for table venue_members` เพราะ `"Public read approved venues"` อ้าง `venue_members` โดยตรง  
anon อ่าน `venue_tables` และ `events` ได้  
`get_available_tables` ยังไม่ให้ anon execute

### 5. Hold หมดอายุแบบขี้เกียจ และค่า fallback 15 นาทีถ้าไม่มีแถวตั้งค่า

## สิ่งที่ migration จะทำ (หลังเจ้าของรัน)

ไฟล์: `supabase/migrations/20261228071500_public_read_and_security_fixes.sql`

- drop `"Insert self as owner"`, `"Read own memberships"`, `"Auth insert venue"`, `"Owner update venue"`, `"Public read approved venues"`, `"Members manage tables"`, `"Public read active tables"`
- สร้าง `venues_select` / `tables_select_public` / `events_select` ใหม่ให้ `anon` และ `authenticated` โดยใช้ `is_venue_member()` / `venue_is_public()` ที่เป็น SECURITY DEFINER จึงไม่ต้องให้ anon SELECT `venue_members`
- trigger กันการแก้ `status/plan/trial_*/created_by/is_sponsored/sponsored_rank` ยกเว้น admin, role `postgres`, และทาง trial ของ SECURITY DEFINER
- เพิ่ม `line_url`, `facebook_url`, `is_sponsored`, `sponsored_rank` (`line_id` มีอยู่แล้ว)
- ให้ anon execute `get_available_tables` หลังถอดเงื่อนไขต้องล็อกอิน ฟังก์ชันคืนเฉพาะแถว `venue_tables`
- view `table_availability` เปิดเฉพาะ `table_id, venue_id, starts_at, ends_at, status` ของร้าน approved
- จำกัด UPDATE ของเจ้าของร้านเหลือคอลัมน์รายการร้าน ไม่รวมสถานะ/แผน/สปอนเซอร์

## ยังเหลือหลังรัน

- `platform_settings` ไม่มีนโยบาย อ่านจากไคลเอนต์ไม่ได้ (ตั้งใจ)
- `after_venue_insert` ซ้ำกับ `add_venue_creator_as_owner` — migration แค่เพิกถอน EXECUTE จาก anon/authenticated ยังไม่ drop ฟังก์ชัน
- ยังไม่ได้เปิด leaked password protection
- ต้องทดจองจริงหลังรัน เพราะ `block_booking_when_trial_expired` ต้องผ่านตัวกันคอลัมน์
