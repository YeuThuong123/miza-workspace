"use client";
import {ThemePicker,Brand,Theme} from "./theme";
import "./theme.css";
import {MeetLink} from "./meet-link";
import { useState,useEffect } from "react";
import { ConfigProvider, Drawer, Modal, Spin, Result, Button } from "antd";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { create } from "zustand";
import {
  Bell,
  DoorOpen,
  Menu,
  Users,
  LayoutGrid,
  Calendar,
  Video,
  Mail,
  ChartColumn,
  ShieldPlus,
  GitBranch,
  ChevronDown,
} from "lucide-react";

import {Queue, Reports, Notifications, useNotices} from "./operations";
import {Rights,roleNames} from "./rights";
import { Meetings } from "./meetings";
import { request, Item, Schedule, Rooms, dateKey } from "./schedule";
type Overview = {
  theme:Theme;
  email: string;
  needsAdmin: boolean;
  role: string;
  permissions: string[]; rights:Record<string,string>;
  user: string;
  now: string;
  start: string;
  events: Item[];
};
const useWeek = create<{ offset: number }>(() => ({ offset: 0 }));
const menus = [
  "Tổng quan",
  "Lịch làm việc",
  "Cuộc họp",
  "Lời mời họp",
  "Điều phối lãnh đạo",
  "Ưu tiên Chủ tịch",
  "Báo cáo",
  "Quản trị",
  "Phòng họp",
  "Thông báo",
];
const icons = [
  LayoutGrid,
  Calendar,
  Video,
  Mail,
  GitBranch,
  ShieldPlus,
  ChartColumn,
  Users,
  DoorOpen, Bell,
];
const labels = {
  HOLD: "Giữ phòng",
  DIRECT: "Trực tiếp",
  ONLINE: "Online",
  HYBRID: "Kết hợp",
  PERSONAL: "Lịch cá nhân",
};
const pad = (n: number) => String(n).padStart(2, "0");
function local(s: string) {
  return new Date(+new Date(s) + 7 * 3600000);
}
function time(s: string) {
  return local(s).toISOString().slice(11, 16);
}
function date(d: Date) {
  return pad(d.getUTCDate()) + "/" + pad(d.getUTCMonth() + 1);
}
function dayName(d: Date) {
  return [
    "Chủ nhật",
    "Thứ Hai",
    "Thứ Ba",
    "Thứ Tư",
    "Thứ Năm",
    "Thứ Sáu",
    "Thứ Bảy",
  ][d.getUTCDay()];
}
function weekNumber(monday: Date) {
  const thu = new Date(+monday + 3 * 86400000);
  return (
    1 + Math.floor((+thu - Date.UTC(thu.getUTCFullYear(), 0, 1)) / 604800000)
  );
}
import {Profile} from "./profile";
import { Admin } from "./admin";
import { Auth, Logout, authenticated } from "./auth";
async function getOverview(offset: number): Promise<Overview | null> {
  const res = await authenticated("/api/overview?offset=" + offset);
  if (res.status === 401) return null;
  if (!res.ok) throw Error();
  return res.json();
}
function Home() {
  const offset = useWeek((s) => s.offset);
  const { data, isPending, refetch } = useQuery({
    queryKey: ["overview", offset],
    queryFn: () => getOverview(offset),
    retry: 1,
    refetchInterval: (query) => (query.state.data ? 10000 : false),
  });
  const inbox=useQuery({
    queryKey:["inbox",data?.email],
    enabled:!!data,
    queryFn:()=>request<(Pick<Item,"id"|"title"|"kind"|"start"|"end"|"revision"|"pending"|"link">&{organizer:string})[]>("meetings/inbox"),
    refetchInterval:5000, retry:1, gcTime:0
  });
  const [dismissed,dismiss]=useState<string[]>([]);
  const [screen,resetScreen]=useState(0);
  const [resume, continueDay] = useState<{ day: string; time: string }>();
  const [section, setSection] = useState(0);
  const news=useNotices(!!data);
  const [startMeeting,beginMeeting]=useState(false);
  const [priority,setPriority]=useState(false);
  const [deep,deepLink]=useState("");
  useEffect(()=>{
    if(!data)return;
    const url=new URL(window.location.href);
    for(const [name,screen] of [["priority",5],["queue",4],["calendar",1]] as const){
      if(url.searchParams.has(name)){
        setSection(screen);url.searchParams.delete(name);window.history.replaceState(null,"",url.toString());return;
      }
    }
    const id=url.searchParams.get("meeting");
    if(id){setSection(2);deepLink(id);url.searchParams.delete("meeting");window.history.replaceState(null,"",url.toString())}
  },[data]);
  const [initial, choose] = useState<Item>();
  const [panel, show] = useState("");
  const [item, select] = useState<Item>();
  const [menu, toggle] = useState(false);
  if (isPending) return <Spin fullscreen />;
  if (data === null) return <><ThemePicker/><Auth /></>;
  if (!data)
    return (
      <Result
        status="warning"
        title="Chưa tải được lịch"
        extra={<Button onClick={() => refetch()}>Thử lại</Button>}
      />
    );
  const { events, user,rights:r } = data;
  const adminReport=["report.work","report.meet","report.attend"].some(k=>["D","A"].includes(r[k]));
  const allowed=[true,r["work.read"],r["meeting.read"],r["meeting.read"],r["coord.queue"]&&(["A","D"].includes(r["coord.queue"])||data.permissions.some(k=>["CHAIR","CEO","COORDINATE"].includes(k))),r["coord.queue"]&&(r["priority.direct"]||r["priority.proxy"]),Object.keys(r).some(k=>["report.work","report.meet","report.attend"].includes(k)),data.role==="ADMIN"||data.needsAdmin,r["rooms.read"],r["notice.read"]];
  const days = Array.from(
    { length: 7 },
    (_, i) => new Date(+local(data.start) + i * 86400000),
  );
  const today = local(data.now);
  const meeting = events.filter(
    (e) => e.kind !== "PERSONAL" && e.kind !== "HOLD",
  );
  const weekly=events.filter(e=>e.pending);
  const invites:Item[]=inbox.data?.map(e=>({...e,place:"",completed:false,proposal:false,companions:[],organization:null,roomId:null}))||weekly;
  const keyOf=(e:Item)=>e.id+"-"+e.revision;
  const alert=invites.find(e=>!dismissed.includes(keyOf(e)));
  function acknowledge(e:Item){dismiss(old=>[...old,keyOf(e)])}
  const agenda = events.filter((e) => dateKey(e.start) === dateKey(data.now));
  const list =
    panel === "Mục lịch cá nhân"
      ? events.filter((e) => e.kind === "PERSONAL")
      : panel === menus[1]
        ? events
        : panel === menus[2]
          ? meeting
          : invites;
  function inspect(e: Item) {
    if (e.kind === "PERSONAL" || e.kind === "HOLD") {
      open(menus[e.kind === "PERSONAL" ? 1 : 8]);
      choose(e);
    } else {
      open(menus[2]);
      choose(e);
    }
  }
  function open(title: string) {
    toggle(false);
    if(menus.includes(title)&&!allowed[menus.indexOf(title)])return;
    if (menus.includes(title)) {
      resetScreen(n=>n+1);deepLink("");setPriority(false);beginMeeting(false);
      continueDay(undefined);
      setSection(menus.indexOf(title));
      choose(undefined);
      show("");
      window.scrollTo(0, 0);
    } else show(title);
  }
  const nav = (
    <>
      {menus.map((title, i) => {

        if(!allowed[i])return null;
        const active = !panel && section === i;
        const Icon = icons[i];
        return (
          <div key={title}>
            {(i === 0 || i === 4) && (
              <small>{i ? "ĐIỀU HÀNH" : "LÀM VIỆC"}</small>
            )}
            <button
              className={active || panel === title ? "active" : ""}

              onClick={() => open(title)}
            >
              <Icon size={16} />
              {title}
              {i === 7 && data.role !== "ADMIN" && (
                <span className="future">
                  {data.needsAdmin ? "Thiết lập" : "Quyền"}
                </span>
              )}
              {i === 3 && <b>{invites.length}</b>}
            </button>
          </div>
        );
      })}
    </>
  );
  const logo = <Brand/>;
  const register = (
    <button
      disabled={!data.needsAdmin&&!r["work.create"]} className="register"
      onClick={() => open(menus[data.needsAdmin ? 7 : 1])}
    >
      {data.needsAdmin ? "Thiết lập quản trị" : "+ Thêm lịch làm việc"}
    </button>
  );
  function row(e: Item) {
    return (
      <button className="row" key={e.id} onClick={() => inspect(e)}>
        {e.pending && <em>Chờ phản hồi</em>}
        <strong>{e.title}</strong>{e.result&&<span className="myResult" title={e.result}>{e.result}</span>}
        <span>
          {dayName(local(e.start))}, {date(local(e.start))} · {time(e.start)}–
          {time(e.end)}
        </span>
        <span>
          {e.place} · {labels[e.kind]}
        </span>
      </button>
    );
  }
  const week = weekNumber(days[0]);
  return (
    <Rights.Provider value={r}>
      {alert&&section===0&&<div className="invitationAlert" role="status">
        <button className="hideInvitation" aria-label="Đóng thông báo" onClick={()=>dismiss(invites.map(keyOf))}>×</button>
        <strong>Lời mời họp · {invites.length} chờ phản hồi</strong>
        <p>{alert.title}</p>
        <span>{date(local(alert.start))} · {time(alert.start)}–{time(alert.end)}</span>
        <MeetLink url={alert.link} compact/>
        <button className="showInvitation" onClick={()=>{acknowledge(alert);open(menus[3]);choose(alert)}}>Xem và phản hồi →</button>
      </div>}
      <aside>
        {logo}
        <i className="slogan96">Where difference created</i>
        <small>WORKSPACE NỘI BỘ</small>
        {nav}
        <footer>
          <strong>
            {roleNames[data.role]}
          </strong>
          Miza · V0.9.6
        </footer>
      </aside>
      <header>
        <div className="desktop">
          Không gian làm việc　 /　 <strong>{menus[section]}</strong>
        </div>
        {logo}
        <ThemePicker saved={data.theme}/>
        <button disabled={!allowed[9]} aria-label="Thông báo" onClick={() => open(menus[9])}>
          <Bell size={17} />{(news.data?.count||invites.length)>0&&<span className="bellCount">{news.data?.count||invites.length}</span>}
        </button>
        <button className="desktop" onClick={() => show("Tài khoản")}>
          <Users size={18} />
          {user}
          <ChevronDown size={14} />
        </button>
        <button
          className="mobile"
          aria-label="Menu"
          onClick={() => toggle(true)}
        >
          <Menu size={20} />
        </button>
      </header>
      <main>
        {!allowed[section]?<article>Bạn chưa được cấp quyền sử dụng chức năng này.</article>:section===9?<Notifications open={(target,id)=>{
          open(menus[target==="calendar"?1:target==="invites"?3:target==="queue"?4:target==="priority"?5:2]);
          if(target==="meeting")deepLink(id);
        }}/>:section===6?<Reports today={dateKey(data.now)} admin={adminReport}/>:
        section===4||section===5?<Queue key={screen} priority={section===5} permissions={data.permissions}
          create={()=>{open(menus[2]);setPriority(true)}}/>:section === 2 || section === 3 ? (
          <Meetings
            key={screen}
            initial={initial}
            today={dateKey(data.now)}
            startMeeting={startMeeting} invited={section === 3} priority={priority} deep={deep}
          />
        ) : section === 1 ? (
          <Schedule
            key={data.start}
            initial={initial}
            first={dateKey(data.start)}
            today={dateKey(data.now)}
            inspect={
              !!r["work.detail"]
            }
            events={events}
            view={inspect}
            convert={(item) => {
              open(menus[2]);
              choose(item);
            }}
            resume={resume}
            move={(n, next) => {
              continueDay(next);
              choose(undefined);
              useWeek.setState({
                offset:
                  n === 0 ? 0 : Math.max(-5299, Math.min(5299, offset + n)),
              });
            }}
          />
        ) : section === 8 ? (
          <Rooms
            admin={!!r["rooms.manage"]}
            today={dateKey(data.now)}
            initial={initial}
          />
        ) : section === 7 ? (
          data.role === "ADMIN" ? (
            <Admin onRooms={() => open(menus[8])} />
          ) : (
            <article className="accessHelp">
              <h2>
                {data.needsAdmin
                  ? "Thiết lập quản trị viên đầu tiên"
                  : "Quyền quản trị"}
              </h2>
              <p>
                Bạn đang đăng nhập bằng <strong>{data.email}</strong>
              </p>
              {data.needsAdmin ? (
                <ol>
                  <li>Trên máy chạy Docker, mở thư mục Miza đang sử dụng.</li>
                  <li>
                    Chạy <code>09-CAP-QUYEN-ADMIN.bat</code>, nhập email đã xác
                    thực của người được chỉ định và nhấn Enter.
                  </li>
                  <li>
                    Quay lại tài khoản vừa được cấp quyền và bấm “Kiểm tra lại
                    quyền”.
                  </li>
                </ol>
              ) : (
                <p>
                  Tài khoản hiện có vai trò người dùng. Quản trị viên hiện tại
                  có thể cấp quyền trong Quản trị → Người dùng → Chi tiết → Vai
                  trò cơ bản → Quản trị viên → Lưu thay đổi.
                </p>
              )}
              <Button type="primary" onClick={() => location.reload()}>
                Kiểm tra lại quyền
              </Button>
            </article>
          )
        ) : (
          <>
            <section className="hero">
              <div>
                <small>
                  <span className="desktop">BẢNG LÀM VIỆC</span>
                  <span className="mobile">
                    {dayName(today)}, {date(today).replace("/", ".")}
                  </span>
                  　/　TUẦN {week}
                </small>
                <span className="wish96">Giáng sinh an lành!</span>
                <h1>
                  Chào{" "}
                  <span className="desktop">
                    {today.getUTCHours() < 12
                      ? "buổi sáng"
                      : today.getUTCHours() < 18
                        ? "buổi chiều"
                        : "buổi tối"}{" "}
                  </span>
                  {user}!
                </h1>
                Xem lịch và lời mời họp trong tuần.
              </div>
              <div className="desktop">
                <small>{dayName(today)}</small>
                <strong>{date(today).replace("/", ".")}</strong>
              </div>
              <div className="quick95">
                {register}
                {r["meeting.read"]&&r["meeting.create"]&&<button className="register meeting95"
                  onClick={()=>{open(menus[2]);beginMeeting(true)}}>+ Đăng ký cuộc họp</button>}
              </div>
            </section>
            <p className="scopeNote">
              Mở Lời mời họp để xác nhận tham dự hoặc từ chối.
            </p>
            <div className="stats">
              {[
                "Cuộc họp tuần này",
                "Lời mời cần phản hồi",
                "Mục lịch cá nhân",
              ].map((title, i) => (
                <button
                  key={title}
                  onClick={() =>
                    i === 2 ? show("Mục lịch cá nhân") : open(menus[[2, 3][i]])
                  }
                >
                  <b>{pad(i + 1)}</b>
                  {title}
                  <strong>
                    {pad(
                      [
                        meeting.length,
                        invites.length,
                        events.filter((e) => e.kind === "PERSONAL").length,
                      ][i],
                    )}
                  </strong>
                  {
                    [
                      meeting.length -
                        weekly.length +
                        " đã lên lịch · " +
                        weekly.length +
                        " chờ phản hồi",
                      invites.length
                        ? "Đầu tiên: " +
                          date(local(invites[0].start)) +
                          " lúc " +
                          time(invites[0].start)
                        : "Không có lời mời",
                      "Chỉ hiển thị cho bạn và người có quyền",
                    ][i]
                  }
                </button>
              ))}
            </div>
            <div className="columns">
              <article className="calendar desktop">
                <div className="toolbar">
                  <div>
                    <h2>{offset ? "Lịch tuần" : "Lịch tuần này"}</h2>
                    {date(days[0])} – {date(days[6])}/{days[6].getUTCFullYear()}
                  </div>
                  {[-1, 0, 1].map((n) => (
                    <button
                      key={n}
                      disabled={Math.abs(offset + n) > 5299 && n !== 0}
                      aria-label={
                        n === 0 ? "Hôm nay" : n < 0 ? "Tuần trước" : "Tuần sau"
                      }
                      onClick={() =>
                        useWeek.setState({ offset: n ? offset + n : 0 })
                      }
                    >
                      {["‹", "Hôm nay", "›"][n + 1]}
                    </button>
                  ))}
                </div>
                <div className="grid">
                  {days.map((d, i) => (
                    <div key={i}>
                      <strong
                        className={
                          +d ===
                          Date.UTC(
                            today.getUTCFullYear(),
                            today.getUTCMonth(),
                            today.getUTCDate(),
                          )
                            ? "active"
                            : ""
                        }
                      >
                        {i === 6 ? "CN" : "T" + (i + 2)}　{d.getUTCDate()}
                      </strong>
                      {events
                        .filter((e) => date(local(e.start)) === date(d))
                        .map((e) => (
                          <button
                            key={e.id}
                            className={e.pending ? "waiting" : e.kind}
                            onClick={() => inspect(e)}
                          >
                            {time(e.start)}
                            <strong>{e.title}</strong>{e.result&&<span className="myResult" title={e.result}>{e.result}</span>}
                            {e.kind === "HYBRID" ? "Kết hợp" : e.place}
                          </button>
                        ))}
                    </div>
                  ))}
                </div>
                <div className="legend">
                  🟢 Đã lên lịch　 🔵 Online / kết hợp　 🟠 Chờ phản hồi　 ⚪
                  Lịch cá nhân
                </div>
              </article>
              <article className="mobile">
                <b>{pad(agenda.length)} mục</b>
                <h2>Lịch hôm nay</h2>
                {agenda.map((e) => (
                  <button
                    className="today"
                    key={e.id}
                    onClick={() => inspect(e)}
                  >
                    {time(e.start)}　{e.title} {e.result}
                  </button>
                ))}
                {!agenda.length && <p>Hôm nay chưa có lịch.</p>}
              </article>
              <div>
                <article>
                  <b>{pad(invites.length)}</b>
                  <h2>
                    <span className="desktop">Cần phản hồi</span>
                    <span className="mobile">Lời mời mới</span>
                  </h2>
                  {inbox.isError&&<button onClick={()=>inbox.refetch()}>Tải lại lời mời</button>}{invites.slice(0,6).map(e=><div key={e.id}>{row(e)}<MeetLink url={e.link} compact/></div>)}
                  <button className="more" onClick={() => open(menus[3])}>
                    Xem tất cả lời mời →
                  </button>
                </article>
                <article className="privacy desktop">
                  <strong>Lịch cá nhân là riêng tư</strong>Người khác chỉ thấy
                  trạng thái rảnh/bận khi hệ thống gợi ý giờ họp.
                </article>
              </div>
            </div>
          </>
        )}
        <nav>
          {["Tổng quan", "Lịch", "Cuộc họp", "Lời mời"].map((s, i) => (
            <button disabled={!allowed[i]} key={s} onClick={() => open(menus[i])}>
              {s}
            </button>
          ))}
        </nav>
      </main>
      <Drawer
        title="Miza Workspace"
        open={menu}
        onClose={() => toggle(false)}
        width={290}
      >
        <div className="side">
          {nav}
          <button onClick={() => open("Tài khoản")}>Tài khoản · V0.9.6</button>
          <Logout />
        </div>
      </Drawer>
      <Modal
        title={panel}
        open={!!panel}
        footer={null}
        onCancel={() => show("")}
      >
        {menus.slice(1, 4).includes(panel) || panel === "Mục lịch cá nhân" ? (
          list.length ? (
            list.map(row)
          ) : (
            "Tuần này chưa có dữ liệu."
          )
        ) : panel === "Tài khoản" ? (
          <>
            <p>
              {user} · {roleNames[data.role]}
            </p>
            <Profile email={data.email}/>
            <Logout />
          </>
        ) : (
          "Chức năng này thuộc giai đoạn tiếp theo. V0.9.6 hỗ trợ quản trị và xem lịch."
        )}
      </Modal>
      <Modal
        title={item?.title}
        open={!!item}
        onCancel={() => select(undefined)}
        footer={null}
      >
        {item && (
          <>
            <p>
              {date(local(item.start))} · {time(item.start)}–{time(item.end)}
            </p>
            <p>
              {item.place} · {labels[item.kind]}
            </p>
            {item.pending && <em>Chờ phản hồi</em>}
          </>
        )}
      </Modal>
    </Rights.Provider>
  );
}
export default function Page() {
  const [client] = useState(() => new QueryClient());
  return (
    <ConfigProvider theme={{ token: { colorPrimary: "#2E3192",colorError:"#ED1C24" } }}>
      <QueryClientProvider client={client}>
        <Home />
      </QueryClientProvider>
    </ConfigProvider>
  );
}
