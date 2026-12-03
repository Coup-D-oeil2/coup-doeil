import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createClient } from '@supabase/supabase-js';
import { Eye, MapPin, List, Plus, UserRound, LogOut, ShieldCheck, Search, KeyRound, Trash2, Pencil, AlertCircle, CheckCircle2, LoaderCircle, Map as MapIcon, Crosshair, AlertTriangle } from 'lucide-react';
import L from 'leaflet';
import { MapContainer, TileLayer, Marker, Popup, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import './style.css';

const url=import.meta.env.VITE_SUPABASE_URL, key=import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase=url&&key?createClient(url,key,{auth:{experimental:{passkey:true}}}):null;
const categories=['Sécurité','Stationnement','Dégradation','Propreté','Voirie','Nuisances sonores','Crime grave','Autre'];
const emptyForm={title:'',description:'',category:'Sécurité',area:'',is_anonymous:true,latitude:null,longitude:null};
function App(){
 const [session,setSession]=useState(null),[profile,setProfile]=useState(null),[reports,setReports]=useState([]);
 const [page,setPage]=useState('feed'),[authMode,setAuthMode]=useState('login'),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[name,setName]=useState('');
 const [form,setForm]=useState(emptyForm),[photo,setPhoto]=useState(null),[editing,setEditing]=useState(null);
 const [search,setSearch]=useState(''),[categoryFilter,setCategoryFilter]=useState('Toutes'),[busy,setBusy]=useState(false),[notice,setNotice]=useState(null),[ready,setReady]=useState(false);
 const notify=(kind,text)=>{setNotice({kind,text});window.clearTimeout(notify.timer);notify.timer=window.setTimeout(()=>setNotice(null),6000);};
 useEffect(()=>{if(!supabase){setReady(true);return;}supabase.auth.getSession().then(({data,error})=>{if(error)notify('error',error.message);setSession(data.session);setReady(true);});const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,next)=>setSession(next));return()=>subscription.unsubscribe();},[]);
 useEffect(()=>{if(!session){setProfile(null);setReports([]);return;}loadAccount();loadReports();},[session?.user?.id]);
 async function loadAccount(){const {data,error}=await supabase.from('profiles').select('*').eq('id',session.user.id).maybeSingle();if(error)notify('error',error.message);setProfile(data);}
 async function loadReports(){const {data,error}=await supabase.from('reports').select('id,title,description,category,area,is_anonymous,status,created_at,user_id,photo_path,latitude,longitude,profiles(display_name)').order('created_at',{ascending:false}).limit(200);if(error){notify('error','Chargement impossible : '+error.message);return;}setReports(data||[]);}
 async function authenticate(e){e.preventDefault();setBusy(true);try{if(authMode==='register'){const {data,error}=await supabase.auth.signUp({email,password,options:{data:{display_name:name.trim()}}});if(error)throw error;if(data.session){await supabase.from('profiles').upsert({id:data.user.id,display_name:name.trim()});notify('success','Compte créé. Bienvenue !');}else notify('success','Compte créé. Confirme ton adresse grâce au courriel reçu.');}else{const {error}=await supabase.auth.signInWithPassword({email,password});if(error)throw error;notify('success','Connexion réussie.');}}catch(e){notify('error',e.message||'Échec de connexion.');}finally{setBusy(false);}}
 async function signOut(){await supabase.auth.signOut();setPage('feed');}
 async function resetPassword(){if(!email){notify('error','Saisis ton adresse e-mail.');return;}const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin});notify(error?'error':'success',error?error.message:'Lien de réinitialisation envoyé.');}
 async function passkeyLogin(){setBusy(true);try{const {error}=await supabase.auth.signInWithPasskey();if(error)throw error;}catch(e){notify('error','Connexion par clé d’accès indisponible : '+e.message);}finally{setBusy(false);}}
 async function addPasskey(){setBusy(true);try{const {error}=await supabase.auth.registerPasskey();if(error)throw error;notify('success','Clé d’accès enregistrée.');}catch(e){notify('error','Enregistrement impossible : '+e.message);}finally{setBusy(false);}}
 async function saveProfile(e){e.preventDefault();setBusy(true);const {error}=await supabase.from('profiles').upsert({id:session.user.id,display_name:name.trim()});setBusy(false);if(error)notify('error',error.message);else{setProfile({...profile,display_name:name.trim()});notify('success','Profil mis à jour.');}}
 async function prepareBlurredPhoto(file){
  if(!file)return null;if(!file.type.startsWith('image/'))throw new Error('Choisis un fichier image.');if(file.size>8*1024*1024)throw new Error('La photo doit faire 8 Mo maximum.');
  const tf=await import('@tensorflow/tfjs-core');await import('@tensorflow/tfjs-backend-webgl');await import('@tensorflow/tfjs-converter');const fd=await import('@tensorflow-models/face-detection');await tf.setBackend('webgl');await tf.ready();
  const detector=await fd.createDetector(fd.SupportedModels.MediaPipeFaceDetector,{runtime:'tfjs',modelType:'full',maxFaces:20});const bitmap=await createImageBitmap(file);
  try{const faces=await detector.estimateFaces(bitmap,{flipHorizontal:false});const canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0);
   for(const face of faces){const b=face.box,px=b.width*.3,py=b.height*.35,x=Math.max(0,b.xMin-px),y=Math.max(0,b.yMin-py),w=Math.min(canvas.width-x,b.width+2*px),h=Math.min(canvas.height-y,b.height+2*py),small=document.createElement('canvas');small.width=Math.max(1,Math.ceil(w/14));small.height=Math.max(1,Math.ceil(h/14));small.getContext('2d').drawImage(canvas,x,y,w,h,0,0,small.width,small.height);ctx.imageSmoothingEnabled=false;ctx.drawImage(small,0,0,small.width,small.height,x,y,w,h);ctx.imageSmoothingEnabled=true;}
   const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Traitement photo impossible.')),'image/jpeg',.88));return new File([blob],'photo-floutee.jpg',{type:'image/jpeg'});
  }finally{bitmap.close();detector.dispose();}
 }
 async function publish(e){e.preventDefault();if(!form.title.trim()||!form.area.trim()){notify('error','Le titre et le lieu sont obligatoires.');return;}if(form.latitude==null||form.longitude==null){notify('error','Choisis un emplacement sur la carte pour publier le signalement.');return;}setBusy(true);let path=null;try{const safe=photo?await prepareBlurredPhoto(photo):null;if(safe){path=session.user.id+'/'+crypto.randomUUID()+'.jpg';const {error}=await supabase.storage.from('report-photos').upload(path,safe,{contentType:'image/jpeg'});if(error)throw error;}
  const payload={...form,title:form.title.trim(),description:form.description.trim(),user_id:session.user.id,photo_path:path,status:'Signalé'};
  const result=editing?await supabase.from('reports').update(payload).eq('id',editing).eq('user_id',session.user.id):await supabase.from('reports').insert(payload);if(result.error)throw result.error;
  notify('success',editing?'Signalement modifié.':'Signalement publié.');setForm(emptyForm);setPhoto(null);setEditing(null);setPage('feed');await loadReports();
 }catch(e){if(path)await supabase.storage.from('report-photos').remove([path]);notify('error','Publication annulée : '+(e.message||'Erreur de traitement.'));}finally{setBusy(false);}}
 function editReport(r){setEditing(r.id);setForm({title:r.title,description:r.description||'',category:r.category,area:r.area||'',is_anonymous:r.is_anonymous,latitude:r.latitude??null,longitude:r.longitude??null});setPhoto(null);setPage('create');}
 async function deleteReport(r){if(!window.confirm('Supprimer définitivement ce signalement ?'))return;setBusy(true);if(r.photo_path)await supabase.storage.from('report-photos').remove([r.photo_path]);const {error}=await supabase.from('reports').delete().eq('id',r.id).eq('user_id',session.user.id);setBusy(false);if(error)notify('error',error.message);else{notify('success','Signalement supprimé.');loadReports();}}
 const visible=useMemo(()=>reports.filter(r=>(r.title+' '+r.description+' '+r.area).toLowerCase().includes(search.toLowerCase())&&(categoryFilter==='Toutes'||r.category===categoryFilter)),[reports,search,categoryFilter]);
 if(!supabase)return <main className="config"><h1>Coup d’œil</h1><p>Configuration Supabase manquante. Ajoute VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY dans Vercel, puis redéploie.</p></main>;
 if(!ready)return <main className="loading"><LoaderCircle className="spin"/> Chargement sécurisé…</main>;
 if(!session)return <main className="auth-shell"><Notice notice={notice}/><div className="auth-card"><a className="brand" href="#"><span className="brand-eye"><Eye/></span><span>Coup<span className="red">d’œil</span><small>LA VIGILANCE COMMENCE JUSTE À CÔTÉ</small></span></a><p className="eyebrow">COMMUNAUTÉ LOCALE</p><h1>{authMode==='register'?'Créer ton compte':'Content de te revoir'}</h1><p className="muted">{authMode==='register'?'Inscris-toi pour consulter et partager les signalements.':'Connecte-toi pour accéder aux signalements du quartier.'}</p><form onSubmit={authenticate}>{authMode==='register'&&<label>Nom affiché<input required value={name} onChange={e=>setName(e.target.value)} autoComplete="name"/></label>}<label>Adresse e-mail<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Mot de passe<input required minLength="8" type="password" autoComplete={authMode==='register'?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="primary" disabled={busy}>{busy?'Patiente…':authMode==='register'?'Créer mon compte':'Se connecter'}</button></form><button className="secondary" disabled={busy} onClick={passkeyLogin}><KeyRound size={17}/> Se connecter avec une clé d’accès</button><button className="link" onClick={resetPassword}>Mot de passe oublié ?</button><p className="switch-auth">{authMode==='register'?'Déjà inscrit ?':'Pas encore de compte ?'} <button onClick={()=>setAuthMode(authMode==='register'?'login':'register')}>{authMode==='register'?'Se connecter':'Créer un compte'}</button></p><p className="security"><ShieldCheck size={15}/> Accès réservé aux membres connectés.</p></div></main>;
 return <main className="app"><header className="topbar"><a className="brand" href="#" onClick={()=>setPage('feed')}><span className="brand-eye"><Eye/></span><span>Coup<span className="red">d’œil</span><small>LA VIGILANCE COMMENCE JUSTE À CÔTÉ</small></span></a><nav className="desktop-nav"><button className={page==='feed'?'selected':''} onClick={()=>setPage('feed')}><List/> Signalements</button><button className={page==='map'?'selected':''} onClick={()=>setPage('map')}><MapIcon/> Carte</button><button className={page==='create'?'selected':''} onClick={()=>{setEditing(null);setForm(emptyForm);setPhoto(null);setPage('create')}}><Plus/> Signaler</button><button className={page==='profile'?'selected':''} onClick={()=>{setName(profile?.display_name||session.user.user_metadata?.display_name||'');setPage('profile')}}><UserRound/> Mon compte</button></nav><button className="logout" onClick={signOut}><LogOut/> Déconnexion</button></header>
 <section className="welcome"><div><p className="eyebrow"><ShieldCheck size={15}/> ESPACE CITOYEN</p><h1>Un œil sur le quartier.<br/><span>Un geste pour agir.</span></h1><p>Consulte les signalements partagés par la communauté et contribue à améliorer ton cadre de vie.</p></div><div className="welcome-stat"><strong>{reports.length}</strong><span>signalements publiés</span></div></section>
 {page==='feed'&&<section className="content"><div className="section-head"><div><h2>Signalements du quartier</h2><p>Les signalements publiés par les membres connectés.</p></div><button className="primary compact" onClick={()=>{setEditing(null);setForm(emptyForm);setPage('create')}}><Plus/> Nouveau signalement</button></div><div className="filters"><label className="search"><Search/><input placeholder="Rechercher un lieu ou un incident…" value={search} onChange={e=>setSearch(e.target.value)}/></label><select value={categoryFilter} onChange={e=>setCategoryFilter(e.target.value)}><option>Toutes</option>{categories.map(c=><option key={c}>{c}</option>)}</select></div><div className="feed-map-block"><div className="feed-map-heading"><strong>Les signalements sur la carte</strong><span>Retrouve les signalements publiés autour de toi.</span></div><OverviewMap reports={visible.filter(r=>r.latitude!=null&&r.longitude!=null)}/></div><div className="report-grid">{visible.map(r=><article className="report" key={r.id}><div className="report-top"><span className="tag">{r.category}</span><span className="date">{new Date(r.created_at).toLocaleDateString('fr-FR')}</span></div><h3>{r.title}</h3><p>{r.description||'Aucune description.'}</p><div className="location"><MapPin/>{r.area||'Lieu non précisé'}</div><div className="report-bottom"><span className="status">{r.status}</span><span className="author">{r.is_anonymous?'Membre anonyme':r.profiles?.display_name||'Membre'}</span></div>{r.user_id===session.user.id&&<div className="owner-actions"><button onClick={()=>editReport(r)}><Pencil/> Modifier</button><button onClick={()=>deleteReport(r)}><Trash2/> Supprimer</button></div>}</article>)}{visible.length===0&&<div className="empty-state">Aucun signalement ne correspond à ta recherche.</div>}</div></section>}
 {page==='map'&&<section className="content"><div className="section-head"><div><h2>Carte du quartier</h2><p>Recherche une adresse ou clique directement sur la carte pour signaler quelque chose.</p></div><select value={categoryFilter} onChange={e=>setCategoryFilter(e.target.value)}><option>Toutes</option>{categories.map(c=><option key={c}>{c}</option>)}</select></div><div className="map-legend"><span><i className="legend-dot normal"></i> Signalement</span><span><i className="legend-dot severe"></i> Crime grave — non vérifié</span></div><ReportMap reports={reports.filter(r=>(categoryFilter==='Toutes'||r.category===categoryFilter)&&r.latitude!=null&&r.longitude!=null)} onCreateAt={(latitude,longitude,label)=>{setEditing(null);setForm({...emptyForm,latitude,longitude,area:label||'Emplacement choisi sur la carte'});setPhoto(null);setPage('create');}}/><p className="map-note">Les positions des signalements existants sont approximatives pour protéger la vie privée. Les nouveaux signalements sont enregistrés avec le point choisi. En cas de danger immédiat, appelle le 17 ou le 112.</p></section>}
 {page==='create'&&<section className="content narrow"><button className="back" onClick={()=>setPage('feed')}>← Retour aux signalements</button><h2>{editing?'Modifier le signalement':'Signaler un incident'}</h2><p className="muted">Les champs marqués d’un astérisque sont obligatoires.</p><form className="form-card" onSubmit={publish}><label>Titre *<input required maxLength="140" value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="Ex. : éclairage public en panne"/></label><label>Catégorie<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
 {form.category==='Crime grave'&&<div className="severe-warning"><AlertTriangle/><div><strong>Signalement sensible — Crime grave</strong><p>Ne te mets pas en danger et ne confronte personne. En cas de danger immédiat, appelle la police au <a href="tel:17">17</a> ou le <a href="tel:112">112</a>. Ce formulaire ne prévient pas les secours et ne remplace pas un appel d’urgence.</p></div></div>}<div className="location-picker-label"><strong>Lieu ou adresse *</strong><small>Écris une adresse ou un lieu puis lance la recherche. Tu peux aussi déplacer le repère directement sur la carte.</small></div><LocationPicker latitude={form.latitude} longitude={form.longitude} address={form.area} onPick={(latitude,longitude,label)=>setForm(current=>({...current,latitude,longitude,area:label||current.area}))} onAddressChange={area=>setForm(current=>({...current,area}))}/>{form.latitude!=null&&<p className="picked-coordinates"><MapPin size={14}/> Emplacement sélectionné</p>}<label>Description<textarea maxLength="3000" rows="5" value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="Décris les faits de façon précise…"/></label><label className="upload">Photo facultative<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setPhoto(e.target.files?.[0]||null)}/><small>{photo?photo.name:'Photo max. 8 Mo. Les visages détectés seront floutés avant envoi.'}</small></label><label className="check"><input type="checkbox" checked={form.is_anonymous} onChange={e=>setForm({...form,is_anonymous:e.target.checked})}/> Publier anonymement</label><p className="privacy"><ShieldCheck/> Seul le fichier traité est téléversé. Si la détection ou le floutage échoue, la publication est annulée.</p><button className="primary" disabled={busy}>{busy?'Traitement et publication…':editing?'Enregistrer les modifications':'Publier le signalement'}</button></form></section>}
 {page==='profile'&&<section className="content narrow"><h2>Mon compte</h2><form className="form-card" onSubmit={saveProfile}><label>Nom affiché<input value={name} maxLength="80" onChange={e=>setName(e.target.value)}/></label><label>Adresse e-mail<input value={session.user.email||''} disabled/></label><button className="primary" disabled={busy}>Enregistrer mon profil</button></form><div className="form-card passkey"><h3>Connexion par clé d’accès</h3><p className="muted">Utilise l’empreinte digitale, la reconnaissance faciale ou le verrouillage de ton appareil compatible.</p><button className="secondary" onClick={addPasskey} disabled={busy}><KeyRound/> Ajouter une clé d’accès</button></div><div className="form-card"><h3>Sécurité du compte</h3><p className="muted">Compte : {session.user.email}</p><button className="secondary" onClick={resetPassword}>Réinitialiser mon mot de passe</button></div></section>}
 <footer className="app-footer">© 2026 Coup d’œil · Communauté · Vigilance · Prévention</footer><nav className="mobile-nav"><button onClick={()=>setPage('feed')}><List/>Signalements</button><button onClick={()=>setPage('map')}><MapIcon/>Carte</button><button onClick={()=>{setEditing(null);setForm(emptyForm);setPhoto(null);setPage('create')}}><Plus/>Signaler</button><button onClick={()=>setPage('profile')}><UserRound/>Compte</button></nav><Notice notice={notice}/></main>;
}

async function searchRealAddresses(query) {
  const endpoint='https://photon.komoot.io/api/?q='+encodeURIComponent(query.trim())+'&limit=8&lang=fr';
  const response=await fetch(endpoint,{headers:{'Accept':'application/json'}});
  if(!response.ok)throw new Error('Le service de recherche est momentanément indisponible.');
  const data=await response.json();
  const features=(data.features||[]).filter(feature=>{
    const coordinates=feature.geometry?.coordinates;
    const country=feature.properties?.country;
    return Array.isArray(coordinates)&&coordinates.length>=2&&Number.isFinite(Number(coordinates[0]))&&Number.isFinite(Number(coordinates[1]))&&(!country||/france/i.test(country));
  });
  return features.map(feature=>{
    const p=feature.properties||{};
    const street=[p.housenumber,p.street||p.name].filter(Boolean).join(' ');
    const city=p.city||p.town||p.village||p.municipality||p.county;
    const label=[street,p.postcode,city,p.state].filter((value,index,array)=>value&&array.indexOf(value)===index).join(', ');
    return {...feature,label:label||p.name||'Adresse trouvée'};
  });
}
function MapClickHandler({onPick}) {
  useMapEvents({ click(event) { onPick(event.latlng.lat, event.latlng.lng); } });
  return null;
}
function roundedPosition(latitude, longitude) {
  return [Number(Number(latitude).toFixed(3)), Number(Number(longitude).toFixed(3))];
}
function markerIcon(severe) {
  return L.divIcon({className: severe ? 'report-marker severe-marker' : 'report-marker',html: '<span></span>',iconSize: [26, 26],iconAnchor: [13, 13]});
}
function LocationPicker({latitude, longitude, address, onPick, onAddressChange}) {
  const hasPoint = latitude != null && longitude != null;
  const [query,setQuery]=useState(address||'');
  const [searching,setSearching]=useState(false);
  const [error,setError]=useState('');
  const [results,setResults]=useState([]);
  useEffect(()=>setQuery(address||''),[address]);
  const [mapCenter,setMapCenter]=useState(hasPoint?[latitude,longitude]:[48.8566,2.3522]);
  useEffect(()=>{if(hasPoint)setMapCenter([latitude,longitude]);},[latitude,longitude,hasPoint]);
  async function findAddress(e){
    e?.preventDefault();
    if(!query.trim()){setError('Saisis une adresse, une rue ou un nom de lieu.');return;}
    setSearching(true);setError('');setResults([]);
    try{
      const matches=await searchRealAddresses(query);
      if(!matches.length)throw new Error('Aucune adresse trouvée en France. Essaie avec le numéro, la rue et la ville.');
      setResults(matches);
    }catch(err){setError(err.message||'Impossible de trouver cette adresse.');}
    finally{setSearching(false);}
  }
  function chooseAddress(result){
    const [lng,lat]=result.geometry.coordinates;
    onAddressChange(result.label);onPick(Number(lat),Number(lng),result.label);
    setMapCenter([Number(lat),Number(lng)]);setQuery(result.label);setResults([]);setError('');
  }
  return <div className="location-picker">
    <div className="location-search">
      <MapPin/><input aria-label="Adresse du signalement" value={query} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();findAddress();}}} onChange={e=>{setQuery(e.target.value);onAddressChange(e.target.value);setResults([]);}} placeholder="Ex. : 12 rue de la Paix, Paris"/>
      <button className="primary compact" type="button" onClick={()=>findAddress()} disabled={searching}>{searching?'Recherche…':'Trouver le lieu'}</button>
    </div>
    {error&&<p className="map-search-error">{error}</p>}
    {results.length>0&&<div className="address-results" role="listbox" aria-label="Adresses trouvées">{results.map((result,index)=><button type="button" role="option" aria-selected="false" className="address-result" key={result.properties?.osm_id||index} onClick={()=>chooseAddress(result)}><MapPin size={16}/><span><strong>{result.label}</strong><small>{result.properties?.country||'France'}{result.properties?.type?' · '+result.properties.type:''}</small></span></button>)}</div>}
    <MapContainer className="location-picker-map" center={mapCenter} zoom={hasPoint?16:12} scrollWheelZoom>
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>
      <RecenterMap position={mapCenter} zoom={hasPoint?16:12}/>
      <MapClickHandler onPick={(lat,lng)=>{onAddressChange('Emplacement choisi sur la carte');onPick(lat,lng,'Emplacement choisi sur la carte');setResults([]);}}/>
      {hasPoint&&<Marker position={[latitude,longitude]} icon={markerIcon(false)}><Popup>Emplacement exact sélectionné</Popup></Marker>}
    </MapContainer>
    {hasPoint&&<p className="picked-coordinates"><MapPin size={14}/> Point sélectionné sur la carte</p>}
  </div>;
}
function OverviewMap({reports}) {
  const [center,setCenter]=useState([48.8566,2.3522]);
  useEffect(()=>{if(reports.length)setCenter(roundedPosition(reports[0].latitude,reports[0].longitude));},[reports]);
  return <MapContainer className="feed-overview-map" center={center} zoom={reports.length?12:11} scrollWheelZoom>
    <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>
    <RecenterMap position={center} zoom={reports.length?12:11}/>
    {reports.map(r=><Marker key={r.id} position={roundedPosition(r.latitude,r.longitude)} icon={markerIcon(r.category==='Crime grave')}><Popup><div className="map-popup"><strong>{r.title}</strong><span>{r.category}</span><p>{r.area||'Lieu non précisé'}</p><small>Position approximative</small></div></Popup></Marker>)}
  </MapContainer>;
}
function RecenterMap({position, zoom=16}) {
  const map = useMapEvents({});
  useEffect(() => { if(position) map.setView(position, zoom, {animate:true}); }, [position?.[0], position?.[1], zoom, map]);
  return null;
}
function ReportMap({reports,onCreateAt}) {
  const points = reports.map(r=>roundedPosition(r.latitude,r.longitude));
  const [query,setQuery]=useState('');
  const [selected,setSelected]=useState(null);
  const [searching,setSearching]=useState(false);
  const [error,setError]=useState('');
  const [results,setResults]=useState([]);
  const [mapCenter,setMapCenter]=useState(points.length?points[0]:[48.8566,2.3522]);
  const handlePick=(latitude,longitude)=>{setSelected({latitude,longitude,label:''});setResults([]);};
  async function findPlace(e){
    e.preventDefault();if(!query.trim()){setError('Saisis une adresse ou un nom de lieu.');return;}
    setSearching(true);setError('');setResults([]);
    try{
      const matches=await searchRealAddresses(query);
      if(!matches.length)throw new Error('Aucune adresse trouvée en France. Essaie avec une adresse plus précise.');
      setResults(matches);
    }catch(err){setError(err.message||'Impossible de trouver cette adresse.');}
    finally{setSearching(false);}
  }
  function choosePlace(result){
    const [lng,lat]=result.geometry.coordinates,latitude=Number(lat),longitude=Number(lng);
    setMapCenter([latitude,longitude]);setSelected({latitude,longitude,label:result.label});setQuery(result.label);setResults([]);setError('');
  }
  return <div className="map-workspace">
    <form className="map-search" onSubmit={findPlace}><MapPin/><input aria-label="Rechercher une adresse" value={query} onChange={e=>{setQuery(e.target.value);setResults([]);}} placeholder="Ex. : 12 rue de la Paix, Paris"/><button className="primary compact" disabled={searching}>{searching?'Recherche…':'Rechercher'}</button></form>
    {error&&<p className="map-search-error">{error}</p>}
    {results.length>0&&<div className="address-results" role="listbox" aria-label="Adresses trouvées">{results.map((result,index)=><button type="button" role="option" aria-selected="false" className="address-result" key={result.properties?.osm_id||index} onClick={()=>choosePlace(result)}><MapPin size={16}/><span><strong>{result.label}</strong><small>{result.properties?.country||'France'}{result.properties?.type?' · '+result.properties.type:''}</small></span></button>)}</div>}
    <MapContainer className="reports-map" center={mapCenter} zoom={points.length?14:12} scrollWheelZoom>
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>
      <RecenterMap position={mapCenter}/>
      <MapClickHandler onPick={handlePick}/>
      {reports.map(r=>{const severe=r.category==='Crime grave';return <Marker key={r.id} position={roundedPosition(r.latitude,r.longitude)} icon={markerIcon(severe)}><Popup><div className="map-popup"><strong>{r.title}</strong><span className={severe?'popup-severe':''}>{r.category}{severe?' · non vérifié':''}</span><p>{r.area||'Lieu non précisé'}</p><small>{new Date(r.created_at).toLocaleDateString('fr-FR')}</small><p>{r.description||'Aucune description.'}</p><small>Position approximative</small></div></Popup></Marker>;})}
      {selected&&<Marker position={[selected.latitude,selected.longitude]} icon={markerIcon(false)}><Popup><div className="map-popup"><strong>Faire un signalement ici</strong><p>{selected.label||'Emplacement choisi sur la carte'}</p><button className="primary compact" onClick={()=>onCreateAt(selected.latitude,selected.longitude,selected.label)}>Signaler à cet endroit</button></div></Popup></Marker>}
    </MapContainer>
    <p className="map-hint">Choisis une adresse dans les résultats, puis clique sur « Signaler à cet endroit ». Tu peux aussi cliquer directement sur la carte.</p>
  </div>;
}

function Notice({notice}){return notice?<div className={'notice '+notice.kind}>{notice.kind==='error'?<AlertCircle/>:<CheckCircle2/>}{notice.text}</div>:null;}
createRoot(document.getElementById('root')).render(<App/>);