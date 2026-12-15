import {MeetLink} from "./meet-link";
import {useRights} from "./rights";
import {Tracking} from "./operations";
import { useState, FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Select, Spin } from "antd";
import {
  request,
  Item,
  Directory,
  Availability,
  Times,
  clock,
  dateKey,
  useSave,
} from "./schedule";
const modes = { DIRECT: "Trực tiếp", ONLINE: "Trực tuyến", HYBRID: "Kết hợp" };
const statuses = {
  RETURNED:"Cần bổ sung", REJECTED:"Đã từ chối",
  PENDING: "Chờ rà soát ưu tiên",
  SCHEDULED: "Đã chốt",
  CANCELLED: "Đã hủy",
};
type Saved={id:string;state:string;sent:number;blocked:number};
function counts(m:Meeting) {
  if(["RETURNED","REJECTED"].includes(m.state))return statuses[m.state];
  if(m.state==="PENDING") return "Chờ rà soát ưu tiên · chưa gửi lời mời";
  if(m.state==="CANCELLED") return "Đã hủy";
  const active=m.guests.filter(g=>!g.blocked&&!g.supplemental);
  const total=(reply:string)=>active.filter(g=>g.reply===reply).length;
  return total("ACCEPTED")+" xác nhận · "+total("PENDING")+" chờ · "+total("DECLINED")+" từ chối"+
    (m.guests.some(g=>g.blocked)?" · "+m.guests.filter(g=>g.blocked).length+" chưa gửi":"");
}
type Meeting = {
  priority:boolean;occurred:boolean;escalated:boolean;decision:string|null;route:string|null;
  ownerChair:boolean;plannedEnd:string|null;requesterId?:string|null;requester?:string;requestedAt?:string;hostId:string; actor:string; ownerId:string;
  phase:"before"|"live"|"after";
  finalizedAt:string|null;
  attendance:{personId:string;markedAt:string;absenceReason:string|null;present:boolean;markedBy:string}[];
  id: string;
  revision: number;
  mine: boolean;
  owner: string;
  title: string;
  description: string;
  kind: keyof typeof modes;
  state: keyof typeof statuses;
  start: string;
  end: string;
  roomId: string | null;
  place: string | null;
  link: string | null; editLink?:string|null;
  urgentReason: string | null;
  cancelReason: string | null;
  guests: {
    isChair:boolean;addedAt:string|null;declineReason:string|null;supplemental:boolean;
    id: string;
    name: string;
    required: boolean;
    blocked: boolean;
    reply: "ACCEPTED" | "DECLINED" | "PENDING";
  }[];
};
function when(m: Meeting) {
  return (
    dateKey(m.start).split("-").reverse().join("/") +
    " · " +
    clock(m.start) +
    "–" +
    clock(m.end)
  );
}
export function Meetings({
  today,
  initial,
  invited,priority,deep,startMeeting,
}: {
  priority:boolean;deep:string;startMeeting:boolean;
  today: string;
  initial?: Pick<Item,"id"|"kind"> | Item;
  invited: boolean;
}) {
  const rights=useRights();
  const source = initial?.kind === "PERSONAL" && "companions" in initial ? initial : undefined;
  const [editing, edit] = useState<Meeting | null | undefined>(
    source||priority||startMeeting ? null : undefined,
  );
  const [selected, select] = useState(source ? undefined : initial?.id||deep||undefined);
  const [priorityForm,setPriorityForm]=useState(priority);
  const [tab,setTab]=useState(invited?"pending":"all");
  const [recent,pin]=useState("");
  const [search, filter] = useState("");
  const [date, setDate] = useState("");
  const { save, busy, notice, notify } = useSave();
  const list = useQuery({
    queryKey: ["meetings"],
    queryFn: () => request<Meeting[]>("meetings"),
    refetchInterval: 5000,
    gcTime: 0,
  });
  const rows=list.data||[];
  const pendingForMe=(m:Meeting)=>m.state==="SCHEDULED"&&m.phase!=="after"&&
    m.guests.some(g=>g.id===m.actor&&!g.blocked&&g.reply==="PENDING");
  const tabs=invited?
    [["pending","Chờ phản hồi"],["received","Tất cả lời mời"]]:
    [["all","Tất cả"],["host","Tôi chủ trì"],["mine","Tôi đăng ký"]];
  const matches=(m:Meeting,k:string)=>k==="pending"?pendingForMe(m):k==="received"?m.guests.some(g=>g.id===m.actor&&!g.blocked):
    k==="host"?m.hostId===m.actor:k==="mine"?m.mine:true;
  const records=rows.filter(m=>matches(m,tab)&&(!date||dateKey(m.start)===date)&&
    (m.title+" "+m.owner).toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a,b)=>Number(b.id===recent)-Number(a.id===recent)||
      Number(a.phase==="after")-Number(b.phase==="after")||
      (a.phase==="after"?-1:1)*(Date.parse(a.start)-Date.parse(b.start)));
  const current=rows.find(m=>m.id===selected);
  const [decline,setDecline]=useState<string|null>(null);
  const myInvite=current?.guests.find(g=>g.id===current.actor&&!g.blocked);
  const myReply=current?.guests.find(g=>g.id===current.actor&&!g.blocked)?.reply;
  function reply(choice:"ACCEPTED"|"DECLINED"){
    if(!current)return;
    const reason=choice==="DECLINED"?decline?.trim()||"":"";
    if(reason===null)return;
    if(choice==="DECLINED"&&(!reason.trim()||reason.length>500))return notify("Cần nhập lý do từ chối, tối đa 500 ký tự.");
    save("meetings/"+current.id+"/reply",{revision:current.revision,reply:choice,reason},
      choice==="ACCEPTED"?"Bạn đã xác nhận tham dự.":"Bạn đã từ chối lời mời.",
      ()=>{setDecline(null);if(invited)setTab("received");});
  }
  function back() {
    setDecline(null);
    setPriorityForm(false);edit(undefined);
    select(undefined);
    notify("");
    window.scrollTo(0, 0);
  }
  if (editing !== undefined)
    return (
      <Registration
        key={editing?.id || "new"}
        today={today}
        source={source}
        old={editing} priority={editing?.priority??priorityForm}
        back={back}
        done={(result) => {
          back(); setTab("all"); pin(result.id);
          filter("");
          setDate("");
          notify(result.state==="PENDING"?"Đã lưu. Mở Ưu tiên Chủ tịch để xử lý lịch trùng. Chưa phát hành lời mời.":
            "Đã lưu cuộc họp. Đã gửi lời mời trên Miza tới "+result.sent+" người."+
            (result.blocked?" Có "+result.blocked+" người trùng lịch chưa được mời.":""));
        }}
      />
    );
  return (
    <div className="schedule meetings">
      <small>02 / LÀM VIỆC</small>
      <h1>{invited ? "Lời mời họp" : "Cuộc họp"}</h1>
      {notice && <p role="status">{notice}</p>}
      {list.isError ? (
        <button onClick={() => list.refetch()}>Tải lại cuộc họp</button>
      ) : list.isLoading ? (
        <Spin />
      ) : current ? (
        <article>
          <button onClick={back}>← Danh sách</button>
          <p>
            {statuses[current.state]} · {modes[current.kind]}
          </p>
          <h2>{current.title}</h2>
          <p>
            {when(current)} · {current.place || "Trực tuyến"}
          </p>
          <p>{current.priority?"Người thực hiện":"Người đăng ký"} · {current.owner}</p>
          {current.priority&&<p role="status">Chủ tịch yêu cầu · {current.requester||"Cần cập nhật"} {current.requestedAt&&" · "+new Date(current.requestedAt).toLocaleString("vi-VN",{timeZone:"Asia/Ho_Chi_Minh"})}</p>}
          {current.decision&&<p role="status">Kết quả · {current.decision}</p>}
          {current.state==="PENDING"&&<p>Đang rà soát lịch trùng trước khi phát hành.</p>}
          <div style={{whiteSpace:"pre-wrap"}}>{current.description}</div>
          <MeetLink url={current.link}/>
          {current.urgentReason && <p>Họp gấp · {current.urgentReason}</p>}
          {current.cancelReason && <p>Lý do hủy · {current.cancelReason}</p>}
          {rights["attendance.reply"]&&myReply&&current.state==="SCHEDULED"&&(current.phase==="before"||current.phase==="live"&&myInvite?.addedAt)&&
            <div className="livePanel">
              <strong>{myReply==="PENDING"?"Bạn có tham dự cuộc họp này?":myReply==="ACCEPTED"?"Bạn đã xác nhận tham dự":"Bạn đã từ chối"}</strong>
              <div className="actions">
                <button className="solid" disabled={busy||decline!==null||myReply==="ACCEPTED"} onClick={()=>reply("ACCEPTED")}>Xác nhận tham dự</button>
                <button className="danger" disabled={busy||decline!==null||myReply==="DECLINED"||(myReply==="ACCEPTED"&&current.phase!=="before")} onClick={()=>setDecline("")}>Từ chối</button>
              </div>
              {decline!==null&&<div className="reasonBox">
                <label>Lý do từ chối (bắt buộc)
                  <textarea autoFocus required rows={3} maxLength={500} value={decline} onChange={e=>setDecline(e.target.value)}
                    placeholder="Ví dụ, tôi có lịch làm việc với khách hàng cùng giờ."/>
                </label>
                <small>{decline.length}/500 · Chủ trì sẽ xem được lý do này trong báo cáo.</small>
                <div className="actions">
                  <button disabled={busy} onClick={()=>setDecline(null)}>Quay lại</button>
                  <button className="danger" disabled={busy||!decline.trim()} onClick={()=>reply("DECLINED")}>Gửi từ chối</button>
                </div>
              </div>}
            </div>}
          {(current.mine||current.actor===current.hostId)&&<p>{counts(current)}</p>}
          {(current.mine||myReply)&&<LivePanel key={current.id} meeting={current}/>}
          <h3>Thành phần ({current.guests.length})</h3>
          {current.guests.map((g) => (
            <div className="person" key={g.id}>
              {g.name} {g.addedAt?"· Bổ sung tại cuộc họp":""} {g.required ? "· Bắt buộc" : ""}
              <span>
                {g.supplemental?"Bổ sung thực tế":current.state === "CANCELLED"
                  ? "Đã hủy"
                  : current.state !== "SCHEDULED"
                    ? "Chưa gửi"
                    : g.blocked
                      ? "Trùng lịch đã nhận · chưa gửi"
                      : {
                          ACCEPTED: "Đã xác nhận",
                          DECLINED: "Từ chối",
                          PENDING: "Chờ phản hồi",
                        }[g.reply]}{g.declineReason&&<p>{g.declineReason}</p>}
              </span>
            </div>
          ))}
          {(current.mine||current.hostId===current.actor)&&<Tracking meeting={current}/>}
          {current.mine && !["CANCELLED","REJECTED"].includes(current.state) &&
            (current.state==="RETURNED"||current.state==="PENDING"||Date.parse(current.start)>Date.now()) && (
              <div className="actions">
                <button
                  className="solid"
                  disabled={busy}
                  hidden={!rights["meeting.edit"]} onClick={() => edit(current)}
                >
                  {current.state==="RETURNED"?"Bổ sung và gửi lại":"Sửa cuộc họp"}
                </button>
                <button
                  className="danger" hidden={!rights["meeting.cancel"]}
                  disabled={busy}
                  onClick={() => {
                    const reason = window.prompt(
                      "Hủy cuộc họp và trả phòng? Nhập lý do nếu có. Bấm OK để xác nhận.",
                    );
                    if (reason !== null)
                      save(
                        "meetings/" + current.id + "/cancel",
                        { reason, revision: current.revision },
                        "Đã hủy cuộc họp.",
                        () => select(undefined),
                      );
                  }}
                >
                  Hủy cuộc họp
                </button>
              </div>
            )}
        </article>
      ) : (
        <>
          <div className="actions">
            {selected&&!current&&<p role="alert">Không thể mở cuộc họp này. Kiểm tra quyền hoặc vào Ưu tiên Chủ tịch để xem đề nghị.</p>}
            {!invited && rights["meeting.create"]&& (
              <button className="solid" onClick={() => edit(null)}>
                + Đăng ký cuộc họp
              </button>
            )}
            <button onClick={() => list.refetch()}>Làm mới</button>
          </div>
          <article>
            <div className="actions">
              {tabs.map(([key,title])=><button key={key} aria-pressed={tab===key} className={tab===key?"solid":""}
                onClick={()=>{setTab(key);notify("");filter("");setDate("")}}>
                {title} ({rows.filter(m=>matches(m,key)).length})</button>)}
            </div>
            <div className="pair">
              <label>
                Tìm kiếm
                <input
                  placeholder="Tên cuộc họp hoặc người đăng ký"
                  value={search}
                  onChange={(e) => filter(e.target.value)}
                />
              </label>
              <label>
                Ngày họp
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </label>
            </div>
            {!records.length && <p>Không có cuộc họp phù hợp.</p>}
            {records.map((m) => (
              <div key={m.id}><button
                className="record"
                onClick={() => {
                  notify("");
                  select(m.id);
                  window.scrollTo(0, 0);
                }}
              >
                <span>{when(m)}</span>
                <span>
                  <strong>{m.id===recent?"Vừa lưu · ":""}{m.title}</strong>
                  {m.hostId===m.actor&&" · Bạn chủ trì"}
                  <br />
                  {m.mine ? "Bạn đăng ký" : m.owner} ·{" "}
                  {m.place || modes[m.kind]}
                  {(m.mine||m.hostId===m.actor)&&<><br/>{counts(m)}</>}
                  {m.state==="SCHEDULED"&&<MyResult meeting={m}/>}{pendingForMe(m)&&<><br/>Chờ bạn xác nhận</>}
                </span>
                <em>
                  {m.phase==="live"&&m.state==="SCHEDULED"?"Đang họp":statuses[m.state]}
                  {m.state === "SCHEDULED" && m.guests.some((g) => g.blocked)
                    ? " · Có người trùng lịch"
                    : ""}
                </em>
              </button><MeetLink url={m.link} compact/></div>
            ))}
          </article>
        </>
      )}
    </div>
  );
}
function Registration({
  today,
  source,
  old,priority,
  back,
  done,
}: {
  today: string;
  source?: Item;
  old: Meeting | null; priority:boolean;
  back: () => void;
  done: (result:Saved) => void;
}) {
  const rights=useRights();
  const base = old || source;
  const [host,setHost]=useState(old&&old.hostId!==old.ownerId?old.hostId:"");
  const [room,setRoom]=useState(old?.roomId||"");
  const [link,setLink]=useState(old?.editLink||old?.link||"");
  const [suggestion]=useState(()=>{
    const now=new Date(Date.now()+7*3600000);
    const hour=now.getUTCHours()+1;
    if(hour>=23) now.setUTCDate(now.getUTCDate()+1);
    const start=hour>=23?9:Math.max(9,hour);
    return {day:now.toISOString().slice(0,10),start:String(start).padStart(2,"0")+":00",
      end:String(start+1).padStart(2,"0")+":00"};
  });
  const [day, setDay] = useState(base ? dateKey(base.start) : suggestion.day);
  const [kind, mode] = useState(old?.kind || "DIRECT");
  const [chairId,chooseChair]=useState(priority&&rights["priority.proxy"]?old?.requesterId||"":"");
  const [manualGuests, setGuests] = useState<string[]>(
    old?.guests.map((g) => g.id) ||
      source?.companions.flatMap((c) => (c.personId ? [c.personId] : [])) ||
      [],
  );
  const guests=chairId?[...new Set([chairId,...manualGuests])]:manualGuests;
  const [required, requirePeople] = useState(
    old?.guests.filter((g) => g.required).map((g) => g.id) || [],
  );
  const { save, notice, notify, busy } = useSave();
  const directory = useQuery({
    queryKey: ["directory"],
    queryFn: () => request<Directory>("directory"),
  });
  const rooms = useQuery({
    queryKey: ["rooms", day],
    queryFn: () => request<Availability>("rooms?day=" + day),
    enabled: !!day && kind !== "ONLINE",
  });
  const hasDefault=kind==="HYBRID"&&rooms.data?.rooms.some(r=>r.id===room&&r.hasMeet);
  const people =
    directory.data?.people.filter((p) => p.id !== directory.data?.actor) || [];
  const pending=priority;
  const chairs=useQuery({queryKey:["priorityChairs"],enabled:priority&&!!rights["priority.proxy"],
    queryFn:()=>request<{id:string;person:{name:string}}[]>("meetings/chairs"),gcTime:0});
  function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!guests.length) return notify("Chọn ít nhất một người tham gia.");
    const f = new FormData(e.currentTarget);
    if(Date.parse(day+"T"+f.get("start")+":00+07:00")<=Date.now())
      return notify("Giờ bắt đầu đã qua. Chọn giờ tương lai theo giờ Việt Nam.");
    if(String(f.get("start"))>=String(f.get("end")))return notify("Giờ kết thúc phải sau giờ bắt đầu.");
    save<Saved>(
      "meetings",
      {
        roomId: "",
        link: "",
        urgentReason: "",
        ...Object.fromEntries(f),
        kind, hostId:host,priority,
        day,
        id: old?.id,
        revision: old?.revision || 0,
        sourceId: source?.id || "",
        guests,
        required,
      },
      "Đã lưu.",
      done,
    );
  }
  return (
    <div className="schedule meetings">
      <button onClick={back}>← Danh sách</button>
      <h1>{old ? "Sửa cuộc họp" : "Đăng ký cuộc họp"}</h1>
      <article>
        <form onSubmit={send}>
          {priority&&<p role="status">Yêu cầu ưu tiên Chủ tịch · rà soát xung đột trước khi phát hành</p>}
          {priority&&rights["priority.proxy"]&&<label>Chủ tịch HĐQT yêu cầu *
            <select required name="requesterId" value={chairId} onChange={e=>{
              const next=e.target.value;
              setGuests(manualGuests.filter(id=>id!==chairId&&id!==next));
              requirePeople(required.filter(id=>id!==chairId));
              if(host===chairId)setHost("");
              chooseChair(next);
            }}>
              <option value="">Chọn Chủ tịch</option>
              {chairs.data?.map(c=><option key={c.id} value={c.id}>{c.person.name}</option>)}
            </select>
            <span>Chủ tịch được tự động thêm vào danh sách mời và điểm danh khi chốt lịch.</span>
            {chairs.data?.length===0&&<p role="alert">Cần tài khoản đang hoạt động có vai trò Chủ tịch.</p>}
            {chairs.isError&&<button type="button" onClick={()=>chairs.refetch()}>Tải lại danh sách</button>}
          </label>}
          {source && (
            <p>
              Lịch cá nhân được giữ nguyên. Chỉ gửi lời mời đến tài khoản nội bộ
              đã chọn. Kiểm tra nội dung trước khi gửi.
            </p>
          )}
          <label>
            Tên cuộc họp *
            <input
              name="title"
              maxLength={250}
              required
              defaultValue={base?.title.slice(0, 250)}
            />
          </label>
          <label>
            Nội dung *
            <textarea
              name="description"
              rows={4}
              required
              maxLength={5000}
              defaultValue={old?.description || source?.title}
            />
          </label>
          <div className="pair">
            <label>
              Ngày họp *
              <input
                type="date"
                value={day}
                min={today}
                required
                onChange={(e) => setDay(e.target.value)}
              />
            </label>
            <label>
              Hình thức
              <select
                value={kind}
                onChange={(e) => mode(e.target.value as Meeting["kind"])}
              >
                {Object.entries(modes).map(([k, v]) => (
                  <option disabled={k!=="DIRECT"&&!rights["meeting.link"]} key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <Times
            start={base ? clock(base.start) : suggestion.start}
            end={base ? clock(base.end) : suggestion.end}
          />
          {kind !== "ONLINE" && (
            <label>
              Phòng họp *
              <select
                key={rooms.data ? day : "loading"}
                required
                name="roomId"
                value={room} onChange={e=>{setRoom(e.target.value);setLink("")}}
              >
                <option value="">
                  {rooms.isError ? "Không tải được phòng" : "Chọn phòng"}
                </option>
                {rooms.data?.rooms
                  .filter(
                    (r) =>
                      r.active &&
                      rooms.data.sites.some(
                        (s) => s.active && s.id === r.siteId,
                      ),
                  )
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}{r.hasMeet?" · Google Meet":""} ·{" "}
                      {rooms.data.sites.find((s) => s.id === r.siteId)?.name}
                    </option>
                  ))}
              </select>
            </label>
          )}
          {kind==="DIRECT"&&rooms.data?.rooms.some(r=>r.id===room&&r.hasMeet)&&<p role="status">Lời mời sẽ kèm đường dẫn Google Meet của phòng này.</p>}
          {kind !== "DIRECT" && (
            <label>
              Google Meet {hasDefault?"· Để trống để dùng link của phòng":"*"}
              <input
                type="url"
                name="link"
                required={!hasDefault}
                value={link} onChange={e=>setLink(e.target.value)}
                placeholder="https://meet.google.com/abc-defg-hij"
              />
            </label>
          )}
          <label>Thành phần tham gia *</label>
          <Select
            mode="multiple"
            style={{ width: "100%" }}
            placeholder="Tìm theo tên hoặc phòng ban"
            optionFilterProp="label"
            loading={directory.isLoading}
            disabled={!rights["meeting.invite"]} value={guests}
            onChange={(ids) => {
              setGuests(ids.filter((id:string)=>id!==chairId));
              if(host!==chairId&&!ids.includes(host)) setHost("");
              requirePeople(required.filter((id) => ids.includes(id)));
            }}
            options={people.map((p) => ({
              value: p.id,
              label: p.name + " · " + p.department + " · " + p.job,
            }))}
          />
          <label>Người chủ trì
            <select disabled={!rights["meeting.host"]} value={host} onChange={e=>setHost(e.target.value)}>
              <option value="">Tôi (người đăng ký)</option>
              {people.filter(p=>guests.includes(p.id)).map(p=><option key={p.id} value={p.id}>{p.name} · {p.department}</option>)}
            </select>
          </label>
          {guests.map((id) => (
            <div key={id} className="person">
              {people.find((p) => p.id === id)?.name ||
                "Tài khoản không khả dụng"}
              <label>
                <input
                  type="checkbox"
                  disabled={id===chairId||!rights["meeting.mandatory"]} checked={id===chairId||required.includes(id)}
                  onChange={(e) =>
                    requirePeople(
                      e.target.checked
                        ? [...required, id]
                        : required.filter((v) => v !== id),
                    )
                  }
                />{" "}
                Bắt buộc
              </label>
            </div>
          ))}
          <label>
            {priority?"Chỉ đạo của Chủ tịch *":"Lý do họp gấp (nếu có)"}
            <input
              name="urgentReason" required={priority}
              maxLength={500}
              defaultValue={old?.urgentReason || ""}
            />
          </label>
          <p>
            {pending
              ? "Đề nghị ưu tiên chưa giữ phòng hoặc phát hành lời mời. Mở Ưu tiên Chủ tịch để rà soát sau khi lưu."
              : "Lời mời sẽ hiển thị trong ứng dụng. Người đã nhận lịch khác trùng giờ sẽ tạm thời chưa nhận lời mời."}
          </p>
          {notice && <p role="alert">{notice}</p>}
          <div className="actions">
            <button className="solid" disabled={busy}>
              {pending ? "Gửi yêu cầu ưu tiên" : old ? "Lưu thay đổi" : "Gửi lời mời"}
            </button>
            <button type="button" disabled={busy} onClick={back}>
              Quay lại
            </button>
          </div>
        </form>
      </article>
    </div>
  );
}

function MyResult({meeting:m}:{meeting:Meeting}){
  const a=m.attendance.find(row=>row.personId===m.actor);
  const g=m.guests.find(row=>row.id===m.actor&&!row.blocked);
  const label=a?(a.present?"Đã tham gia":"Vắng mặt"):g?.reply==="DECLINED"?"Đã từ chối":g?.reply==="ACCEPTED"?"Đã xác nhận":"";
  const reason=a?.present?null:a?.absenceReason||g?.declineReason;
  return label?<span className="myResult">{label}{reason&&" · "+reason}</span>:null;
}

function LivePanel({meeting:m}:{meeting:Meeting}){
  const rights=useRights();
  const [extra,pick]=useState<string>();
  const {save,notice,busy}=useSave();
  const host=m.hostId===m.actor;
  const live=m.phase==="live"&&m.state==="SCHEDULED";
  const directory=useQuery({
    queryKey:["directory"],
    queryFn:()=>request<Directory>("directory"),
    enabled:host&&m.state==="SCHEDULED"&&m.phase!=="before"&&!m.finalizedAt,
  });
  const roster=[{id:m.ownerId,name:m.owner,addedAt:null},...m.guests.filter(g=>!g.blocked&&g.id!==m.ownerId)];
  const chair=roster.find(r=>r.id===m.hostId)?.name||m.owner;
  const [draft,setDraft]=useState<string>();
  const self=m.attendance.find(a=>a.personId===m.actor);
  const explanation=self?.absenceReason||m.guests.find(g=>g.id===m.actor)?.declineReason||"";
  const present=m.attendance.filter(a=>a.present).length;
  function act(action:"invite"|"supplement"|"present"|"absent"|"close"|"finish",personId=""){
    const reason=m.finalizedAt?window.prompt("Lý do điều chỉnh sau khi chốt"):"";
    if(reason===null)return;
    if(action==="finish"&&!window.confirm("Kết thúc ngay và thông báo cho người dự? Bạn vẫn có thể hoàn tất điểm danh sau khi kết thúc."))return;
    if(action==="close"&&!window.confirm("Chốt kết quả điểm danh cuộc họp này?"))return;
    save("meetings/"+m.id+"/live",{action,personId,reason},
      {finish:"Đã kết thúc cuộc họp.",supplement:"Đã bổ sung người có mặt thực tế.",invite:"Đã gửi lời mời trên Miza và thêm vào danh sách điểm danh.",
      present:"Đã ghi nhận có mặt.",absent:"Đã ghi nhận vắng mặt.",close:"Đã chốt điểm danh."}[action],
      ()=>{if(action==="invite"||action==="supplement")pick(undefined)});
  }
  if(m.state!=="SCHEDULED")return null;
  return <div className="livePanel">
    <strong>Chủ trì · {chair}</strong>
    {m.phase==="before"?<p>Điểm danh mở từ {clock(m.start)} ngày {dateKey(m.start)} (giờ Việt Nam).</p>:<>
      <h3>{live?"Đang họp":"Đã kết thúc"} · Điểm danh</h3>
      {host&&live&&rights["attendance.occurred"]&&<button className="solid" disabled={busy} onClick={()=>act("finish")}>{m.roomId?"Kết thúc và trả phòng":"Kết thúc cuộc họp"}</button>}
      {m.phase==="after"&&<p>Kết thúc lúc {clock(m.end)}{m.plannedEnd&&" · Dự kiến "+clock(m.plannedEnd)}{m.roomId&&" · Đã trả phòng"}</p>}
      {m.finalizedAt&&<p>Đã chốt bởi {chair} lúc {clock(m.finalizedAt)} · {dateKey(m.finalizedAt)}</p>}
      <p>Bạn · {self?(self.present?"Đã tham gia":"Vắng mặt")+" · "+clock(self.markedAt):"Chưa điểm danh"}</p>
      {self&&!self.present&&<div className="reasonBox">
        <label>Lý do vắng mặt
          <textarea rows={3} maxLength={500} value={draft??explanation} placeholder="Nhập lý do để chủ trì cập nhật báo cáo" onChange={e=>setDraft(e.target.value)}/>
        </label>
        <small>{(draft??explanation).length}/500 · Cập nhật lý do sẽ giữ nguyên kết quả điểm danh.</small>
        <div className="actions">
          <button className="solid" disabled={busy||!draft?.trim()||draft.trim()===explanation}
            onClick={()=>save("meetings/"+m.id+"/live",{action:"explain",personId:m.actor,reason:draft?.trim()},"Đã lưu lý do vắng mặt.",()=>setDraft(undefined))}>Lưu lý do</button>
        </div>
      </div>}
      {rights["attendance.self"]&&live&&!self&&<button className="solid" disabled={busy} onClick={()=>act("present",m.actor)}>Điểm danh có mặt</button>}
      {host&&rights[live?"attendance.invite":"attendance.add"]&&!m.finalizedAt&&<div className="actions">
        <Select showSearch allowClear style={{flex:"1 1 210px",minWidth:0}} value={extra}
          onChange={pick} placeholder={live?"Tìm người mời bổ sung":"Tìm người đã tham gia thực tế"} optionFilterProp="label"
          loading={directory.isLoading}
          options={directory.data?.people.filter(p=>p.id!==m.ownerId&&!m.guests.some(g=>g.id===p.id&&(live||!g.blocked)))
          .map(p=>({value:p.id,label:p.name+" · "+p.department}))}/>
        <button className="solid" disabled={!extra||busy} onClick={()=>act(live?"invite":"supplement",extra)}>{live?"Mời thêm":"Bổ sung người có mặt"}</button>
      </div>}
      {(host||m.mine)&&<>
        <p>Có mặt {present}/{roster.length} · Vắng {m.attendance.length-present} · Chưa ghi nhận {roster.length-m.attendance.length}</p>
        {roster.map(p=>{
          const a=m.attendance.find(t=>t.personId===p.id);
          const guest=m.guests.find(g=>g.id===p.id);
          return <div className="person" key={p.id}>
            <div><strong>{p.name}{(p.id===m.ownerId?m.ownerChair:guest?.isChair)&&" · Chủ tịch HĐQT"}</strong>{p.addedAt&&<p>Bổ sung tại cuộc họp · {clock(p.addedAt)}</p>}
              {guest&&!guest.supplemental&&<p>{guest.reply==="DECLINED"?"Từ chối · "+(guest.declineReason||""):guest.reply==="ACCEPTED"?"Đã xác nhận":"Chờ phản hồi"}</p>}
              {a&&!a.present&&a.absenceReason&&<p>Lý do vắng mặt · {a.absenceReason}</p>}
              <p>{a?(a.present?"Đã tham gia":"Vắng mặt")+" · "+clock(a.markedAt):"Chưa điểm danh"}</p>
            </div>
            {host&&rights[m.finalizedAt?"attendance.correct":"attendance.mark"]&&<div className="actions">
              <button disabled={busy||a?.present===true} onClick={()=>act("present",p.id)}>Có mặt</button>
              <button disabled={busy||a?.present===false} onClick={()=>act("absent",p.id)}>Vắng mặt</button>
            </div>}
          </div>
        })}
        {host&&rights["attendance.close"]&&!live&&!m.finalizedAt&&<button className="solid" disabled={busy||roster.length!==m.attendance.length}
          onClick={()=>act("close")}>Chốt điểm danh</button>}
      </>}
      {notice&&<p role="status">{notice}</p>}
    </>}
  </div>
}
