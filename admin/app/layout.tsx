import type { Metadata } from "next"; import "./globals.css";
export const metadata: Metadata = { title: "DR saleh sabry | لوحة الإدارة", description: "إدارة صيدلية د. صالح صبري" };
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="ar" dir="rtl"><body>{children}</body></html>; }