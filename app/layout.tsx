import { AntdRegistry } from "@ant-design/nextjs-registry";
import "./style.css";
export const metadata = { title: "Miza Workspace · Tổng quan" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" data-theme="christmas">
      <body>
        <AntdRegistry>{children}</AntdRegistry>
      </body>
    </html>
  );
}
