import React, { useEffect, useMemo, useState } from 'react';
import { supabase, supabaseConfigured } from './supabaseClient.js';
import {
  Flame, Bell, CalendarDays, ArrowLeftRight, Users, ChartNoAxesColumn,
  Home, UserRound, ChevronRight, ChevronLeft, Search, CheckCircle2,
  Clock3, Menu, X, ShieldCheck, Plus, Download, LogOut, Eye, EyeOff,
  ClipboardList, UserCheck, UserX, UserMinus, RefreshCw, FileSpreadsheet, FileText
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

const initials = n => (n || '?').split(' ').filter(Boolean).map(x => x[0]).slice(0, 2).join('').toUpperCase();
const getCurrentMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`; };
const dateLabel = d => d ? new Date(`${d}T12:00:00`).toLocaleDateString('pt-BR',{day:'2-digit',month:'short',year:'numeric'}) : '—';
const monthLabel = value => { if (!value) return ''; const [y,m]=value.split('-').map(Number); return new Date(y,m-1,1).toLocaleDateString('pt-BR',{month:'long',year:'numeric'}); };
const moneyTime = value => value?.slice(0,5) || '—';

function Brand(){ return <div className="brand"><span className="brand-mark"><Flame size={25}/></span><span>MÍDIA <b>UMADCEL</b></span></div>; }
function Avatar({name,size='md'}){ return <div className={`avatar ${size}`}>{initials(name)}</div>; }

function ReaderPermissions({member,loadMemberPermissions,toggleReaderPermission,permissionBusy}){
  const [permissions,setPermissions]=useState([]);
  useEffect(()=>{let active=true;loadMemberPermissions(member.id).then(v=>{if(active)setPermissions(v);});return()=>{active=false;};},[member.id]);
  const items=[['manage_members','Gerenciar membros'],['manage_schedules','Editar escalas'],['manage_attendance','Registrar presenças'],['manage_availability','Gerenciar indisponibilidades']];
  return <div className="reader-permissions" style={{width:'100%',padding:'12px 0 4px 52px'}}><b>Permissões especiais do Leitor</b><div style={{display:'flex',gap:12,flexWrap:'wrap',marginTop:8}}>{items.map(([key,label])=><label key={key} style={{display:'flex',gap:6,alignItems:'center',fontSize:13}}><input type="checkbox" checked={permissions.includes(key)} disabled={permissionBusy===`${member.id}:${key}`} onChange={async e=>{const enabled=e.target.checked;await toggleReaderPermission(member,key,enabled);setPermissions(v=>enabled?[...v,key]:v.filter(x=>x!==key));}}/>{label}</label>)}</div></div>;
}

export default function App(){
  const [page,setPage]=useState('Início'), [month,setMonth]=useState(getCurrentMonth()), [mode,setMode]=useState('Lista');
  const [logged,setLogged]=useState(false), [showSignup,setShowSignup]=useState(false), [pendingApproval,setPendingApproval]=useState(false);
  const [email,setEmail]=useState(''), [password,setPassword]=useState(''), [fullName,setFullName]=useState(''), [phone,setPhone]=useState('');
  const [showPassword,setShowPassword]=useState(false), [authError,setAuthError]=useState(''), [authMessage,setAuthMessage]=useState(''), [authLoading,setAuthLoading]=useState(false);
  const [activeName,setActiveName]=useState('Membro'), [systemRole,setSystemRole]=useState('member'), [currentUserId,setCurrentUserId]=useState('');
  const [members,setMembers]=useState([]), [search,setSearch]=useState(''), [membersLoading,setMembersLoading]=useState(false), [membersError,setMembersError]=useState('');
  const [pendingRegistrations,setPendingRegistrations]=useState([]), [pendingError,setPendingError]=useState(''), [approvalBusy,setApprovalBusy]=useState('');
  const [removalBusy,setRemovalBusy]=useState('');
  const [departmentRole,setDepartmentRole]=useState('member'), [departmentPermissions,setDepartmentPermissions]=useState([]);
  const [roleDrafts,setRoleDrafts]=useState({}), [roleBusy,setRoleBusy]=useState(''), [permissionBusy,setPermissionBusy]=useState('');
  const [savedSchedules,setSavedSchedules]=useState([]), [scheduleLoading,setScheduleLoading]=useState(false), [scheduleError,setScheduleError]=useState('');
  const [showScheduleModal,setShowScheduleModal]=useState(false), [scheduleMonth,setScheduleMonth]=useState(getCurrentMonth()), [scheduleDays,setScheduleDays]=useState([4,6,0]);
const [selectedScheduleMemberIds,setSelectedScheduleMemberIds]=useState([]);
  const [availabilityRows,setAvailabilityRows]=useState([]), [availabilityError,setAvailabilityError]=useState(''), [generatedSchedule,setGeneratedSchedule]=useState([]), [savingSchedule,setSavingSchedule]=useState(false);
  const [editingId,setEditingId]=useState(''), [editingAssignee,setEditingAssignee]=useState('');
  const [availabilityDate,setAvailabilityDate]=useState(''), [availabilityReason,setAvailabilityReason]=useState(''), [myAvailability,setMyAvailability]=useState([]);
  const [swapSchedules,setSwapSchedules]=useState([]), [swapRequests,setSwapRequests]=useState([]), [selectedScheduleId,setSelectedScheduleId]=useState(''), [selectedMember,setSelectedMember]=useState('');
  const [swapError,setSwapError]=useState(''), [swapBusy,setSwapBusy]=useState(''), [swapLoading,setSwapLoading]=useState(false);
  const [historyRows,setHistoryRows]=useState([]), [historyError,setHistoryError]=useState(''), [historyLoading,setHistoryLoading]=useState(false);
  const [attendance,setAttendance]=useState({}), [attendanceBusy,setAttendanceBusy]=useState(''), [attendanceNotes,setAttendanceNotes]=useState({});
  const [reportMode,setReportMode]=useState('month'), [reportMonth,setReportMonth]=useState(getCurrentMonth()), [reportYear,setReportYear]=useState(String(new Date().getFullYear()));
  const [reportMember,setReportMember]=useState('all'), [reportSchedules,setReportSchedules]=useState([]), [reportAttendance,setReportAttendance]=useState([]), [reportSwaps,setReportSwaps]=useState([]);
  const [reportLoading,setReportLoading]=useState(false), [reportError,setReportError]=useState('');
  const [mobileMenu,setMobileMenu]=useState(false), [notice,setNotice]=useState('');

  const isGlobalAdmin = systemRole==='super_admin' || systemRole==='admin';
  const isDepartmentAdmin = departmentRole==='department_admin';
  const canManageMembers = isGlobalAdmin || isDepartmentAdmin || departmentPermissions.includes('manage_members');
  const canManageSchedules = isGlobalAdmin || isDepartmentAdmin || departmentPermissions.includes('manage_schedules');
  const canManageAttendance = isGlobalAdmin || isDepartmentAdmin || departmentPermissions.includes('manage_attendance');
  const canManageAvailability = isGlobalAdmin || isDepartmentAdmin || departmentPermissions.includes('manage_availability');
  const role = systemRole==='super_admin'?'Administrador principal':systemRole==='admin'?'Administrador global':departmentRole==='department_admin'?'Administrador da Projeção':departmentRole==='reader'?'Leitor':'Membro';
  const nav=[['Início',Home],['Escala',CalendarDays],['Equipe',Users],['Trocas',ArrowLeftRight],['Histórico',ClipboardList],['Relatórios',ChartNoAxesColumn],['Perfil',UserRound]];
  const flash = msg => { setNotice(msg); window.setTimeout(()=>setNotice(''),3500); };
  const getDepartment = async () => {
    const {data,error}=await supabase.from('departments').select('id').eq('name','Projeção').single();
    if(error) throw error; return data.id;
  };
  const finishLogin = async user => {
    const {data,error}=await supabase.from('profiles').select('full_name,system_role,approval_status').eq('id',user.id).single();
    if(error) throw error;
    if(data.approval_status!=='approved'){ setPendingApproval(true); await supabase.auth.signOut(); return; }
    setCurrentUserId(user.id); setActiveName(data.full_name||user.email||'Membro'); setSystemRole(data.system_role||'member'); setPendingApproval(false); setLogged(true);
  };
  useEffect(()=>{
    let alive=true;
    supabase.auth.getSession().then(async ({data})=>{ if(alive&&data.session&&supabaseConfigured){ try{await finishLogin(data.session.user);}catch(e){setAuthError(e.message);} }});
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{if(!session&&alive){setLogged(false);setCurrentUserId('');}});
    return ()=>{alive=false;subscription.unsubscribe();};
  },[]);
  const login=async e=>{e.preventDefault();setAuthError('');setAuthMessage('');setAuthLoading(true);try{if(!supabaseConfigured)throw new Error('Configure a conexão do Supabase no arquivo .env.local.');const {data,error}=await supabase.auth.signInWithPassword({email,password});if(error)throw error;await finishLogin(data.user);}catch(e){setAuthError(e.message||'Falha ao entrar.');}finally{setAuthLoading(false);}};
  const signup=async e=>{e.preventDefault();setAuthError('');setAuthMessage('');setAuthLoading(true);try{if(!supabaseConfigured)throw new Error('Configure o Supabase primeiro.');const {data,error}=await supabase.auth.signUp({email,password,options:{data:{full_name:fullName,phone}}});if(error)throw error;setShowSignup(false);setAuthMessage(data.session?'Cadastro recebido. Aguarde a aprovação do administrador.':'Confira seu e-mail e depois aguarde a aprovação do administrador.');setPassword('');}catch(e){setAuthError(e.message||'Falha no cadastro.');}finally{setAuthLoading(false);}};
  const loadAccess=async()=>{
    if(!currentUserId)return;
    try{const dept=await getDepartment();const [{data:membership,error:me},{data:perms,error:pe}]=await Promise.all([supabase.from('department_members').select('member_role').eq('department_id',dept).eq('user_id',currentUserId).maybeSingle(),supabase.from('department_permissions').select('permission_key').eq('department_id',dept).eq('user_id',currentUserId)]);if(me)throw me;if(pe)throw pe;setDepartmentRole(membership?.member_role||'member');setDepartmentPermissions((perms||[]).map(x=>x.permission_key));}catch(e){console.error('Falha ao carregar permissões:',e.message);}};
  const saveMemberRole=async member=>{const newRole=roleDrafts[member.id]||member.role;if(!['member','coordinator','department_admin','reader'].includes(newRole))return;setRoleBusy(member.id);try{const dept=await getDepartment();const {error}=await supabase.rpc('set_department_member_role',{target_department_id:dept,target_user_id:member.id,new_role:newRole});if(error)throw error;flash('Cargo atualizado com sucesso.');await loadMembers();}catch(e){flash(`Não foi possível alterar o cargo: ${e.message}`);}finally{setRoleBusy('');}};
  const toggleReaderPermission=async(member,permission,enabled)=>{setPermissionBusy(`${member.id}:${permission}`);try{const dept=await getDepartment();const {error}=await supabase.rpc('set_department_permission',{target_department_id:dept,target_user_id:member.id,requested_permission:permission,enabled});if(error)throw error;flash(enabled?'Permissão concedida.':'Permissão retirada.');}catch(e){flash(`Não foi possível alterar a permissão: ${e.message}`);await loadMembers();}finally{setPermissionBusy('');}};
  const loadMemberPermissions=async userId=>{try{const dept=await getDepartment();const {data,error}=await supabase.from('department_permissions').select('permission_key').eq('department_id',dept).eq('user_id',userId);if(error)throw error;return (data||[]).map(x=>x.permission_key);}catch(e){flash(e.message);return [];}};
  const loadMembers=async()=>{
    if(!supabaseConfigured)return;setMembersLoading(true);setMembersError('');
    try{const dept=await getDepartment();const {data,error}=await supabase.rpc('get_department_members',{dept_id:dept});if(error)throw error;setMembers((data||[]).map(m=>({id:m.id,name:m.full_name||'Nome não informado',role:m.member_role||'Membro',status:m.approval_status==='approved'?'Ativo':'Pendente',systemRole:m.system_role})));}catch(e){setMembersError(e.message);}finally{setMembersLoading(false);}
  };
  const loadPending=async()=>{if(!isGlobalAdmin)return;try{const {data,error}=await supabase.rpc('get_pending_registrations');if(error)throw error;setPendingRegistrations(data||[]);setPendingError('');}catch(e){setPendingError(e.message);}};
  const removeMember=async member=>{
    if(!canManageMembers)return;
    if(member.id===currentUserId){flash('Você não pode remover sua própria conta da equipe.');return;}
    if(member.systemRole==='admin'||member.systemRole==='super_admin'){flash('Administradores globais não podem ser removidos por esta opção.');return;}
    const confirmed=window.confirm(`Remover ${member.name} da equipe Projeção? A conta e os registros antigos serão preservados.`);
    if(!confirmed)return;
    setRemovalBusy(member.id);
    try{
      const dept=await getDepartment();
      const {error}=await supabase.from('department_members').delete().eq('department_id',dept).eq('user_id',member.id);
      if(error)throw error;
      flash(`${member.name} foi removido da equipe.`);
      await loadMembers();
    }catch(e){flash(`Não foi possível remover o membro: ${e.message}`);}
    finally{setRemovalBusy('');}
  };
  const decideRegistration=async(id,decision)=>{setApprovalBusy(id);try{const dept=await getDepartment();const {error}=await supabase.rpc(decision==='approve'?'approve_department_registration':'reject_registration',decision==='approve'?{target_user_id:id,dept_id:dept,dept_member_role:'member'}:{target_user_id:id});if(error)throw error;flash(decision==='approve'?'Cadastro aprovado.':'Cadastro rejeitado.');await Promise.all([loadPending(),loadMembers()]);}catch(e){setPendingError(e.message);}finally{setApprovalBusy('');}};
  const loadSchedules=async(target=month)=>{
    if(!supabaseConfigured)return;setScheduleLoading(true);setScheduleError('');
    try{const dept=await getDepartment();const [y,m]=target.split('-').map(Number);const start=`${y}-${String(m).padStart(2,'0')}-01`;const end=`${y}-${String(m).padStart(2,'0')}-${String(new Date(y,m,0).getDate()).padStart(2,'0')}`;
      const {data,error}=await supabase.from('schedules').select('id,assigned_user_id,service_date,service_time,notes,profiles!schedules_assigned_user_id_fkey(full_name)').eq('department_id',dept).gte('service_date',start).lte('service_date',end).order('service_date');if(error)throw error;setSavedSchedules(data||[]);
      const ids=(data||[]).map(x=>x.id);if(ids.length){const {data:a,error:ae}=await supabase.from('attendance_records').select('*').in('schedule_id',ids);if(ae)throw ae;setAttendance(Object.fromEntries((a||[]).map(x=>[x.schedule_id,x])));}else setAttendance({});
    }catch(e){setScheduleError(e.message);}finally{setScheduleLoading(false);}
  };
  const loadAvailability=async()=>{
    try{const dept=await getDepartment();const [y,m]=scheduleMonth.split('-').map(Number);const start=`${y}-${String(m).padStart(2,'0')}-01`;const end=`${y}-${String(m).padStart(2,'0')}-${String(new Date(y,m,0).getDate()).padStart(2,'0')}`;const {data,error}=await supabase.from('availability').select('user_id,unavailable_date,reason').eq('department_id',dept).gte('unavailable_date',start).lte('unavailable_date',end);if(error)throw error;setAvailabilityRows(data||[]);setAvailabilityError('');}catch(e){setAvailabilityError(e.message);setAvailabilityRows([]);}
  };
  const loadMyAvailability=async()=>{try{const {data,error}=await supabase.from('availability').select('id,unavailable_date,reason').eq('user_id',currentUserId).order('unavailable_date');if(error)throw error;setMyAvailability(data||[]);}catch(e){flash(e.message);}};
  const saveAvailability=async()=>{if(!availabilityDate){flash('Escolha uma data.');return;}try{const dept=await getDepartment();const {error}=await supabase.from('availability').upsert({user_id:currentUserId,department_id:dept,unavailable_date:availabilityDate,reason:availabilityReason||null},{onConflict:'user_id,department_id,unavailable_date'});if(error)throw error;setAvailabilityDate('');setAvailabilityReason('');await loadMyAvailability();flash('Indisponibilidade salva.');}catch(e){flash(e.message);}};
  const removeAvailability=async id=>{try{const {error}=await supabase.from('availability').delete().eq('id',id);if(error)throw error;await loadMyAvailability();flash('Indisponibilidade removida.');}catch(e){flash(e.message);}};
  const loadSwaps=async()=>{
    setSwapLoading(true);setSwapError('');
    try{const dept=await getDepartment();const {data:s,error:se}=await supabase.from('schedules').select('id,assigned_user_id,service_date,service_time').eq('department_id',dept).eq('assigned_user_id',currentUserId).gte('service_date',new Date().toISOString().slice(0,10)).order('service_date');if(se)throw se;
      const {data:r,error:re}=await supabase.from('swap_requests').select('*').or(`requester_id.eq.${currentUserId},recipient_id.eq.${currentUserId}`).order('requested_at',{ascending:false}).limit(100);if(re)throw re;
      const ids=[...new Set([...(s||[]).map(x=>x.id),...(r||[]).map(x=>x.schedule_id)])];const uids=[...new Set((r||[]).flatMap(x=>[x.requester_id,x.recipient_id]))];
      const [{data:allS,error:asE},{data:profiles,error:pE}]=await Promise.all([ids.length?supabase.from('schedules').select('id,assigned_user_id,service_date,service_time').in('id',ids):Promise.resolve({data:[],error:null}),uids.length?supabase.from('profiles').select('id,full_name').in('id',uids):Promise.resolve({data:[],error:null})]);if(asE)throw asE;if(pE)throw pE;
      const names=new Map((profiles||[]).map(x=>[x.id,x.full_name]));const schedules=new Map((allS||[]).map(x=>[x.id,x]));setSwapSchedules(s||[]);setSwapRequests((r||[]).map(x=>({...x,requesterName:names.get(x.requester_id)||'Membro',recipientName:names.get(x.recipient_id)||'Membro',schedule:schedules.get(x.schedule_id)})));
      if(!selectedScheduleId&&s?.[0])setSelectedScheduleId(s[0].id);
    }catch(e){setSwapError(e.message);}finally{setSwapLoading(false);}
  };
  const sendSwap=async()=>{setSwapBusy('send');try{const {error}=await supabase.rpc('create_swap_request',{target_schedule_id:selectedScheduleId,target_recipient_id:selectedMember});if(error)throw error;flash('Solicitação enviada. Aguarde o aceite.');await loadSwaps();}catch(e){setSwapError(e.message);}finally{setSwapBusy('');}};
  const respondSwap=async(id,accept)=>{setSwapBusy(id);try{const {error}=await supabase.rpc('respond_to_swap_request',{target_request_id:id,accept_request:accept});if(error)throw error;flash(accept?'Troca aceita e escala atualizada.':'Solicitação recusada.');await Promise.all([loadSwaps(),loadSchedules()]);}catch(e){setSwapError(e.message);}finally{setSwapBusy('');}};
  const cancelSwap=async id=>{setSwapBusy(id);try{const {error}=await supabase.rpc('cancel_swap_request',{target_request_id:id});if(error)throw error;flash('Solicitação cancelada.');await loadSwaps();}catch(e){setSwapError(e.message);}finally{setSwapBusy('');}};
  const loadHistory=async()=>{setHistoryLoading(true);setHistoryError('');try{const dept=await getDepartment();const {data:h,error}=await supabase.from('schedule_history').select('id,schedule_id,previous_user_id,new_user_id,changed_by,change_type,changed_at').order('changed_at',{ascending:false}).limit(300);if(error)throw error;const ids=[...new Set((h||[]).map(x=>x.schedule_id).filter(Boolean))];const uids=[...new Set((h||[]).flatMap(x=>[x.previous_user_id,x.new_user_id,x.changed_by]).filter(Boolean))];const [{data:s,error:se},{data:p,error:pe}]=await Promise.all([ids.length?supabase.from('schedules').select('id,department_id,service_date,service_time').in('id',ids):Promise.resolve({data:[],error:null}),uids.length?supabase.from('profiles').select('id,full_name').in('id',uids):Promise.resolve({data:[],error:null})]);if(se)throw se;if(pe)throw pe;const sm=new Map((s||[]).filter(x=>x.department_id===dept).map(x=>[x.id,x]));const pm=new Map((p||[]).map(x=>[x.id,x.full_name||'Membro']));setHistoryRows((h||[]).filter(x=>sm.has(x.schedule_id)).map(x=>({...x,schedule:sm.get(x.schedule_id),previousName:pm.get(x.previous_user_id)||'—',newName:pm.get(x.new_user_id)||'Não atribuído',changedByName:pm.get(x.changed_by)||'Sistema'})));}catch(e){setHistoryError(e.message);}finally{setHistoryLoading(false);}};
  const saveAttendance=async row=>{
    const form=attendance[row.id]||{};const status=form.status||'present';const actual=status==='substituted'?form.actual_user_id:status==='absent'?null:row.assigned_user_id;
    if(status==='substituted'&&!actual){flash('Escolha quem realizou a substituição.');return;}
    setAttendanceBusy(row.id);try{const {error}=await supabase.from('attendance_records').upsert({schedule_id:row.id,status,actual_user_id:actual,notes:attendanceNotes[row.id]||null},{onConflict:'schedule_id'});if(error)throw error;flash('Presença registrada.');await loadSchedules();}catch(e){flash(e.message);}finally{setAttendanceBusy('');}
  };
  const changeAssignment=async row=>{try{const {error}=await supabase.from('schedules').update({assigned_user_id:editingAssignee}).eq('id',row.id);if(error)throw error;setEditingId('');flash('Responsável alterado.');await loadSchedules();}catch(e){flash(e.message);}};
const generatePreview=async()=>{
  setGeneratedSchedule([]);
  const activeMembers=members.filter(x=>x.status==='Ativo');
  const approved=activeMembers.filter(x=>selectedScheduleMemberIds.includes(x.id));
  if(!approved.length){flash('Selecione pelo menos um membro para participar da escala.');return;}
  if(availabilityError){flash('Não foi possível validar as indisponibilidades.');return;}
  try{
    const [y,m]=scheduleMonth.split('-').map(Number);
    const total=new Date(y,m,0).getDate();
    const dates=Array.from({length:total},(_,i)=>new Date(y,m-1,i+1)).filter(d=>scheduleDays.includes(d.getDay()));
    const dept=await getDepartment();
    const start=`${y}-${String(m).padStart(2,'0')}-01`;
    const {data:old,error}=await supabase.from('schedules').select('assigned_user_id,service_date').eq('department_id',dept).lt('service_date',start);
    if(error)throw error;
    const end=`${y}-${String(m).padStart(2,'0')}-${String(total).padStart(2,'0')}`;
    const {data:exists,error:ee}=await supabase.from('schedules').select('service_date').eq('department_id',dept).gte('service_date',start).lte('service_date',end);
    if(ee)throw ee;
    if(exists?.length)throw new Error('Já existem plantões cadastrados nesse mês.');
    const counts=new Map(approved.map(x=>[x.id,(old||[]).filter(o=>o.assigned_user_id===x.id).length]));
    const unavailable=new Set(availabilityRows.map(x=>`${x.user_id}|${x.unavailable_date}`));
    const monthCounts=new Map(approved.map(x=>[x.id,0]));
    const result=[];
    for(const d of dates){
      const ds=`${y}-${String(m).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
      const candidates=approved.filter(x=>!unavailable.has(`${x.id}|${ds}`)).sort((a,b)=>(counts.get(a.id)+monthCounts.get(a.id))-(counts.get(b.id)+monthCounts.get(b.id)));
      if(!candidates.length)throw new Error(`Todos indisponíveis em ${dateLabel(ds)}.`);
      const member=candidates[0];
      monthCounts.set(member.id,monthCounts.get(member.id)+1);
      result.push({date:ds,member,time:d.getDay()===0?'19:00':'19:30'});
    }
    setGeneratedSchedule(result);
  }catch(e){flash(e.message);}
};
  const saveGenerated=async()=>{setSavingSchedule(true);try{const dept=await getDepartment();const rows=generatedSchedule.map(x=>({department_id:dept,assigned_user_id:x.member.id,service_date:x.date,service_time:x.time,created_by:currentUserId}));const {error}=await supabase.from('schedules').insert(rows);if(error)throw error;flash(`${rows.length} plantões salvos.`);setShowScheduleModal(false);setMonth(scheduleMonth);await loadSchedules(scheduleMonth);}catch(e){flash(e.message);}finally{setSavingSchedule(false);}};
const deleteMonthlySchedule = async () => {
  const target = month;
  const [year, monthNumber] = target.split('-').map(Number);
  const start = `${target}-01`;
  const end = `${year}-${String(monthNumber).padStart(2, '0')}-${String(new Date(year, monthNumber, 0).getDate()).padStart(2, '0')}`;

  if (!window.confirm(`ATENÇÃO!\n\nDeseja excluir DEFINITIVAMENTE todos os plantões de ${monthLabel(target)}?\n\nTambém serão apagados os registros de presença, solicitações de troca e histórico de alterações.\n\nEssa ação não poderá ser desfeita.`)) return;

  try {
    const dept = await getDepartment();

    const { data, error } = await supabase
      .from('schedules')
      .select('id')
      .eq('department_id', dept)
      .gte('service_date', start)
      .lte('service_date', end);

    if (error) throw error;

    const ids = (data || []).map(item => item.id);

    if (!ids.length) {
      flash('Não existem plantões neste mês.');
      return;
    }

    const { error: swapError } = await supabase
      .from('swap_requests')
      .delete()
      .in('schedule_id', ids);

    if (swapError) throw swapError;

    const { error: historyError } = await supabase
      .from('schedule_history')
      .delete()
      .in('schedule_id', ids);

    if (historyError) throw historyError;

    const { error: scheduleError } = await supabase
      .from('schedules')
      .delete()
      .in('id', ids);

    if (scheduleError) throw scheduleError;

    flash(`${ids.length} plantões excluídos definitivamente.`);
    await loadSchedules(target);
  } catch (e) {
    flash(`Erro ao excluir escala: ${e.message}`);
  }
};
  const reportRange=useMemo(()=>{if(reportMode==='year')return [`${reportYear}-01-01`,`${reportYear}-12-31`];const [y,m]=reportMonth.split('-').map(Number);return [`${y}-${String(m).padStart(2,'0')}-01`,`${y}-${String(m).padStart(2,'0')}-${String(new Date(y,m,0).getDate()).padStart(2,'0')}`];},[reportMode,reportMonth,reportYear]);
  const loadReports=async()=>{
    setReportLoading(true);setReportError('');
    try{const dept=await getDepartment();const {data:s,error:se}=await supabase.from('schedules').select('id,assigned_user_id,service_date,service_time,profiles!schedules_assigned_user_id_fkey(full_name)').eq('department_id',dept).gte('service_date',reportRange[0]).lte('service_date',reportRange[1]).order('service_date');if(se)throw se;const ids=(s||[]).map(x=>x.id);let a=[],sw=[];if(ids.length){const [{data:ad,error:ae},{data:sd,error:swe}]=await Promise.all([supabase.from('attendance_records').select('*').in('schedule_id',ids),supabase.from('swap_requests').select('id,schedule_id,status,requester_id,recipient_id').in('schedule_id',ids)]);if(ae)throw ae;if(swe)throw swe;a=ad||[];sw=sd||[];}setReportSchedules(s||[]);setReportAttendance(a);setReportSwaps(sw);}catch(e){setReportError(e.message);}finally{setReportLoading(false);}
  };
  useEffect(()=>{if(logged){loadMembers();loadAccess();}},[logged,currentUserId]);
  useEffect(()=>{if(logged&&page==='Escala')loadSchedules();if(logged&&page==='Equipe'&&isGlobalAdmin)loadPending();if(logged&&page==='Trocas')loadSwaps();if(logged&&page==='Histórico')loadHistory();if(logged&&page==='Perfil')loadMyAvailability();if(logged&&page==='Relatórios')loadReports();},[logged,page,month]);
  useEffect(()=>{if(logged&&showScheduleModal)loadAvailability();},[logged,showScheduleModal,scheduleMonth]);
  useEffect(()=>{if(logged&&page==='Relatórios')loadReports();},[reportMode,reportMonth,reportYear]);
  const filteredMembers=members.filter(m=>m.name.toLowerCase().includes(search.toLowerCase()));
  const reportRows=useMemo(()=>members.filter(m=>reportMember==='all'||m.id===reportMember).map(m=>{const assigned=reportSchedules.filter(s=>s.assigned_user_id===m.id);const records=reportAttendance.filter(a=>a.actual_user_id===m.id);const absences=reportAttendance.filter(a=>a.scheduled_user_id===m.id&&a.status==='absent').length;return {id:m.id,name:m.name,assigned:assigned.length,performed:records.filter(a=>a.status==='present'||a.status==='substituted').length,absences,substitutions:records.filter(a=>a.status==='substituted').length};}),[members,reportMember,reportSchedules,reportAttendance]);
  const totals=useMemo(()=>({scheduled:reportSchedules.length,performed:reportAttendance.filter(a=>a.status==='present'||a.status==='substituted').length,absent:reportAttendance.filter(a=>a.status==='absent').length,accepted:reportSwaps.filter(x=>x.status==='accepted').length,rejected:reportSwaps.filter(x=>x.status==='rejected').length,canceled:reportSwaps.filter(x=>x.status==='canceled').length,pending:reportSwaps.filter(x=>x.status==='pending').length}),[reportSchedules,reportAttendance,reportSwaps]);
  const exportExcel=()=>{const wb=XLSX.utils.book_new();const summary=[['Relatório MÍDIA UMADCEL'],['Período',reportRange.join(' a ')],[],['Indicador','Quantidade'],['Plantões escalados',totals.scheduled],['Presenças registradas',totals.performed],['Faltas registradas',totals.absent],['Trocas aceitas',totals.accepted],['Trocas recusadas',totals.rejected],['Trocas canceladas',totals.canceled],['Trocas pendentes',totals.pending]];XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(summary),'Resumo');XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(reportRows),'Por membro');XLSX.writeFile(wb,`relatorio-umadcel-${reportRange[0]}-${reportRange[1]}.xlsx`);};
  const exportPdf=()=>{const doc=new jsPDF();doc.setFontSize(16);doc.text('MÍDIA UMADCEL - Relatório',14,18);doc.setFontSize(10);doc.text(`Período: ${reportRange.join(' a ')}`,14,26);autoTable(doc,{startY:32,head:[['Indicador','Quantidade']],body:[['Plantões escalados',totals.scheduled],['Presenças registradas',totals.performed],['Faltas registradas',totals.absent],['Trocas aceitas',totals.accepted],['Trocas recusadas',totals.rejected],['Trocas canceladas',totals.canceled],['Trocas pendentes',totals.pending]]});autoTable(doc,{startY:doc.lastAutoTable.finalY+8,head:[['Membro','Escalados','Realizados','Faltas','Substituições']],body:reportRows.map(x=>[x.name,x.assigned,x.performed,x.absences,x.substitutions])});doc.save(`relatorio-umadcel-${reportRange[0]}-${reportRange[1]}.pdf`);};
  const go=p=>{setPage(p);setMobileMenu(false);};
  const changeMonth=delta=>{const [y,m]=month.split('-').map(Number);const d=new Date(y,m-1+delta,1);setMonth(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`);};

  if(pendingApproval)return <div className="auth-shell"><div className="auth-art"><Brand/><div className="auth-message"><h1>Quase lá.<br/><em>Falta aprovação.</em></h1><p>Seu cadastro foi recebido pela equipe.</p></div></div><div className="auth-panel"><div className="auth-card"><h2>Acesso pendente</h2><p className="muted">Um administrador precisa aprovar seu cadastro.</p><button className="primary wide" onClick={()=>setPendingApproval(false)}>Voltar ao login</button></div></div></div>;
  if(!logged)return <div className="auth-shell"><div className="auth-art"><div className="glow"></div><Brand/><div className="auth-message"><h1>Organização.<br/><em>Serviço. União.</em></h1><p>Uma equipe. Um propósito. Tudo organizado em um só lugar.</p></div><div className="auth-foot">MÍDIA UMADCEL • PROJEÇÃO</div></div><div className="auth-panel"><div className="auth-card"><div className="mobile-brand"><Brand/></div><div className="eyebrow">BEM-VINDO À EQUIPE</div><h2>{showSignup?'Criar conta':'Acesse sua conta'}</h2><p className="muted">{showSignup?'Solicite seu acesso ao MÍDIA UMADCEL.':'Entre para acompanhar sua escala e sua equipe.'}</p><form onSubmit={showSignup?signup:login}>{showSignup&&<label>Nome completo<input value={fullName} onChange={e=>setFullName(e.target.value)} required/></label>}<label>E-mail<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required/></label>{showSignup&&<label>Telefone<input value={phone} onChange={e=>setPhone(e.target.value)} required/></label>}<label>Senha<div className="password-wrap"><input type={showPassword?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} required minLength={6}/><button type="button" className="eye" onClick={()=>setShowPassword(!showPassword)}>{showPassword?<EyeOff size={17}/>:<Eye size={17}/>}</button></div></label>{authError&&<p className="auth-error">{authError}</p>}{authMessage&&<p className="auth-success">{authMessage}</p>}<button className="primary wide" disabled={authLoading}>{authLoading?'Aguarde...':showSignup?'Enviar solicitação':'Entrar'}</button></form><div className="auth-switch">{showSignup?'Já possui cadastro?':'Ainda não tem acesso?'} <button onClick={()=>{setShowSignup(!showSignup);setAuthError('');}}>{showSignup?'Fazer login':'Criar conta'}</button></div><div className="approval"><ShieldCheck size={16}/> Novos cadastros precisam de aprovação.</div></div></div></div>;

  return <div className="app-shell"><aside className={`sidebar ${mobileMenu?'open':''}`}><div className="side-top"><Brand/><button className="close-menu" onClick={()=>setMobileMenu(false)}><X/></button></div><div className="dept-tag"><span className="live-dot"></span> DEPARTAMENTO <b>PROJEÇÃO</b></div><div className="nav-label">MENU PRINCIPAL</div><nav>{nav.map(([n,I])=><button key={n} className={page===n?'active':''} onClick={()=>go(n)}><I size={19}/>{n}</button>)}</nav><div className="sidebar-bottom"><div className="role-card"><ShieldCheck size={17}/><div><b>{role}</b><small>Permissões da sua conta</small></div></div><button className="logout" onClick={async()=>{await supabase.auth.signOut();setLogged(false);setPassword('');}}><LogOut size={17}/> Sair da conta</button></div></aside>{mobileMenu&&<div className="scrim" onClick={()=>setMobileMenu(false)}/>}<main className="main-area"><header className="topbar"><button className="menu-btn" onClick={()=>setMobileMenu(true)}><Menu/></button><div className="crumb">MÍDIA UMADCEL <span>/</span> {page}</div><div className="top-actions"><button className="icon-btn" onClick={()=>flash('Você está em dia com as notificações.')}><Bell size={19}/></button><div className="user-chip"><Avatar name={activeName}/><div><b>{activeName}</b><small>{role}</small></div></div></div></header><div className="content">
    {page==='Início'&&<><div className="welcome-row"><div><div className="eyebrow">{new Date().toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long'}).toUpperCase()}</div><h1>Olá, {activeName.split(' ')[0]}! <span>✦</span></h1><p className="muted">Que Deus abençoe seu ministério. Confira sua equipe e os próximos plantões.</p></div><button className="outline" onClick={()=>go('Escala')}><CalendarDays size={17}/> Ver escala completa</button></div><div className="stats-grid"><div className="stat-card"><div className="stat-icon"><Users/></div><small>Membros ativos</small><strong>{members.filter(x=>x.status==='Ativo').length}</strong><span>Departamento Projeção</span></div><div className="stat-card"><div className="stat-icon"><CalendarDays/></div><small>Plantões neste mês</small><strong>{savedSchedules.length}</strong><span>Escala carregada</span></div><div className="stat-card"><div className="stat-icon"><ArrowLeftRight/></div><small>Trocas registradas</small><strong>{swapRequests.length}</strong><span>Solicitações da sua conta</span></div></div><div className="section-head"><div><h2>Próximos plantões</h2><p className="muted">Programação da equipe</p></div><button className="text-btn" onClick={()=>go('Escala')}>Ver todos <ChevronRight size={16}/></button></div><div className="panel schedule-panel">{savedSchedules.slice(0,5).map(row=><div className="shift-row" key={row.id}><div className="date-tile"><b>{row.service_date.slice(-2)}</b><small>{new Date(`${row.service_date}T12:00:00`).toLocaleDateString('pt-BR',{weekday:'short'}).toUpperCase()}</small></div><div className="shift-info"><b>{row.profiles?.full_name||'Membro'}</b><small>{dateLabel(row.service_date)} • {moneyTime(row.service_time)}</small></div></div>)}{!savedSchedules.length&&<p className="muted">Abra Escala para consultar os plantões do mês.</p>}</div></>}
    {page==='Escala'&&<><div className="page-heading"><div><div className="eyebrow">PROGRAMAÇÃO DA EQUIPE</div><h1>Escala mensal</h1><p className="muted">Plantões do departamento Projeção.</p></div>{canManageSchedules&&<>
  <button className="primary" onClick={()=>{setScheduleMonth(month);setGeneratedSchedule([]);setSelectedScheduleMemberIds(members.filter(m=>m.status==='Ativo').map(m=>m.id));setShowScheduleModal(true);}}>
    <Plus size={17}/> Nova escala
  </button>
  <button className="outline" onClick={deleteMonthlySchedule}>
    Excluir escala do mês
  </button>
</>}</div><div className="panel calendar-panel"><div className="calendar-toolbar"><div className="month-switch"><button className="icon-btn" onClick={()=>changeMonth(-1)}><ChevronLeft/></button><b>{monthLabel(month)}</b><button className="icon-btn" onClick={()=>changeMonth(1)}><ChevronRight/></button></div><div className="segmented"><button className={mode==='Calendário'?'selected':''} onClick={()=>setMode('Calendário')}>Calendário</button><button className={mode==='Lista'?'selected':''} onClick={()=>setMode('Lista')}>Lista</button></div></div>{scheduleLoading&&<p className="muted">Carregando...</p>}{scheduleError&&<p className="auth-error">{scheduleError}</p>}{mode==='Calendário'&&<div className="calendar-grid">{['DOM','SEG','TER','QUA','QUI','SEX','SÁB'].map(x=><div className="weekday" key={x}>{x}</div>)}{(()=>{const [y,m]=month.split('-').map(Number),first=new Date(y,m-1,1).getDay(),total=new Date(y,m,0).getDate();return Array.from({length:Math.ceil((first+total)/7)*7},(_,i)=>{const day=i-first+1,valid=day>0&&day<=total,ds=valid?`${y}-${String(m).padStart(2,'0')}-${String(day).padStart(2,'0')}`:'';return <div className={`calendar-cell ${valid?'':'faded'}`} key={i}><span>{valid?day:''}</span>{savedSchedules.filter(s=>s.service_date===ds).map(s=><div className="calendar-event" key={s.id}>{s.profiles?.full_name?.split(' ')[0]||'Membro'} • {moneyTime(s.service_time)}</div>)}</div>;});})()}</div>}{mode==='Lista'&&savedSchedules.map(row=><div className="list-shift" key={row.id}><div className="date-tile"><b>{row.service_date.slice(-2)}</b><small>{new Date(`${row.service_date}T12:00:00`).toLocaleDateString('pt-BR',{weekday:'short'}).toUpperCase()}</small></div><div className="shift-info"><b>{row.profiles?.full_name||'Membro'}</b><small>{dateLabel(row.service_date)} • {moneyTime(row.service_time)}</small></div>{canManageSchedules&&<button className="outline" onClick={()=>{setEditingId(row.id);setEditingAssignee(row.assigned_user_id);}}>Alterar</button>}</div>)}{editingId&&<div className="assignment-editor"><b>Alterar responsável</b><select value={editingAssignee} onChange={e=>setEditingAssignee(e.target.value)}>{members.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select><button className="primary" onClick={()=>changeAssignment(savedSchedules.find(x=>x.id===editingId))}>Salvar</button><button className="outline" onClick={()=>setEditingId('')}>Cancelar</button></div>}</div>
      {canManageAttendance&&<div className="panel" style={{marginTop:16}}><h3>Registro de presença e substituição</h3><p className="muted">Somente administradores podem registrar o resultado de cada plantão.</p>{savedSchedules.map(row=>{const a=attendance[row.id]||{};return <div className="list-shift" key={row.id}><div className="shift-info"><b>{dateLabel(row.service_date)} — {row.profiles?.full_name||'Membro'}</b><small>{a.status==='present'?'Presença registrada':a.status==='absent'?'Falta registrada':a.status==='substituted'?'Substituição registrada':'Ainda não registrado'}</small><select value={a.status||'present'} onChange={e=>setAttendance(v=>({...v,[row.id]:{...v[row.id],status:e.target.value}}))}><option value="present">Presente</option><option value="absent">Faltou</option><option value="substituted">Foi substituído</option></select>{a.status==='substituted'&&<select value={a.actual_user_id||''} onChange={e=>setAttendance(v=>({...v,[row.id]:{...v[row.id],actual_user_id:e.target.value}}))}><option value="">Quem substituiu?</option>{members.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select>}<input placeholder="Observação (opcional)" value={attendanceNotes[row.id]||''} onChange={e=>setAttendanceNotes(v=>({...v,[row.id]:e.target.value}))}/></div><button className="primary" disabled={attendanceBusy===row.id} onClick={()=>saveAttendance(row)}>{attendanceBusy===row.id?'Salvando...':'Registrar'}</button></div>;})}</div>}</>}
    {page==='Equipe'&&<><div className="page-heading"><div><div className="eyebrow">DEPARTAMENTO PROJEÇÃO</div><h1>Minha equipe</h1><p className="muted">Membros aprovados do departamento.</p></div><button className="outline" onClick={()=>{loadMembers();loadPending();}}><RefreshCw size={16}/> Atualizar</button></div>{isGlobalAdmin&&<div className="panel pending-panel"><div className="panel-head"><b>Cadastros pendentes</b><span className="pending-count">{pendingRegistrations.length}</span></div>{pendingError&&<p className="auth-error">{pendingError}</p>}{pendingRegistrations.map(p=><div className="pending-row" key={p.id}><Avatar name={p.full_name}/><div className="member-info"><b>{p.full_name}</b><small>{p.email} • {p.phone||'Sem telefone'}</small></div><div className="pending-actions"><button className="approve-btn" disabled={approvalBusy===p.id} onClick={()=>decideRegistration(p.id,'approve')}><UserCheck size={15}/> Aprovar</button><button className="reject-btn" disabled={approvalBusy===p.id} onClick={()=>decideRegistration(p.id,'reject')}><UserX size={15}/> Rejeitar</button></div></div>)}{!pendingRegistrations.length&&!pendingError&&<p className="muted">Nenhum cadastro pendente.</p>}</div>}<div className="panel"><div className="search-box"><Search size={18}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar membro..."/></div>{membersLoading&&<p className="muted">Carregando...</p>}{membersError&&<p className="auth-error">{membersError}</p>}{filteredMembers.map(m=><div className="member-row" key={m.id} style={{flexWrap:'wrap'}}><Avatar name={m.name}/><div className="member-info"><b>{m.name}</b><small>Projeção • {{member:'Membro',coordinator:'Coordenador',department_admin:'Administrador da Projeção',reader:'Leitor'}[m.role]||m.role}</small></div><span className="member-status">{m.status}</span>{(isDepartmentAdmin||isGlobalAdmin)&&m.id!==currentUserId&&m.systemRole!=='admin'&&m.systemRole!=='super_admin'&&<><select aria-label={`Cargo de ${m.name}`} value={roleDrafts[m.id]??m.role} onChange={e=>setRoleDrafts(v=>({...v,[m.id]:e.target.value}))}><option value="member">Membro</option><option value="coordinator">Coordenador</option><option value="reader">Leitor</option><option value="department_admin">Administrador da Projeção</option></select><button className="outline" disabled={roleBusy===m.id||(roleDrafts[m.id]??m.role)===m.role} onClick={()=>saveMemberRole(m)}>{roleBusy===m.id?'Salvando...':'Aplicar cargo'}</button>{canManageMembers&&<button className="reject-btn" disabled={removalBusy===m.id} onClick={()=>removeMember(m)}><UserMinus size={15}/>{removalBusy===m.id?'Removendo...':'Remover'}</button>}</>}{m.role==='reader'&&(isDepartmentAdmin||isGlobalAdmin)&&<ReaderPermissions member={m} loadMemberPermissions={loadMemberPermissions} toggleReaderPermission={toggleReaderPermission} permissionBusy={permissionBusy}/>}</div>)}</div></>}
    {page==='Trocas'&&<><div className="page-heading"><div><div className="eyebrow">GESTÃO ENTRE MEMBROS</div><h1>Troca de plantão</h1><p className="muted">Convide outro membro ou responda a uma solicitação.</p></div><button className="outline" onClick={loadSwaps}><RefreshCw size={16}/> Atualizar</button></div><div className="panel swap-panel"><h3>Solicitar uma troca</h3><label className="availability-form">Meu plantão<select value={selectedScheduleId} onChange={e=>setSelectedScheduleId(e.target.value)}><option value="">Selecione</option>{swapSchedules.map(s=><option key={s.id} value={s.id}>{dateLabel(s.service_date)} • {moneyTime(s.service_time)}</option>)}</select></label><label className="availability-form">Enviar convite para<select value={selectedMember} onChange={e=>setSelectedMember(e.target.value)}><option value="">Selecione</option>{members.filter(m=>m.id!==currentUserId).map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label><button className="primary wide" disabled={!selectedScheduleId||!selectedMember||!!swapBusy} onClick={sendSwap}>Enviar solicitação</button>{swapError&&<p className="auth-error">{swapError}</p>}</div><div className="panel" style={{marginTop:16}}><h3>Solicitações recebidas e enviadas</h3>{swapRequests.map(r=><div className="list-shift" key={r.id}><div className="shift-info"><b>{r.requester_id===currentUserId?`Você solicitou para ${r.recipientName}`:`${r.requesterName} solicitou para você`}</b><small>{dateLabel(r.schedule?.service_date)} • Status: {({pending:'Pendente',accepted:'Aceita',rejected:'Recusada',canceled:'Cancelada'})[r.status]||r.status}</small></div>{r.status==='pending'&&r.recipient_id===currentUserId&&<div className="pending-actions"><button className="approve-btn" disabled={!!swapBusy} onClick={()=>respondSwap(r.id,true)}>Aceitar</button><button className="reject-btn" disabled={!!swapBusy} onClick={()=>respondSwap(r.id,false)}>Recusar</button></div>}{r.status==='pending'&&r.requester_id===currentUserId&&<button className="reject-btn" disabled={!!swapBusy} onClick={()=>cancelSwap(r.id)}>Cancelar solicitação</button>}</div>)}{!swapRequests.length&&!swapLoading&&<p className="muted">Nenhuma solicitação encontrada.</p>}</div></>}
    {page==='Histórico'&&<><div className="page-heading"><div><div className="eyebrow">AUDITORIA DA EQUIPE</div><h1>Histórico de escalas</h1><p className="muted">Criações e alterações de responsáveis.</p></div><button className="outline" onClick={loadHistory}><RefreshCw size={16}/> Atualizar</button></div><div className="panel">{historyLoading&&<p className="muted">Carregando...</p>}{historyError&&<p className="auth-error">{historyError}</p>}{historyRows.map(r=><div className="list-shift" key={r.id}><div className="date-tile"><b>{r.schedule.service_date.slice(-2)}</b><small>{new Date(`${r.schedule.service_date}T12:00:00`).toLocaleDateString('pt-BR',{weekday:'short'}).toUpperCase()}</small></div><div className="shift-info"><b>{r.change_type==='created'?'Escala criada':r.change_type==='assignment_changed'?'Responsável alterado':r.change_type}</b><small>{dateLabel(r.schedule.service_date)} • {r.previous_user_id?`${r.previousName} → `:''}{r.newName}</small><small>Por {r.changedByName} • {new Date(r.changed_at).toLocaleString('pt-BR')}</small></div></div>)}{!historyRows.length&&!historyLoading&&!historyError&&<p className="muted">Nenhum registro encontrado.</p>}</div></>}
    {page==='Relatórios'&&<><div className="page-heading"><div><div className="eyebrow">ACOMPANHAMENTO</div><h1>Relatórios</h1><p className="muted">Dados reais registrados no Supabase.</p></div><div className="pending-actions"><button className="outline" onClick={exportPdf}><FileText size={16}/> PDF</button><button className="outline" onClick={exportExcel}><FileSpreadsheet size={16}/> Excel</button></div></div><div className="panel"><div className="report-filters"><label>Período<select value={reportMode} onChange={e=>setReportMode(e.target.value)}><option value="month">Mensal</option><option value="year">Anual</option></select></label>{reportMode==='month'?<label>Mês<input type="month" value={reportMonth} onChange={e=>setReportMonth(e.target.value)}/></label>:<label>Ano<input type="number" min="2020" max="2100" value={reportYear} onChange={e=>setReportYear(e.target.value)}/></label>}<label>Membro<select value={reportMember} onChange={e=>setReportMember(e.target.value)}><option value="all">Todos</option>{members.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label></div>{reportLoading&&<p className="muted">Consultando relatórios...</p>}{reportError&&<p className="auth-error">{reportError}</p>}<div className="stats-grid"><div className="stat-card"><small>Plantões escalados</small><strong>{totals.scheduled}</strong><span>No período selecionado</span></div><div className="stat-card"><small>Presenças registradas</small><strong>{totals.performed}</strong><span>Inclui substituições</span></div><div className="stat-card"><small>Faltas registradas</small><strong>{totals.absent}</strong><span>Conforme apontamentos</span></div></div><h3>Plantões por membro</h3>{reportRows.map(r=><div className="report-row" key={r.id}><span>{r.name}</span><div className="bar"><i style={{width:`${totals.scheduled?Math.max(3,r.assigned/totals.scheduled*100):0}%`}}/></div><b>{r.assigned}</b><small>Escalados: {r.assigned} • Realizados: {r.performed} • Faltas: {r.absences} • Substituições: {r.substitutions}</small></div>)}<h3 style={{marginTop:22}}>Situação das trocas</h3><div className="report-row"><span>Aceitas</span><b>{totals.accepted}</b></div><div className="report-row"><span>Recusadas</span><b>{totals.rejected}</b></div><div className="report-row"><span>Canceladas</span><b>{totals.canceled}</b></div><div className="report-row"><span>Pendentes</span><b>{totals.pending}</b></div><p className="fine-print">Plantão escalado não significa presença confirmada. Só são contabilizados como realizados os registros lançados na tela Escala.</p></div></>}
    {page==='Perfil'&&<><div className="page-heading"><div><div className="eyebrow">SUA CONTA</div><h1>Perfil e preferências</h1><p className="muted">Gerencie sua disponibilidade.</p></div></div><div className="profile-card panel"><Avatar name={activeName} size="xl"/><div><h2>{activeName}</h2><p className="muted">{role} • Projeção</p><span className="status-pill">Conta conectada</span></div></div><div className="panel availability-panel"><h3><CalendarDays size={19}/> Minha disponibilidade</h3><p className="muted">Informe datas em que não poderá realizar plantões.</p><label className="availability-form">Data indisponível<input type="date" value={availabilityDate} onChange={e=>setAvailabilityDate(e.target.value)}/></label><label className="availability-form">Motivo (opcional)<input value={availabilityReason} onChange={e=>setAvailabilityReason(e.target.value)} placeholder="Compromisso pessoal"/></label><button className="primary" onClick={saveAvailability}>Salvar indisponibilidade</button>{myAvailability.map(a=><div className="check-row" key={a.id}><span>{dateLabel(a.unavailable_date)} {a.reason||''}</span><button className="reject-btn" onClick={()=>removeAvailability(a.id)}>Remover</button></div>)}</div></>}
  </div><footer className="footer">MÍDIA UMADCEL • Organização, serviço e união</footer></main>
  {showScheduleModal&&canManageSchedules&&<div className="modal-backdrop" onClick={()=>setShowScheduleModal(false)}><section className="schedule-modal panel" onClick={e=>e.stopPropagation()}><div className="modal-heading"><div><div className="eyebrow">NOVA PROGRAMAÇÃO</div><h2>Gerar escala mensal</h2><p className="muted">Distribuição equilibrada respeitando indisponibilidades.</p></div><button className="icon-btn" onClick={()=>setShowScheduleModal(false)}><X/></button></div><label className="modal-label">Mês da escala<input type="month" value={scheduleMonth} onChange={e=>{setScheduleMonth(e.target.value);setGeneratedSchedule([]);}}/></label><div className="modal-label">Dias de plantão</div><div className="weekday-options">{[{value:4,label:'Quinta-feira'},{value:6,label:'Sábado'},{value:0,label:'Domingo'}].map(d=><label key={d.value}><input type="checkbox" checked={scheduleDays.includes(d.value)} onChange={e=>setScheduleDays(e.target.checked?[...scheduleDays,d.value]:scheduleDays.filter(x=>x!==d.value))}/>{d.label}</label>)}</div>
<div className="modal-label" style={{marginTop:18}}>Participantes desta escala</div>
<p className="muted" style={{fontSize:13,marginTop:-6}}>Todos os membros ativos começam selecionados. Desmarque quem ficará de fora somente neste mês.</p>
<div className="weekday-options" style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(190px,1fr))',gap:10}}>
{members.filter(m=>m.status==='Ativo').map(m=><label key={m.id} style={{display:'flex',alignItems:'center',gap:8,padding:'9px 10px',border:'1px solid var(--border, #263449)',borderRadius:10}}>
<input type="checkbox" checked={selectedScheduleMemberIds.includes(m.id)} onChange={e=>{setSelectedScheduleMemberIds(ids=>e.target.checked?[...ids,m.id]:ids.filter(id=>id!==m.id));setGeneratedSchedule([]);}}/>
{m.name}</label>)}
</div>
<p className="muted" style={{fontSize:12}}>{selectedScheduleMemberIds.filter(id=>members.some(m=>m.id===id&&m.status==='Ativo')).length} de {members.filter(m=>m.status==='Ativo').length} membros selecionados</p>
{availabilityError&&<p className="auth-error">{availabilityError}</p>}
{availabilityError&&<p className="auth-error">{availabilityError}</p>}<button className="primary wide" disabled={!!availabilityError} onClick={generatePreview}>Gerar prévia</button>{generatedSchedule.map(x=><div className="generated-row" key={x.date}><div className="date-tile"><b>{x.date.slice(-2)}</b></div><div className="shift-info"><b>{x.member.name}</b><small>{dateLabel(x.date)} • {x.time}</small></div></div>)}{generatedSchedule.length>0&&<button className="primary wide" disabled={savingSchedule} onClick={saveGenerated}>{savingSchedule?'Salvando...':'Salvar escala no Supabase'}</button>}</section></div>}
  {notice&&<div className="toast"><CheckCircle2 size={18}/>{notice}</div>}</div>;
}
