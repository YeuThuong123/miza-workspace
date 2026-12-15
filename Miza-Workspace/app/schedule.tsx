import {useRights} from "./rights";
import { useState, FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Select, Spin, Modal } from "antd";
import { authenticated } from "./auth";
import "./schedule.css";

export type Item = {
  link?:string|null;
  result?:string;
  id: string;
  title: string;
  kind: "PERSONAL" | "DIRECT" | "ONLINE" | "HYBRID" | "HOLD";
  start: string;
  end: string;
  place: string;
  pending: boolean;
  revision: number;
  organization: string | null;
  completed: boolean;
  proposal: boolean;
  companions: { name: string; personId: string | null }[];
  roomId: string | null;
};
export type Directory = {
  actor: string;
  office: string;
  people: {
    id: string;
    name: string;
    department: string; company:string;
    job: string;
    driver: boolean;
  }[];
};
const DAY = 86400000;
export const localISO = (s: string) =>
  new Date(Date.parse(s) + 7 * 3600000).toISOString();
export const clock = (s: string) => localISO(s).slice(11, 16);
export const dateKey = (s: string) => localISO(s).slice(0, 10);
const short = (d: string) => d.slice(8) + "/" + d.slice(5, 7);
const weekDay = (d: string) =>
  ["CN", "T2", "T3", "T4", "T5", "T6", "T7"][new Date(d).getUTCDay()];

export async function request<T>(url: string, body?: object): Promise<T> {
  const res = await authenticated(
    "/api/" + url,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {},
  );
  if (res.status === 401) {
    location.reload();
    throw Error("Phiên đã hết hạn");
  }
  const value = await res.json();
  if (!res.ok)
    throw Error(
      Array.isArray(value.message)
        ? "Vui lòng kiểm tra thông tin."
        : value.message || "Không thể lưu thay đổi.",
    );
  return value;
}
export function useSave() {
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [notice, notify] = useState("");
  async function save<T=unknown>(
    url: string,
    body: object,
    message: string,
    done: (result:T) => void,
  ) {
    if (busy) return;
    setBusy(true);
    notify("");
    try {
      const result=await request<T>(url, body);
      await Promise.all(
        ["overview", "rooms", "meetings", "personal","inbox","queue","report","notices","history","busy"].map((key) =>
          client.invalidateQueries({ queryKey: [key] }),
        ),
      );
      done(result);
      notify(message);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Mất kết nối. Hãy tải lại.");
    } finally {
      setBusy(false);
    }
  }
  return { save, busy, notify, notice };
}
export function Times({ start, end }: { start: string; end: string }) {
  return (
    <div className="pair">
      <label>
        Bắt đầu *
        <input type="time" name="start" defaultValue={start} required />
      </label>
      <label>
        Kết thúc *<input type="time" name="end" defaultValue={end} required />
      </label>
    </div>
  );
}
function focusForm() {
  if (window.innerWidth < 1150)
    requestAnimationFrame(() =>
      document.querySelector(".editor")?.scrollIntoView({ block: "start" }),
    );
}
type ScheduleProps = {
  first: string;
  today: string;
  events: Item[];
  inspect: boolean;
  initial?: Item;
  convert: (item: Item) => void;
  resume?: { day: string; time: string };
  move: (n: number, next?: { day: string; time: string }) => void;
  view: (e: Item) => void;
};
export function Schedule({
  first,
  today,
  events,
  inspect,
  initial,
  move,
  convert,
  resume,
  view,
}: ScheduleProps) {
  const access=useRights();
  const days = Array.from({ length: 7 }, (_, i) =>
    new Date(Date.parse(first) + DAY * i).toISOString().slice(0, 10),
  );
  const [day, setDay] = useState(
    resume?.day ||
      (initial ? dateKey(initial.start) : days.includes(today) ? today : first),
  );
  const [edit, setEdit] = useState(initial);
  const [busyPerson,checkBusy]=useState("");
  const busySlots=useQuery({queryKey:["busy",busyPerson,day],enabled:!!busyPerson&&!!access["work.busy"],gcTime:0,
    queryFn:()=>request<{start:string;end:string}[]>("busy/"+encodeURIComponent(busyPerson)+"?day="+day)});
  const [owner, setOwner] = useState("");
  const [version, reset] = useState(0);
  const { save, busy, notify, notice } = useSave();
  const directory = useQuery({
    queryKey: ["directory"],
    queryFn: () => request<Directory>("directory"),
    gcTime: 0,
  });
  const other = useQuery({
    queryKey: ["personal", owner, first],
    queryFn: () => request<Item[]>("personal/" + owner + "?day=" + first),
    enabled: !!owner && inspect,
    gcTime: 0,
    retry: false,
  });
  const rows = owner
    ? inspect && !other.isError
      ? other.data || []
      : []
    : events;
  const [detail, show] = useState<Item>();
  const info = directory.data;
  function choose(d: string, item?: Item) {
    setDay(d);
    setEdit(item);
    notify("");
    reset((n) => n + 1);
  }
  const [people, setPeople] = useState<string[] | null>(null);
  const currentPeople =
    people ??
    edit?.companions.filter((c) => c.personId).map((c) => c.personId!) ??
    [];
  const [time, setTime] = useState(resume?.time || "09:00");
  const finish =
    time >= "23:00"
      ? "23:59"
      : String(Number(time.slice(0, 2)) + 1).padStart(2, "0") + time.slice(2);
  function clear(d: string, item?: Item, after?: string) {
    const last =
      after ||
      rows
        .filter((r) => dateKey(r.start) === d)
        .map((r) => clock(r.end))
        .sort()
        .pop();
    setTime(last && last < "23:59" ? last : "09:00");
    setPeople(null);
    choose(d, item);
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const more = (e.nativeEvent as SubmitEvent).submitter?.id === "moreWork";
    const form = new FormData(e.currentTarget);
    const next = String(form.get("day"));
    const delta = Math.floor(
      (Date.parse(next) - Date.parse(first)) / (7 * DAY),
    );
    const payload = {
      ...Object.fromEntries(form),
      id: edit?.id,
      revision: edit?.revision ?? 0,
      people: currentPeople,
      guests: String(form.get("guests"))
        .split(/[,;\n]/)
        .map((n) => n.trim())
        .filter(Boolean),
      completed: access["work.complete"]?form.has("completed"):!!edit?.completed,
      proposal: access["work.convert"]?form.has("proposal"):!!edit?.proposal,
    };
    save(
      "personal",
      payload,
      edit ? "Đã lưu thay đổi." : "Đã tạo lịch.",
      () => {
        const after = String(form.get("end"));
        clear(next, undefined, after);
        if (delta)
          move(delta, { day: next, time: after === "23:59" ? "09:00" : after });
        if (more)
          setTimeout(
            () =>
              document
                .querySelector<HTMLInputElement>(".editor input[name=title]")
                ?.focus(),
            80,
          );
      },
    );
  }
  return (
    <div className="schedule">
      <small>01 / LỊCH CÁ NHÂN</small>
      <h1>Lịch làm việc tuần</h1>
      {access["work.busy"]&&info&&<details style={{marginBottom:16}}>
        <summary style={{cursor:"pointer"}}>Tra cứu giờ rảnh/bận · {short(day)}</summary>
        <Select showSearch allowClear style={{width:"100%",maxWidth:450}} value={busyPerson||undefined} placeholder="Chọn người cần xem giờ bận"
          optionFilterProp="label" onChange={id=>checkBusy(id||"")} options={info.people.map(p=>({value:p.id,label:p.name+" · "+p.department}))}/>
        {busyPerson&&<p>{busySlots.isLoading?"Đang tải…":busySlots.isError?"Không tải được giờ bận.":busySlots.data?.length?
          "Bận · "+busySlots.data.map(i=>clock(i.start)+"–"+clock(i.end)).join(", "):"Chưa ghi nhận lịch bận trong ngày."}</p>}
      </details>}
      {inspect && info && (
        <label className="lookup">
          Xem lịch
          <select
            value={owner}
            onChange={(e) => {
              setOwner(e.target.value);
              clear(day);
            }}
          >
            <option value="">Lịch của tôi</option>
            {info.people
              .filter((p) => p.id !== info.actor)
              .map((p) => (
                <option value={p.id} key={p.id}>
                  {p.name} · {p.department}
                </option>
              ))}
          </select>
        </label>
      )}
      <div className="workLayout">
        <article>
          <div className="weekHead">
            <div>
              <h2>Kế hoạch tuần</h2>
              {short(first)} – {short(days[6])}/{days[6].slice(0, 4)} · GMT+7
            </div>
            <button aria-label="Tuần trước" onClick={() => move(-1)}>
              ‹
            </button>
            <button
              onClick={() => {
                clear(today);
                move(0);
              }}
            >
              Hôm nay
            </button>
            <button aria-label="Tuần sau" onClick={() => move(1)}>
              ›
            </button>
          </div>
          <div className="dayStrip">
            {days.map((d) => (
              <button
                key={d}
                className={day === d ? "active" : ""}
                onClick={() => clear(d)}
              >
                {weekDay(d)}
                <strong>{d.slice(8)}</strong>
              </button>
            ))}
          </div>
          {owner && other.isError && (
            <p>Không thể xem lịch này. Hãy kiểm tra quyền.</p>
          )}
          {owner && other.isPending ? (
            <Spin />
          ) : (
            days.map((d) => {
              const list = rows.filter((e) => dateKey(e.start) === d);
              return (
                <div
                  key={d}
                  className={"workDay " + (day === d ? "chosen" : "")}
                >
                  <div>
                    <button className="chooseDay" onClick={() => clear(d)}>
                      {weekDay(d)} {short(d)}
                    </button>
                    {!owner && access["work.create"] && (
                      <button
                        className="addDay"
                        type="button"
                        onClick={() => {
                          clear(d);
                          focusForm();
                        }}
                      >
                        + Thêm lịch
                      </button>
                    )}
                  </div>
                  <div>
                    {!list.length && (
                      <button onClick={() => clear(d)}>Chưa có lịch</button>
                    )}
                    {list.map((e) => (
                      <button
                        key={e.id}
                        className="entry"
                        onClick={() => {
                          if (owner) {
                            show(e);
                            return;
                          }
                          if (e.kind !== "PERSONAL") {
                            view(e);
                            return;
                          }
                          clear(d, e);
                          focusForm();
                        }}
                      >
                        <span>
                          {clock(e.start)}–{clock(e.end)}
                        </span>
                        <strong>{e.title}</strong>{e.result&&<span className="myResult" title={e.result}>{e.result}</span>}
                        <span>
                          {e.kind === "PERSONAL"
                            ? e.completed
                              ? "Đã thực hiện"
                              : e.proposal
                                ? "Họp dự kiến"
                                : "Riêng tư"
                            : e.place}{" "}
                          ›
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })
          )}
          <p>{rows.length} mục trong tuần</p>
          {owner && <p>Chỉ xem lịch cá nhân theo quyền được cấp.</p>}
        </article>
        {!owner && (
          <article className="editor">
            <h2>{edit ? "Sửa lịch làm việc" : "Thêm lịch làm việc"}</h2>
            {directory.isError ? (
              <button onClick={() => directory.refetch()}>
                Tải lại danh sách nhân sự
              </button>
            ) : !info ? (
              <Spin />
            ) : (
              <form key={version} onSubmit={submit}>
                <label>
                  Nội dung *
                  <input
                    name="title"
                    required
                    maxLength={500}
                    defaultValue={edit?.title}
                  />
                </label>
                <label>
                  Ngày *
                  <input
                    type="date"
                    name="day"
                    min="2000-01-01"
                    max="2099-12-31"
                    required
                    defaultValue={day}
                  />
                </label>
                <Times
                  start={edit ? clock(edit.start) : time}
                  end={edit ? clock(edit.end) : finish}
                />
                <label>
                  Nơi làm việc *
                  <input
                    name="place"
                    required
                    maxLength={250}
                    defaultValue={edit?.place || info.office}
                  />
                </label>
                <label>
                  Cơ quan / đơn vị
                  <input
                    name="organization"
                    maxLength={250}
                    defaultValue={edit?.organization || ""}
                  />
                </label>
                <label>Người làm việc cùng</label>
                <Select
                  mode="multiple"
                  placeholder="Chọn nhân sự nội bộ"
                  style={{ width: "100%" }}
                  optionFilterProp="label"
                  value={currentPeople}
                  onChange={setPeople}
                  options={info.people
                    .filter((p) => p.id !== info.actor && !p.driver)
                    .map((p) => ({
                      label: p.name + " · " + p.department,
                      value: p.id,
                    }))}
                />
                <label>
                  Người ngoài đơn vị
                  <input
                    name="guests"
                    placeholder="Các tên cách nhau bằng dấu phẩy"
                    defaultValue={edit?.companions
                      .filter((c) => !c.personId)
                      .map((c) => c.name)
                      .join(", ")}
                  />
                </label>
                <p>Không đưa lái xe vào danh sách đi cùng.</p>
                <label>
                  <input
                    type="checkbox"
                    name="proposal" disabled={!access["work.convert"]}
                    defaultChecked={edit?.proposal}
                  />{" "}
                  Kế hoạch họp dự kiến
                </label>
                <label>
                  <input
                    type="checkbox"
                    name="completed" disabled={!access["work.complete"]}
                    defaultChecked={edit?.completed}
                  />{" "}
                  Đã thực hiện
                </label>
                <div className="actions">
                  <button disabled={busy||!access[edit?"work.edit":"work.create"]} className="solid">
                    {edit ? "Lưu thay đổi" : "Tạo lịch"}
                  </button>
                  {access["work.convert"]&&access["meeting.create"]&&edit?.proposal && (
                    <button
                      disabled={busy}
                      type="button"
                      onClick={() => convert(edit)}
                    >
                      Tạo đề nghị họp từ lịch đã lưu
                    </button>
                  )}
                  <button disabled={busy||!access["work.create"]||!!edit&&!access["work.edit"]} id="moreWork">
                    Lưu và thêm tiếp
                  </button>
                  <button
                    disabled={busy}
                    type="button"
                    onClick={() => clear(day)}
                  >
                    Hủy
                  </button>
                  {edit && access["work.remove"] && (
                    <button
                      type="button"
                      disabled={busy}
                      className="danger"
                      onClick={() => {
                        if (
                          confirm(
                            "Xóa mục “" + edit.title + "” khỏi lịch của bạn?",
                          )
                        )
                          save(
                            "schedule/" + edit.id + "/remove",
                            { revision: edit.revision },
                            "Đã xóa lịch.",
                            () => clear(day),
                          );
                      }}
                    >
                      Xóa mục lịch
                    </button>
                  )}
                </div>
              </form>
            )}
            {notice && <p role="status">{notice}</p>}
          </article>
        )}
      </div>
      <Modal
        open={!!detail}
        title={detail?.title}
        footer={null}
        onCancel={() => show(undefined)}
      >
        {detail && (
          <>
            <p>
              {dateKey(detail.start)} · {clock(detail.start)}–
              {clock(detail.end)}
            </p>
            <p>
              {detail.place} · {detail.organization}
            </p>
            <p>{detail.companions.map((c) => c.name).join(", ")}</p>
            <p>{detail.completed ? "Đã thực hiện" : "Kế hoạch"}</p>
          </>
        )}
      </Modal>
    </div>
  );
}

type Booking = { id?: string; revision?: number; start: string; end: string };
type Room = {
  id: string;
  revision: number;
  siteId: string;
  name: string;
  location: string;
  hasMeet:boolean; meetLink?:string|null;
  active: boolean;
  current:{kind:string;end:string}|null;
  slots: Booking[];
};
export type Availability = {
  now:string;
  sites: { id: string; name: string; active: boolean }[];
  rooms: Room[];
};
export function Rooms({
  admin,
  today,
  initial,
}: {
  admin: boolean;
  today: string;
  initial?: Item;
}) {
  const access=useRights();
  const [day, setDay] = useState(initial ? dateKey(initial.start) : today);
  const [start, setStart] = useState(initial ? clock(initial.start) : "09:00");
  const [end, setEnd] = useState(initial ? clock(initial.end) : "10:00");
  const [site, setSite] = useState("");
  const [free, setFree] = useState(false);
  const [editing, setEditing] = useState<Room | null>();
  const [selected, setSelected] = useState(initial?.roomId || "");
  const [booking, setBooking] = useState<Booking | undefined>(
    initial && +new Date(initial.start) > Date.now() ? initial : undefined,
  );
  const { save, notice, notify, busy } = useSave();
  const { data, isError, refetch } = useQuery({
    queryKey: ["rooms", day],
    queryFn: () => request<Availability>("rooms?day=" + day),
    enabled: !!day,
    refetchInterval: 5000,
    retry: false,
  });
  const room = data?.rooms.find((r) => r.id === selected);
  const siteOf = (r: Room) => data?.sites.find((s) => s.id === r.siteId);
  const enabled = (r: Room) => r.active && siteOf(r)?.active;
  const valid = !!day && !!start && !!end && start < end;
  const now=data?.now?Date.parse(data.now):Date.now();
  const past=!!valid&&Date.parse(day+"T"+end+":00+07:00")<=now;
  function status(r:Room){
    if(!enabled(r))return "Tạm ngừng";
    if(!r.current)return "Sẵn sàng";
    return (r.current.kind==="HOLD"?"Đang giữ đến ":"Đang họp đến ")+clock(r.current.end);
  }
  function occupied(r: Room) {
    return r.slots.some(
      (s) =>
        !(booking?.id && s.id === booking.id) &&
        Date.parse(s.end)>now &&
        Date.parse(s.start)<Date.parse(day+"T"+end+":00+07:00") &&
        Date.parse(s.end)>Date.parse(day+"T"+start+":00+07:00"),
    );
  }
  const list =
    data?.rooms.filter(
      (r) =>
        (!site || r.siteId === site) &&
        (!free || (valid && !past && enabled(r) && !occupied(r))),
    ) || [];
  function reset() {
    setBooking(undefined);
    setEditing(undefined);
    notify("");
  }
  function submitRoom(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    save(
      "rooms",
      {
        ...Object.fromEntries(f),
        id: editing?.id,
        revision: editing?.revision || 0,
        active: f.get("active") === "yes",
      },
      "Đã lưu phòng họp.",
      () => {
        reset();
        setFree(false);
        setSite("");
      },
    );
  }
  function release(slot: Booking) {
    if (
      confirm(
        "Trả phòng cho khung giờ " +
          clock(slot.start) +
          "–" +
          clock(slot.end) +
          "?",
      )
    )
      save(
        "schedule/" + slot.id + "/remove",
        { revision: slot.revision },
        "Đã trả phòng.",
        reset,
      );
  }
  return (
    <div className="schedule">
      <small>PHÒNG HỌP</small>
      {admin && (
        <button
          className="solid newRoom"
          onClick={() => {
            reset();
            setEditing(null);
            focusForm();
          }}
        >
          + Thêm phòng
        </button>
      )}
      <h1>Phòng họp</h1>
      <article className="roomFilters">
        <label>
          Công ty / cơ sở
          <select
            value={site}
            onChange={(e) => {
              setSite(e.target.value);
              setSelected("");
            }}
          >
            <option value="">Tất cả</option>
            {data?.sites.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Ngày
          <input
            name="roomDay"
            type="date"
            value={day}
            min="2000-01-01"
            max="2099-12-31"
            onChange={(e) => {
              setDay(e.target.value);
              notify("");
            }}
          />
        </label>
        <label>
          Bắt đầu
          <input
            name="from"
            type="time"
            value={start}
            onChange={(e) => {
              setStart(e.target.value);
              notify("");
            }}
          />
        </label>
        <label>
          Kết thúc
          <input
            name="until"
            type="time"
            value={end}
            onChange={(e) => {
              setEnd(e.target.value);
              notify("");
            }}
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={free}
            onChange={(e) => {
              setFree(e.target.checked);
              setSelected("");
            }}
          />{" "}
          Chỉ phòng trống
        </label>
      </article>
      {!valid && <p role="alert">Chọn ngày và giờ kết thúc sau giờ bắt đầu.</p>}
      {isError && (
        <button onClick={() => refetch()}>
          Không tải được lịch phòng. Thử lại
        </button>
      )}
      {notice && <p role="status">{notice}</p>}
      <div className="workLayout">
        <article>
          <h2>Danh mục phòng họp</h2>
          {data&&<p>Trạng thái hiện tại · {clock(data.now)} giờ Việt Nam</p>}
          {past&&<p>Khung giờ đã chọn đã qua. Chọn giờ mới để đặt phòng.</p>}
          {data && !list.length && <p>Không có phòng phù hợp.</p>}
          {list.map((r) => (
            <div
              className={"roomLine " + (selected === r.id ? "chosen" : "")}
              key={r.id}
            >
              <button
                onClick={() => {
                  setSelected(r.id);
                  setEditing(undefined);
                  notify("");
                  focusForm();
                }}
              >
                <strong>{r.name}</strong>
                <span style={{display:"block",fontSize:13}}>Khung giờ đã chọn · {!valid?"Kiểm tra giờ":past?"Đã qua":!enabled(r)?"Tạm ngừng":occupied(r)?"Đã đặt":"Còn trống"}</span>
                {siteOf(r)?.name} · {r.location}{r.hasMeet?" · Google Meet":""}
              </button>
              <span
                className={
                  enabled(r) && !r.current
                    ? "available"
                    : "unavailable"
                }
              >
                {status(r)}
              </span>
              {admin && (
                <button
                  onClick={() => {
                    reset();
                    setEditing(r);
                    setSelected(r.id);
                    focusForm();
                  }}
                >
                  Sửa →
                </button>
              )}
            </div>
          ))}
        </article>
        <article className="editor">
          {admin && editing !== undefined ? (
            <form key={editing?.id || "new"} onSubmit={submitRoom}>
              <h2>{editing ? "Thiết lập phòng họp" : "Thêm phòng họp"}</h2>
              <label>
                Tên phòng *
                <input
                  required
                  name="name"
                  maxLength={100}
                  defaultValue={editing?.name}
                />
              </label>
              <label>
                Công ty / cơ sở *
                <select
                  name="siteId"
                  required
                  defaultValue={editing?.siteId || site}
                >
                  <option value="">Chọn cơ sở</option>
                  {data?.sites
                    .filter((s) => s.active)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Địa chỉ hoặc vị trí *
                <input
                  name="location"
                  maxLength={250}
                  required
                  defaultValue={editing?.location}
                />
              </label>
              <label>
                Google Meet mặc định (tùy chọn)
                <input name="meetLink" disabled={!access["rooms.link"]} type="url" maxLength={2048}
                  placeholder="https://meet.google.com/abc-defg-hij"
                  defaultValue={editing?.meetLink||""}/>
              </label>
              <label>
                Trạng thái
                <select
                  name="active"
                  defaultValue={editing?.active === false ? "no" : "yes"}
                >
                  <option value="yes">Đang sử dụng</option>
                  <option value="no">Tạm ngừng</option>
                </select>
              </label>
              <div className="actions">
                <button className="solid" disabled={busy}>
                  Lưu thông tin phòng
                </button>
                <button type="button" onClick={reset}>
                  Bỏ thay đổi
                </button>
              </div>
            </form>
          ) : (
            <>
              <h2>{room?.name || "Lịch sử dụng phòng"}</h2>
              {room ? (
                <>
                  <p>
                    {short(day)} · {room.location}
                  </p>
                  {!room.slots.length && <p>Chưa có lịch đặt trong ngày.</p>}
                  {room.slots.map((s) => (
                    <div key={s.start} className="slot">
                      <strong>
                        {clock(s.start)}–{clock(s.end)} ·{" "}
                        {Date.parse(s.end)<=now?"Đã kết thúc · Đã trả phòng":s.id?"Bạn đã giữ":"Đã đặt"}
                      </strong>
                      {s.id && +new Date(s.end) > Date.now() && (
                        <div className="actions">
                          {+new Date(s.start) > Date.now() && (
                            <button
                              onClick={() => {
                                setBooking(s);
                                setFree(false);
                                setStart(clock(s.start));
                                setEnd(clock(s.end));
                                notify("");
                                document
                                  .querySelector(".roomFilters")
                                  ?.scrollIntoView();
                              }}
                            >
                              Đổi giờ
                            </button>
                          )}
                          <button
                            className="danger"
                            disabled={busy}
                            onClick={() => release(s)}
                          >
                            Trả phòng
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                  <p>
                    {booking
                      ? "Đang đổi lịch. Chọn ngày, giờ và phòng mới."
                      : "Khung giờ đã chọn"}{" "}
                    · {day} {start}–{end}
                  </p>
                  <button
                    className="solid"
                    disabled={
                      busy || !access["rooms.book"] || !valid || past || !enabled(room) || occupied(room)
                    }
                    onClick={() =>
                      save(
                        "rooms/" + room.id + "/hold",
                        {
                          id: booking?.id,
                          revision: booking?.revision || 0,
                          day,
                          start,
                          end,
                        },
                        booking ? "Đã đổi lịch giữ phòng." : "Đã giữ phòng.",
                        () => {
                          reset();
                          setFree(false);
                        },
                      )
                    }
                  >
                    {booking ? "Lưu giờ mới" : "Giữ phòng"}
                  </button>
                  {booking && <button onClick={reset}>Hủy đổi</button>}
                  <p>
                    Để đăng ký họp tại phòng đang giữ, hãy trả phòng trước rồi
                    mở Cuộc họp.
                  </p>
                </>
              ) : (
                <p>Chọn tên phòng để xem lịch và giữ khung giờ trống.</p>
              )}
            </>
          )}
        </article>
      </div>
    </div>
  );
}
