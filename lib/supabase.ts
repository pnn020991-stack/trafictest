import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''

// ป้องกันกรณีค่าว่างแล้วทำให้ระบบพัง
if (!supabaseUrl || !supabaseAnonKey) {
  console.error('⚠️ ตรวจสอบไฟล์ .env.local: URL หรือ Key ของ Supabase หายไป!')
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey)