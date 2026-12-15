import {createContext,useContext,useState,Fragment} from "react";
import {Select,Modal,Spin} from "antd";
import {useQuery,useQueryClient} from "@tanstack/react-query";
import {request} from "./schedule";
import {Unit,ancestors} from "./organization";
import "./access.css";

import {useRights,roleNames} from "./rights";
const levels:Record<string,string>={"0":"Không cấp",P:"Cá nhân",R:"Liên quan",D:"Đơn vị",A:"Toàn hệ thống",Y:"Cho phép",H:"Chủ trì",O:"Người đăng ký",L:"Theo phân công",U:"Theo ủy quyền",B:"Rảnh / bận",I:"Người được mời",F:"Theo quyền xem"};
const routes:Record<string,string>={CHAIR:"Lịch Chủ tịch",CEO:"Lịch Tổng Giám đốc",COORDINATE:"Xung đột KHĐH"};
type Row={key:string;label:string;defaults:string;group:string;choices:string;levels:string[][]};
type Matrix={catalog:Row[];roles:string[]};
type State={role:string;scope:string;routes:string[];rights:Record<string,string>};
type Snapshot=State&{fullAdmin?:boolean;grants:string[];effective:Record<string,string>};
type Profile=Snapshot&{revision:number;history:{id:string;at:string;actor:string;reason:string;previous:Snapshot;updated:Snapshot}[]};
type User={id:string;person:{name:string};email:string;verified:boolean;locked:boolean;department:string};
export function Access({users,units,actor,initial,back}:{users:User[];units:Unit[];actor:string;initial:string;back:()=>void}){
 const [id,pick]=useState(initial||users.find(u=>u.verified&&u.id!==actor)?.id||actor);
 const user=users.find(u=>u.id===id);
 const matrix=useQuery({queryKey:["access-matrix"],queryFn:()=>request<Matrix>("admin/access"),retry:false});
 const account=useQuery({queryKey:["access",id],queryFn:()=>request<Profile>("admin/access/"+id),retry:false,refetchOnWindowFocus:false,gcTime:0});
 const [dirty,mark]=useState(false);
 const [message,show]=useState("");
 function leave(fn:()=>void){if(!dirty||confirm("Bỏ các thay đổi chưa lưu?")){mark(false);show("");fn()}}
 return <div className="schedule permissions">
   <button onClick={()=>leave(back)}>← Quản trị / Người dùng</button>
   <h1>Phân quyền chức năng</h1>
   <article><label>Tìm người dùng</label>
    <Select style={{width:"100%"}} showSearch optionFilterProp="label" value={id} disabled={account.isFetching}
      onChange={v=>leave(()=>pick(v))} options={users.map(u=>({value:u.id,label:u.person.name+" · "+u.email+(u.id===actor?" · Bạn":u.locked?" · Đã khóa":!u.verified?" · Chưa xác thực":"")}))}/>
    {message&&<p role="status">{message}</p>}
    {account.isError||matrix.isError?<button onClick={()=>{account.refetch();matrix.refetch()}}>Không tải được quyền. Thử lại</button>:
      !account.data||!matrix.data||!user?<Spin/>:
      <Editor key={id+"-"+account.data.revision} user={user} units={units} original={account.data} matrix={matrix.data}
        locked={actor===id||!user.verified} mark={mark} show={show}/>}
   </article>
 </div>
}
function Editor({user,units,original,matrix,locked,mark,show}:{user:User;units:Unit[];original:Profile;matrix:Matrix;locked:boolean;mark:(v:boolean)=>void;show:(s:string)=>void}){
 const adminRights=useRights();
 const [draft,set]=useState<State>({role:original.role,scope:original.scope,routes:original.routes,rights:original.rights});
 const [compare,view]=useState(false),[group,filter]=useState(""),[query,find]=useState(""),[mode,status]=useState("");
 const [modal,open]=useState(""),[reason,describe]=useState(""),[busy,wait]=useState(false),[error,fail]=useState("");
 const cache=useQueryClient(),{roles,catalog}=matrix;
 const role=roles.indexOf(draft.role);
 const base=(r:Row,d:State)=>r.defaults[roles.indexOf(d.role)];
 const full=original.fullAdmin&&draft.role==="ADMIN";
 const value=(r:Row,d:State)=>original.fullAdmin&&d.role==="ADMIN"?(original.effective[r.key]??"0"):d.rights[r.key]??base(r,d);
 const level=(r:Row,d:State)=>levels[value(r,d)]||"Không cấp";
 const path=(id:string)=>ancestors(units,id).reverse().map(u=>u.name).join(" / ")||"Theo hồ sơ";
 const routeLabel=(d:State)=>d.routes.map(k=>routes[k]).sort().join(", ")||"Chưa phân công";
 const diff=(a:State,b:State)=>{
   const lines:string[]=[];
   if(a.role!==b.role)lines.push(roleNames[a.role]+" → "+roleNames[b.role]);
   if(a.scope!==b.scope)lines.push(path(a.scope)+" → "+path(b.scope));
   if(routeLabel(a)!==routeLabel(b))lines.push(routeLabel(a)+" → "+routeLabel(b));
   for(const r of catalog)if(value(r,a)!==value(r,b)||a.rights[r.key]!==b.rights[r.key])
     lines.push(r.label+" · "+level(r,a)+" → "+level(r,b)+(b.rights[r.key]?" (riêng)":" (theo vai trò)"));
   return lines;
 };
 function applied(r:Row){
   if(!r.choices)return "—";
   const v=value(r,draft);
   if(v==="0")return levels[v];
   const prefix=r.key.split(".")[0];
   const parent:Record<string,string>={work:"work.read",rooms:"rooms.read",meeting:"meeting.read",attendance:"meeting.read",coord:"coord.queue"};
   const main=catalog.find(c=>c.key===parent[prefix]);
   if(main&&value(main,draft)==="0")return "Đã chặn phân hệ";
   if(v==="L"&&!draft.routes.length&&value(catalog.find(c=>c.key==="priority.proxy")!,draft)!=="U")return "Chưa phân công";
   if(v==="U"&&r.key!=="priority.proxy"&&value(catalog.find(c=>c.key==="priority.proxy")!,draft)!=="U")return "Thiếu ủy quyền";
   return level(r,draft);
 }
 const changes=diff(original,draft);
 const patch=(fields:Partial<State>)=>{const next={...draft,...fields};set(next);mark(!!diff(original,next).length);show("");fail("")};
 const rows=catalog.filter(r=>(!group||group===r.group)&&(r.key+" "+r.label+" "+r.group).toLowerCase().includes(query.trim().toLowerCase())&&
   (compare||!mode||(mode==="custom"?r.key in draft.rights:mode==="on"?value(r,draft)!=="0":mode==="off"?value(r,draft)==="0":value(r,draft)!==value(r,original)||draft.rights[r.key]!==original.rights[r.key])));
 async function submit(){
   if(locked||!reason.trim()||busy)return;
   wait(true);fail("");
   try{
     await request("admin/access/"+user.id,{...draft,revision:original.revision,reason:reason.trim()});
     mark(false);open("");show("Đã cập nhật quyền. Người dùng cần đăng nhập lại.");
     await Promise.all(["access","admin"].map(k=>cache.invalidateQueries({queryKey:[k]})));
   }catch(e){fail(e instanceof Error?e.message:"Không lưu được quyền.")}finally{wait(false)}
 }
 return <>
   {locked&&<p role="status">Chỉ xem. Không tự thay đổi quyền hoặc cấp quyền cho tài khoản chưa xác thực.</p>}
   <div className="permsGrid">
    <label>Vai trò chính<select disabled={locked} value={draft.role} onChange={e=>{
      if(confirm("Đổi vai trò sẽ đặt lại quyền riêng, phạm vi và phân công cũ. Tiếp tục?"))patch({role:e.target.value,rights:{},scope:"",routes:[]})}}>
      {roles.map(k=><option key={k} value={k}>{roleNames[k]}</option>)}</select></label>
    <label>Phạm vi đơn vị<select disabled={full||locked||!["ADMIN","LEADER"].includes(draft.role)} value={draft.scope} onChange={e=>patch({scope:e.target.value})}>
      <option value="">Theo hồ sơ · {path(user.department)}</option>
      {units.filter(u=>["COMPANY","SITE","DEPARTMENT","TEAM"].includes(u.kind)&&ancestors(units,u.id).every(n=>n.active)).map(u=><option key={u.id} value={u.id}>{path(u.id)}</option>)}
    </select></label>
   </div>
   {["CHAIR_ASSISTANT","COORDINATOR"].includes(draft.role)&&<fieldset><legend>Ủy quyền của Chủ tịch</legend>
    <label><input type="checkbox" disabled={locked} checked={value(catalog.find(r=>r.key==="priority.proxy")!,draft)==="U"}
      onChange={e=>{const rights={...draft.rights};for(const k of ["priority.proxy","priority.keep","priority.cancel"])rights[k]=e.target.checked?"U":"0";patch({rights})}}/> Tạo thay, giữ hoặc hủy lịch theo chỉ đạo Chủ tịch</label>
    <small>Có thể giới hạn từng thao tác tại mục 05. Chức danh không tự cấp quyền.</small></fieldset>}
   {full&&<p role="status">Toàn quyền trên các chức năng đã triển khai · Phạm vi toàn công ty · Tạo thay Chủ tịch theo chỉ đạo. Quyền cố định theo tài khoản khi giữ vai trò Admin.</p>}
   {!full&&original.role==="ADMIN"&&original.grants.some(g=>["PROXY","DIRECT_CHAIR"].includes(g))&&<p role="status">Tài khoản có phân công điều phối cũ · {original.grants.join(", ")}. Quyền ưu tiên được giữ riêng khi thay đổi tuyến điều phối.</p>}
   <div className="actions"><button className={!compare?"solid":""} onClick={()=>view(false)}>Quyền cá nhân</button>
    <button className={compare?"solid":""} onClick={()=>view(true)}>So sánh vai trò</button>
    {adminRights["admin.audit"]&&<button onClick={()=>open("history")}>Nhật ký ({original.history.length})</button>}</div>
   <div className="permsGrid filters91">
    <input aria-label="Tìm chức năng" value={query} onChange={e=>find(e.target.value)} placeholder="Tìm chức năng hoặc mã quyền"/>
    <select aria-label="Chọn phân hệ" value={group} onChange={e=>filter(e.target.value)}><option value="">Tất cả phân hệ</option>{Array.from(new Set(catalog.map(r=>r.group))).map(g=><option key={g}>{g}</option>)}</select>
    <select disabled={compare} aria-label="Lọc trạng thái" value={compare?"":mode} onChange={e=>status(e.target.value)}>
      <option value="">Tất cả trạng thái</option><option value="on">Đang cấp</option><option value="off">Không cấp</option><option value="custom">Quyền riêng</option><option value="changed">Vừa thay đổi</option>
    </select>
   </div>
   <p>{rows.length}/{catalog.length} chức năng · {compare?"Quyền mặc định của từng vai trò":"Quyền riêng thay thế mặc định. Tác vụ phụ thuộc quyền vào phân hệ và vai trò trong từng cuộc họp."}</p>
   <div className="matrix91"><table><thead><tr><th>Chức năng</th>{(compare?roles.map(k=>roleNames[k]):["Mặc định","Điều chỉnh riêng","Áp dụng"]).map(k=><th key={k}>{k}</th>)}</tr></thead>
    <tbody>{rows.map((r,i)=>{
      const allowed=r.levels[role],v=value(r,draft),changed=draft.rights[r.key]!==original.rights[r.key]||v!==value(r,original);
      return <Fragment key={r.key}>
        {r.group!==rows[i-1]?.group&&<tr><td className="category91" colSpan={compare?roles.length+1:4}>{r.group}</td></tr>}
        <tr className={!compare&&changed?"changed91":""}><td>{r.label}<small>{r.key}</small></td>
        {compare?roles.map((k,j)=><td className={j===role?"current91":""} key={k}>{r.choices?levels[r.defaults[j]]:"—"}</td>):
        <><td>{levels[base(r,draft)]}</td><td>{full&&r.choices?<strong>Toàn quyền</strong>:allowed.length?<select aria-label={r.label} value={draft.rights[r.key]??""} disabled={locked||busy}
          onChange={e=>{const rights={...draft.rights};if(e.target.value)rights[r.key]=e.target.value;else delete rights[r.key];patch({rights})}}>
          <option value="">Theo vai trò</option><option value="0">Thu hồi</option>{allowed.map(l=><option key={l} value={l}>{levels[l]}</option>)}</select>:
          <small>{r.choices?"Giới hạn vai trò":"Chưa hỗ trợ"}</small>}</td>
        <td className={v==="0"?"denied91":"granted91"}>{applied(r)}
        {!full&&draft.rights[r.key]&&<small>Quyền riêng</small>}</td></>}
        </tr></Fragment>})}</tbody></table>
        {!rows.length&&<p>Không có chức năng phù hợp.</p>}
   </div>
   <div className="actions"><strong>{changes.length} thay đổi</strong>
    <button disabled={full||locked||busy||!Object.keys(draft.rights).length} onClick={()=>patch({rights:{}})}>Khôi phục theo vai trò</button>
    <button disabled={!changes.length||busy} onClick={()=>patch({role:original.role,scope:original.scope,routes:original.routes,rights:original.rights})}>Hủy thay đổi</button>
    <button className="solid" disabled={locked||busy||!changes.length} onClick={()=>{describe("");open("review")}}>Xem lại và lưu</button>
   </div>
   <Modal open={!!modal} onCancel={()=>!busy&&open("")} title={(modal==="history"?"Nhật ký · ":"Xác nhận thay đổi · ")+user.person.name} footer={null}>
    {modal==="history"?original.history.length?original.history.map(l=><details key={l.id}><summary>{new Date(l.at).toLocaleString("vi-VN")} · {l.actor}</summary><p>{l.reason}</p>{diff(l.previous,l.updated).map(t=><p key={t}>{t}</p>)}</details>):"Chưa có thay đổi.":<>
      <p>{user.email}</p>{changes.map(t=><p key={t}>{t}</p>)}
      <label>Lý do thay đổi (bắt buộc)<textarea style={{width:"100%"}} rows={3} maxLength={500} value={reason} onChange={e=>describe(e.target.value)}/></label>
      <p>Thao tác này sẽ đăng xuất tài khoản được cập nhật khỏi mọi phiên.</p>
      {error&&<p role="alert">{error}</p>}
      <div className="actions schedule"><button disabled={busy} onClick={()=>open("")}>Quay lại</button><button className="solid" disabled={busy||!reason.trim()} onClick={submit}>Xác nhận lưu</button></div>
    </>}
   </Modal>
 </>
}
