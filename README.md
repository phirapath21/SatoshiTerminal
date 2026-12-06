# Satoshi Terminal

เทอร์มินัลบิตคอยน์: ราคา BTC, กราฟแท่ง, ข่าว, Fear & Greed, hashrate, ค่าธรรมเนียม mempool, Mayer Multiple, RSI, ตัวแปลง sats และเครื่องคำนวณสะสม

## รันในเครื่อง

npm install
npm run dev

เปิด http://localhost:3000

## ขึ้น Vercel

1. สร้าง repo บน GitHub แล้ว push โฟลเดอร์นี้
2. เข้า vercel.com → Add New → Project → เลือก repo
3. Framework เป็น Next.js อัตโนมัติ ไม่ต้องใส่ environment variable
4. Deploy

หรือถ้าติดตั้ง Vercel CLI แล้ว:

npm i -g vercel
vercel