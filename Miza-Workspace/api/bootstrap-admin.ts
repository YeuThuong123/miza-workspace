import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
async function bootstrap() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw Error("Nhap email da xac thuc.");
  await db.$transaction(
    async (tx) => {
      if (await tx.account.count({ where: { role: "ADMIN" } }))
        throw Error(
          "Da co quan tri vien. Hay cap quyen trong giao dien Quan tri.",
        );
      const user = await tx.account.findFirst({
        where: { email, verified: true, locked: false },
      });
      if (!user)
        throw Error("Khong tim thay tai khoan da xac thuc dang hoat dong.");
      await tx.account.update({
        where: { id: user.id },
        data: { role: "ADMIN", revision: { increment: 1 } },
      });
      await tx.adminLog.create({
        data: { actor: "local-cli", target: user.id, action: "INITIAL_ADMIN" },
      });
    },
    { isolationLevel: "Serializable" },
  );
  console.log("Da cap quyen quan tri. Tai lai trang.");
}
bootstrap()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
