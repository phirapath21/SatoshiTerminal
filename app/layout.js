import './globals.css'
import { IBM_Plex_Mono, Noto_Sans_Thai } from 'next/font/google'

const mono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
})

const thai = Noto_Sans_Thai({
  subsets: ['latin', 'thai'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-thai',
})

export const metadata = {
  title: 'Satoshi Terminal',
  description: 'เทอร์มินัลบิตคอยน์ — ราคา กราฟ ข่าว และเครื่องมือวิเคราะห์',
}

export default function RootLayout({ children }) {
  return (
    <html lang="th">
      <body className={`${mono.variable} ${thai.variable}`}>{children}</body>
    </html>
  )
}