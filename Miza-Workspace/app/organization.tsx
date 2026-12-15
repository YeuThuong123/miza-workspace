import { useState } from "react";
export type Unit = {
  id: string;
  kind: string;
  name: string;
  parentId: string | null;
  active?: boolean;
  revision?: number;
};
export const kinds: Record<string, string> = {
  COMPANY: "Công ty",
  SITE: "Cơ sở",
  DEPARTMENT: "Ban",
  TEAM: "Bộ phận",
  POSITION: "Chức vụ",
  OFFICE: "Văn phòng",
};
export function ancestors(rows: Unit[], id: string): Unit[] {
  const unit = rows.find((u) => u.id === id);
  return unit
    ? [unit, ...(unit.parentId ? ancestors(rows, unit.parentId) : [])]
    : [];
}
export function OrgFields({
  units,
  initial,
  admin = false,
}: {
  units: Unit[];
  initial: {
    company?: string;
    department?: string;
    position?: string;
    officeId?: string | null;
  };
  admin?: boolean;
}) {
  const [company, setCompany] = useState(initial.company || "");
  const [department, setDepartment] = useState(initial.department || "");
  const site = ancestors(units, department).find((u) => u.kind === "SITE");
  function choices(types: string[], current?: string | null, under?: string) {
    return units
      .filter((u) => types.includes(u.kind))
      .map((u) => {
        const path = ancestors(units, u.id);
        if (under !== undefined && !path.some((p) => p.id === under))
          return null;
        const inactive = path.some((p) => p.active === false);
        if (inactive && current !== u.id) return null;
        return (
          <option key={u.id} value={u.id}>
            {path
              .reverse()
              .filter((p) => p.kind !== "COMPANY" || u.kind === "COMPANY")
              .map((p) => p.name)
              .join(" / ")}
            {inactive ? " (đã ngừng)" : ""}
          </option>
        );
      });
  }
  return (
    <div className="orgFields">
      <label>
        Công ty *
        <select
          required
          name="company"
          value={company}
          onChange={(e) => {
            setCompany(e.target.value);
            setDepartment("");
          }}
        >
          <option value="">Chọn công ty</option>
          {choices(["COMPANY"], initial.company)}
        </select>
      </label>
      <label>
        Ban / bộ phận *
        <select
          required
          name="department"
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
        >
          <option value="">Chọn đơn vị</option>
          {choices(["DEPARTMENT", "TEAM"], initial.department, company)}
        </select>
      </label>
      <label>
        Chức vụ *
        <select required name="position" defaultValue={initial.position || ""}>
          <option value="">Chọn chức vụ</option>
          {choices(["POSITION"], initial.position)}
        </select>
      </label>
      {admin && (
        <label>
          Văn phòng mặc định
          <select
            key={site?.id}
            name="officeId"
            defaultValue={initial.officeId || ""}
          >
            <option value="">Chưa đặt</option>
            {choices(["OFFICE"], initial.officeId, site?.id || "")}
          </select>
        </label>
      )}
      {!units.length && (
        <p>Đang tải danh mục. Nếu chưa thấy dữ liệu, hãy tải lại trang.</p>
      )}
    </div>
  );
}
