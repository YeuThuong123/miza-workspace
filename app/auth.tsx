"use client";
import { useEffect, useState, FormEvent } from "react";
import {Brand} from "./theme";
import { Input } from "antd";
import "./auth.css";

async function post(action: string, body: object = {}) {
  const res = await fetch("/api/auth/" + action, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    if (res.status === 429)
      throw Error("Bạn thao tác quá nhanh. Hãy thử lại sau một phút.");
    throw Error(
      typeof data.message === "string"
        ? data.message
        : "Kiểm tra lại các trường thông tin.",
    );
  }
  if(action==="login")return await res.json() as {changeRequired?:boolean};
}
let refreshing:Promise<void>|undefined;
export async function authenticated(url: string, options?: RequestInit) {
  const read = () => fetch(url, { ...options, cache: "no-store" });
  const res = await read();
  if (res.status !== 401) return res;
  try {
    refreshing ??= post("refresh").then(()=>{}).finally(()=>{refreshing=undefined});
    await refreshing;
  } catch {
    return read();
  }
  return read();
}
export function Logout() {
  const [error, set] = useState(false);
  return (
    <>
      <button
        onClick={async () => {
          try {
            await post("logout");
            window.location.reload();
          } catch {
            set(true);
          }
        }}
      >
        Đăng xuất
      </button>
      {error && <p role="alert">Chưa đăng xuất được. Vui lòng thử lại.</p>}
    </>
  );
}
const titles = {
  login: "Đăng nhập",
  profile: "Tạo tài khoản",
  register: "Đặt mật khẩu",
  verify: "Xác thực email công ty",
  forgot: "Quên mật khẩu",
  reset: "Đặt lại mật khẩu",
};
type Step = keyof typeof titles;
import { OrgFields, Unit } from "./organization";
const fields = {
  name: "Họ tên",

  phone: "Số điện thoại",
};
const actions = {
  login: "Đăng nhập",
  profile: "Tiếp tục đặt mật khẩu →",
  register: "Đăng ký và gửi email xác thực",
  verify: "Xác thực và kích hoạt",
  forgot: "Gửi mã đặt lại mật khẩu",
  reset: "Lưu mật khẩu mới",
};
export function Auth() {
  const [units, setUnits] = useState<Unit[]>([]);
  const [step, setStep] = useState<Step>("login");
  const [email, setEmail] = useState("");
  const [profile, save] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [port, setPort] = useState(8025);
  useEffect(() => {
    if (step !== "profile") return;
    fetch("/api/organization")
      .then((r) => r.json())
      .then((rows) => {
        if (Array.isArray(rows)) setUnits(rows);
      })
      .catch(() => {});
  }, [step]);
  useEffect(() => {
    fetch("/api/local-mail")
      .then((r) => r.json())
      .then((v) => setPort(v.port))
      .catch(() => {});
  }, []);
  const otp = step === "verify" || step === "reset";
  const password = step === "register" || step === "reset";
  function go(to: Step, message = "") {
    setStep(to);
    setNotice(message);
    setError("");
  }
  function link(to: Step, text: string) {
    return (
      <button type="button" disabled={busy} onClick={() => go(to)}>
        {text}
      </button>
    );
  }
  async function execute(work: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await work();
    } catch (e) {
      setError(
        e instanceof Error && !(e instanceof TypeError)
          ? e.message
          : "Chưa kết nối được máy chủ. Hãy thử lại.",
      );
    } finally {
      setBusy(false);
    }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(
      new FormData(event.currentTarget),
    ) as Record<string, string>;
    if (step === "profile") {
      save(form);
      go("register");
      return;
    }
    if (password && form.password !== form.confirm) {
      setError("Hai mật khẩu chưa trùng khớp.");
      return;
    }
    execute(async () => {
      const result=await post(step, {
        ...(step === "register" ? profile : {}),
        ...form,
        email,
      });
      if (step === "login") {
        if(result?.changeRequired){
          go("reset","Bạn đang dùng mật khẩu mặc định. Nhập mã xác minh gửi tới email và đặt mật khẩu mới để tiếp tục.");
          return;
        }
        window.location.reload();
        return;
      }
      if (step === "register") {
        go("verify", "Đã gửi mã kích hoạt.");
        return;
      }
      if (step === "forgot") {
        go("reset", "Nếu tài khoản đã kích hoạt, bạn sẽ nhận được mã đặt lại.");
        return;
      }
      go(
        "login",
        step === "verify"
          ? "Đã kích hoạt tài khoản. Mời bạn đăng nhập."
          : "Đã đổi mật khẩu. Mời bạn đăng nhập lại.",
      );
    });
  }
  return (
    <div className="access">
      <div className="brand">
        <Brand/>
        <i>Where difference created</i>
        <small>WORKSPACE NỘI BỘ</small>
        <span className="wish96">Giáng sinh an lành!</span>
        <h1>Lịch làm việc và cuộc họp</h1>
        <p>
          Lên lịch cá nhân, điều phối cuộc họp và theo dõi tình hình tham dự của
          Tập đoàn Miza.
        </p>
        <div>
          <strong>Dùng email công ty</strong>Tài khoản cần được xác thực email
          trước khi đăng nhập.
        </div>
      </div>
      <div className={"account " + step}>
        <form key={step} onSubmit={submit}>
          <small>
            {step === "profile"
              ? "ĐĂNG KÝ / BƯỚC 01/02"
              : step === "register"
                ? "ĐĂNG KÝ / BƯỚC 02/02"
                : "TÀI KHOẢN MIZA"}
          </small>
          <h2>{titles[step]}</h2>
          {step === "login" && (
            <p>
              Sử dụng email công ty đã xác thực để truy cập không gian làm việc.
            </p>
          )}
          {step === "profile" && <OrgFields units={units} initial={profile} />}
          <div className="inputs">
            {step === "profile" &&
              Object.entries(fields).map(([name, label]) => (
                <label key={name}>
                  {label} *
                  <input
                    name={name}
                    required
                    defaultValue={profile[name]}
                    maxLength={120}
                    pattern={name === "phone" ? "[+]?[0-9]{8,15}" : ".*\\S.*"}
                    placeholder={
                      name === "phone"
                        ? "8–15 chữ số"
                        : "Nhập " + label.toLowerCase()
                    }
                  />
                </label>
              ))}
            <label>
              Email công ty
              <input
                type="email"
                required
                autoComplete="email"
                maxLength={254}
                readOnly={step === "register"}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Nhập email công ty"
              />
            </label>
          </div>
          {otp && (
            <label>
              Mã gồm 6 chữ số · Hiệu lực 10 phút
              <input
                name="code"
                required
                autoComplete="one-time-code"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
              />
            </label>
          )}
          {(password || step === "login") && (
            <label>
              {password ? "Mật khẩu mới" : "Mật khẩu"}
              <Input.Password
                name="password"
                required
                minLength={8}
                maxLength={128}
                autoComplete={password ? "new-password" : "current-password"}
                placeholder="Tối thiểu 8 ký tự"
              />
            </label>
          )}
          {password && (
            <label>
              Nhập lại mật khẩu
              <Input.Password
                name="confirm"
                required
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
              />
            </label>
          )}
          {step === "login" && (
            <div className="forgotLink">{link("forgot", "Quên mật khẩu?")}</div>
          )}
          {notice && <p role="status">{notice}</p>}
          {error && <p role="alert">{error}</p>}
          <button disabled={busy} className="submit">
            {busy ? "Đang xử lý…" : actions[step]}
          </button>
          {otp && (
            <div className="mail">
              <a
                href={"http://127.0.0.1:" + port}
                target="_blank"
                rel="noreferrer"
              >
                Mở hộp thư thử nghiệm ↗
              </a>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  execute(async () => {
                    await post(step === "verify" ? "resend" : "forgot", {
                      email,
                    });
                    setNotice("Nếu email hợp lệ, mã mới sẽ có trong hộp thư.");
                  })
                }
              >
                Gửi lại mã
              </button>
            </div>
          )}
          <div className="links">
            {step === "login" ? (
              <>
                Chưa có tài khoản? {link("profile", "Tạo tài khoản")}{" "}
                {link("verify", "Xác thực email")}
              </>
            ) : (
              <>
                {step === "register" && link("profile", "← Sửa thông tin")}
                {link("login", "Quay lại đăng nhập")}
              </>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
