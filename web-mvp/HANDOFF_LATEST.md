# HANDOFF_LATEST — web-mvp

อัปเดต: 2026-12-30

เอกสารหลักอยู่ที่รูทรีโป: `HANDOFF_LATEST.md`

รันจากโฟลเดอร์นี้:

```bash
npm install
npm run dev
npm run typecheck
npm run build:pages
npm run build:native
npm run cap:sync
```

แอปมือถือและวิธีติดตั้งอยู่ที่รูทรีโป หัวข้อ **ทดลองบนมือถือ** ใน `HANDOFF_LATEST.md`

อย่าใส่ service role ลงซอร์ส มีแค่ publishable key ใน `src/lib/kkn/live.ts`
