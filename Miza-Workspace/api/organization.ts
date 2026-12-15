import { BadRequestException } from "@nestjs/common";
import { Prisma, Unit } from "@prisma/client";
export const parents: Record<string, string | undefined> = {
  COMPANY: undefined,
  SITE: "COMPANY",
  DEPARTMENT: "SITE",
  TEAM: "DEPARTMENT",
  POSITION: undefined,
  OFFICE: "SITE",
};
export function activeUnits(rows: Unit[]) {
  const byId = new Map(rows.map((u) => [u.id, u]));
  function active(u: Unit): boolean {
    const parent = u.parentId ? byId.get(u.parentId) : undefined;
    return u.active && (!parent || active(parent));
  }
  return rows.filter(active);
}
export async function validateAssignment(
  tx: Prisma.TransactionClient,
  data: {
    company: string;
    position: string;
    department: string;
    officeId?: string | null;
  },
  previous?: typeof data,
) {
  const rows = await tx.unit.findMany();
  const allowed = activeUnits(rows);
  function find(id: string, old?: string | null) {
    return (id === old ? rows : allowed).find((u) => u.id === id);
  }
  const division = find(data.department, previous?.department);
  const dept =
    division?.kind === "TEAM"
      ? rows.find((u) => u.id === division.parentId)
      : division;
  const site = rows.find((u) => u.id === dept?.parentId);
  const office = data.officeId ? find(data.officeId, previous?.officeId) : null;
  if (
    find(data.company, previous?.company)?.kind !== "COMPANY" ||
    find(data.position, previous?.position)?.kind !== "POSITION" ||
    dept?.kind !== "DEPARTMENT" ||
    site?.parentId !== data.company ||
    (data.officeId &&
      (office?.kind !== "OFFICE" || office.parentId !== site.id))
  )
    throw new BadRequestException(
      "Kiểm tra công ty, đơn vị, chức vụ và văn phòng cùng cơ sở.",
    );
}
