import {useEffect,useRef,useState,type FormEvent} from 'react';
import { useConfirm } from '@/components/common/ConfirmDialog';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {useSearchParams} from 'react-router-dom';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import PageHeader from '@/components/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import ErrorState from '@/components/common/ErrorState';
import TableLoading from '@/components/common/TableLoading';
import {Skeleton} from '@/components/ui/skeleton';
import {toast} from 'sonner';
import {useAuthStore} from '@/store/auth.store';
import {getApiErrorMessage} from '@/lib/format';
import {getTodo,getTodoPage,type Todo} from '@/api/todo.api';
import {actFocus,getActiveFocus,getFocusHistory,startFocus} from '@/api/focus.api';

const dateText=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date());
const clock=(seconds:number)=>`${Math.floor(seconds/3600).toString().padStart(2,'0')}:${Math.floor(seconds/60)%60<10?'0':''}${Math.floor(seconds/60)%60}:${(seconds%60).toString().padStart(2,'0')}`;
const durations={FOCUS:[15,25,45],BREAK:[5,10]};
const isActiveTodo=(todo:Todo)=>todo.status==='OPEN'||todo.status==='IN_PROGRESS';
export default function FocusPage(){
 const owner=useAuthStore(s=>s.user?.userId);
 return <FocusWorkspace key={owner} owner={owner}/>;
}
function FocusWorkspace({owner}:{owner?:string}){
 const confirm=useConfirm();
 const qc=useQueryClient();
 const [params]=useSearchParams();
 const linkedId=params.get('todo')?.trim()||'';
 const [selection,setSelection]=useState<{link:string;todo:Todo|null}>();
 const hasSelection=selection?.link===linkedId;
 const [tick,setTick]=useState(()=>Date.now()),[title,setTitle]=useState(''),[todoPage,setTodoPage]=useState(0),[mode,setMode]=useState<'FOCUS'|'BREAK'>('FOCUS'),[minutes,setMinutes]=useState(25),[from,setFrom]=useState(()=>`${dateText().slice(0,7)}-01`),[to,setTo]=useState(dateText),[page,setPage]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notify,setNotify]=useState(false);
 const active=useQuery({queryKey:['focus-active',owner],queryFn:getActiveFocus,refetchInterval:15000});
 const history=useQuery({queryKey:['focus-history',owner,from,to,page],queryFn:()=>getFocusHistory(from,to,page)});
 const canPrepareSession=active.isSuccess&&!active.data;
 const todos=useQuery({queryKey:['focus-todos',owner,todoPage],queryFn:()=>getTodoPage({view:'ACTIVE',page:todoPage,size:15}),enabled:canPrepareSession});
 const linked=useQuery({queryKey:['focus-linked-todo',owner,linkedId],queryFn:()=>getTodo(linkedId),enabled:canPrepareSession&&Boolean(linkedId)&&!hasSelection,retry:false});
 const candidates=(todos.data?.content??[]).filter(isActiveTodo);
 const linkedReady=linked.isSuccess&&linked.data.id===linkedId&&isActiveTodo(linked.data);
 const chosen=hasSelection?selection!.todo:linkedReady?linked.data:null;
 const todoId=chosen?.id??'';
 const checkingLink=Boolean(linkedId)&&!hasSelection&&linked.isPending;
 const invalidLink=Boolean(linkedId)&&!hasSelection&&(linked.isError||(linked.isSuccess&&!linkedReady));
 const saving=useRef(false);
 const pending=useRef<{fingerprint:string;operationId:string}|null>(null),seen=useRef(new Set<string>());
 useEffect(()=>{const timer=window.setInterval(()=>setTick(Date.now()),1000);return()=>window.clearInterval(timer);},[]);
 const session=active.data;
 const elapsed=session?Math.min(28800,session.elapsedSeconds+(session.state==='RUNNING'?Math.max(0,Math.floor((tick-active.dataUpdatedAt)/1000)):0)):0;
 const remaining=session?Math.max(0,session.plannedSeconds-elapsed):0;
 useEffect(()=>{if(!notify||!session||session.state!=='RUNNING'||remaining>0||seen.current.has(session.id))return;seen.current.add(session.id);try{if('Notification' in window&&Notification.permission==='granted')new Notification(session.mode==='FOCUS'?'Đã hết thời gian tập trung':'Đã hết thời gian nghỉ',{body:'Mở AnCai để xác nhận kết thúc phiên. Công việc chưa tự được đánh hoàn thành.'});}catch{toast.info('Đã hết giờ. Trình duyệt này không hỗ trợ chuông theo cách hiện tại; hãy xác nhận kết thúc phiên trên web.');}},[notify,session,remaining]);
 async function run(fingerprint:string,action:(operationId:string)=>Promise<unknown>){if(saving.current)return;saving.current=true;setBusy(true);setError('');if(pending.current?.fingerprint!==fingerprint)pending.current={fingerprint,operationId:crypto.randomUUID()};try{await action(pending.current.operationId);pending.current=null;await Promise.all([qc.invalidateQueries({queryKey:['focus-active']}),qc.invalidateQueries({queryKey:['focus-history']})]);}catch(e){setError(getApiErrorMessage(e,'Không lưu được phiên. Dữ liệu nhập được giữ lại.'));}finally{saving.current=false;setBusy(false);}}
 function start(e:FormEvent){e.preventDefault();if(!canPrepareSession||checkingLink||!Number.isInteger(minutes)||minutes<1||minutes>180||(!todoId&&!title.trim()))return;const body={mode,minutes,...(todoId?{todoId}:{title:title.trim()})};void run(JSON.stringify(body),operationId=>startFocus({...body,operationId}));}
 return <div className="min-w-0 space-y-5"><PageHeader title="Chế độ tập trung"/>
 {error&&<p role="alert" className="text-red-700">{error}</p>}
 {(active.error||history.error||todos.error)&&<ErrorState title="Không tải được dữ liệu." message={getApiErrorMessage(active.error??history.error??todos.error,'Vui lòng thử lại.')} retryLabel="Tải lại trạng thái" retrying={active.isFetching||history.isFetching||todos.isFetching} onRetry={()=>{if(active.isError)void qc.invalidateQueries({queryKey:['focus-active']});if(history.isError)void history.refetch();if(todos.isError)void todos.refetch();}}/>}
 {(active.isFetching||history.isFetching)&&<p role="status">Đang đồng bộ…</p>}
 <fieldset disabled={busy} className="space-y-4">
 {session?<section className="space-y-4 rounded-2xl border bg-white p-5"><h2 className="text-xl font-semibold">{session.title}</h2><p>{session.mode==='FOCUS'?'Tập trung':'Nghỉ'} · {session.state==='PAUSED'?'Đang tạm dừng':'Đang chạy'}</p><p className="text-5xl font-bold tabular-nums" aria-live="off">{clock(remaining)}</p><p>Đã chạy {clock(elapsed)} / mục tiêu {Math.round(session.plannedSeconds/60)} phút</p>{session.reviewRequired&&<p className="text-amber-800">Phiên đã quá 8 giờ. Hãy kết thúc hoặc hủy để xem lại.</p>}<div className="flex flex-wrap gap-3"><Button variant="outline" disabled={session.reviewRequired} onClick={()=>void run(`${session.id}/${session.version}/${session.state}`,operationId=>actFocus(session.id,{operationId,version:session.version,action:session.state==='RUNNING'?'PAUSE':'RESUME'}))}>{session.state==='RUNNING'?'Tạm dừng':'Tiếp tục'}</Button><Button onClick={async()=>{if(await confirm({title:'Kết thúc phiên?',description:'Thời gian đồng hồ sẽ được lưu. Công việc liên kết vẫn giữ trạng thái hiện tại.',confirmText:'Kết thúc'}))void run(`${session.id}/${session.version}/FINISH`,operationId=>actFocus(session.id,{operationId,version:session.version,action:'FINISH'}));}}>Kết thúc phiên</Button><Button variant="destructive" onClick={async()=>{if(await confirm({title:'Hủy phiên tập trung?',description:`Phiên "${session.title}" vẫn giữ dấu vết nhưng không cộng vào thời gian hoàn tất.`,confirmText:'Hủy phiên',cancelText:'Giữ phiên',destructive:true}))void run(`${session.id}/${session.version}/CANCEL`,operationId=>actFocus(session.id,{operationId,version:session.version,action:'CANCEL'}));}}>Hủy phiên</Button></div></section>:active.isPending?<div className="grid gap-4 rounded-2xl border bg-white p-4 sm:grid-cols-2" role="status" aria-label="Đang tải phiên tập trung">{[0,1,2,3].map(i=><Skeleton key={i} className="h-12 rounded-xl"/>)}<Skeleton className="h-10 w-32 rounded-xl"/></div>:canPrepareSession&&(
  <form onSubmit={start} className="grid gap-4 rounded-2xl border bg-white p-4 sm:grid-cols-2">
   <div className="min-w-0 space-y-2">
    <label htmlFor="focus-todo">Công việc liên kết</label>
    <select id="focus-todo" value={todoId} className="w-full rounded-xl border p-3" onChange={e=>setSelection({link:linkedId,todo:candidates.find(todo=>todo.id===e.target.value)??(chosen?.id===e.target.value?chosen:null)})}>
     <option value="">Không liên kết — đặt tên riêng</option>
     {chosen&&!candidates.some(todo=>todo.id===chosen.id)&&<option value={chosen.id}>{chosen.title}</option>}
     {candidates.map(todo=><option key={todo.id} value={todo.id}>{todo.title}</option>)}
    </select>
    {checkingLink&&<p role="status" className="text-xs text-muted-foreground">Đang kiểm tra công việc liên kết…</p>}
    {invalidLink&&<p className="text-xs text-amber-800">Công việc từ liên kết không còn khả dụng. Bạn có thể chọn việc khác hoặc đặt tên riêng.</p>}
    {(todoPage>0||(todos.data?.totalPages??0)>1)&&<div className="flex flex-wrap items-center gap-2 text-xs">
     <Button type="button" variant="ghost" size="sm" aria-label="Trang công việc trước" disabled={todoPage===0} onClick={()=>setTodoPage(p=>p-1)}>Trước</Button>
     <span>Trang {todoPage+1}{todos.isSuccess?`/${Math.max(1,todos.data.totalPages)}`:''}</span>
     <Button type="button" variant="ghost" size="sm" aria-label="Trang công việc sau" disabled={todoPage+1>=(todos.data?.totalPages??0)} onClick={()=>setTodoPage(p=>p+1)}>Sau</Button>
    </div>}
   </div>
   {!todoId&&<label>Tên phiên<Input aria-label="Tên phiên" required maxLength={180} value={title} onChange={e=>setTitle(e.target.value)}/></label>}
   <label>Chế độ<select aria-label="Chế độ" className="w-full rounded-xl border p-3" value={mode} onChange={e=>{const next=e.target.value as 'FOCUS'|'BREAK';setMode(next);setMinutes(next==='FOCUS'?25:5);}}><option value="FOCUS">Tập trung</option><option value="BREAK">Nghỉ</option></select></label>
   <div className="space-y-2">
    <label>Thời lượng (phút)<Input aria-label="Thời lượng (phút)" required type="number" min={1} max={180} value={minutes||''} onChange={e=>setMinutes(Number(e.target.value))}/></label>
    <div className="flex flex-wrap gap-2" aria-label="Thời lượng nhanh">
     {durations[mode].map(value=><Button key={value} type="button" size="sm" variant={minutes===value?'default':'outline'} aria-pressed={minutes===value} onClick={()=>setMinutes(value)}>{value} phút</Button>)}
    </div>
   </div>
   <Button className="sm:col-span-2 sm:justify-self-start" disabled={checkingLink}>Bắt đầu</Button>
  </form>
 )}
 <label className="flex items-start gap-3"><input type="checkbox" checked={notify} onChange={async e=>{if(!e.target.checked){setNotify(false);return;}if(!('Notification' in window)){setError('Trình duyệt chưa hỗ trợ thông báo.');return;}const permission=await Notification.requestPermission();setNotify(permission==='granted');if(permission!=='granted')setError('Chưa có quyền thông báo trình duyệt.');}}/>Nhắc khi hết giờ trong lúc trang đang mở (xin quyền trình duyệt)</label>
 <section className="space-y-4 rounded-2xl border bg-white p-4"><h2 className="font-semibold">Lịch sử phiên</h2><div className="flex flex-wrap gap-3"><label>Từ ngày<Input type="date" value={from} onChange={e=>{setFrom(e.target.value);setPage(0);}}/></label><label>Đến ngày<Input type="date" value={to} onChange={e=>{setTo(e.target.value);setPage(0);}}/></label></div>{history.isPending&&<TableLoading rows={3} rowClassName="h-14" label="Đang tải lịch sử phiên"/>}{history.data?.content.map(s=><article key={s.id} className="border-b py-3"><h3 className="font-medium">{s.title}</h3><p>{s.createdAt.replace('T',' ')} · {s.mode==='FOCUS'?'Tập trung':'Nghỉ'} · {{RUNNING:'Đang chạy',PAUSED:'Tạm dừng',COMPLETED:'Hoàn tất',CANCELLED:'Đã hủy'}[s.state]} · {clock(s.elapsedSeconds)} {s.reviewRequired?'· Cần xem lại':''}</p></article>)}{history.data?.content.length===0&&<EmptyState compact title="Chưa có phiên trong khoảng này."/>}<div className="flex items-center gap-3"><Button variant="outline" disabled={page===0} onClick={()=>setPage(p=>p-1)}>Trước</Button>{page+1}/{Math.max(1,history.data?.totalPages??0)}<Button variant="outline" disabled={page+1>=(history.data?.totalPages??0)} onClick={()=>setPage(p=>p+1)}>Sau</Button></div></section>
 </fieldset></div>;
}
