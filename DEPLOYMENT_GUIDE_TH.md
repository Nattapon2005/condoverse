# ขั้นตอนนำ CondoVerse ขึ้นใช้งานบน Vercel และ Aiven

เว็บ: https://condoverse.vercel.app/

เอกสารนี้เป็นรายการที่ต้องทำต่อ ไม่ได้ยืนยันว่าฐานข้อมูลหรือเว็บเชื่อมต่อสำเร็จแล้ว ไม่มีรหัสผ่านจริงในเอกสารนี้

## 1. เข้าใจว่าต้องตั้งค่าที่ไหน

- `.env.example` เป็นตัวอย่าง ไม่ต้องใส่รหัสผ่านจริง
- `.env` เป็นค่าที่ใช้ในเครื่อง รวมถึงคำสั่ง Prisma ของโปรเจกต์
- `.env.local` เป็นค่าของเว็บในเครื่อง และสามารถทับค่าจาก `.env` ได้ จึงต้องตรวจว่า DATABASE_URL ตรงกัน
- Environment Variables ของ Vercel เป็นค่าของเว็บออนไลน์ ต้องใส่แยกจากเครื่อง
- ไม่ต้องสร้างเซิร์ฟเวอร์เพิ่มเมื่อใช้ Vercel และไม่ต้องเปิดคอมทิ้งไว้
- MySQL Workbench ใช้ดูและจัดการฐานข้อมูลเท่านั้น เว็บไม่ได้เชื่อมผ่าน Workbench

## 2. เตรียม SSL ของ Aiven

1. เปิด Aiven → Service `condoverse-mysql` → Overview
2. ที่ Connection information ดาวน์โหลด **CA certificate**
3. บันทึกเป็น `prisma/aiven-ca.pem` ในโปรเจกต์
4. ใช้ CA certificate เท่านั้น ไม่ใช่ private key หรือไฟล์ที่มีรหัสผ่าน
5. ให้ไฟล์นี้อยู่ใน Git ด้วย เพื่อให้ Vercel มีใบรับรองตอน Build/รันเว็บ หากมีข้อผิดพลาดหาไฟล์ไม่เจอใน Runtime ต้องปรับการรวมไฟล์ใน Deployment ก่อนถือว่าพร้อม

โปรเจกต์ใช้ Prisma 6 ซึ่งมีพารามิเตอร์ SSL ของตัวเอง จึงไม่ควรคัดลอก `?ssl-mode=REQUIRED` ของ Aiven มาใช้แทนการตั้งค่า SSL ของ Prisma โดยตรง

## 3. ตั้ง DATABASE_URL ในเครื่อง

ใน `.env` และ `.env.local` หากมี DATABASE_URL ให้ใช้ค่าที่ตรงกัน:

```dotenv
DATABASE_URL="mysql://avnadmin:YOUR_PASSWORD@condoverse-mysql-condoverse.c.aivencloud.com:11759/defaultdb?sslcert=aiven-ca.pem&sslaccept=strict"
```

แทน `YOUR_PASSWORD` ด้วยรหัสผ่านฐานข้อมูลจาก Aiven ไม่ใช่รหัสเข้าเว็บไซต์ Aiven

Prisma จะหาไฟล์ใบรับรองโดยอ้างอิงจากโฟลเดอร์ `prisma` จึงใช้ `sslcert=aiven-ca.pem` ในตัวอย่างนี้

ถ้ารหัสผ่านมีอักขระพิเศษ เช่น `@`, `#`, `%`, `:` ให้แปลงรหัสผ่านเป็น URL encoding ก่อนใส่ ตัวอย่าง `@` เป็น `%40` และ `#` เป็น `%23` แปลงเฉพาะรหัสผ่าน ไม่ใช่ URL ทั้งเส้น และไม่ใช้เว็บภายนอกแปลงรหัสผ่านจริง

อย่าอัป `.env` หรือ `.env.local` ขึ้น Git

## 4. ตรวจฐานข้อมูลและสร้างตาราง

เปิด Terminal ในโฟลเดอร์โปรเจกต์ แล้วตรวจสถานะก่อน:

```powershell
npx prisma migrate status
```

คำสั่งนี้ใช้ตรวจการเชื่อมต่อและสถานะ migrations หากรายงานว่ามี migrations ที่ยังไม่ได้ใช้ ยังไม่จำเป็นต้องเป็นข้อผิดพลาดเรื่องการเชื่อมต่อ

หาก Aiven เป็นฐานข้อมูลใหม่ที่ยังไม่มีตาราง ให้รัน:

```powershell
npm run db:migrate
```

คำสั่งนี้สร้างหรือปรับตารางตาม migrations ที่อยู่ในโปรเจกต์ ไม่ได้คัดลอกข้อมูลคอนโดจากฐานข้อมูลในเครื่องไปด้วย

ถ้ามีตารางหรือข้อมูลนำเข้าอยู่แล้ว ให้สำรองข้อมูลและตรวจสถานะ migrations ก่อน อย่าใช้ `migrate reset` หรือบังคับล้างข้อมูลเพื่อแก้ปัญหา

จากนั้นตรวจอีกครั้ง:

```powershell
npx prisma migrate status
```

ควรไม่มี migrations ที่ยังค้าง และสามารถดูตารางใน Workbench ได้ โดย Workbench ต้องตั้ง Host, Port, User, Password และ SSL CA ของ Aiven เช่นกัน

## 5. เตรียมข้อมูลจริงและบัญชีผู้ดูแล

ฐานข้อมูลใหม่ที่มีตารางแล้วอาจยังไม่มีรายการคอนโดหรือบัญชีผู้ดูแล ต้องนำข้อมูลจริงเข้าแยกต่างหาก

- ถ้าต้องการข้อมูลเดิม ให้สำรองและย้ายข้อมูลจากฐานข้อมูลเดิม โดยตรวจว่ารูปแบบตารางตรงกัน
- รูปหรือโมเดลที่อยู่เฉพาะในเครื่องไม่ได้ย้ายตามตารางฐานข้อมูล ต้องย้ายไฟล์และตรวจ URL ของไฟล์ด้วย
- `npm run db:seed` ของโปรเจกต์เป็น seed สำหรับพัฒนา มีข้อมูลตัวอย่าง และปิดการทำงานเมื่อ NODE_ENV เป็น production จึงไม่ควรนำไปรันกับฐานข้อมูลจริงโดยไม่ตรวจเนื้อหาก่อน
- ตัวแปร SEED_ADMIN_EMAIL/PASSWORD ไม่ได้สร้างบัญชีให้อัตโนมัติเพียงแค่เพิ่มบน Vercel
- หากยังไม่มีบัญชีผู้ดูแล ต้องเตรียมขั้นตอนสร้างบัญชีที่เก็บรหัสผ่านเป็น hash ตามระบบ ห้ามใส่รหัสผ่านแบบข้อความลงช่อง passwordHash

## 6. ตั้ง Environment Variables บน Vercel

จากหน้าที่คุณเปิดอยู่ ให้เข้า Settings → Environments → Production แล้วหาส่วน Environment Variables ไม่ต้องกด Create Environment เพราะมี Production อยู่แล้ว หากหน้าจอเปลี่ยน ให้ค้นหา Environment Variables ใน Project Settings

เพิ่มหรือแก้ค่าต่อไปนี้ โดยเลือก Environment เป็น **Production** ทุกตัว:

| Key | Value |
| --- | --- |
| DATABASE_URL | URL ของ Aiven ที่รวมรหัสผ่านและ SSL ตามข้อ 3 |
| AUTH_SECRET | ค่าสุ่มลับที่สร้างใหม่ตามคำสั่งด้านล่าง |
| NEXTAUTH_SECRET | ใช้ค่าเดียวกับ AUTH_SECRET |
| NEXTAUTH_URL | https://condoverse.vercel.app |
| NEXT_PUBLIC_APP_URL | https://condoverse.vercel.app |

ช่อง Value ใส่เฉพาะค่า ไม่ใส่ชื่อ Key, เครื่องหมาย `=` หรือเครื่องหมายคำพูดครอบ

สร้างค่าสุ่มลับใน Terminal ของเครื่อง:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

คัดลอกผลลัพธ์ไปใส่ทั้ง AUTH_SECRET และ NEXTAUTH_SECRET อย่าใช้ข้อความตัวอย่างจาก `.env.example` และควรเก็บค่าเดิมไว้เมื่อ Deploy ครั้งถัดไป

DATABASE_URL และ secret ต้องไม่มีคำนำหน้า NEXT_PUBLIC_ เพราะคำนำหน้านี้ใช้สำหรับค่าที่ส่งให้เบราว์เซอร์ได้

## 7. ตั้งที่เก็บไฟล์สำหรับการอัปโหลด

หากต้องการใช้อัปโหลดรูปหรือไฟล์ผ่านหน้าแอดมินบนเว็บออนไลน์ ให้เตรียม Cloudinary แล้วเพิ่มตัวแปรเหล่านี้ใน Vercel:

| Key | Value |
| --- | --- |
| CLOUDINARY_CLOUD_NAME | Cloud name ของบัญชี Cloudinary |
| CLOUDINARY_API_KEY | API key ของ Cloudinary |
| CLOUDINARY_API_SECRET | API secret ของ Cloudinary |
| MEDIA_STORAGE | cloudinary |

โค้ดปัจจุบันเลือกใช้ Cloudinary เมื่อมีข้อมูล Cloudinary ครบทั้งสามค่า การตั้ง MEDIA_STORAGE เพียงตัวเดียวไม่ทำให้เชื่อม Cloudinary ได้

อย่าใช้ MEDIA_STORAGE=local สำหรับการเก็บไฟล์อัปโหลดถาวรบน Vercel รูปที่รวมอยู่ใน Git และไฟล์อัปโหลดใหม่เป็นคนละส่วนกัน หากยังไม่ตั้ง Cloudinary อย่าเพิ่งถือว่าฟังก์ชันอัปโหลดพร้อมใช้งาน

## 8. ส่งไฟล์ที่จำเป็นขึ้น Git และ Redeploy

- หากเปลี่ยนเฉพาะค่าบน Vercel ไม่ต้อง Push Git ใหม่
- หากเพิ่ม `prisma/aiven-ca.pem` หรือแก้โค้ด ต้อง Commit และ Push ไฟล์เหล่านั้นก่อน
- ตรวจรายการไฟล์ก่อน Commit ไม่รวม `.env`, `.env.local`, รหัสผ่าน หรือ API secret
- ไม่จำเป็นต้องเปลี่ยน Build Command เพื่อใส่ migration ในรอบนี้ สามารถรัน migration จากเครื่องตามข้อ 4 ได้

จากนั้นไป Vercel → Deployments → เลือก Production deployment ล่าสุด → เมนู `⋯` → Redeploy และรอสถานะ Ready

การแก้ Environment Variables มีผลกับ Deployment ใหม่ จึงต้อง Redeploy หลังบันทึกค่า

## 9. ทดสอบก่อนส่งลิงก์ให้คนอื่น

1. เปิด https://condoverse.vercel.app/ ในหน้าต่างไม่ระบุตัวตน
2. ตรวจว่าเปิดได้โดยไม่ต้องล็อกอินบัญชี Vercel หากติดหน้า Vercel ให้ตรวจ Deployment Protection ของ Production
3. เปิดรายการคอนโดและหน้ารายละเอียด ตรวจว่าอ่านข้อมูลจริงได้
4. ทดสอบสมัครสมาชิกและเข้าสู่ระบบตามฟังก์ชันที่เปิดใช้งาน
5. ทดสอบแก้ข้อมูล แล้วรีเฟรชเพื่อยืนยันว่าข้อมูลถูกบันทึก
6. หากเปิดอัปโหลด ให้ทดสอบไฟล์ขนาดเล็กก่อนและตรวจว่า URL ของไฟล์เปิดได้หลัง Deploy ใหม่
7. ดู Runtime Logs ของ Vercel หากมีข้อผิดพลาด อย่าพิจารณาเพียงว่าหน้าแรกเปิดได้

เมื่อผ่านแล้วจึงส่งลิงก์ให้คนอื่นได้ ไม่จำเป็นต้องเปิด Workbench หรือคอมของคุณทิ้งไว้

## 10. ถ้ามีปัญหา ให้ตรวจตรงไหน

| อาการ | จุดที่ต้องตรวจ |
| --- | --- |
| Authentication failed / P1000 | Username, รหัสผ่าน และ URL encoding |
| Cannot reach database / P1001 | Host, Port, สถานะ Aiven และกฎเครือข่ายของบริการ |
| TLS / certificate error | CA ที่ดาวน์โหลด, sslcert, sslaccept และไฟล์ CA ใน Deployment |
| Table does not exist / P2021 | migrations และชื่อฐานข้อมูลที่ URL ชี้อยู่ |
| หน้าเว็บเปิดได้แต่ไม่มีคอนโด | ฐานข้อมูลมีตารางแต่ยังไม่มีข้อมูล หรือชี้ฐานข้อมูลผิดตัว |
| ล็อกอินไม่ได้ | AUTH_SECRET, NEXTAUTH_SECRET, NEXTAUTH_URL และบัญชีในฐานข้อมูล |
| อัปโหลดไม่ได้ | ค่า Cloudinary ครบหรือไม่ และ Runtime Logs |
| แก้ค่าแล้วเว็บยังเหมือนเดิม | เลือก Production ถูกหรือไม่ และ Redeploy แล้วหรือยัง |

## เช็กลิสต์

- [ ] ดาวน์โหลด CA และเพิ่ม `prisma/aiven-ca.pem`
- [ ] ตั้ง DATABASE_URL พร้อมรหัสผ่านและ SSL
- [ ] เชื่อมต่อและตรวจ migrations สำเร็จ
- [ ] สร้างตารางครบและเตรียมข้อมูลจริง
- [ ] มีบัญชีที่ใช้ทดสอบระบบได้
- [ ] ตั้งตัวแปร Production บน Vercel ครบ
- [ ] ตั้ง Cloudinary หากใช้การอัปโหลด
- [ ] Push ไฟล์ CA หรือโค้ดที่เปลี่ยน โดยไม่มีค่าลับ
- [ ] Redeploy สำเร็จ
- [ ] ทดสอบผ่านลิงก์จริงแล้ว

## เอกสารอ้างอิง

- [Prisma 6: MySQL และพารามิเตอร์ SSL](https://docs.prisma.io/docs/orm/v6/overview/databases/mysql)
- [Aiven: TLS/SSL certificates](https://aiven.io/docs/platform/concepts/tls-ssl-certificates)
- [Vercel: จัดการ Environment Variables และ Redeploy](https://vercel.com/docs/environment-variables/managing-environment-variables)

คู่มือนี้ตรวจเทียบกับ package.json, Prisma schema/migrations, auth, seed และ API อัปโหลดในโปรเจกต์ รวมถึงคู่มือ Environment Variables ของ Next.js ที่ติดตั้งอยู่ โดยยังไม่ได้ทดสอบเชื่อมต่อ Aiven หรือ Deploy แทนผู้ใช้
