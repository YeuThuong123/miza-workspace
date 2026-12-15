import {useEffect,useState} from "react";
import {Button,Modal,Alert} from "antd";
import {Palette,Check,Snowflake} from "lucide-react";
import {useQueryClient} from "@tanstack/react-query";
import {request} from "./schedule";
export type Theme="miza"|"christmas";
export function Brand(){
  return <span className="mizaLogo" role="img" aria-label="Miza"/>;
}
export function ThemePicker({saved}:{saved?:Theme}){
  const cache=useQueryClient();
  const [guest,choose]=useState<Theme>("christmas");
  const current=saved??guest;
  const [open,show]=useState(false),[busy,wait]=useState(false),[error,warn]=useState("");
  const [draft,preview]=useState<Theme>(current);
  useEffect(()=>{
    if(!saved)try{if(localStorage.getItem("miza.login.theme")==="miza")choose("miza")}catch{}
  },[saved]);
  useEffect(()=>{document.documentElement.dataset.theme=open?draft:current},[current,open,draft]);
  async function apply(){
    wait(true);warn("");
    try{
      if(saved){
        await request("profile/theme",{theme:draft});
        await cache.cancelQueries({queryKey:["overview"]});
        cache.setQueriesData<{theme:Theme}|null>({queryKey:["overview"]},data=>data?{...data,theme:draft}:data);
      }else choose(draft);
      try{localStorage.setItem("miza.login.theme",draft)}catch{if(!saved)warn("Trình duyệt đang chặn lưu lựa chọn.")}
      show(false);
    }catch(e){warn(e instanceof Error?e.message:"Không thể lưu giao diện.")}
    finally{wait(false)}
  }
  return <>
    <button type="button" title="Chọn giao diện" aria-label="Chọn giao diện" className={"themeTrigger"+(saved?"":" guestTrigger")} onClick={()=>{warn("");preview(current);show(true)}}>
      <Palette size={18}/><span>Giao diện</span>
    </button>
    <Modal open={open} title="Chọn giao diện" width={534} centered onCancel={()=>{if(!busy)show(false)}}
      footer={<><Button disabled={busy} onClick={()=>show(false)}>Hủy</Button><Button loading={busy} type="primary" onClick={apply}>Áp dụng</Button></>}>
      <p>{saved?"Lựa chọn được lưu theo tài khoản trên các thiết bị.":"Lựa chọn cho màn hình đăng nhập trên trình duyệt này."}</p>
      <div className="themeOptions">
        {(["miza","christmas"] as const).map(t=><button key={t} type="button" disabled={busy} aria-pressed={draft===t} onClick={()=>preview(t)}>
          <span className={"themeSample "+t}><Brand/></span>
          <span>{t==="christmas"?<><Snowflake size={16}/>Giáng sinh</>:"Miza"}{draft===t&&<Check size={17}/>}</span>
        </button>)}
      </div>
      {error&&<Alert type="warning" message={error}/>}
    </Modal>
  </>
}
