import React, { useEffect, useState } from 'react';
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, FilePlus2, ClipboardCheck, MapPin, BarChart3, Users, Bell,
  LogOut, Menu, Search, ChevronRight, AlertTriangle, Clock3, CheckCircle2,
  CircleDot, Building2, X, Upload, Send, ShieldCheck
} from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, LineChart, Line, CartesianGrid } from 'recharts';
import api from './api';

const colors = ['#1F6F50', '#D9973C', '#D85656', '#6C7A89', '#4F86C6', '#7A63A6', '#58A6A6', '#A6A7A9'];

function getUser() {
  try { return JSON.parse(localStorage.getItem('ct_user')); } catch { return null; }
}

function Auth({ mode, onLogin }) {
  const [values, setValues] = useState({ name: '', email: '', password: '', phone: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const submit = async e => {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      const endpoint = mode === 'register' ? '/auth/register' : '/auth/login';
      const { data } = await api.post(endpoint, values);
      onLogin(data.data);
      navigate('/dashboard');
    } catch (err) { setError(err.response?.data?.message || 'Unable to connect to the server'); }
    finally { setLoading(false); }
  };
  return (
    <div className="auth-shell">
      <div className="auth-brand">
        <div className="brand-mark"><ShieldCheck size={28}/></div>
        <div><strong>CivicTrack</strong><span>AI</span></div>
      </div>
      <form className="auth-card" onSubmit={submit}>
        <div className="auth-kicker">PUBLIC GRIEVANCE PORTAL</div>
        <h1>{mode === 'register' ? 'Create citizen account' : 'Welcome back'}</h1>
        <p>{mode === 'register' ? 'Report and track civic issues in your community.' : 'Sign in to monitor your civic complaints.'}</p>
        {mode === 'register' && <label>Full name<input required value={values.name} onChange={e=>setValues({...values,name:e.target.value})} placeholder="Enter your name"/></label>}
        <label>Email address<input required type="email" value={values.email} onChange={e=>setValues({...values,email:e.target.value})} placeholder="name@example.com"/></label>
        {mode === 'register' && <label>Phone number<input value={values.phone} onChange={e=>setValues({...values,phone:e.target.value})} placeholder="Mobile number"/></label>}
        <label>Password<input required type="password" value={values.password} onChange={e=>setValues({...values,password:e.target.value})} placeholder="Minimum 8 characters"/></label>
        {error && <div className="form-error">{error}</div>}
        <button className="primary-btn" disabled={loading}>{loading ? 'Please wait...' : mode === 'register' ? 'Create account' : 'Sign in'}<ChevronRight size={17}/></button>
        <div className="auth-switch">{mode === 'register' ? 'Already registered?' : 'New citizen?' } <button type="button" onClick={()=>navigate(mode === 'register'?'/login':'/register')}>{mode === 'register'?'Sign in':'Create account'}</button></div>
      </form>
      <div className="auth-footer">Secure access · Transparent resolution · Community impact</div>
    </div>
  );
}

function StatusBadge({ status }) {
  const cls = status?.toLower?.().replaceAll(' ', '-');
  return <span className={`badge badge-${cls}`}>{status}</span>;
}

function PriorityBadge({ priority }) {
  return <span className={`priority priority-${priority?.toLowerCase()}`}>{priority}</span>;
}

function StatCard({ icon: Icon, label, value, tone }) {
  return <div className="stat-card"><div className={`stat-icon ${tone}`}><Icon size={20}/></div><div><span>{label}</span><strong>{value ?? 0}</strong></div></div>;
}

function Sidebar({ user, open, setOpen }) {
  const navigate = useNavigate();
  const location = useLocation();
  const items = [
    { label:'Overview', icon:LayoutDashboard, path:'/dashboard', roles:['citizen','officer','admin'] },
    { label:'Register complaint', icon:FilePlus2, path:'/complaints/new', roles:['citizen','admin'] },
    { label:'My complaints', icon:ClipboardCheck, path:'/complaints', roles:['citizen','officer','admin'] },
    { label:'Issue map', icon:MapPin, path:'/map', roles:['citizen','officer','admin'] },
    { label:'Analytics', icon:BarChart3, path:'/analytics', roles:['officer','admin'] },
    { label:'Users & officers', icon:Users, path:'/users', roles:['admin'] },
    { label:'Profile', icon:ShieldCheck, path:'/profile', roles:['citizen','officer','admin'] },
  ];
  const logout = () => { localStorage.clear(); navigate('/login'); window.location.reload(); };
  return (
    <aside className={`sidebar ${open?'open':''}`}>
      <button className="sidebar-close" onClick={()=>setOpen(false)}><X/></button>
      <div className="side-brand"><div className="brand-mark"><ShieldCheck size={22}/></div><div><strong>CivicTrack</strong><span>AI</span></div></div>
      <nav>{items.filter(i=>i.roles.includes(user?.role)).map(item => (
        <button key={item.path} className={location.pathname===item.path?'active':''} onClick={()=>{navigate(item.path);setOpen(false)}}><item.icon size={18}/><span>{item.label}</span></button>
      ))}</nav>
      <div className="side-user"><div className="avatar">{user?.name?.charAt(0)||'U'}</div><div><strong>{user?.name}</strong><span>{user?.role}</span></div><button onClick={logout} title="Logout"><LogOut size={17}/></button></div>
    </aside>
  );
}

function Layout({ user, onLogout, children }) {
  const [open,setOpen] = useState(false);
  const [notifications,setNotifications] = useState([]);
  const [search,setSearch] = useState('');
  const navigate = useNavigate();
  useEffect(()=>{ api.get('/notifications').then(r=>setNotifications(r.data.data)).catch(()=>{}); },[]);
  return <div className="app-shell"><Sidebar user={user} open={open} setOpen={setOpen}/><div className="main-shell">
    <header className="topbar"><button className="menu-btn" onClick={()=>setOpen(true)}><Menu/></button><form className="top-search" onSubmit={e=>{e.preventDefault();navigate(`/complaints?search=${encodeURIComponent(search)}`)}}><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search complaints or tracking ID"/></form><button className="notification-btn" title="Notifications" onClick={()=>navigate('/notifications')}><Bell size={19}/>{notifications.some(n=>!n.read)&&<i/>}</button></header>
    <main>{children}</main>
  </div></div>;
}

function Dashboard() {
  const user = getUser();
  const [complaints,setComplaints] = useState([]);
  const [complaintTotal,setComplaintTotal] = useState(0);
  const [analytics,setAnalytics] = useState(null);
  const navigate = useNavigate();
  useEffect(()=>{
    api.get('/complaints?limit=6').then(r=>{setComplaints(r.data.data.items);setComplaintTotal(r.data.data.total)});
    api.get('/analytics').then(r=>setAnalytics(r.data.data)).catch(()=>{});
  },[]);
  const mine = complaints;
  const values = user?.role==='citizen'
    ? (analytics?.totals || { total:complaintTotal, pending:mine.filter(c=>['Submitted','Under Review','Assigned'].includes(c.status)).length, progress:mine.filter(c=>c.status==='In Progress').length, resolved:mine.filter(c=>['Resolved','Citizen Verified'].includes(c.status)).length })
    : analytics?.totals || {};
  return <div className="page">
    <div className="page-heading"><div><div className="eyebrow">CONTROL CENTER</div><h1>{user?.role==='citizen'?'Citizen overview':user?.role==='officer'?'Officer workspace':'Administrative overview'}</h1></div>{user?.role==='citizen'&&<button className="primary-btn" onClick={()=>navigate('/complaints/new')}><FilePlus2 size={17}/>Register complaint</button>}</div>
    <div className="stats-grid">
      <StatCard icon={ClipboardCheck} label="Total complaints" value={values.total} tone="green"/>
      <StatCard icon={Clock3} label={user?.role==='citizen'?'Pending':'Unresolved'} value={values.pending} tone="amber"/>
      <StatCard icon={CircleDot} label="In progress" value={values.progress} tone="blue"/>
      <StatCard icon={CheckCircle2} label="Resolved" value={values.resolved} tone="purple"/>
    </div>
    <div className="dashboard-grid">
      <section className="panel activity-panel"><div className="panel-head"><div><span>Recent activity</span><small>Latest complaint updates</small></div><button onClick={()=>navigate('/complaints')}>View all</button></div>
        {complaints.length ? <div className="complaint-list">{complaints.map(c=> <button className="complaint-row" key={c._id} onClick={()=>navigate(`/complaints/${c._id}`)}><div className="complaint-icon"><AlertTriangle size={17}/></div><div className="complaint-main"><strong>{c.title}</strong><span>{c.trackingId} · {c.category}</span></div><StatusBadge status={c.status}/><ChevronRight size={16}/></button>)}</div>:<div className="empty-state"><ClipboardCheck/><strong>No complaints yet</strong><span>Registered complaints will appear here.</span></div>}
      </section>
      {analytics ? <section className="panel"><div className="panel-head"><div><span>Status overview</span><small>Current distribution</small></div></div><div className="chart-box"><ResponsiveContainer><PieChart><Pie data={analytics.statusDistribution.filter(x=>x.value)} innerRadius={58} outerRadius={82} paddingAngle={3} dataKey="value">{analytics.statusDistribution.map((_,i)=><Cell key={i} fill={colors[i]}/>)}</Pie><Tooltip/></PieChart></ResponsiveContainer></div></section> :
      <section className="panel quick-panel"><div className="panel-head"><div><span>Quick action</span><small>Report a civic issue</small></div></div><button className="quick-card" onClick={()=>navigate('/complaints/new')}><div><FilePlus2/><strong>Submit a new complaint</strong><span>Add details, location and supporting photos</span></div><ChevronRight/></button></section>}
    </div>
  </div>;
}

function ComplaintNew() {
  const [form,setForm] = useState({title:'',description:'',category:'',address:'',lat:'',lng:''});
  const [files,setFiles] = useState([]);
  const [message,setMessage] = useState('');
  const [error,setError] = useState('');
  const [loading,setLoading] = useState(false);
  const categories=['Road damage','Water supply','Waste management','Streetlight failure','Drainage and sanitation','Electricity','Public safety','Other civic issues'];
  const geolocate=()=>navigator.geolocation?.getCurrentPosition(p=>setForm(f=>({...f,lat:p.coords.latitude.toFixed(6),lng:p.coords.longitude.toFixed(6)})),()=>setError('Location permission was not granted'));
  const submit=async e=>{
    e.preventDefault();setLoading(true);setError('');setMessage('');
    const data=new FormData();Object.entries(form).forEach(([k,v])=>data.append(k,v));files.forEach(f=>data.append('images',f));
    try{const r=await api.post('/complaints',data,{headers:{'Content-Type':'multipart/form-data'}});setMessage(`Complaint submitted. Tracking ID: ${r.data.data.trackingId}`);setForm({title:'',description:'',category:'',address:'',lat:'',lng:''});setFiles([]);}catch(err){setError(err.response?.data?.message||'Submission failed');}finally{setLoading(false);}
  };
  return <div className="page narrow"><div className="page-heading"><div><div className="eyebrow">NEW REQUEST</div><h1>Register a complaint</h1></div></div>
  <form className="form-panel" onSubmit={submit}>
    <div className="form-section"><h3>Complaint details</h3><label>Title<input required maxLength="160" value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="Briefly describe the issue"/></label><label>Description<textarea required maxLength="5000" rows="5" value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="Describe what happened, how it affects the public, and when it started"/></label><label>Category<select required value={form.category} onChange={e=>setForm({...form,category:e.target.value})}><option value="">Select category</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label></div>
    <div className="form-section"><h3>Location</h3><label>Address or landmark<input value={form.address} onChange={e=>setForm({...form,address:e.target.value})} placeholder="Street, area or landmark"/></label><div className="coordinate-grid"><label>Latitude<input type="number" step="any" value={form.lat} onChange={e=>setForm({...form,lat:e.target.value})}/></label><label>Longitude<input type="number" step="any" value={form.lng} onChange={e=>setForm({...form,lng:e.target.value})}/></label><button type="button" className="secondary-btn" onClick={geolocate}><MapPin size={16}/>Use current location</button></div></div>
    <div className="form-section"><h3>Supporting evidence</h3><label className="upload-box"><Upload/><strong>Upload images</strong><span>JPEG, PNG or WebP · 5 MB each · maximum 5</span><input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e=>setFiles([...e.target.files])}/></label>{files.length>0&&<small>{files.length} file(s) selected</small>}</div>
    {error&&<div className="form-error">{error}</div>}{message&&<div className="form-success">{message}</div>}
    <button className="primary-btn submit-btn" disabled={loading}><Send size={17}/>{loading?'Submitting...':'Submit complaint'}</button>
  </form></div>;
}

function Complaints() {
  const [data,setData]=useState({items:[],total:0,pages:1});
  const initialSearch=new URLSearchParams(window.location.search).get('search')||'';
  const [query,setQuery]=useState({search:initialSearch,status:'',category:'',page:1});
  const navigate=useNavigate();
  useEffect(()=>{const params=new URLSearchParams({...query,page:String(query.page)});api.get('/complaints?'+params).then(r=>setData(r.data.data)).catch(()=>{});},[query]);
  return <div className="page"><div className="page-heading"><div><div className="eyebrow">COMPLAINT REGISTER</div><h1>Complaints</h1></div></div>
  <div className="table-tools"><div className="top-search table-search"><Search size={16}/><input value={query.search} onChange={e=>setQuery({...query,search:e.target.value,page:1})} placeholder="Search title or ID"/></div><select value={query.status} onChange={e=>setQuery({...query,status:e.target.value,page:1})}><option value="">All statuses</option>{['Submitted','Under Review','Assigned','In Progress','Resolved','Citizen Verified','Rejected','Reopened'].map(s=><option key={s}>{s}</option>)}</select><select value={query.category} onChange={e=>setQuery({...query,category:e.target.value,page:1})}><option value="">All categories</option>{['Road damage','Water supply','Waste management','Streetlight failure','Drainage and sanitation','Electricity','Public safety','Other civic issues'].map(c=><option key={c}>{c}</option>)}</select></div>
  <div className="panel table-panel"><table><thead><tr><th>Tracking ID</th><th>Complaint</th><th>Category</th><th>Priority</th><th>Status</th><th/></tr></thead><tbody>{data.items.map(c=><tr key={c._id}><td><strong>{c.trackingId}</strong></td><td><div className="table-title">{c.title}<span>{new Date(c.createdAt).toLocaleDateString()}</span></div></td><td>{c.category}</td><td><PriorityBadge priority={c.priority}/></td><td><StatusBadge status={c.status}/></td><td><button className="row-action" onClick={()=>navigate(`/complaints/${c._id}`)}><ChevronRight/></button></td></tr>)}</tbody></table>{!data.items.length&&<div className="empty-state"><ClipboardCheck/><strong>No matching complaints</strong><span>Try changing your search or filters.</span></div>}<div className="pagination"><span>{data.total} results</span><button disabled={query.page<=1} onClick={()=>setQuery({...query,page:query.page-1})}>Previous</button><button disabled={query.page>=data.pages} onClick={()=>setQuery({...query,page:query.page+1})}>Next</button></div></div></div>;
}

function ComplaintDetail() {
  const id=window.location.pathname.split('/').pop();
  const [c,setC]=useState(null);const [remarks,setRemarks]=useState('');const [status,setStatus]=useState('In Progress');const [user,setUser]=useState(getUser());
  const [evidenceFiles,setEvidenceFiles]=useState([]);
  const [departments,setDepartments]=useState([]);
  const [officers,setOfficers]=useState([]);
  const [departmentId,setDepartmentId]=useState('');
  const [officerId,setOfficerId]=useState('');
  useEffect(()=>{api.get('/complaints/'+id).then(r=>{setC(r.data.data);setDepartmentId(r.data.data.department?._id||'');setOfficerId(r.data.data.assignedOfficer?._id||'')}).catch(()=>{});api.get('/departments').then(r=>setDepartments(r.data.data)).catch(()=>{});if(getUser()?.role==='admin')api.get('/users').then(r=>setOfficers(r.data.data.filter(u=>u.role==='officer'))).catch(()=>{});},[id]);
  const update=async endpoint=>{
    try{
      let r;
      if(status==='Resolved'){
        const data=new FormData();
        data.append('status',status);
        data.append('remarks',remarks);
        evidenceFiles.forEach(file=>data.append('resolutionEvidence',file));
        r=await api.patch(endpoint,data,{headers:{'Content-Type':'multipart/form-data'}});
      }else{
        r=await api.patch(endpoint,{status,remarks});
      }
      setC(r.data.data);
      setEvidenceFiles([]);
    }catch(e){alert(e.response?.data?.message||'Update failed');}
  };
  const assign=async()=>{try{const r=await api.patch(`/complaints/${id}/assign`,{departmentId,officerId,priority:c.priority});setC(r.data.data);}catch(e){alert(e.response?.data?.message||'Assignment failed');}};
  const verify=async action=>{try{const r=await api.patch(`/complaints/${id}/verify`,{action,remarks});setC(r.data.data);}catch(e){alert(e.response?.data?.message||'Update failed');}};
  if(!c)return <div className="page"><div className="empty-state">Loading complaint...</div></div>;
  return <div className="page"><div className="page-heading"><div><div className="eyebrow">{c.trackingId}</div><h1>{c.title}</h1></div><div className="heading-badges"><PriorityBadge priority={c.priority}/><StatusBadge status={c.status}/></div></div>
  <div className="detail-grid"><section className="panel detail-main"><div className="detail-section"><h3>Issue description</h3><p>{c.description}</p></div><div className="detail-section"><h3>Location</h3><p><MapPin size={16}/>{c.location?.address||'Address not provided'} {c.location?.coordinates?.lat&&`(${c.location.coordinates.lat}, ${c.location.coordinates.lng})`}</p></div><div className="detail-section"><h3>AI analysis</h3><div className="ai-note"><ShieldCheck/><div><strong>Transparent local NLP fallback</strong><p>{c.ai?.summary}</p><small>{c.ai?.explanation}</small></div></div></div>{c.resolutionEvidence?.length>0&&<div className="detail-section"><h3>Resolution evidence</h3><div className="evidence-list">{c.resolutionEvidence.map((file,i)=><a key={i} href={file.url} target="_blank" rel="noreferrer">{file.originalName||`Evidence ${i+1}`}</a>)}</div></div>}<div className="detail-section"><h3>Complaint history</h3><div className="timeline">{c.history?.slice().reverse().map((h,i)=><div className="timeline-item" key={i}><span/><div><strong>{h.newStatus}</strong><p>{h.remarks}</p><small>{new Date(h.timestamp).toLocaleString()}</small></div></div>)}</div></div></section>
  <aside className="detail-aside">{c.status==='Resolved'&&user.role==='citizen'&&<div className="panel action-panel"><h3>Verify resolution</h3><textarea value={remarks} onChange={e=>setRemarks(e.target.value)} placeholder="Add verification remarks"/><button className="primary-btn" onClick={()=>verify('verify')}><CheckCircle2/>Verify resolved</button><button className="danger-btn" onClick={()=>verify('reopen')}>Reopen complaint</button></div>}{user.role==='admin'&&<div className="panel action-panel"><h3>Assign complaint</h3><label>Department<select value={departmentId} onChange={e=>setDepartmentId(e.target.value)}><option value="">Select department</option>{departments.map(d=><option key={d._id} value={d._id}>{d.name}</option>)}</select></label><label>Officer<select value={officerId} onChange={e=>setOfficerId(e.target.value)}><option value="">Select officer</option>{officers.map(o=><option key={o._id} value={o._id}>{o.name}</option>)}</select></label><button className="primary-btn" onClick={assign}>Assign complaint</button></div>}{user.role!=='citizen'&&<div className="panel action-panel"><h3>Update status</h3><label>Status<select value={status} onChange={e=>setStatus(e.target.value)}>{['Under Review','Assigned','In Progress','Resolved','Rejected','Reopened'].map(s=><option key={s}>{s}</option>)}</select></label><textarea value={remarks} onChange={e=>setRemarks(e.target.value)} placeholder="Progress remarks"/>{status==='Resolved'&&<label>Resolution evidence<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e=>setEvidenceFiles([...e.target.files])}/></label>}<button className="primary-btn" onClick={()=>update(`/complaints/${c._id}/status`)}>Update status</button></div>}<div className="panel info-panel"><h3>Complaint information</h3><dl><div><dt>Category</dt><dd>{c.category}</dd></div><div><dt>Department</dt><dd>{c.department?.name||'Not assigned'}</dd></div><div><dt>Submitted</dt><dd>{new Date(c.createdAt).toLocaleDateString()}</dd></div><div><dt>Deadline</dt><dd>{c.deadline?new Date(c.deadline).toLocaleDateString():'Not set'}</dd></div></dl></div></aside></div></div>;
}

function IssueMap() {
  const [hotspots,setHotspots]=useState([]);
  const [category,setCategory]=useState('');
  useEffect(()=>{api.get('/analytics').then(r=>setHotspots(r.data.data.hotspots)).catch(()=>{});},[]);
  const filtered=hotspots.filter(h=>!category||h.category===category);
  const icon=new L.DivIcon({className:'custom-marker',html:'<span></span>',iconSize:[18,18]});
  return <div className="page"><div className="page-heading"><div><div className="eyebrow">GEOGRAPHIC INTELLIGENCE</div><h1>Issue hotspots</h1></div><select className="map-filter" value={category} onChange={e=>setCategory(e.target.value)}><option value="">All categories</option>{[...new Set(hotspots.map(h=>h.category))].map(c=><option key={c}>{c}</option>)}</select></div>
  <div className="map-panel"><MapContainer center={[13.0827,80.2707]} zoom={12} style={{height:'calc(100vh - 210px)',width:'100%'}}><TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>{filtered.map((h,i)=><Marker key={i} position={[h.lat,h.lng]} icon={icon}><Popup><strong>{h.trackingId}</strong><br/>{h.category}<br/><PriorityBadge priority={h.priority}/></Popup></Marker>)}</MapContainer></div></div>;
}

function Analytics() {
  const [a,setA]=useState(null);
  useEffect(()=>{api.get('/analytics').then(r=>setA(r.data.data)).catch(()=>{});},[]);
  if(!a)return <div className="page">Loading analytics...</div>;
  return <div className="page"><div className="page-heading"><div><div className="eyebrow">PERFORMANCE REPORT</div><h1>Analytics & reports</h1></div></div>
  <div className="stats-grid"><StatCard icon={ClipboardCheck} label="Average resolution" value={`${a.averageResolutionDays} days`} tone="green"/><StatCard icon={Clock3} label="Pending" value={a.totals.pending} tone="amber"/><StatCard icon={CheckCircle2} label="Resolved" value={a.totals.resolved} tone="purple"/><StatCard icon={AlertTriangle} label="Critical" value={a.totals.critical} tone="red"/></div>
  <div className="analytics-grid"><section className="panel chart-card"><div className="panel-head"><div><span>Monthly complaint trends</span><small>Submitted complaints</small></div></div><div className="chart-box"><ResponsiveContainer><LineChart data={a.monthlyTrends}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="name"/><YAxis/><Tooltip/><Line type="monotone" dataKey="value" stroke="#1F6F50" strokeWidth={3}/></LineChart></ResponsiveContainer></div></section>
  <section className="panel chart-card"><div className="panel-head"><div><span>Category distribution</span><small>Complaints by service area</small></div></div><div className="chart-box"><ResponsiveContainer><PieChart><Pie data={a.categoryDistribution} innerRadius={50} outerRadius={78} dataKey="value">{a.categoryDistribution.map((_,i)=><Cell key={i} fill={colors[i%colors.length]}/>)}</Pie><Tooltip/></PieChart></ResponsiveContainer></div></section>
  <section className="panel chart-card wide"><div className="panel-head"><div><span>Department workload</span><small>Complaint distribution</small></div></div><div className="chart-box"><ResponsiveContainer><BarChart data={a.departmentDistribution}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="name"/><YAxis allowDecimals={false}/><Tooltip/><Bar dataKey="value" fill="#1F6F50" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer></div></section></div></div>;
}

function UsersPage() {
  const [users,setUsers]=useState([]);const [departments,setDepartments]=useState([]);
  useEffect(()=>{api.get('/users').then(r=>setUsers(r.data.data));api.get('/departments').then(r=>setDepartments(r.data.data));},[]);
  const update=async (id,changes)=>{try{const r=await api.patch('/users/'+id,changes);setUsers(v=>v.map(u=>u._id===id?r.data.data:u));}catch(e){alert(e.response?.data?.message||'Update failed');}};
  return <div className="page"><div className="page-heading"><div><div className="eyebrow">ACCESS MANAGEMENT</div><h1>Users & department officers</h1></div></div>
  <div className="panel table-panel"><table><thead><tr><th>User</th><th>Email</th><th>Role</th><th>Department</th><th>Status</th></tr></thead><tbody>{users.map(u=><tr key={u._id}><td><strong>{u.name}</strong></td><td>{u.email}</td><td><select value={u.role} onChange={e=>update(u._id,{role:e.target.value})}><option value="citizen">Citizen</option><option value="officer">Officer</option><option value="admin">Administrator</option></select></td><td><select value={u.department?._id||''} onChange={e=>update(u._id,{department:e.target.value})}><option value="">No department</option>{departments.map(d=><option key={d._id} value={d._id}>{d.name}</option>)}</select></td><td><button className={u.isActive?'status-toggle active':'status-toggle'} onClick={()=>update(u._id,{isActive:!u.isActive})}>{u.isActive?'Active':'Inactive'}</button></td></tr>)}</tbody></table></div></div>;
}

function ProfilePage() {
  const [user,setUser]=useState(getUser());
  const [name,setName]=useState(user?.name||'');
  const [phone,setPhone]=useState(user?.phone||'');
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');
  const save=async e=>{
    e.preventDefault();setMessage('');setError('');
    try {
      const r=await api.patch('/auth/me',{name,phone});
      const updated=r.data.data;
      localStorage.setItem('ct_user',JSON.stringify(updated));
      setUser(updated);setMessage('Profile updated successfully.');
    } catch(e) { setError(e.response?.data?.message||'Unable to update profile'); }
  };
  return <div className="page narrow"><div className="page-heading"><div><div className="eyebrow">ACCOUNT SETTINGS</div><h1>Profile</h1></div></div><form className="form-panel" onSubmit={save}><div className="form-section"><h3>Personal details</h3><label>Full name<input required value={name} onChange={e=>setName(e.target.value)}/></label><label>Email address<input value={user?.email||''} disabled/></label><label>Phone number<input value={phone} onChange={e=>setPhone(e.target.value)} placeholder="Mobile number"/></label><label>Role<input value={user?.role||''} disabled/></label></div>{error&&<div className="form-error">{error}</div>}<button className="primary-btn" type="submit">Save profile</button>{message&&<div className="form-success">{message}</div>}</form></div>;
}

function NotificationsPage() {
  const [items,setItems]=useState([]);
  const navigate=useNavigate();
  useEffect(()=>{api.get('/notifications').then(r=>setItems(r.data.data)).catch(()=>{});},[]);
  const markRead=async item=>{
    if(!item.read) await api.patch(`/notifications/${item._id}/read`).catch(()=>{});
    setItems(v=>v.map(n=>n._id===item._id?{...n,read:true}:n));
    if(item.complaint) navigate('/complaints');
  };
  return <div className="page"><div className="page-heading"><div><div className="eyebrow">INBOX</div><h1>Notifications</h1></div></div><div className="panel"><div className="complaint-list">{items.length?items.map(n=><button key={n._id} className="complaint-row" onClick={()=>markRead(n)}><div className="complaint-icon"><Bell size={17}/></div><div className="complaint-main"><strong>{n.title}</strong><span>{n.message}</span></div>{!n.read&&<PriorityBadge priority="High"/>}</button>):<div className="empty-state"><Bell/><strong>No notifications</strong><span>You are all caught up.</span></div>}</div></div></div>;
}

function PublicTracking() {
  const [trackingId,setTrackingId]=useState('');
  const [complaint,setComplaint]=useState(null);
  const [error,setError]=useState('');
  const track=async e=>{
    e.preventDefault();setError('');setComplaint(null);
    try { const r=await api.get(`/complaints/track/${encodeURIComponent(trackingId.trim())}`);setComplaint(r.data.data); }
    catch(e) { setError(e.response?.data?.message||'Complaint not found'); }
  };
  return <div className="auth-shell"><div className="auth-brand"><div className="brand-mark"><ShieldCheck size={28}/></div><div><strong>CivicTrack</strong><span>AI</span></div></div><div className="auth-card"><div className="auth-kicker">PUBLIC COMPLAINT TRACKING</div><h1>Track an issue</h1><p>Enter the tracking ID shown after registration.</p><form onSubmit={track}><label>Tracking ID<input required value={trackingId} onChange={e=>setTrackingId(e.target.value)} placeholder="CT-2026-XXXXXX"/></label><button className="primary-btn" type="submit">Track complaint</button></form>{error&&<div className="form-error">{error}</div>}{complaint&&<div className="detail-section"><h3>{complaint.title}</h3><StatusBadge status={complaint.status}/><PriorityBadge priority={complaint.priority}/><p>{complaint.category}</p><div className="timeline">{complaint.history?.slice().reverse().map((h,i)=><div className="timeline-item" key={i}><span/><div><strong>{h.newStatus}</strong><p>{h.remarks}</p><small>{new Date(h.timestamp).toLocaleString()}</small></div></div>)}</div></div>}</div></div>;
}

function ProtectedRoute({ user, children, roles }) {
  if(!user) return <Navigate to="/login" replace />;
  if(roles&&!roles.includes(user.role)) return <Navigate to="/dashboard" replace />;
  return children;
}

export default function App() {
  const [auth,setAuth]=useState(()=>{
    const u=getUser();return u?{user:u,token:localStorage.getItem('ct_token')}:null;
  });
  const onLogin=({token,user})=>{localStorage.setItem('ct_token',token);localStorage.setItem('ct_user',JSON.stringify(user));setAuth({token,user});};
  if(!auth){
    return <Routes><Route path="/login" element={<Auth mode="login" onLogin={onLogin}/>}/><Route path="/register" element={<Auth mode="register" onLogin={onLogin}/>}/><Route path="/track" element={<PublicTracking/>}/><Route path="*" element={<Navigate to="/login"/>}/></Routes>;
  }
  const user=auth.user;
  return <Layout user={user}><Routes>
    <Route path="/" element={<Navigate to="/dashboard"/>}/>
    <Route path="/dashboard" element={<Dashboard/>}/>
    <Route path="/complaints" element={<Complaints/>}/>
    <Route path="/complaints/new" element={<ProtectedRoute user={user} roles={['citizen','admin']}><ComplaintNew/></ProtectedRoute>}/>
    <Route path="/complaints/:id" element={<ComplaintDetail/>}/>
    <Route path="/map" element={<IssueMap/>}/>
    <Route path="/analytics" element={<ProtectedRoute user={user} roles={['officer','admin']}><Analytics/></ProtectedRoute>}/>
    <Route path="/users" element={<ProtectedRoute user={user} roles={['admin']}><UsersPage/></ProtectedRoute>}/>
    <Route path="/profile" element={<ProfilePage/>}/>
    <Route path="/notifications" element={<NotificationsPage/>}/>
    <Route path="/login" element={<Navigate to="/dashboard"/>}/>
    <Route path="*" element={<Navigate to="/dashboard"/>}/>
  </Routes></Layout>;
}
