import {request} from "./schedule";
import {NameReviews} from "./profile";
import {Access} from "./access";
import {roleNames,useRights} from "./rights";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Modal, Pagination, Spin, App as AntApp } from "antd";
import { authenticated } from "./auth";
import { Unit, ancestors, kinds, OrgFields } from "./organization";
import "./admin.css";

type User = {
  id: string;
  email: string;
  person: { name: string };
  phone: string;
  role: string;
  locked: boolean;
  lockReason: string | null;
  company: string;
  department: string;
  officeId: string | null;
  position: string;
  verified: boolean;
  revision: number;
  grants: { permission: string }[];
};
type Dataset = { users: User[]; units: Unit[]; actor: string };
const rights: Record<string, string> = {
  DIRECT_CHAIR: "Chủ tịch yêu cầu trực tiếp", 
  CHAIR: "Điều phối lịch Chủ tịch",
  CEO: "Điều phối lịch Tổng Giám đốc",
  PROXY: "Tạo thay mặt Chủ tịch",
  COORDINATE: "Điều phối xung đột KHĐH",
  PERSONAL: "Quản lý dữ liệu lịch cá nhân",
};
const parentKind: Record<string, string> = {
  SITE: "COMPANY",
  OFFICE: "SITE",
  DEPARTMENT: "SITE",
  TEAM: "DEPARTMENT",
};
function status(u: User) {
  return u.locked ? "Đã khóa" : u.verified ? "Hoạt động" : "Chờ xác thực";
}
async function load(): Promise<Dataset> {
  const res = await authenticated("/api/admin");
  if (!res.ok) throw Error();
  return res.json();
}
export function Admin({ onRooms }: { onRooms: () => void }) {
  return (
    <AntApp>
      <Management onRooms={onRooms} />
    </AntApp>
  );
}
function Management({ onRooms }: { onRooms: () => void }) {
  const { message } = AntApp.useApp();
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["admin"],
    queryFn: load,
    retry: false,
    gcTime: 0,
  });
  const rights91=useRights();
  const [permissions,manage]=useState<string>();
  const [org, setOrg] = useState(false);
  const [edit, setEdit] = useState<Unit>();
  const [user, setUser] = useState<User>();
  const [saving, setSaving] = useState(false);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);

  const [reason, setReason] = useState("");
  if (isPending) return <Spin />;
  if (!data || isError)
    return (
      <article>
        Không tải được dữ liệu quản trị.{" "}
        <button onClick={() => location.reload()}>Tải lại trang</button>
      </article>
    );
  const { users, units, actor } = data;
  if(permissions!==undefined&&rights91["admin.assign"])return <Access initial={permissions} users={users} units={units} actor={actor} back={()=>manage(undefined)}/>;
  const label = (id: string) => units.find((u) => u.id === id)?.name || "—";
  const path = (id: string) =>
    ancestors(units, id)
      .reverse()
      .map((u) => u.name)
      .join(" / ");
  const filtered = users.filter(
    (u) =>
      [u.email, u.person.name, u.phone]
        .join(" ")
        .toLowerCase()
        .includes((filters.search || "").trim().toLowerCase()) &&
      (!filters.status || status(u) === filters.status) &&
      (["company", "department", "position"] as const).every(
        (k) => !filters[k] || filters[k] === u[k],
      ),
  );
  function filter(key: string, value: string) {
    setFilters({ ...filters, [key]: value });
    setPage(1);
  }
  async function save(url: string, body: object) {
    if (saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/" + url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.status === 401) {
        location.reload();
        return;
      }
      if (!res.ok) {
        const err = await res.json();
        message.error(
          Array.isArray(err.message)
            ? "Hãy kiểm tra lại các trường thông tin."
            : err.message,
        );
        return;
      }
      setUser(undefined);
      setEdit(undefined);
      await refetch();
      message.success("Đã lưu thay đổi.");
    } catch {
      message.error("Mất kết nối. Hãy tải lại để kiểm tra kết quả.");
    } finally {
      setSaving(false);
    }
  }

  const count = (id: string) =>
    users.filter((u) =>
      [u.department, u.officeId, u.position].some(
        (k) => k && ancestors(units, k).some((p) => p.id === id),
      ),
    ).length;
  return (
    <div className="manage">
      <small>08 / QUẢN TRỊ</small>
      <h1>Quản trị hệ thống</h1>
      {!org&&rights91["admin.users"]&&<NameReviews actor={actor}/>}
      <div className="tabs">
        <button className={!org ? "primary" : ""} onClick={() => setOrg(false)}>
          Người dùng
        </button>
        <button className={org ? "primary" : ""} onClick={() => setOrg(true)}>
          Danh mục tổ chức
        </button>
        {rights91["admin.assign"]&&<button onClick={()=>manage("")}>Phân quyền chức năng</button>}
        {rights91["rooms.read"]&&<button onClick={onRooms}>Phòng họp →</button>}
      </div>
      {!org ? (
        <>
          <article>
            <b>{filtered.length} tài khoản</b>
            <h2>Người dùng</h2>
            <div className="filters">
              <label>
                Tìm kiếm
                <input
                  placeholder="Họ tên, email, điện thoại"
                  onChange={(e) => filter("search", e.target.value)}
                  value={filters.search || ""}
                />
              </label>
              {Object.entries({
                company: "Công ty",
                department: "Ban / bộ phận",
                position: "Chức vụ",
                status: "Trạng thái",
              }).map(([key, title]) => (
                <label key={key}>
                  {title}
                  <select
                    value={filters[key] || ""}
                    onChange={(e) => filter(key, e.target.value)}
                  >
                    <option value="">Tất cả</option>
                    {key === "status"
                      ? ["Hoạt động", "Chờ xác thực", "Đã khóa"].map((s) => (
                          <option key={s}>{s}</option>
                        ))
                      : units
                          .filter((u) =>
                            key === "department"
                              ? ["TEAM", "DEPARTMENT"].includes(u.kind)
                              : u.kind === key.toUpperCase(),
                          )
                          .map((u) => (
                            <option key={u.id} value={u.id}>
                              {path(u.id)}
                            </option>
                          ))}
                  </select>
                </label>
              ))}
            </div>
          </article>
          <article>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    {[
                      "Tài khoản",
                      "Ban / bộ phận",
                      "Quyền",
                      "Trạng thái",
                      "Quản lý",
                    ].map((s) => (
                      <th key={s}>{s}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.slice((page - 1) * 10, page * 10).map((u) => (
                    <tr key={u.id}>
                      <td>
                        <strong>{u.person.name}</strong>
                        {u.email}
                        {u.phone&&users.some(
                          (v) => v.id !== u.id && v.phone === u.phone,
                        ) && <em>Trùng điện thoại</em>}
                      </td>
                      <td>
                        {label(u.department)}
                        <br />
                        {label(u.company)}
                      </td>
                      <td>
                        {roleNames[u.role]}
                        {u.grants.map((g) => (
                          <div key={g.permission}>{rights[g.permission]}</div>
                        ))}
                      </td>
                      <td>
                        <span
                          className={u.verified && !u.locked ? "good" : "muted"}
                        >
                          {status(u)}
                        </span>
                      </td>
                      <td>
                        <button
                          onClick={() => {
                            setUser(u);

                            setReason("");
                          }}
                        >
                          Chi tiết
                        </button>{rights91["admin.assign"]&&<button onClick={()=>manage(u.id)}>Phân quyền →</button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!filtered.length && <p>Không có tài khoản phù hợp.</p>}
            <Pagination
              hideOnSinglePage
              showSizeChanger={false}
              current={page}
              total={filtered.length}
              onChange={setPage}
            />
          </article>
        </>
      ) : (
        <>
          {Object.entries(kinds).map(([kind, title]) => (
            <article key={kind}>
              <button
                disabled={!rights91[kind==="POSITION"?"admin.jobs":"admin.units"]} className="primary add"
                onClick={() =>
                  setEdit({
                    id: "",
                    name: "",
                    parentId: null,
                    kind,
                    active: true,
                    revision: 0,
                  })
                }
              >
                + Thêm
              </button>
              <h2>{title}</h2>
              {units
                .filter((u) => u.kind === kind)
                .map((u) => (
                  <div key={u.id} className="line">
                    <div>
                      <strong>{u.name}</strong>
                      {u.parentId && path(u.parentId) + " · "}
                      {count(u.id)} nhân sự
                    </div>
                    <span>
                      {ancestors(units, u.id).every((x) => x.active)
                        ? "Đang dùng"
                        : "Ngừng dùng"}
                    </span>
                    <button disabled={!rights91[kind==="POSITION"?"admin.jobs":"admin.units"]} onClick={() => setEdit(u)}>Sửa →</button>
                  </div>
                ))}
            </article>
          ))}
        </>
      )}
      <Modal
        open={!!edit}
        destroyOnHidden
        footer={null}
        onCancel={() => setEdit(undefined)}
        title={edit && kinds[edit.kind]}
      >
        {edit && (
          <form
            className="manage"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const active = f.has("active");
              if (
                edit.active &&
                !active &&
                !confirm(
                  "Ngừng sử dụng mục này và các mục con khi chọn mới? Dữ liệu lịch sử vẫn được giữ.",
                )
              )
                return;
              save("units", {
                id: edit.id || undefined,
                kind: edit.kind,
                name: f.get("name"),
                active,
                revision: edit.revision,
                parentId: edit.parentId || f.get("parentId") || undefined,
              });
            }}
          >
            <label>
              Tên *
              <input
                name="name"
                required
                maxLength={120}
                defaultValue={edit.name}
              />
            </label>
            {parentKind[edit.kind] && (
              <label>
                Đơn vị cấp trên
                <select
                  required
                  disabled={!!edit.id}
                  name="parentId"
                  defaultValue={edit.parentId || ""}
                >
                  <option value="">Chọn đơn vị</option>
                  {units
                    .filter(
                      (u) =>
                        u.kind === parentKind[edit.kind] &&
                        (u.id === edit.parentId ||
                          ancestors(units, u.id).every((x) => x.active)),
                    )
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {path(u.id)}
                      </option>
                    ))}
                </select>
              </label>
            )}
            <p>
              <input
                type="checkbox"
                name="active"
                defaultChecked={edit.active}
              />{" "}
              Đang sử dụng
            </p>
            {edit.id && <p>{count(edit.id)} nhân sự đang liên kết.</p>}
            <button className="primary" disabled={saving}>
              Lưu danh mục
            </button>
          </form>
        )}
      </Modal>
      <Modal
        open={!!user}
        destroyOnHidden
        footer={null}
        width={940}
        title="Thông tin tài khoản"
        onCancel={() => setUser(undefined)}
      >
        {user && (
          <div className="manage split">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const form = new FormData(e.currentTarget);
                save("users/" + user.id, {
                  company: form.get("company"),
                  department: form.get("department"),
                  position: form.get("position"),
                  officeId: form.get("officeId") || null,
                  role:user.role,
                  revision: user.revision,
                  permissions:user.grants.map((g) => g.permission),
                });
              }}
            >
              <h2>{user.person.name}</h2>
              <p>
                {user.email} · {user.phone}
              </p>
              <OrgFields units={units} initial={user} admin />
              <p>{roleNames[user.role]}</p>
              {rights91["admin.assign"]&&<button type="button" onClick={()=>{manage(user.id);setUser(undefined)}}>Phân quyền chức năng →</button>}
              <button disabled={saving||!rights91["admin.users"]} className="primary">
                Lưu thay đổi
              </button>
            </form>
            <section>
              <h2>{status(user)}</h2>
              {rights91["admin.password"]&&user.verified&&!user.locked&&<button type="button" onClick={async()=>{
                if(!confirm("Gửi mã đặt lại mật khẩu tới "+user.email+"?"))return;
                try{await request("admin/users/"+user.id+"/reset",{});message.success("Đã gửi mã tới email tài khoản.")}
                catch(e){message.error(e instanceof Error?e.message:"Gửi mã thất bại.")}
              }}>Gửi mã đặt lại mật khẩu</button>}
              {rights91["admin.password"]&&user.verified&&!user.locked&&actor!==user.id&&(user.role!=="ADMIN"||rights91["admin.assign"])&&
                <button type="button" disabled={saving} onClick={async()=>{
                  if(!confirm("Đặt lại mật khẩu của "+user.email+" thành 123123123 và đăng xuất tất cả thiết bị? Người dùng cần mã email để đặt mật khẩu mới."))return;
                  setSaving(true);
                  try{
                    await request("admin/users/"+user.id+"/default-password",{});
                    message.success("Đã đặt lại mật khẩu. Người dùng cần đăng nhập lại và xác minh email.");
                    setUser(undefined);await refetch();
                  }catch(e){message.error(e instanceof Error?e.message:"Không đặt lại được mật khẩu.")}
                  finally{setSaving(false)}
                }}>Đặt lại mật khẩu mặc định</button>}
              {!user.verified && <p>Cần xác thực email trước khi cấp quyền.</p>}
              {user.lockReason && <p>{user.lockReason}</p>}
              {actor === user.id ? (
                <p>
                  Đây là tài khoản của bạn. Mở Chi tiết của một tài khoản khác
                  để cấp quyền hoặc khóa. Cần quản trị viên khác để thay đổi
                  quyền.
                </p>
              ) : (
                <>
                  <p>
                    Khóa tài khoản sẽ kết thúc các phiên đăng nhập và giữ lịch
                    sử.
                  </p>
                  <label>
                    Lý do {user.locked ? "mở khóa" : "khóa"}
                    <input
                      value={reason}
                      maxLength={250}
                      onChange={(e) => setReason(e.target.value)}
                    />
                  </label>
                  <button
                    className="warn"
                    disabled={saving || !reason.trim()||!rights91["admin.lock"]}
                    onClick={() => {
                      if (
                        confirm(
                          user.locked
                            ? "Mở khóa tài khoản này?"
                            : "Khóa tài khoản này?",
                        )
                      )
                        save("users/" + user.id + "/lock", {
                          locked: !user.locked,
                          revision: user.revision,
                          reason,
                        });
                    }}
                  >
                    {user.locked ? "Mở khóa" : "Khóa tài khoản"}
                  </button>
                </>
              )}
            </section>
          </div>
        )}
      </Modal>
    </div>
  );
}
