// src/pages/dashboard/Settings.jsx
import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { storesAPI, authAPI } from '../../api/client';
import { useAuthStore } from '../../store';
import toast from 'react-hot-toast';
import { Save, Eye } from 'lucide-react';

const COLORS = ['#6c63ff','#ff6584','#43e97b','#f7971e','#2193b0','#ee0979','#56ab2f','#f953c6','#4facfe','#fa709a'];

export default function Settings() {
  const { store, updateStore } = useAuthStore();
  const [form, setForm] = useState({ name: store?.name || '', description: store?.description || '', category: store?.category || '', whatsapp: store?.whatsapp || '', instagram: store?.instagram || '', snapchat: store?.snapchat || '', color: store?.color || '#6c63ff' });
  const [logoFile, setLogoFile] = useState(null);
  const [passForm, setPassForm] = useState({ currentPassword:'', newPassword:'' });

  const updateMut = useMutation({
    mutationFn: () => {
      const fd = new FormData();
      Object.entries(form).forEach(([k,v]) => fd.append(k, v));
      if (logoFile) fd.append('logo', logoFile);
      return storesAPI.update(store?.id, fd);
    },
    onSuccess: (r) => { updateStore(r.data.store); toast.success('✅ تم حفظ الإعدادات'); },
    onError: (e) => toast.error(e.message)
  });

  const passMut = useMutation({
    mutationFn: () => authAPI.updatePassword(passForm),
    onSuccess: () => { setPassForm({ currentPassword:'', newPassword:'' }); toast.success('تم تغيير كلمة المرور'); },
    onError: (e) => toast.error(e.message)
  });

  const inputStyle = { width:'100%', padding:'12px 14px', background:'#1c1c28', border:'1.5px solid #2a2a3d', borderRadius:12, color:'#e8e8f0', fontFamily:'Tajawal,sans-serif', fontSize:15, outline:'none', boxSizing:'border-box' };
  const card = { background:'#13131a', border:'1px solid #2a2a3d', borderRadius:16, padding:28, marginBottom:20 };
  const fieldStyle = { marginBottom:18 };
  const labelStyle = { display:'block', fontSize:13, fontWeight:600, color:'#888899', marginBottom:8 };
  const btnStyle = { padding:'12px 28px', background:'linear-gradient(135deg,#6c63ff,#9b59b6)', border:'none', color:'#fff', borderRadius:50, cursor:'pointer', fontFamily:'Tajawal,sans-serif', fontSize:15, fontWeight:600, display:'flex', alignItems:'center', gap:8 };

  return (
    <div style={{ fontFamily:'Tajawal,sans-serif', direction:'rtl', color:'#e8e8f0' }}>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:28 }}>
        <h1 style={{ fontSize:26, fontWeight:800 }}>إعدادات المتجر ⚙️</h1>
        <button style={{ ...btnStyle, background:'rgba(108,99,255,0.15)', color:'#6c63ff', border:'1px solid rgba(108,99,255,0.3)' }} onClick={() => window.open(`/store/${store?.slug}`, '_blank')}>
          <Eye size={16} /> معاينة
        </button>
      </div>

      {/* Store info */}
      <div style={card}>
        <h3 style={{ fontSize:18, fontWeight:700, marginBottom:20 }}>معلومات المتجر</h3>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
          {[['name','اسم المتجر *'],['category','الفئة'],['whatsapp','واتساب (مع رمز الدولة)'],['instagram','انستغرام']].map(([k,l]) => (
            <div key={k} style={fieldStyle}>
              <label style={labelStyle}>{l}</label>
              <input value={form[k]} onChange={e => setForm({...form,[k]:e.target.value})} style={inputStyle} />
            </div>
          ))}
        </div>
        <div style={fieldStyle}>
          <label style={labelStyle}>وصف المتجر</label>
          <textarea value={form.description} onChange={e => setForm({...form,description:e.target.value})} style={{ ...inputStyle, minHeight:100, resize:'vertical' }} placeholder="اكتب وصفاً مميزاً لمتجرك..." />
        </div>

        <div style={fieldStyle}>
          <label style={labelStyle}>شعار المتجر</label>
          <input type="file" accept="image/*" onChange={e => setLogoFile(e.target.files[0])} style={{ color:'#888899', fontSize:14 }} />
        </div>

        <div style={fieldStyle}>
          <label style={labelStyle}>لون المتجر</label>
          <div style={{ display:'flex', gap:10, flexWrap:'wrap', marginTop:4 }}>
            {COLORS.map(c => (
              <div key={c} onClick={() => setForm({...form,color:c})} style={{ width:36, height:36, borderRadius:'50%', background:c, cursor:'pointer', border:`3px solid ${form.color===c?'#fff':'transparent'}`, transform:form.color===c?'scale(1.15)':'scale(1)', transition:'all .2s' }} />
            ))}
          </div>
        </div>

        <button onClick={() => updateMut.mutate()} disabled={updateMut.isPending} style={btnStyle}>
          <Save size={16} /> {updateMut.isPending ? 'جاري الحفظ...' : 'حفظ الإعدادات'}
        </button>
      </div>

      {/* Change password */}
      <div style={card}>
        <h3 style={{ fontSize:18, fontWeight:700, marginBottom:20 }}>🔐 تغيير كلمة المرور</h3>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
          <div style={fieldStyle}>
            <label style={labelStyle}>كلمة المرور الحالية</label>
            <input type="password" value={passForm.currentPassword} onChange={e => setPassForm({...passForm,currentPassword:e.target.value})} style={inputStyle} />
          </div>
          <div style={fieldStyle}>
            <label style={labelStyle}>كلمة المرور الجديدة</label>
            <input type="password" value={passForm.newPassword} onChange={e => setPassForm({...passForm,newPassword:e.target.value})} style={inputStyle} />
          </div>
        </div>
        <button onClick={() => passMut.mutate()} disabled={passMut.isPending} style={btnStyle}>تغيير كلمة المرور</button>
      </div>

      {/* Store link */}
      <div style={card}>
        <h3 style={{ fontSize:18, fontWeight:700, marginBottom:12 }}>🔗 رابط متجرك</h3>
        <div style={{ display:'flex', alignItems:'center', gap:12, background:'#1c1c28', borderRadius:12, padding:'12px 16px' }}>
          <span style={{ flex:1, fontSize:15, color:'#6c63ff', direction:'ltr' }}>{window.location.origin}/store/{store?.slug}</span>
          <button onClick={() => { navigator.clipboard.writeText(`${window.location.origin}/store/${store?.slug}`); toast.success('تم نسخ الرابط'); }} style={{ background:'rgba(108,99,255,0.15)', border:'1px solid rgba(108,99,255,0.3)', color:'#6c63ff', padding:'6px 14px', borderRadius:8, cursor:'pointer', fontFamily:'Tajawal,sans-serif', fontSize:13 }}>نسخ</button>
        </div>
      </div>
    </div>
  );
}
