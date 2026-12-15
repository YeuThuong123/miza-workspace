import {MeetLink} from "./meet-link";
import {useRights} from "./rights";
import {useState} from "react";
import {useQuery} from "@tanstack/react-query";
import {Spin,Select} from "antd";
import {request,clock,dateKey,Directory,useSave} from "./schedule";
import "./operations.css";

const at=(s:string)=>dateKey(s).split("-").reverse().join("/")+" · "+clock(s);
const span=(e:{start:string;end:string})=>at(e.start)+"–"+clock(e.end);
type Review={at:string;actor:string;action:string;note:string;related?:string};
type Case={
  id:string;owner:string;ownerId:string;title:string;description:string;room:string;
  requester:string;requesterId:string;requestedAt:string;start:string;end:string;revision:number;urgent:string;
  people:{id:string;name:string;required:boolean}[];
  conflicts:{id:string;revision:number;title:string|null;kind:string;start:string;end:string;room:boolean;affected:string[]}[];
  external:{id:string;reference:string}[];free:string[];
};
type Journal=Case&{reviews:Review[];messages:{eventId:string;createdAt:string;sentAt?:string;message:string;status:string;person:{name:string}}[]};
const payload=(revision:number,action:string,person="")=>({revision,action,person,note:"",start:"",choices:"{}"});
export function Queue({create}:{create:()=>void}){
  const rights=useRights(),[log,view]=useState(false),[success,done]=useState("");
  const list=useQuery({queryKey:["queue"],queryFn:()=>request<Case[]>("ops/queue"),refetchInterval:10000,gcTime:0});
  const journal=useQuery({queryKey:["history","priority"],queryFn:()=>request<Journal[]>("ops/priority-log"),enabled:log&&!!rights["coord.log"],refetchInterval:15000,gcTime:0});
  return <div className="schedule meetings ops">
    <small>ĐIỀU HÀNH</small><h1>Ưu tiên Chủ tịch</h1>
    <div className="actions">
      {rights["meeting.create"]&&rights["meeting.request"]&&rights["meeting.read"]&&<button className="solid" onClick={create}>+ Đăng ký họp ưu tiên</button>}
      <button onClick={()=>{view(false);list.refetch()}}>Chờ xử lý ({list.data?.length||0})</button>
      {rights["coord.log"]&&<button onClick={()=>view(true)}>Nhật ký và thông báo</button>}
    </div>
    {success&&<p role="status">{success}</p>}
    {log?journal.isLoading?<Spin/>:journal.isError?<p>Không tải được nhật ký.</p>:!journal.data?.length?<p>Chưa có nhật ký.</p>:journal.data.map(e=>
      <article key={e.id}><details><summary>{at(e.start)} · {e.title}</summary>
        <p>Chủ tịch · {e.requester||"Chưa ghi nhận"} · Người thực hiện · {e.owner} {e.requestedAt&&at(e.requestedAt)}</p>
        {e.reviews.map((r,i)=><p key={i}>{at(r.at)} · {r.actor} · <b>{r.action}</b> {r.related&&" · "+r.related}<br/>{r.note}</p>)}
        <h3>Thông báo ({e.messages.length})</h3>
        {e.messages.map((m,i)=><p key={i}>{at(m.sentAt||m.createdAt)} · {m.person.name} · {m.message} · Email {delivery[m.status]||m.status} · {m.eventId}</p>)}
      </details></article>):
      list.isLoading?<Spin/>:list.isError?<p>Không tải được danh sách.</p>:!list.data?.length?<article>Không có yêu cầu ưu tiên chờ xử lý.</article>:
      list.data.map(e=><CaseCard key={e.id+":"+e.revision} e={e} done={done}/>)}
  </div>
}
function CaseCard({e,done}:{e:Case;done:(s:string)=>void}){
  const rights=useRights(),{save,busy,notice}=useSave();
  const [note,setNote]=useState(""),[slot,pick]=useState(""),[external,add]=useState("");
  const [options,setOptions]=useState<Record<string,{action:string;note:string}>>({});
  const items=[...e.conflicts.map(c=>({key:c.id+"@"+c.revision,room:c.room,roomOnly:c.room&&!c.affected.length,manual:Date.parse(c.start)<=Date.now(),
    title:span(c)+" · "+(c.title||(c.kind==="PERSONAL"?"Lịch cá nhân · Bận":c.kind==="HOLD"?"Giữ phòng":"Cuộc họp")),
    detail:(c.room?"Trùng phòng · ":"")+c.affected.map(p=>p===e.requesterId?e.requester:p===e.ownerId?e.owner:e.people.find(i=>i.id===p)?.name).join(", ")})),
    ...e.external.map(x=>({key:"ext:"+x.id,room:false,roomOnly:false,manual:true,title:"Lịch ngoài · "+x.reference,detail:"Xác nhận kết quả sau khi xử lý ở hệ thống nguồn."}))];
  const ready=items.every(i=>!i.roomOnly&&options[i.key]?.note?.trim()&&["keep",i.manual?"confirmed":"cancel"].includes(options[i.key]?.action));
  function act(action:string){
    const cancel=items.filter(i=>options[i.key]?.action==="cancel").length;
    if(action==="approve"&&!confirm("Chốt lịch, hủy "+cancel+" lịch chưa bắt đầu và ghi nhận các kết quả đã xác minh? Lời mời sẽ được phát hành."))return;
    done("");
    const choices=Object.fromEntries(items.map(i=>[i.key,options[i.key]]));
    save("ops/decision/"+e.id,{...payload(e.revision,action),note:action==="external"?external:note,start:slot,choices:JSON.stringify(choices)},"Đã cập nhật.",()=>done("Đã xử lý · "+e.title));
  }
  return <article>
    <small>Chủ tịch yêu cầu · {e.requester||"Cần cập nhật"}</small>
    <h2>{e.title}</h2><strong>{span(e)} · {e.room||"Trực tuyến"}</strong>
    <p>Người thực hiện · {e.owner} {e.requestedAt&&" · "+at(e.requestedAt)}</p>
    <p>{e.description}</p><p role="status">Chỉ đạo · {e.urgent}</p>
    <p>Thành phần · {e.people.map(p=>p.name).join(", ")}</p>
    {rights["coord.conflict"]&&<details><summary>Bổ sung lịch trùng từ hệ thống khác</summary>
      <label>Hệ thống, mã lịch, thời gian và người liên quan<input maxLength={300} value={external} onChange={v=>add(v.target.value)}/></label>
      <button disabled={busy||!external.trim()} onClick={()=>act("external")}>Ghi nhận lịch ngoài</button>
    </details>}
    <h3>{items.length} lịch trùng</h3>
    {items.map(i=>{
      const v=options[i.key]||{action:"",note:""};
      return <div key={i.key} className="conflictRow"><div><strong>{i.title}</strong><p>{i.detail}</p>
        <small>{i.key}</small>{i.manual&&<p>Cần xác nhận thủ công theo chỉ đạo.</p>}</div>
        {i.roomOnly?<p>Phòng đã được đặt bởi người ngoài danh sách. Đổi giờ hoặc sửa đề nghị để chọn phòng khác.</p>:<div><select aria-label="Xử lý xung đột" value={v.action} onChange={t=>setOptions({...options,[i.key]:{...v,action:t.target.value}})}>
          <option value="">Chưa xử lý</option>
          {rights["priority.cancel"]&&<option value={i.manual?"confirmed":"cancel"}>{i.manual?"Xác nhận đã hủy theo chỉ đạo":"Hủy lịch trùng"}</option>}
          {!i.room&&rights["priority.keep"]&&<option value="keep">Chủ tịch cho phép giữ</option>}
        </select>
        <label>{v.action==="keep"?"Chỉ đạo cho phép giữ và cách tham dự":"Lý do hoặc kết quả đã xác minh"}
          <textarea rows={2} maxLength={800} value={v.note} onChange={t=>setOptions({...options,[i.key]:{...v,note:t.target.value}})}/>
        </label></div>}
      </div>;
    })}
    {rights["coord.move"]&&<label>Khung giờ trống trong 7 ngày
      <select value={slot} onChange={v=>pick(v.target.value)}><option value="">Giữ giờ đề nghị</option>
        {e.free.map(s=><option key={s} value={s}>{at(s)}</option>)}</select>
      <button disabled={busy||!slot} onClick={()=>act("reschedule")}>Áp dụng giờ mới</button></label>}
    <label>Ghi chú chung hoặc lý do trả lại<textarea maxLength={800} value={note} onChange={v=>setNote(v.target.value)} rows={2}/></label>
    {!ready&&<p role="status">Cần xử lý và ghi rõ chỉ đạo cho từng lịch trùng trước khi phát hành.</p>}
    <div className="actions">
      {rights["coord.approve"]&&<button className="solid" disabled={busy||!!slot||!ready||!!external.trim()} onClick={()=>act("approve")}>Chốt và gửi lời mời</button>}
      {rights["coord.return"]&&<button disabled={busy} onClick={()=>act("return")}>Cần bổ sung</button>}
      {rights["coord.reject"]&&<button className="danger" disabled={busy} onClick={()=>act("reject")}>Từ chối</button>}
      <button disabled={busy||!note.trim()} onClick={()=>act("note")}>Lưu ghi chú</button>
    </div>
    {notice&&<p role="status">{notice}</p>}
  </article>
}
type Delivery={id:string;person:string;message:string;status:string;attempts:number;at:string;error:string};
type History={reviews:Review[];notices:Delivery[]};
const delivery:Record<string,string>={SENT:"Đã gửi",FAILED:"Lỗi",QUEUED:"Đang chờ",SUPERSEDED:"Đã thay thế",SKIPPED:"Bỏ qua"};
export function Tracking({meeting:m}:{meeting:{
  id:string;revision:number;state:string;occurred:boolean;mine:boolean;phase:string;escalated:boolean;actor:string;hostId:string;
  guests:{id:string;name:string;required:boolean;blocked:boolean}[]
}}){
  const rights=useRights();
  const history=useQuery({enabled:!!rights["notice.history"],queryKey:["history",m.id],queryFn:()=>request<History>("ops/history/"+m.id),refetchInterval:15000,gcTime:0});
  const {save,busy,notice}=useSave();
  const [person,pick]=useState("");
  function run(action:string){
    save("ops/decision/"+m.id,payload(m.revision,action,person),action==="resend"?"Đã xếp hàng gửi lại, giữ nguyên phản hồi.":"Đã cập nhật.",()=>pick(""));
  }
  return <div className="ops">
    {m.state==="SCHEDULED"&&<>
      {m.phase==="after"?m.occurred?<p role="status">Đã xác nhận cuộc họp diễn ra</p>:
        <button className="solid" disabled={busy} hidden={!rights["attendance.occurred"]||m.actor!==m.hostId} onClick={()=>run("occurred")}>Xác nhận đã diễn ra</button>:<>
        <label>Gửi lại lời mời
          <select value={person} onChange={e=>pick(e.target.value)}>
            <option value="">Chọn người nhận</option>
            {m.guests.filter(i=>!i.blocked).map(i=><option key={i.id} value={i.id}>{i.name}</option>)}
          </select></label>
        <div className="actions"><button disabled={!person||busy} hidden={!m.mine||!rights["meeting.resend"]||!rights["notice.retry"]} onClick={()=>run("resend")}>Gửi lại</button>
        </div>
      </>}
    </>}
    {notice&&<p role="status">{notice}</p>}
    <details hidden={!rights["notice.history"]}><summary>Lịch sử xử lý và email</summary>
      {history.isError&&<button onClick={()=>history.refetch()}>Thử lại</button>}
      {history.data?.reviews.map((r,i)=><p key={i}>{at(r.at)} · {r.actor} · {r.action} · {r.note}</p>)}
      {history.data?.notices.map(n=><p key={n.id}>{at(n.at)} · {n.person} · {n.message} · {delivery[n.status]} ({n.attempts}) {n.error}</p>)}
      {!history.data?.notices.length&&<p>Chưa có lịch sử gửi email.</p>}
    </details>
  </div>
}

type Message={link?:string|null;id:string;at:string;message:string;seen:string|null;title:string;start:string|null;eventId:string;target:string};
export function useNotices(active:boolean){
  return useQuery({queryKey:["notices"],queryFn:()=>request<{count:number;rows:Message[]}>("ops/notices"),enabled:active,refetchInterval:15000,gcTime:0});
}
export function Notifications({open}:{open:(target:string,id:string)=>void}){
  const data=useNotices(true);
  const {save,busy,notice}=useSave();
  function read(id:string){save("ops/read/"+id,{},"",()=>{})}
  return <div className="meetings schedule ops"><h1>Thông báo</h1>
    <div className="actions"><button onClick={()=>open("invites","")} className="solid">Lời mời cần phản hồi</button>
      <button disabled={busy} onClick={()=>read("all")}>Đánh dấu đã đọc tất cả</button>
      <button onClick={()=>data.refetch()}>Làm mới</button></div>
    {notice&&<p role="status">{notice}</p>}
    <article>
      {data.isLoading?<Spin/>:data.isError?"Không tải được thông báo.":!data.data?.rows.length?"Chưa có thông báo.":data.data.rows.map(n=>
        <div key={n.id}><button className="record" onClick={()=>{if(!n.seen)read(n.id);if(n.target!=="none")open(n.target,n.eventId)}}>
          <span>{at(n.at)}</span><span><strong>{n.message}</strong><br/>{n.title} {n.start&&at(n.start)}</span>
          <em>{n.seen?"Đã đọc":"Mới"}</em>
        </button><MeetLink url={n.link} compact/></div>)}
    </article>
  </div>
}

type ReportRow={
  id:string;title:string;kind:string;start:string;end:string;personal:boolean;own:boolean;host:boolean;
  owner:string;state:string;occurred:boolean;completed:boolean;invited:boolean;supplemental:boolean;reason:string;reply:string;actual:string;absenceReason:string;
  place:string;organization:string;companions:string;
  guests:{name:string;reason:string;supplemental:boolean;reply:string;actual:string;absenceReason:string;extra:boolean;required:boolean}[]
};
const states:Record<string,string>={CANCELLED:"Đã hủy",SCHEDULED:"Đã lên lịch",PENDING:"Chờ rà soát",REJECTED:"Từ chối",RETURNED:"Cần bổ sung"};
function csv(table:string[][],name:string){
  const escape=(v:string)=>'"'+(/^[\s]*[=+@-]/.test(v)?"'":"")+v.replace(/"/g,'""')+'"';
  const text=table.map(row=>row.map(escape).join(",")).join("\r\n");
  const url=URL.createObjectURL(new Blob(["\uFEFF"+text],{type:"text/csv;charset=utf-8"}));
  const a=document.createElement("a");a.href=url;a.download=name+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function Reports({today,admin}:{today:string;admin:boolean}){
  const rights=useRights();
  const [from,setFrom]=useState(today.slice(0,8)+"01");
  const [to,setTo]=useState(new Date(Date.UTC(+today.slice(0,4),+today.slice(5,7),0)).toISOString().slice(0,10));
  const [person,select]=useState("");
  const [mode,choose]=useState(rights["report.meet"]?"owner":rights["report.attend"]?"guest":"personal");
  const [search,filter]=useState("");
  const [state,setState]=useState("");
  const people=useQuery({queryKey:["directory"],queryFn:()=>request<Directory>("directory"),enabled:admin});
  const valid=!!from&&!!to&&from<=to;
  const data=useQuery({queryKey:["report",person,from,to],refetchInterval:10000,
    queryFn:()=>request<ReportRow[]>("ops/report?"+new URLSearchParams({from,to,person})),enabled:valid,retry:false,gcTime:0});
  const personal=mode==="personal",detail=mode==="detail",invited=mode==="guest";
  const rows=(data.data||[]).filter(r=>(personal?r.personal:!r.personal&&(detail?r.own||r.host:invited?r.invited:r.own))&&
    (!state||state===r.state)&&[r.title,r.place,r.organization,r.companions,r.owner,...r.guests.map(g=>g.name)].join(" ").toLowerCase().includes(search.toLowerCase().trim()));
  const active=rows.filter(r=>r.state==="SCHEDULED");
  const count=(f:(r:ReportRow)=>boolean)=>active.filter(f).length;
  const tiles=personal?[["Công việc",active.length],["Đã thực hiện",count(r=>r.completed)],["Chưa thực hiện",count(r=>!r.completed)]]:
    invited?[["Được mời",count(r=>!r.supplemental)],["Bổ sung thực tế",count(r=>r.supplemental)],["Xác nhận",count(r=>r.reply==="Đã xác nhận")],["Từ chối",count(r=>r.reply==="Từ chối")],["Chờ trả lời",count(r=>r.reply==="Chờ phản hồi")],
      ["Đã tham gia",count(r=>r.actual==="Đã tham gia")],["Vắng mặt",count(r=>r.actual==="Vắng mặt")],["Chưa điểm danh",count(r=>r.actual==="Chưa điểm danh")]]:
    [["Đã tổ chức",count(r=>r.occurred)],["Đã lên lịch, chưa xác nhận diễn ra",count(r=>!r.occurred)],["Chờ rà soát",rows.filter(r=>r.state==="PENDING").length]];
  tiles.push(["Đã hủy",rows.filter(r=>r.state==="CANCELLED").length]);
  const head=["Thời gian","Nội dung","Địa điểm","Trạng thái",...personal?["Đơn vị","Làm việc cùng"]:
    detail?["Người tham gia","Thành phần","Phản hồi","Lý do từ chối","Điểm danh","Lý do vắng mặt"]:invited?["Đăng ký","Phản hồi","Lý do từ chối","Điểm danh","Lý do vắng mặt"]:["Đăng ký","Đã mời","Xác nhận","Đã tham gia","Vắng mặt"]];
  const lines=rows.flatMap(r=>{
    const status=r.state!=="SCHEDULED"?states[r.state]:r.personal?r.completed?"Đã thực hiện":"Kế hoạch":r.occurred?"Đã diễn ra":"Đã lên lịch";
    const base=[span(r),r.title,r.place,status||r.state];
    if(personal)return [[...base,r.organization,r.companions]];
    if(detail)return r.guests.length?r.guests.map(g=>[...base,g.name,g.reply==="Chủ tịch đăng ký"?"Người đăng ký":g.extra?"Bổ sung":g.required?"Bắt buộc":"Mời ban đầu",g.reply,g.reason||"",g.actual,g.absenceReason]):[[...base,"—","—","—","—","—","—"]];
    if(invited)return [[...base,r.owner,r.reply,r.reason||"",r.actual,r.absenceReason]];
    const n=(label:string)=>String(r.guests.filter(g=>g.actual===label).length);
    return [[...base,r.owner,String(r.guests.filter(g=>!g.supplemental&&g.reply!=="Chủ tịch đăng ký").length),String(r.guests.filter(g=>g.reply==="Đã xác nhận").length),n("Đã tham gia"),n("Vắng mặt")]];
  });
  return <div className="schedule meetings ops">
    <small>ĐIỀU HÀNH / THỐNG KÊ</small><h1>Báo cáo</h1>
    <article>
      <div className="actions">{[["owner","Tôi đăng ký"],["guest","Được mời"],["detail","Chi tiết từng cuộc họp"],["personal","Lịch làm việc"]].filter(([k])=>rights[k==="personal"?"report.work":k==="owner"?"report.meet":"report.attend"]).map(([key,label])=>
        <button key={key} className={mode===key?"solid":""} onClick={()=>{choose(key);filter("");setState("")}}>{label}</button>)}</div>
      <div className="filters">
        <label>Từ ngày<input type="date" value={from} onChange={v=>setFrom(v.target.value)}/></label>
        <label>Đến ngày<input type="date" value={to} onChange={v=>setTo(v.target.value)}/></label>
        <label>Trạng thái<select value={state} onChange={v=>setState(v.target.value)}><option value="">Tất cả</option>
          {Object.entries(states).filter(([k])=>!personal||["SCHEDULED","CANCELLED"].includes(k)).map(([k,v])=><option key={k} value={k}>{k==="SCHEDULED"?"Lịch chính thức":v}</option>)}</select></label>
      </div>
      {admin&&<Select showSearch optionFilterProp="label" style={{width:"100%"}} value={person} onChange={select}
        options={[{value:"",label:"Dữ liệu của tôi"},...(people.data?.people.map(p=>({value:p.id,label:p.name+" · "+p.company+" · "+p.department}))||[])]}/>}
      {admin&&<p>Tìm tên, công ty hoặc ban để chọn người cần xem báo cáo.</p>}
      <label>Lọc nội dung, địa điểm, đơn vị hoặc người tham gia<input value={search} onChange={v=>filter(v.target.value)}/></label>
      {!valid?<p role="alert">Kiểm tra khoảng ngày.</p>:data.isLoading?<Spin/>:data.isError?<p role="alert">{data.error.message}</p>:<>
        <div className="tiles">{tiles.map(([k,v])=><div key={k}>{k}<strong>{v}</strong></div>)}</div>
        <div className="actions"><button onClick={()=>data.refetch()}>Làm mới</button><button className="solid" hidden={!rights["report.csv"]} disabled={!lines.length} onClick={()=>csv([head,...lines],"Miza-"+mode+"-"+from+"-"+to)}>Xuất CSV</button>
          <button hidden={!rights["report.print"]} onClick={()=>window.print()}>In / PDF</button></div>
        <p>{lines.length} dòng · Giờ Việt Nam. {personal?"":"Số người mời không tính người đăng ký. Điểm danh bao gồm Chủ tịch đăng ký. Điểm danh cập nhật sau mỗi lần ghi nhận."}</p>
        <div className="scroll"><table><thead><tr>{head.map(h=><th key={h}>{h}</th>)}</tr></thead>
          <tbody>{lines.map((line,i)=><tr key={i}>{line.map((v,j)=><td key={j}>{v||"—"}</td>)}</tr>)}</tbody></table></div>
        {!lines.length&&<p>Không có dữ liệu phù hợp.</p>}
      </>}
    </article>
  </div>
}
