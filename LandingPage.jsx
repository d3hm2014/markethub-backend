// src/pages/dashboard/DashboardLayout.jsx
import React, { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store';
import {
  LayoutDashboard, Package, ShoppingBag, Users, Tag, Settings,
  ExternalLink, LogOut, Menu, X, Store
} from 'lucide-react';

const navItems = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'نظرة عامة', end: true },
  { to: '/dashboard/products', icon: Package, label: 'المنتجات' },
  { to: '/dashboard/orders', icon: ShoppingBag, label: 'الطلبات' },
  { to: '/dashboard/customers', icon: Users, label: 'العملاء' },
  { to: '/dashboard/coupons', icon: Tag, label: 'الكوبونات' },
  { to: '/dashboard/settings', icon: Settings, label: 'الإعدادات' },
];

export default function DashboardLayout() {
  const { user, store, logout } = useAuthStore();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => { logout(); navigate('/login'); };

  const Sidebar = () => (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="logo">MarketHub ✦</div>
        <button className="close-btn" onClick={() => setSidebarOpen(false)}><X size={20} /></button>
      </div>

      <div className="user-section">
        <div className="avatar">{user?.name?.[0] || 'م'}</div>
        <div className="user-info">
          <strong>{user?.name}</strong>
          <span>{store?.name}</span>
        </div>
      </div>

      <nav className="nav-list">
        {navItems.map(({ to, icon: Icon, label, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}>
            <Icon size={20} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">
        <button className="nav-link preview-btn" onClick={() => window.open(`/store/${store?.slug}`, '_blank')}>
          <ExternalLink size={20} /><span>معاينة المتجر</span>
        </button>
        <button className="nav-link logout-btn" onClick={handleLogout}>
          <LogOut size={20} /><span>تسجيل الخروج</span>
        </button>
      </div>

      <style>{`
        :root { --bg:#0a0a0f; --surface:#13131a; --surface2:#1c1c28; --border:#2a2a3d; --accent:#6c63ff; --accent2:#ff6584; --text:#e8e8f0; --text2:#888899; }
        * { margin:0; padding:0; box-sizing:border-box; }
        body { font-family:'Tajawal',sans-serif; background:var(--bg); color:var(--text); direction:rtl; }
        .sidebar { width:260px; height:100vh; background:var(--surface); border-left:1px solid var(--border); display:flex; flex-direction:column; position:fixed; right:0; top:0; z-index:50; }
        .sidebar-header { padding:24px; display:flex; align-items:center; justify-content:space-between; border-bottom:1px solid var(--border); }
        .logo { font-size:22px; font-weight:900; background:linear-gradient(135deg,#6c63ff,#ff6584); -webkit-background-clip:text; -webkit-text-fill-color:transparent; }
        .close-btn { display:none; background:none; border:none; color:var(--text2); cursor:pointer; }
        .user-section { padding:16px 20px; display:flex; gap:12px; align-items:center; border-bottom:1px solid var(--border); }
        .avatar { width:44px; height:44px; border-radius:50%; background:linear-gradient(135deg,var(--accent),var(--accent2)); display:flex; align-items:center; justify-content:center; font-size:18px; font-weight:700; flex-shrink:0; color:#fff; }
        .user-info strong { display:block; font-size:14px; font-weight:700; }
        .user-info span { font-size:12px; color:var(--text2); }
        .nav-list { flex:1; padding:12px 0; overflow-y:auto; }
        .nav-link { display:flex; align-items:center; gap:12px; padding:12px 20px; color:var(--text2); text-decoration:none; font-size:15px; font-weight:500; transition:all .2s; border-right:3px solid transparent; cursor:pointer; background:none; border-top:none; border-bottom:none; border-left:none; width:100%; font-family:'Tajawal',sans-serif; }
        .nav-link:hover { background:rgba(108,99,255,0.1); color:var(--text); }
        .nav-link.active { background:rgba(108,99,255,0.15); color:var(--accent); border-right-color:var(--accent); }
        .sidebar-footer { padding:12px 0; border-top:1px solid var(--border); }
        .preview-btn { color:var(--text2) !important; }
        .logout-btn { color:var(--accent2) !important; }
        @media(max-width:768px) { .close-btn { display:flex !important; } .sidebar { transform:translateX(100%); transition:transform .3s; } .sidebar.open { transform:translateX(0); } }
      `}</style>
    </aside>
  );

  return (
    <div style={{ display:'flex', minHeight:'100vh', background:'var(--bg)' }}>
      <link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@300;400;500;700;900&display=swap" rel="stylesheet" />

      {/* Mobile overlay */}
      {sidebarOpen && <div onClick={() => setSidebarOpen(false)} style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.6)', zIndex:40 }} />}

      <div className={`sidebar ${sidebarOpen ? 'open' : ''}`} style={{ width:260, height:'100vh', background:'#13131a', borderLeft:'1px solid #2a2a3d', display:'flex', flexDirection:'column', position:'fixed', right:0, top:0, zIndex:50 }}>
        <Sidebar />
      </div>

      {/* Main */}
      <main style={{ flex:1, marginRight:260, padding:32, minHeight:'100vh', fontFamily:'Tajawal,sans-serif', direction:'rtl', color:'#e8e8f0' }}>
        {/* Mobile header */}
        <div style={{ display:'none', alignItems:'center', justifyContent:'space-between', marginBottom:24 }} className="mobile-header">
          <div style={{ fontWeight:900, fontSize:20, background:'linear-gradient(135deg,#6c63ff,#ff6584)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent' }}>MarketHub ✦</div>
          <button onClick={() => setSidebarOpen(true)} style={{ background:'#1c1c28', border:'1px solid #2a2a3d', color:'#e8e8f0', padding:'8px 12px', borderRadius:8, cursor:'pointer' }}>
            <Menu size={20} />
          </button>
        </div>
        <Outlet />
      </main>
    </div>
  );
}
