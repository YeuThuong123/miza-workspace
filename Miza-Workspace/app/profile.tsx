import {FormEvent,useState} from "react";
import {useQuery,useQueryClient} from "@tanstack/react-query";
import {Button,Input,Alert,Tag} from "antd";
import {request} from "./schedule";

type Rename={id:string;applicantId:string;oldName:string;newName:string;status:string;note:string|null};
const errorText=(e:unknown)=>e instanceof Error?e.message:"Không lưu được thay đổi.";
export function Profile({email}:{email:string}){
  const [busy,setBusy]=useState(false),[error,fail]=useState("");
  const [password,mode]=useState(false);
  const last=useQuery({queryKey:["profile",email],queryFn:()=>request<{latest:Rename|null}>("profile/name"),refetchInterval:10000,gcTime:0});
  const latest=last.data?.latest;
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const form=e.currentTarget;
    const data=Object.fromEntries(new FormData(form));
    fail("");setBusy(true);
    try{
      if(password){
        if(data.password!==data.confirm)throw Error("Hai mật khẩu mới không khớp.");
        await request("auth/password",data);
        form.reset();
        window.alert("Đã đổi mật khẩu và kết thúc mọi phiên. Vui lòng đăng nhập lại.");
        location.reload();
      }else{
        await request("profile/name",data);
        form.reset();await last.refetch();
      }
    }catch(e){fail(errorText(e))}finally{setBusy(false)}
  }
  return <div className="profile95">
    <span>{email}</span>
    <div className="profileActions">{["Tên hiển thị","Đổi mật khẩu"].map((label,i)=>
      <Button key={label} disabled={busy} type={password===!!i?"primary":"default"} onClick={()=>{mode(!!i);fail("")}}>{label}</Button>)}</div>
    {error&&<Alert message={error} type="error"/>}
    {password?<form key="password" onSubmit={submit}>
      <label>Mật khẩu hiện tại<Input.Password required name="current" autoComplete="current-password" maxLength={128}/></label>
      <label>Mật khẩu mới (8–128 ký tự)<Input.Password required name="password" autoComplete="new-password" minLength={8} maxLength={128}/></label>
      <label>Nhập lại mật khẩu mới<Input.Password required name="confirm" autoComplete="new-password" minLength={8} maxLength={128}/></label>
      <small>Đổi mật khẩu sẽ đăng xuất tất cả thiết bị.</small>
      <Button htmlType="submit" type="primary" loading={busy}>Lưu mật khẩu mới</Button>
    </form>:<>
      {last.isError&&<Button onClick={()=>last.refetch()}>Tải lại yêu cầu</Button>}
      {latest&&<Alert type={latest.status==="PENDING"?"info":latest.status==="APPROVED"?"success":"warning"}
        message={(latest.status==="PENDING"?"Chờ quản trị viên duyệt":latest.status==="APPROVED"?"Đã duyệt":"Đã từ chối")+" · "+latest.newName}
        description={latest.note}/>}
      {last.data&&latest?.status!=="PENDING"&&<form key="rename" onSubmit={submit}>
        <label>Tên hiển thị mới<Input required name="name" maxLength={120} placeholder="Nhập họ và tên"/></label>
        <small>Tên hiện tại được giữ đến khi quản trị viên duyệt.</small>
        <Button type="primary" htmlType="submit" loading={busy}>Gửi yêu cầu đổi tên</Button>
      </form>}
    </>}
  </div>
}

export function NameReviews({actor}:{actor:string}){
  const cache=useQueryClient();
  const rows=useQuery({queryKey:["pendingNames"],queryFn:()=>request<(Rename&{applicant:{email:string}})[]>("admin/names"),refetchInterval:10000,gcTime:0});
  const [busy,setBusy]=useState(false),[message,show]=useState("");
  async function decide(r:Rename,approve:boolean){
    const note=approve?"":prompt("Nhập lý do từ chối đổi tên");
    if(note===null||approve&&!confirm("Duyệt đổi tên từ "+r.oldName+" thành "+r.newName+"?"))return;
    if(!approve&&(!note.trim()||note.length>500))return show("Cần nhập lý do từ 1 đến 500 ký tự.");
    setBusy(true);
    try{
      await request("admin/names/"+r.id,{status:approve?"APPROVED":"REJECTED",note});
      show(approve?"Đã duyệt tên mới.":"Đã từ chối yêu cầu.");
      await Promise.all(["pendingNames","admin","directory","meetings","report"].map(k=>cache.invalidateQueries({queryKey:[k]})));
    }catch(e){show(errorText(e))}finally{setBusy(false)}
  }
  return <section className="review95">
    <strong>Yêu cầu đổi tên <Tag color="purple">{rows.data?.length??"…"}</Tag></strong>
    {message&&<p role="status">{message}</p>}
    {rows.isError&&<Button onClick={()=>rows.refetch()}>Tải lại</Button>}
    {rows.data?.map(r=><div key={r.id} className="profileActions">
      <span>{r.applicant.email}<br/><b>{r.oldName} → {r.newName}</b></span>
      {actor===r.applicantId?<span>Cần Admin khác duyệt</span>:<>
        <Button type="primary" disabled={busy} onClick={()=>decide(r,true)}>Duyệt</Button>
        <Button danger disabled={busy} onClick={()=>decide(r,false)}>Từ chối</Button></>}
    </div>)}
  </section>
}
