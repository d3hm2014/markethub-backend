// src/pages/RegisterPage.jsx
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authAPI } from '../api/client';
import { useAuthStore } from '../store';
import toast from 'react-hot-toast';

const CATEGORIES = ['👗 أزياء وملابس','📱 إلكترونيات','🍕 طعام ومشروبات','💄 جمال وعناية','🏠 منزل وديكور','📚 كتب وثقافة','⚽ رياضة ولياقة','🎮 ألعاب وترفيه','💎 مجوهرات وإكسسوارات','🧺 منتجات متنوعة'];
const pageStyle = { minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', fontFamily:'Tajawal,sans-serif', direction:'rtl', color:'#e8e8f0', background:'radial-gradient(ellipse at 30% 70%, #0d2040 0%, #0a0a0f 60%)' };
const card = { background:'#13131a', border:'1px solid #2a2a3d', borderRadius:24, padding:44, width:'100%', maxWidth:520 };
const inputStyle = { width:'100%', padding:'13px 16px', background:'#1c1c28', border:'1.5px solid #2a2a3d', borderRadius:12, color:'#e8e8f0', fontFamily:'Tajawal,sans-serif', fontSize:15, outline:'none', boxSizing:'border-box', marginTop:8 };
const btn = { width:'100%', padding:14, background:'linear-gradient(135deg,#6c63ff,#9b59b6)', border:'none', color:'#fff', borderRadius:12, cursor:'pointer', fontFamily:'Tajawal,sans-serif', fontSize:16, fontWeight:700, marginTop:8 };

export default function RegisterPage() {
  const [form, setForm] = useState({ name:'', email:'', password:'', storeName:'', storeCategory:CATEGORIES[0], phone:'' });
  const [loading, setLoading] = useState(false);
  const { login } = useAuthStore();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.password.length < 8) return toast.error('كلمة المرور يجب أن تكون 8 أحرف على الأقل');
    setLoading(true);
    try {
      const { data } = await authAPI.register(form);
      login(data.token, data.user, data.store);
      toast.success('🎉 تم إنشاء متجرك بنجاح!');
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.message);
    } finally { setLoading(false); }
  };

  return (
    <div style={pageStyle}>
      <link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;700;900&display=swap" rel="stylesheet" />
      <div style={card}>
        <div style={{ textAlign:'center', marginBottom:28 }}>
          <div style={{ fontSize:28, fontWeight:900, background:'linear-gradient(135deg,#6c63ff,#ff6584)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent', marginBottom:6 }}>MarketHub ✦</div>
          <h2 style={{ fontSize:24, fontWeight:800, margin:0 }}>أنشئ متجرك الآن 🛒</h2>
          <p style={{ color:'#888899', marginTop:6, fontSize:15 }}>مجاناً — خلال دقائق</p>
        </div>
        <form onSubmit={handleSubmit}>
          {[['name','اسمك الكامل','محمد أحمد','text'],['email','البريد الإلكتروني','example@email.com','email'],['password','كلمة المرور (8 أحرف+)','••••••••','password'],['phone','رقم الجوال (اختياري)','0501234567','tel'],['storeName','اسم متجرك','متجر الأناقة','text']].map(([k,l,p,t]) => (
            <div key={k} style={{ marginBottom:16 }}>
              <label style={{ fontSize:13, fontWeight:600, color:'#888899' }}>{l}</label>
              <input type={t} required={k !== 'phone'} value={form[k]} onChange={e => setForm({...form,[k]:e.target.value})} placeholder={p} style={inputStyle} />
            </div>
          ))}
          <div style={{ marginBottom:20 }}>
            <label style={{ fontSize:13, fontWeight:600, color:'#888899' }}>فئة المتجر</label>
            <select value={form.storeCategory} onChange={e => setForm({...form, storeCategory:e.target.value})} style={inputStyle}>
              {CATEGORIES.map(c => <option key={c}>{c}</option>)}
            </select>
          </div>
          <button type="submit" disabled={loading} style={btn}>{loading ? '⏳ جاري إنشاء متجرك...' : '🚀 إنشاء المتجر مجاناً'}</button>
        </form>
        <p style={{ textAlign:'center', marginTop:20, fontSize:14, color:'#888899' }}>
          لديك حساب؟ <Link to="/login" style={{ color:'#6c63ff', fontWeight:700, textDecoration:'none' }}>سجّل الدخول</Link>
        </p>
      </div>
    </div>
  );
}
