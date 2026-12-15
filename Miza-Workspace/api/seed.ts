import { PrismaClient, Kind } from "@prisma/client";
const db = new PrismaClient();
async function seed() {
  await db.$transaction(async (tx) => {
    await tx.person.createMany({
      data: [
        { id: "ha", name: "Nguyễn Thu Hà" },
        { id: "nam", name: "Trần Quốc Nam" },
      ],
      skipDuplicates: true,
    });
    await tx.room.createMany({
      data: [
        { id: "A", name: "Phòng A.301", location: "Tòa A · Tầng 3" },
        { id: "B", name: "Phòng B.202", location: "Tòa B · Tầng 2" },
      ],
      skipDuplicates: true,
    });
    const week = new Date();
    week.setDate(week.getDate() - ((week.getDay() + 6) % 7));
    const rows: [number, number, number, string, Kind, string?, boolean?][] = [
      [0, 9, 0, "Giao ban tuần", "DIRECT", "A"],
      [0, 14, 0, "Rà soát tiến độ", "PERSONAL"],
      [1, 10, 0, "Kế hoạch sản xuất tháng 6", "DIRECT", "A", true],
      [1, 13, 30, "Làm việc với KHĐH", "PERSONAL"],
      [2, 8, 30, "Cập nhật dự án", "ONLINE"],
      [3, 11, 0, "Rà soát ngân sách", "HYBRID", "B", true],
      [4, 10, 30, "Tổng kết tuần", "DIRECT", "B"],
    ];
    for (const [day, h, m, title, kind, roomId, invited] of rows) {
      const start = new Date(week);
      start.setDate(start.getDate() + day);
      start.setHours(h, m, 0, 0);
      const id = "demo-" + day + "-" + h;
      await tx.event.upsert({
        where: { id },
        update: {},
        create: {
          id,
          title,
          kind,
          roomId,
          start,
          end: new Date(+start + 3600000),
          ownerId: invited ? "nam" : "ha",
          place: kind === "PERSONAL" ? "Văn phòng" : null,
          invitations: invited ? { create: { personId: "ha" } } : undefined,
        },
      });
    }
  });
}
seed().finally(() => db.$disconnect());
