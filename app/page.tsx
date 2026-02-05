'use client'
import React, { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'

export default function SchoolTrafficSystem() {
  // --- [1] การจัดการสถานะ (States) ---
  const [mode, setMode] = useState<'register' | 'view' | 'admin'>('register'); 
  const [loading, setLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  
  // ข้อมูลฟอร์มลงทะเบียน
  const initialForm = {
    prefix: '', firstName: '', lastName: '', studentId: '', 
    grade: '', room: '', pin: '', licensePlate: '', 
    color: '', brand: '', 
    has_license: false, has_helmet: false, has_prb: false
  };
  const [formData, setFormData] = useState(initialForm);
  const [consent, setConsent] = useState(false);
  const [files, setFiles] = useState<{ [key: string]: File | null }>({ owner: null, plate: null, side: null });
  const [fileNames, setFileNames] = useState({ owner: '', plate: '', side: '' });

  // ข้อมูลดูบัตรนักเรียน
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [searchId, setSearchId] = useState('');
  const [searchPin, setSearchPin] = useState('');
  const [studentData, setStudentData] = useState<any>(null);

  // ข้อมูลเจ้าหน้าที่
  const [adminUser, setAdminUser] = useState({ username: '', password: '' });
  const [currentOfficer, setCurrentOfficer] = useState<any>(null);
  const [stats, setStats] = useState({ total: 0, license: 0, helmet: 0, prb: 0 });
  
  // ระบบค้นหาและจัดการ
  const [adminSearch, setAdminSearch] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]); // ผลการค้นหาแบบ List
  const [searchResult, setSearchResult] = useState<any>(null); // ข้อมูลคนที่เลือกดู
  const [pointReason, setPointReason] = useState(''); 
  const [isEditing, setIsEditing] = useState(false); // โหมดแก้ไข (เฉพาะ Admin)

  // จัดการรายชื่อเจ้าหน้าที่
  const [officerList, setOfficerList] = useState<any[]>([]);
  const [newOfficer, setNewOfficer] = useState({ username: '', password: '', first_name: '', last_name: '', role: 'officer' });
  const [showOfficerList, setShowOfficerList] = useState(false);

  // --- [2] ระบบรักษาสถานะ Login (Persistence) ---
  useEffect(() => {
    const savedOfficer = localStorage.getItem('traffic_admin_session');
    if (savedOfficer) {
      setCurrentOfficer(JSON.parse(savedOfficer));
      fetchStats();
    }
  }, []);

  const handleAdminLogin = async () => {
    setLoading(true);
    const { data } = await supabase.from('officers').select('*').eq('username', adminUser.username).eq('password', adminUser.password).single();
    if (data) {
      setCurrentOfficer(data);
      localStorage.setItem('traffic_admin_session', JSON.stringify(data));
      fetchStats();
    } else {
      alert('Username หรือ Password ไม่ถูกต้องค่ะ');
    }
    setLoading(false);
  };

  const handleLogout = () => {
    if (window.confirm('ยืนยันการออกจากระบบเจ้าหน้าที่?')) {
      setCurrentOfficer(null);
      localStorage.removeItem('traffic_admin_session');
      clearSearch();
    }
  };

  // --- [3] ฟังก์ชันหลัก (Core Logics) ---
  const fetchStats = async () => {
    const { data } = await supabase.from('registrations').select('*').eq('is_graduated', false);
    if (data) {
      setStats({
        total: data.length,
        license: data.filter(i => i.has_license).length,
        helmet: data.filter(i => i.has_helmet).length,
        prb: data.filter(i => i.has_prb).length
      });
    }
  };

  const handleAdminSearch = async () => {
    if (!adminSearch) return;
    setLoading(true);
    setSearchResult(null);
    const { data } = await supabase.from('registrations').select('*').or(`student_id.eq.${adminSearch},license_plate.ilike.%${adminSearch}%`);
    if (data && data.length > 0) setSearchResults(data); else alert('ไม่พบข้อมูลค่ะ');
    setLoading(false);
  };

  const clearSearch = () => {
    setAdminSearch('');
    setSearchResults([]);
    setSearchResult(null);
  };

  const updatePoints = async (amount: number) => {
    if (currentOfficer?.role === 'viewer') return;
    if (!pointReason) return alert('กรุณาระบุเหตุผลการปรับแต้มด้วยค่ะ');
    setLoading(true);
    const newPoints = (searchResult.discipline_points || 0) + amount;
    const { error } = await supabase.from('registrations').update({ discipline_points: newPoints }).eq('id', searchResult.id);
    if (!error) {
      setSearchResult({ ...searchResult, discipline_points: newPoints });
      setPointReason('');
      alert('อัปเดตแต้มสำเร็จค่ะ');
    }
    setLoading(false);
  };

  const saveStudentEdit = async () => {
    if (currentOfficer?.role !== 'admin') return;
    setLoading(true);
    const { error } = await supabase.from('registrations').update({
      first_name: searchResult.first_name,
      last_name: searchResult.last_name,
      license_plate: searchResult.license_plate,
      vehicle_color: searchResult.vehicle_color,
      vehicle_brand: searchResult.vehicle_brand,
      grade: parseInt(searchResult.grade),
      room: parseInt(searchResult.room),
      has_license: searchResult.has_license,
      has_helmet: searchResult.has_helmet,
      has_prb: searchResult.has_prb
    }).eq('id', searchResult.id);
    if (!error) {
      alert('บันทึกการแก้ไขข้อมูลนักเรียนสำเร็จค่ะ');
      setIsEditing(false);
      fetchStats();
    }
    setLoading(false);
  };

  const promoteGrades = async () => {
    if (currentOfficer?.role !== 'admin') return;
    const confirmPass = window.prompt('ระบบเลื่อนชั้นเรียนเป็นเรื่องสำคัญมาก กรุณากรอกรหัสผ่านของคุณอีกครั้งเพื่อดำเนินการ:');
    if (confirmPass !== currentOfficer.password) return alert('รหัสผ่านไม่ถูกต้อง การเลื่อนชั้นถูกยกเลิก');
    
    setLoading(true);
    try {
      await supabase.from('registrations').update({ is_graduated: true }).in('grade', [3, 6]);
      for (const g of [5, 4, 2, 1]) {
        await supabase.from('registrations').update({ grade: g + 1 }).eq('grade', g).eq('is_graduated', false);
      }
      alert('ประมวลผลเลื่อนชั้นเรียนทั้งโรงเรียนสำเร็จแล้วค่ะ');
      fetchStats();
    } catch (e) { alert('เกิดข้อผิดพลาดในการประมวลผลค่ะ'); }
    setLoading(false);
  };

  const handleRegister = async () => {
    if (!consent) return alert('กรุณากดยินยอมให้นำข้อมูลไปใช้ก่อนนะคะ');
    if (!formData.studentId || !formData.firstName) return alert('กรุณากรอกข้อมูลส่วนตัวให้ครบถ้วนค่ะ');
    setLoading(true);
    setUploadProgress(10);
    try {
      const { data: ex } = await supabase.from('registrations').select('id').eq('student_id', formData.studentId).maybeSingle();
      if (ex) { setLoading(false); return alert('รหัสนักเรียนนี้เคยลงทะเบียนไว้แล้วค่ะ'); }

      const photoIds: any = { owner: '', plate: '', side: '' };
      let step = 1;
      for (const key of ['owner', 'plate', 'side']) {
        if (files[key]) {
          const body = new FormData();
          body.append('file', new File([files[key]!], `std_${formData.studentId}_${key}.jpg`, { type: 'image/jpeg' }));
          const res = await fetch('/api/upload', { method: 'POST', body });
          const d = await res.json();
          if (d.error) throw new Error(d.error);
          photoIds[key] = d.fileId;
          setUploadProgress(10 + (step * 25)); step++;
        }
      }

      const { error } = await supabase.from('registrations').insert([{ 
        prefix: formData.prefix,
        first_name: formData.firstName,
        last_name: formData.lastName,
        student_id: formData.studentId,
        pin_code: formData.pin,
        grade: parseInt(formData.grade) || 0,
        room: parseInt(formData.room) || 0,
        license_plate: formData.licensePlate,
        vehicle_color: formData.color,
        vehicle_brand: formData.brand,
        has_license: formData.has_license,
        has_helmet: formData.has_helmet,
        has_prb: formData.has_prb,
        owner_photo_url: photoIds.owner, 
        plate_photo_url: photoIds.plate, 
        side_photo_url: photoIds.side, 
        discipline_points: 100,
        is_graduated: false
      }]);

      if (error) throw error;
      setUploadProgress(100);
      alert('✅ ลงทะเบียนและส่งข้อมูลสำเร็จเรียบร้อยแล้วค่ะ!');
      setFormData(initialForm); setFiles({owner:null,plate:null,side:null}); setFileNames({owner:'',plate:'',side:''}); setConsent(false);
      setMode('view');
    } catch (e: any) { alert('❌ บันทึกไม่สำเร็จ: ' + e.message); }
    setLoading(false); setUploadProgress(0);
  };

  const handleNumericInput = (val: string, callback: (v: string) => void) => callback(val.replace(/\D/g, ''));
  const calcPct = (val: number) => stats.total > 0 ? ((val / stats.total) * 100).toFixed(1) : "0";

  return (
    <main className="min-h-screen bg-[#f1f5f9] flex items-center justify-center p-4 font-sans text-slate-600">
      <div className="bg-white w-full max-w-5xl rounded-[50px] shadow-2xl overflow-hidden flex flex-col border-4 border-white">
        
        {/* Navigation Tabs */}
        <div className="flex bg-slate-50/50 p-2 gap-2 border-b">
          <button onClick={() => {setMode('register'); setIsLoggedIn(false);}} className={`flex-1 py-5 rounded-[35px] font-black text-xs uppercase transition-all ${mode === 'register' ? 'bg-white shadow text-indigo-500' : 'text-slate-400'}`}>ลงทะเบียน</button>
          <button onClick={() => {setMode('view'); setIsLoggedIn(false);}} className={`flex-1 py-5 rounded-[35px] font-black text-xs uppercase transition-all ${mode === 'view' ? 'bg-white shadow text-indigo-500' : 'text-slate-400'}`}>ดูบัตร</button>
          <button onClick={() => setMode('admin')} className={`flex-1 py-5 rounded-[35px] font-black text-xs uppercase transition-all ${mode === 'admin' ? 'bg-white shadow text-red-500' : 'text-slate-400'}`}>Officer Portal</button>
        </div>

        <div className="p-8 md:p-12">
          {/* --- [A] โหมดลงทะเบียน --- */}
          {mode === 'register' && (
            <div className="max-w-xl mx-auto space-y-5 animate-in fade-in duration-700">
               <div className="text-center space-y-1">
                  <h2 className="text-3xl font-black text-slate-700 tracking-tight leading-none">ลงทะเบียนจราจร</h2>
                  <p className="text-indigo-400 text-[10px] font-bold uppercase tracking-[0.4em]">Phonthong Pattanawittaya School</p>
               </div>
               
               <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <select value={formData.prefix} onChange={e => setFormData({...formData, prefix: e.target.value})} className="h-16 border rounded-3xl px-6 font-bold bg-slate-50/50 outline-none transition-all">
                     <option value="">คำนำหน้า</option><option>นาย</option><option>นางสาว</option><option>เด็กชาย</option><option>เด็กหญิง</option>
                  </select>
                  <input type="text" placeholder="ชื่อภาษาไทย" value={formData.firstName} onChange={e => setFormData({...formData, firstName: e.target.value})} className="h-16 border rounded-3xl px-6 font-bold bg-slate-50/50 outline-none focus:bg-white" />
                  <input type="text" placeholder="นามสกุลภาษาไทย" value={formData.lastName} onChange={e => setFormData({...formData, lastName: e.target.value})} className="h-16 border rounded-3xl px-6 font-bold bg-slate-50/50 outline-none focus:bg-white" />
                  <input type="text" placeholder="รหัสนักเรียน" value={formData.studentId} onChange={e => handleNumericInput(e.target.value, (v) => setFormData({...formData, studentId: v}))} className="h-16 border rounded-3xl px-6 font-bold bg-slate-50/50 outline-none focus:bg-white" />
               </div>

               <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  <select value={formData.grade} onChange={e => setFormData({...formData, grade: e.target.value})} className="h-12 border rounded-xl bg-slate-50/50 font-bold text-center appearance-none text-xs"><option value="">ม.</option>{[1,2,3,4,5,6].map(i => <option key={i} value={i}>{i}</option>)}</select>
                  <select value={formData.room} onChange={e => setFormData({...formData, room: e.target.value})} className="h-12 border rounded-xl bg-slate-50/50 font-bold text-center appearance-none text-xs"><option value="">ห้อง</option>{[...Array(15)].map((_, i) => <option key={i+1} value={i+1}>{i+1}</option>)}</select>
                  <input type="text" placeholder="ทะเบียน" value={formData.licensePlate} onChange={e => setFormData({...formData, licensePlate: e.target.value})} className="h-12 border rounded-xl text-center font-bold bg-slate-50/50 text-xs" />
                  <input type="text" placeholder="สีรถ" value={formData.color} onChange={e => setFormData({...formData, color: e.target.value})} className="h-12 border rounded-xl text-center font-bold bg-slate-50/50 text-xs" />
               </div>

               <div className="grid grid-cols-2 gap-4">
                  <select value={formData.brand} onChange={e => setFormData({...formData, brand: e.target.value})} className="h-14 border rounded-2xl px-6 font-bold bg-slate-50/50 appearance-none text-sm"><option value="">ยี่ห้อรถ</option><option>Honda</option><option>Yamaha</option><option>Suzuki</option><option>อื่นๆ</option></select>
                  <input type="text" maxLength={6} placeholder="ตั้ง PIN 6 หลัก" value={formData.pin} onChange={e => handleNumericInput(e.target.value, (v) => setFormData({...formData, pin: v}))} className="h-14 border border-indigo-100 rounded-2xl px-6 font-bold text-indigo-500 bg-indigo-50/30" />
               </div>

               {/* ปุ่มเช็คลิสต์ 3 อย่าง */}
               <div className="grid grid-cols-3 gap-2">
                  {[ {k: 'has_license', t: 'ใบขับขี่'}, {k: 'has_helmet', t: 'หมวก'}, {k: 'has_prb', t: 'พรบ.'} ].map(i => (
                    <button key={i.k} onClick={() => setFormData({...formData, [i.k]: !(formData as any)[i.k]})} className={`h-12 rounded-2xl font-bold text-[10px] transition-all ${ (formData as any)[i.k] ? 'bg-green-500 text-white shadow-lg' : 'bg-slate-100 text-slate-400'}`}>
                      {i.t}: {(formData as any)[i.k] ? 'มี' : 'ไม่มี'}
                    </button>
                  ))}
               </div>

               <div className="space-y-2">
                  {['owner', 'plate', 'side'].map(k => (
                    <div key={k} className="relative h-12 border-2 border-dashed border-slate-100 rounded-2xl flex items-center px-6 bg-slate-50/30 hover:bg-white transition-all cursor-pointer">
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{k === 'owner' ? 'รูปถ่าย' : k === 'plate' ? 'ป้าย' : 'รถ'}: </span>
                      <span className="ml-2 text-xs text-indigo-400 font-bold truncate">{(fileNames as any)[k] || 'เลือกรูปภาพ...'}</span>
                      <input type="file" className="absolute inset-0 opacity-0 cursor-pointer" onChange={e => { const f = e.target.files?.[0] || null; setFiles({...files, [k]: f}); setFileNames({...fileNames, [k]: f?.name || ''}); }} />
                    </div>
                  ))}
               </div>

               <label className="flex items-center space-x-3 p-4 bg-indigo-50/30 rounded-3xl border border-indigo-50 cursor-pointer transition-all">
                  <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} className="w-6 h-6 rounded-lg accent-indigo-500" />
                  <span className="text-[10px] text-indigo-600 font-black uppercase tracking-tight leading-none">ฉันยินยอมให้นำข้อมูลและรูปถ่ายไปใช้ในระบบโรงเรียน</span>
               </label>

               <button onClick={handleRegister} disabled={loading} className="w-full h-20 bg-indigo-500 text-white rounded-[35px] font-black text-xl shadow-2xl active:scale-95 transition-all flex items-center justify-center space-x-4">
                  {loading ? (
                    <>
                      <span className="animate-spin text-2xl">⏳</span>
                      <span>กำลังประมวลผล {uploadProgress}%</span>
                    </>
                  ) : (
                    <span>ลงทะเบียนและออกบัตร</span>
                  )}
               </button>
            </div>
          )}

          {/* --- [B] โหมดดูบัตร (ปรับปรุงป้ายกำกับ) --- */}
          {mode === 'view' && (
            <div className="max-w-xl mx-auto animate-in zoom-in duration-500">
               {!isLoggedIn ? (
                 <div className="py-12 space-y-6 text-center">
                    <h3 className="text-2xl font-black text-slate-700 tracking-tight">แสดงบัตรดิจิทัล</h3>
                    <input type="text" placeholder="รหัสนักเรียน" value={searchId} onChange={e => handleNumericInput(e.target.value, setSearchId)} className="w-full h-16 border rounded-3xl text-center font-black bg-slate-50/50" />
                    <input type="password" placeholder="PIN 6 หลัก" value={searchPin} onChange={e => handleNumericInput(e.target.value, setSearchPin)} className="w-full h-16 border rounded-3xl text-center font-black bg-slate-50/50" />
                    <button onClick={async () => {
                       const { data } = await supabase.from('registrations').select('*').eq('student_id', searchId).eq('pin_code', searchPin).single();
                       if (data) { setStudentData(data); setIsLoggedIn(true); } else alert('ไม่พบข้อมูลค่ะ');
                    }} className="w-full h-20 bg-indigo-500 text-white rounded-[35px] font-black text-xl shadow-xl shadow-indigo-100">ตรวจสอบข้อมูล</button>
                 </div>
               ) : (
                 <div className="bg-gradient-to-br from-indigo-500 to-indigo-700 rounded-[50px] p-10 text-white shadow-2xl relative border-4 border-white overflow-hidden text-center md:text-left">
                    <div className="flex flex-col md:flex-row items-center gap-10">
                       <div className="w-36 h-48 bg-white/20 rounded-[35px] overflow-hidden border-2 border-white/40 shadow-2xl flex-shrink-0">
                          <img src={`https://drive.google.com/thumbnail?id=${studentData.owner_photo_url}&sz=w1000`} className="w-full h-full object-cover" />
                       </div>
                       <div className="flex-1 space-y-5">
                          <div>
                             <p className="text-[10px] font-black opacity-50 uppercase tracking-[0.2em] mb-1">Student Name</p>
                             <h4 className="text-3xl font-black leading-tight tracking-tight">{studentData.prefix}{studentData.first_name} {studentData.last_name}</h4>
                          </div>
                          <div className="grid grid-cols-2 gap-4">
                             <div className="bg-white/10 p-4 rounded-3xl border border-white/10 shadow-inner">
                                <p className="text-[9px] font-black opacity-50 uppercase mb-1">Class</p>
                                <p className="font-black text-lg">ม.{studentData.grade}/{studentData.room}</p>
                             </div>
                             <div className="bg-white/10 p-4 rounded-3xl border border-white/10 shadow-inner">
                                <p className="text-[9px] font-black opacity-50 uppercase mb-1">Plate No.</p>
                                <p className="font-black text-lg">{studentData.license_plate}</p>
                             </div>
                          </div>
                          <div className="flex gap-2">
                             {['has_license', 'has_helmet', 'has_prb'].map(k => (
                               <span key={k} className={`px-3 py-1 rounded-full text-[8px] font-black uppercase ${studentData[k] ? 'bg-green-400' : 'bg-red-400'}`}>
                                 {k==='has_license'?'ใบขับขี่':k==='has_helmet'?'หมวก':'พรบ.'}: {studentData[k]?'มี':'ไม่มี'}
                               </span>
                             ))}
                          </div>
                          <div className="bg-white text-indigo-600 px-8 py-3 rounded-full font-black text-xs inline-block shadow-lg">แต้มวินัย: {studentData.discipline_points} แต้ม</div>
                       </div>
                    </div>
                    <button onClick={() => setIsLoggedIn(false)} className="mt-10 block w-full text-center text-[10px] opacity-40 font-black uppercase tracking-[0.2em] hover:opacity-100 transition-all">Logout Session</button>
                 </div>
               )}
            </div>
          )}

          {/* --- [C] โหมดแอดมิน (The Ultimate Portal) --- */}
          {mode === 'admin' && (
            <div className="space-y-10 animate-in fade-in duration-500">
               {!currentOfficer ? (
                 <div className="max-w-sm mx-auto py-12 space-y-4 text-center">
                    <h3 className="text-2xl font-black text-slate-700 tracking-widest uppercase">Officer Login</h3>
                    <input type="text" placeholder="Username" value={adminUser.username} onChange={e => setAdminUser({...adminUser, username: e.target.value})} className="w-full h-16 bg-slate-50 border rounded-3xl px-6 font-bold" />
                    <input type="password" placeholder="Password" value={adminUser.password} onChange={e => setAdminUser({...adminUser, password: e.target.value})} className="w-full h-16 bg-slate-50 border rounded-3xl px-6 font-bold" />
                    <button onClick={handleAdminLogin} className="w-full h-20 bg-red-400 text-white rounded-[35px] font-black text-xl shadow-xl shadow-red-100 flex items-center justify-center">
                       {loading ? <span className="animate-spin text-2xl">⏳</span> : 'เข้าสู่ระบบ'}
                    </button>
                 </div>
               ) : (
                 <div className="space-y-10">
                    {/* Header เจ้าหน้าที่ */}
                    <div className="flex flex-col md:flex-row justify-between items-center border-b pb-8 gap-4">
                       <div>
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Authenticated {currentOfficer.role}</p>
                          <h3 className="text-3xl font-black text-slate-700 leading-none tracking-tight">{currentOfficer.first_name} {currentOfficer.last_name}</h3>
                       </div>
                       <button onClick={handleLogout} className="h-12 px-6 bg-slate-100 text-slate-400 rounded-2xl font-black text-xs hover:bg-red-50 hover:text-red-400 transition-all uppercase tracking-widest">Logout</button>
                    </div>

                    {/* สถิติ 4 บล็อก (แสดงเป็น %) */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                       {[
                         { t: 'นักเรียนทั้งหมด', v: stats.total, p: '100', c: 'bg-indigo-50 text-indigo-500' },
                         { t: 'มีใบขับขี่', v: stats.license, p: calcPct(stats.license), c: 'bg-green-50 text-green-500' },
                         { t: 'มีหมวกกันน็อก', v: stats.helmet, p: calcPct(stats.helmet), c: 'bg-orange-50 text-orange-400' },
                         { t: 'มี พรบ. รถ', v: stats.prb, p: calcPct(stats.prb), c: 'bg-blue-50 text-blue-500' },
                       ].map(s => (
                         <div key={s.t} className={`${s.c} p-8 rounded-[40px] shadow-sm text-center border border-white hover:scale-105 transition-all duration-300`}>
                            <p className="text-[10px] font-black uppercase tracking-widest mb-2 opacity-60">{s.t}</p>
                            <p className="text-4xl font-black leading-none">{s.v}</p>
                            <p className="text-[10px] font-bold mt-2 opacity-60">{s.p}%</p>
                         </div>
                       ))}
                    </div>

                    {/* ระบบค้นหาและจัดการแบบ List (ป้องกันทะเบียนซ้ำ) */}
                    <div className="space-y-6 bg-slate-50/50 p-10 rounded-[50px] border border-white shadow-inner">
                       <div className="flex flex-col md:flex-row gap-4">
                          <input type="text" placeholder="ระบุทะเบียน หรือ รหัสนักเรียน..." value={adminSearch} onChange={e => setAdminSearch(e.target.value)} className="flex-1 h-16 bg-white border rounded-3xl px-8 font-bold shadow-sm outline-none focus:ring-4 focus:ring-indigo-50 transition-all" />
                          <div className="flex gap-2">
                             <button onClick={handleAdminSearch} className="h-16 px-10 bg-indigo-500 text-white rounded-3xl font-black shadow-lg flex items-center justify-center">
                                {loading ? <span className="animate-spin text-2xl">⏳</span> : 'ค้นหา'}
                             </button>
                             <button onClick={clearSearch} className="h-16 px-6 bg-white border border-slate-200 rounded-3xl font-black text-slate-300 uppercase text-[10px] hover:text-red-400 transition-colors">ล้าง</button>
                          </div>
                       </div>

                       {/* แสดงรายการผลการค้นหา */}
                       {searchResults.length > 0 && !searchResult && (
                         <div className="grid grid-cols-1 md:grid-cols-2 gap-3 animate-in fade-in slide-in-from-top-4">
                            {searchResults.map(r => (
                               <button key={r.id} onClick={() => setSearchResult(r)} className="bg-white p-6 rounded-[35px] border border-slate-100 flex items-center gap-5 hover:border-indigo-400 shadow-sm text-left transition-all hover:shadow-lg group">
                                  <div className="w-16 h-16 bg-slate-100 rounded-2xl overflow-hidden flex-shrink-0 group-hover:scale-110 transition-transform">
                                     <img src={`https://drive.google.com/thumbnail?id=${r.owner_photo_url}&sz=w200`} className="w-full h-full object-cover" />
                                  </div>
                                  <div>
                                     <p className="font-black text-slate-700 leading-none text-lg">{r.prefix}{r.first_name} {r.last_name}</p>
                                     <p className="text-[10px] font-black text-indigo-400 mt-2 uppercase tracking-[0.2em]">ทะเบียน: {r.license_plate}</p>
                                  </div>
                               </button>
                            ))}
                         </div>
                       )}

                       {/* แสดงรายละเอียดรายบุคคลเมื่อเลือกแล้ว */}
                       {searchResult && (
                         <div className="bg-white p-8 rounded-[40px] shadow-2xl animate-in zoom-in duration-300 relative border-4 border-slate-50">
                            <button onClick={() => setSearchResult(null)} className="absolute top-6 right-6 text-slate-200 hover:text-red-400 transition-colors font-black text-[10px]">✕ ปิดหน้าต่าง</button>
                            
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8 text-center">
                               <div><p className="text-[8px] font-black text-slate-300 uppercase mb-2">Owner Photo</p><img src={`https://drive.google.com/thumbnail?id=${searchResult.owner_photo_url}&sz=w500`} className="h-44 w-full object-cover rounded-[30px] border-2 border-slate-50 shadow-sm" /></div>
                               <div><p className="text-[8px] font-black text-slate-300 uppercase mb-2">Plate Photo</p><img src={`https://drive.google.com/thumbnail?id=${searchResult.plate_photo_url}&sz=w500`} className="h-44 w-full object-cover rounded-[30px] border-2 border-slate-50 shadow-sm" /></div>
                               <div><p className="text-[8px] font-black text-slate-300 uppercase mb-2">Side Photo</p><img src={`https://drive.google.com/thumbnail?id=${searchResult.side_photo_url}&sz=w500`} className="h-44 w-full object-cover rounded-[30px] border-2 border-slate-50 shadow-sm" /></div>
                            </div>

                            {!isEditing ? (
                              <div className="flex flex-col md:flex-row justify-between items-start gap-8 pt-8 border-t border-slate-50">
                                 <div className="space-y-4 flex-1">
                                    <div>
                                       <p className="text-[9px] font-black text-slate-300 uppercase tracking-[0.2em] mb-1">Authenticated Identity</p>
                                       <h4 className="text-4xl font-black text-slate-700 leading-none tracking-tight">{searchResult.prefix}{searchResult.first_name} {searchResult.last_name}</h4>
                                    </div>
                                    <p className="text-sm font-bold text-slate-400 tracking-widest uppercase">ม.{searchResult.grade}/{searchResult.room} • {searchResult.license_plate} ({searchResult.vehicle_brand} {searchResult.vehicle_color})</p>
                                    <div className="flex flex-wrap gap-2 pt-1">
                                       {['has_license', 'has_helmet', 'has_prb'].map(k => (
                                         <span key={k} className={`px-4 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest ${searchResult[k] ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-500'}`}>
                                           {k === 'has_license' ? 'License' : k === 'has_helmet' ? 'Helmet' : 'PRB'}: {searchResult[k] ? 'YES' : 'NO'}
                                         </span>
                                       ))}
                                    </div>
                                    {currentOfficer.role === 'admin' && (
                                       <button onClick={() => setIsEditing(true)} className="mt-4 text-xs font-black text-indigo-400 underline uppercase tracking-widest hover:text-indigo-600">Edit Student Info</button>
                                    )}
                                 </div>

                                 {/* ระบบปรับแต้มวินัย */}
                                 {currentOfficer.role !== 'viewer' && (
                                   <div className="bg-indigo-50/50 p-8 rounded-[40px] border border-white text-center w-full md:w-72 shadow-inner">
                                      <p className="text-[10px] font-black text-indigo-300 uppercase mb-1 tracking-[0.2em]">Points Management</p>
                                      <div className={`text-6xl font-black my-4 ${searchResult.discipline_points < 60 ? 'text-red-400' : 'text-indigo-500'}`}>{searchResult.discipline_points}</div>
                                      <input type="text" placeholder="ระบุเหตุผลการหักแต้ม..." value={pointReason} onChange={e => setPointReason(e.target.value)} className="w-full h-12 bg-white border border-indigo-100 rounded-2xl mb-4 px-4 text-xs font-bold shadow-sm outline-none focus:ring-2 focus:ring-indigo-100" />
                                      <div className="flex gap-3">
                                         <button onClick={() => updatePoints(-5)} disabled={loading} className="flex-1 h-14 bg-red-400 text-white rounded-2xl font-black shadow-lg shadow-red-100 hover:bg-red-500 active:scale-95 transition-all">
                                            {loading ? '⏳' : '-5'}
                                         </button>
                                         <button onClick={() => updatePoints(5)} disabled={loading} className="flex-1 h-14 bg-green-500 text-white rounded-2xl font-black shadow-lg shadow-green-100 hover:bg-green-600 active:scale-95 transition-all">
                                            {loading ? '⏳' : '+5'}
                                         </button>
                                      </div>
                                   </div>
                                 )}
                              </div>
                            ) : (
                              /* โหมดแก้ไขข้อมูล (เฉพาะ Admin) */
                              <div className="pt-8 border-t border-slate-50 space-y-6 animate-in slide-in-from-top-4">
                                 <h4 className="font-black text-slate-700 text-xl tracking-tight leading-none">Modify Student Record</h4>
                                 <div className="grid grid-cols-2 gap-4">
                                    <input type="text" placeholder="ชื่อ" value={searchResult.first_name} onChange={e => setSearchResult({...searchResult, first_name: e.target.value})} className="h-14 bg-slate-50 border rounded-2xl px-6 text-sm font-bold" />
                                    <input type="text" placeholder="นามสกุล" value={searchResult.last_name} onChange={e => setSearchResult({...searchResult, last_name: e.target.value})} className="h-14 bg-slate-50 border rounded-2xl px-6 text-sm font-bold" />
                                    <input type="text" placeholder="ทะเบียน" value={searchResult.license_plate} onChange={e => setSearchResult({...searchResult, license_plate: e.target.value})} className="h-14 bg-slate-50 border rounded-2xl px-6 text-sm font-bold" />
                                    <input type="text" placeholder="สีรถ" value={searchResult.vehicle_color} onChange={e => setSearchResult({...searchResult, vehicle_color: e.target.value})} className="h-14 bg-slate-50 border rounded-2xl px-6 text-sm font-bold" />
                                 </div>
                                 <div className="grid grid-cols-3 gap-2">
                                    {[{k:'has_license',t:'ใบขับขี่'},{k:'has_helmet',t:'หมวก'},{k:'has_prb',t:'พรบ.'}].map(i => (
                                       <button key={i.k} onClick={()=>setSearchResult({...searchResult, [i.k]: !searchResult[i.k]})} className={`h-12 rounded-xl font-bold text-[10px] ${searchResult[i.k] ? 'bg-green-500 text-white' : 'bg-slate-100 text-slate-400'}`}>{i.t}: {searchResult[i.k] ? 'มี' : 'ไม่มี'}</button>
                                    ))}
                                 </div>
                                 <div className="flex gap-3 pt-2">
                                    <button onClick={saveStudentEdit} className="px-10 h-14 bg-indigo-500 text-white rounded-3xl font-black shadow-lg hover:bg-indigo-600 active:scale-95 transition-all uppercase text-xs">Save All Changes</button>
                                    <button onClick={() => setIsEditing(false)} className="px-10 h-14 bg-slate-100 rounded-3xl font-black text-slate-400 hover:bg-slate-200 transition-all uppercase text-xs">Cancel</button>
                                 </div>
                              </div>
                            )}
                         </div>
                       )}
                    </div>

                    {/* ฟีเจอร์แอดมินสูงสุด เท่านั้น (เลื่อนชั้น & จัดการบัญชี) */}
                    {currentOfficer.role === 'admin' && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 animate-in slide-in-from-bottom-6 duration-1000">
                         {/* ระบบเลื่อนชั้น */}
                         <div className="bg-white p-10 rounded-[55px] border-4 border-slate-50 space-y-6 shadow-sm hover:shadow-xl transition-all">
                            <div className="flex items-center gap-4">
                               <div className="w-14 h-14 bg-indigo-50 rounded-2xl flex items-center justify-center text-3xl shadow-inner">🎓</div>
                               <h4 className="text-xl font-black text-slate-700 uppercase tracking-tight">Grade Promotion</h4>
                            </div>
                            <p className="text-[10px] text-slate-400 font-bold leading-relaxed italic uppercase tracking-tighter">ม.1 → ม.2 | ม.2 → ม.3 | ม.3/ม.6 → จบการศึกษา</p>
                            <button onClick={promoteGrades} disabled={loading} className="w-full h-20 bg-slate-700 text-white rounded-[35px] font-black text-lg shadow-xl hover:bg-black transition-all flex items-center justify-center">
                               {loading ? <span className="animate-spin text-2xl">⏳</span> : 'เลื่อนชั้นเรียนทั้งหมด'}
                            </button>
                         </div>

                         {/* ระบบจัดการบัญชี */}
                         <div className="bg-white p-10 rounded-[55px] border-4 border-slate-50 space-y-6 shadow-sm hover:shadow-xl transition-all">
                            <div className="flex justify-between items-center">
                               <div className="flex items-center gap-4">
                                  <div className="w-14 h-14 bg-red-50 rounded-2xl flex items-center justify-center text-3xl shadow-inner">👮</div>
                                  <h4 className="text-xl font-black text-slate-700 uppercase tracking-tight">Staff Management</h4>
                               </div>
                               <button onClick={async () => { const {data} = await supabase.from('officers').select('*'); setOfficerList(data || []); setShowOfficerList(!showOfficerList); }} className="text-[10px] font-black uppercase text-indigo-400 underline tracking-[0.2em]">{showOfficerList ? 'Close' : 'View Staff'}</button>
                            </div>
                            {showOfficerList ? (
                               <div className="space-y-3 animate-in fade-in slide-in-from-top-4 duration-500">
                                  {officerList.map(off => (
                                     <div key={off.id} className="flex justify-between items-center bg-slate-50 p-5 rounded-3xl border border-white hover:bg-white transition-all">
                                        <div><p className="text-xs font-black text-slate-600 leading-none mb-1">{off.first_name} ({off.username})</p><p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">{off.role}</p></div>
                                        <button onClick={async () => { if(window.confirm('ยืนยันการลบชื่อเจ้าหน้าที่?')) { await supabase.from('officers').delete().eq('id', off.id); const {data} = await supabase.from('officers').select('*'); setOfficerList(data || []); } }} className="text-[9px] font-black text-red-300 uppercase hover:text-red-600 transition-colors">Delete</button>
                                     </div>
                                  ))}
                               </div>
                            ) : (
                               <div className="space-y-4">
                                  <div className="grid grid-cols-2 gap-2">
                                     <input type="text" placeholder="ชื่อ" value={newOfficer.first_name} onChange={e => setNewOfficer({...newOfficer, first_name: e.target.value})} className="h-12 bg-slate-50 rounded-2xl px-5 text-xs font-bold" />
                                     <input type="text" placeholder="นามสกุล" value={newOfficer.last_name} onChange={e => setNewOfficer({...newOfficer, last_name: e.target.value})} className="h-12 bg-slate-50 rounded-2xl px-5 text-xs font-bold" />
                                     <input type="text" placeholder="Username" value={newOfficer.username} onChange={e => setNewOfficer({...newOfficer, username: e.target.value})} className="h-12 bg-slate-50 rounded-2xl px-5 text-xs font-bold" />
                                     <input type="password" placeholder="Password" value={newOfficer.password} onChange={e => setNewOfficer({...newOfficer, password: e.target.value})} className="h-12 bg-slate-50 rounded-2xl px-5 text-xs font-bold" />
                                  </div>
                                  <select value={newOfficer.role} onChange={e => setNewOfficer({...newOfficer, role: e.target.value})} className="w-full h-12 bg-slate-50 rounded-2xl px-5 text-xs font-bold appearance-none">
                                     <option value="officer">Officer (ตัดแต้มได้)</option><option value="admin">Admin (สูงสุด)</option><option value="viewer">Viewer (ดูได้อย่างเดียว)</option>
                                  </select>
                                  <button onClick={async () => { if(!newOfficer.username || !newOfficer.password) return alert('กรอกข้อมูลเจ้าหน้าที่ให้ครบนะคะ'); await supabase.from('officers').insert([newOfficer]); alert('เพิ่มเจ้าหน้าที่สำเร็จ!'); fetchStats(); setNewOfficer({username:'',password:'',first_name:'',last_name:'',role:'officer'}); }} className="w-full h-16 bg-red-400 text-white rounded-[30px] font-black shadow-xl hover:bg-red-500 transition-all text-xs tracking-[0.2em] uppercase flex items-center justify-center">{loading ? <span className="animate-spin text-xl">⏳</span> : 'Register New Account'}</button>
                               </div>
                            )}
                         </div>
                      </div>
                    )}
                 </div>
               )}
            </div>
          )}
        </div>

        <div className="bg-slate-50/50 p-10 text-center uppercase text-[8px] font-black text-slate-300 tracking-[1.5em] leading-none">PHONTHONG PATTANA WITTHAYA SCHOOL v5.0</div>
      </div>
    </main>
  )
}