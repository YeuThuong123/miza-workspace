export function isMeet(link:string) {
  try {
    const url=new URL(link);
    return url.origin==="https://meet.google.com" && !url.username && !url.password &&
      /^\/(?:[a-z]{3}-[a-z]{4}-[a-z]{3}|lookup\/[\w-]+)\/?$/i.test(url.pathname);
  } catch { return false; }
}

type MeetingLink = {
  kind:string; state:string; deletedAt:Date|null; end:Date;
  link:string|null; room:{meetLink:string|null}|null;
};
export function joinLink(event:MeetingLink,related:boolean,rights:Record<string,string>){
  if(!related||!rights["meeting.read"]||!rights["attendance.join"]||
    event.deletedAt||event.state!=="SCHEDULED"||!["DIRECT","HYBRID","ONLINE"].includes(event.kind))return null;
  // Older in-person meetings were stored without a link.
  const value=event.link||(event.kind!=="ONLINE"&&event.end>new Date()?event.room?.meetLink:null);
  return value&&isMeet(value)?value:null;
}
