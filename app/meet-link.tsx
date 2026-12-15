import {useState} from "react";

export function MeetLink({url,compact=false}:{url?:string|null;compact?:boolean}){
  const [status,setStatus]=useState("");
  if(!url||!/^https:\/\/meet\.google\.com\//i.test(url))return null;
  async function copy(value:string){
    try{
      await navigator.clipboard.writeText(value);
      setStatus("Đã sao chép đường dẫn");
    }catch{
      setStatus("Hãy chọn đường dẫn bên dưới để sao chép.");
    }
  }
  return <div className={compact?"meetAccess compact":"meetAccess"}>
    <a className="meetJoin" href={url} target="_blank" rel="noopener noreferrer">Tham gia Google Meet ↗</a>
    {!compact&&<>
      <button type="button" onClick={()=>copy(url)}>Sao chép link</button>
      {status&&<small role="status">{status}</small>}
      <a className="meetAddress" href={url} target="_blank" rel="noopener noreferrer">{url}</a>
    </>}
  </div>;
}
