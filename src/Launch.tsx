import { Owner, Feedback } from "./Owner";
import { useEffect, useState, type ReactNode } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  ArrowRight,
  Orbit,
  Check,
  ChartSpline,
  CalendarDays,
  Users,
  Eye,
  EyeOff,
} from "lucide-react";
import Horizon from "./Horizon";
import "./launch.css";
const languages = ["Français", "English", "Español", "Português", "العربية"];
const codes = ["fr", "en", "es", "pt", "ar"];
const pages = [
  [],
  "Today|Contacts|Organizations|Projects|Tasks|Settings|Calendar|Performance|Follow-up|Notifications|Teams|Messages|Finance|Prospecting|Insights|Activity|Automations|Tickets".split(
    "|",
  ),
  "Hoy|Contactos|Organizaciones|Proyectos|Tareas|Ajustes|Calendario|Rendimiento|Seguimiento|Notificaciones|Equipos|Mensajes|Finanzas|Prospección|Análisis|Actividad|Automatizaciones|Tickets".split(
    "|",
  ),
  "Hoje|Contatos|Organizações|Projetos|Tarefas|Configurações|Calendário|Desempenho|Acompanhamento|Notificações|Equipes|Mensagens|Finanças|Prospecção|Análise|Atividade|Automações|Chamados".split(
    "|",
  ),
  "اليوم|جهات الاتصال|المؤسسات|المشاريع|المهام|الإعدادات|التقويم|الأداء|المتابعة|الإشعارات|الفرق|الرسائل|المالية|العملاء المحتملون|التحليلات|النشاط|الأتمتة|التذاكر".split(
    "|",
  ),
];
function useLocale() {
  const [i, I] = useState(() =>
    Math.max(0, codes.indexOf(localStorage.getItem("sawda-lang") || "fr")),
  );
  const t = (v: string) => v.split("|")[i];
  const picker = (
    <select
      aria-label="Langue"
      value={i}
      onChange={(e) => {
        const n = Number(e.target.value);
        localStorage.setItem("sawda-lang", codes[n]);
        I(n);
      }}
    >
      {languages.map((x, j) => (
        <option value={j} key={x}>
          {x}
        </option>
      ))}
    </select>
  );
  return {
    t,
    picker,
    lang: codes[i],
    dir: i === 4 ? "rtl" : "ltr",
    labels: pages[i],
  };
}
type Locale = ReturnType<typeof useLocale>;
const pricing = "Tarifs|Pricing|Precios|Preços|الأسعار";
const login = "Connexion|Sign in|Iniciar sesión|Entrar|تسجيل الدخول";
const create =
  "Créer un compte|Create account|Crear cuenta|Criar conta|إنشاء حساب";
const trial =
  "14 jours gratuits · Sans carte|14 days free · No card|14 días gratis · Sin tarjeta|14 dias grátis · Sem cartão|14 يومًا مجانًا دون بطاقة";
const test =
  "Paiements de test|Test payments|Pagos de prueba|Pagamentos de teste|مدفوعات تجريبية";
const back = "Retour|Back|Volver|Voltar|رجوع";
const plans = ["Starter", "Pro", "Business"];
const monthly = "Mensuel|Monthly|Mensual|Mensal|شهري";
const annual = "Annuel|Yearly|Anual|Anual|سنوي";
const config =
  "Service de test non configuré.|Test service not configured.|Servicio de prueba sin configurar.|Serviço de teste não configurado.|خدمة الاختبار غير مهيأة.";
function Brand({ go }: { go: () => void }) {
  return (
    <button className="wordmark" onClick={go}>
      <Orbit />
      sawda CRM
    </button>
  );
}
function Prices({
  l,
  select,
  busy = false,
  label,
}: {
  l: Locale;
  select: (plan: string, year: boolean) => void;
  busy?: boolean;
  label: string;
}) {
  const [year, Y] = useState(false),
    { t } = l;
  return (
    <div id="prices">
      <div className="launchRow">
        <h2>{t(pricing)}</h2>
        <div className="cadence">
          {[monthly, annual].map((x, i) => (
            <button key={x} aria-pressed={year === !!i} onClick={() => Y(!!i)}>
              {t(x)}
            </button>
          ))}
        </div>
      </div>
      <div className="offers">
        {plans.map((p, i) => (
          <article key={p}>
            <small>{p}</small>
            <h2>
              {[9, 19, 49][i] * (year ? 10 : 1)} €{" "}
              <span>
                / {t(year ? "an|year|año|ano|سنة" : "mois|month|mes|mês|شهر")}
              </span>
            </h2>
            <p>
              {t(
                [
                  "Indépendants|Freelancers|Autónomos|Autônomos|المستقلون",
                  "Petites équipes|Small teams|Equipos pequeños|Pequenas equipes|فرق صغيرة",
                  "Entreprises|Companies|Empresas|Empresas|الشركات",
                ][i],
              )}
            </p>
            <button
              disabled={busy}
              className="gold"
              onClick={() => select(p, year)}
            >
              {label}
              <ArrowRight />
            </button>
          </article>
        ))}
      </div>
      <p className="notice">{t(test)}</p>
    </div>
  );
}
// Capture the callback before Supabase consumes the URL fragment.
const expiredLink = [location.search, location.hash.slice(1)].some(
  (part) => new URLSearchParams(part).get("error_code") === "otp_expired",
);
export function Launch({
  db,
  enter,
}: {
  db: SupabaseClient | null;
  enter: () => void;
}) {
  const l = useLocale(),
    { t, picker, lang, dir } = l;
  const [address, setAddress] = useState(""),
    [wait, count] = useState(0);
  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => count((n) => Math.max(0, n - 1)), 1000);
    return () => clearTimeout(timer);
  }, [wait]);
  const [view, V] = useState(
      db && expiredLink
        ? "login"
        : db && new URLSearchParams(location.search).has("confirmation")
          ? "confirm"
          : "home",
    ),
    [busy, B] = useState(false),
    [error, E] = useState(
      db && expiredLink
        ? t(
            "Lien expiré ou déjà utilisé. Demandez un nouveau lien de confirmation ou de réinitialisation.|Expired or used link. Request a new confirmation or reset link.|Enlace caducado o usado. Solicita otro enlace.|Link expirado ou usado. Solicite outro.|انتهت صلاحية الرابط أو استُخدم. اطلب رابطًا جديدًا.",
          )
        : "",
    ),
    [visible, S] = useState(false);
  const confirmEmail = view === "confirm",
    signup = view === "signup",
    forgot = view === "forgot";
  function go(v: string) {
    V(v);
    E("");
    S(false);
    window.scrollTo(0, 0);
  }
  const resend =
    "Renvoyer le lien|Resend link|Reenviar enlace|Reenviar link|إعادة إرسال الرابط";
  function problem(err: { code?: string; message: string; status?: number }) {
    if (err.status === 429 || err.code === "over_email_send_rate_limit") {
      count(60);
      return t(
        "Limite d’envoi atteinte. Réessayez plus tard.|Email limit reached. Try later.|Límite alcanzado. Inténtalo más tarde.|Limite atingido. Tente mais tarde.|حاول لاحقًا.",
      );
    }
    if (
      err.code === "email_address_not_authorized" ||
      /email address not authorized/i.test(err.message)
    )
      return (
        t(
          "Le service d’envoi refuse cette adresse. Contactez le propriétaire du site.|Email address not authorized.|Dirección no autorizada.|Endereço não autorizado.|العنوان غير مصرح به.",
        ) + " [EMAIL-REFUSED]"
      );
    if (/database error/i.test(err.message))
      return (
        t(
          "La base de données a refusé la demande. Contactez le propriétaire du site.|Database error. Contact the site owner.|Error de base de datos.|Erro de banco de dados.|خطأ في قاعدة البيانات.",
        ) + " [AUTH-DB]"
      );
    if (
      /sending (confirmation|recovery|magic link|email)|smtp/i.test(err.message)
    )
      return (
        t(
          "Le service d’envoi n’a pas pu expédier l’e-mail. Réessayez plus tard.|Email delivery failed. Try later.|Error de envío. Inténtalo más tarde.|Falha no envio. Tente mais tarde.|تعذر الإرسال. حاول لاحقًا.",
        ) + " [AUTH-MAIL]"
      );
    if (err.status && err.status >= 500)
      return (
        t(
          "Le service d’authentification est indisponible. Réessayez plus tard.|Authentication unavailable.|Autenticación no disponible.|Autenticação indisponível.|خدمة المصادقة غير متاحة.",
        ) +
        " [AUTH-" +
        err.status +
        "]"
      );
    return err.message;
  }
  const start = () => (db ? go("signup") : enter());
  const demo =
    "Explorer la démo|Explore demo|Ver demo|Ver demonstração|استكشف العرض";
  const features = [
    "Contacts|Contacts|Contactos|Contatos|جهات الاتصال",
    "Rendez-vous|Meetings|Citas|Reuniões|المواعيد",
    "Ventes|Sales|Ventas|Vendas|المبيعات",
  ];
  return (
    <div className="launch" dir={dir} lang={lang}>
      <div className="shell">
        <div className="launchRow top">
          <Brand go={() => go("home")} />
          <div className="tools8">
            {picker}
            {view === "home" ? (
              <button onClick={() => (db ? go("login") : enter())}>
                {t(db ? login : demo)}
              </button>
            ) : (
              <button disabled={busy} onClick={() => go("home")}>
                {t(back)}
              </button>
            )}
          </div>
        </div>
        {view === "home" ? (
          <>
            <div className="pitch">
              <div>
                <h1>
                  {t("Gestion|Sales|Gestión|Gestão|إدارة")}
                  <br />
                  <i>
                    {t("commerciale|management|comercial|comercial|المبيعات")}
                  </i>
                </h1>
                <div className="benefits">
                  {features.map((f, i) => {
                    const Icon = [Users, CalendarDays, ChartSpline][i];
                    return (
                      <div key={f}>
                        <Icon />
                        {t(f)}
                      </div>
                    );
                  })}
                </div>
                <div className="tools8">
                  <button className="gold" onClick={start}>
                    {t(
                      db
                        ? "Essayer gratuitement|Start free trial|Probar gratis|Testar grátis|ابدأ مجانًا"
                        : demo,
                    )}{" "}
                    <ArrowRight />
                  </button>
                  <button
                    onClick={() =>
                      document.getElementById("prices")?.scrollIntoView()
                    }
                  >
                    {t(pricing)}
                  </button>
                </div>
                <p className="caption">
                  <Check />
                  {t(trial)}
                </p>
              </div>
              <div className="sky8">
                <Horizon />
              </div>
            </div>
            <Prices
              l={l}
              label={t(db ? create : demo)}
              select={(plan, year) => {
                sessionStorage.setItem(
                  "sawda-choice",
                  plan + " " + t(year ? annual : monthly),
                );
                start();
              }}
            />
          </>
        ) : (
          <div className="gateway">
            <div className="sky8">
              <Horizon />
            </div>
            <section>
              <h2>
                {t(
                  confirmEmail
                    ? "Confirmer mon e-mail|Confirm my email|Confirmar mi correo|Confirmar meu e-mail|تأكيد البريد"
                    : forgot
                      ? "Mot de passe oublié|Reset password|Recuperar contraseña|Recuperar senha|استعادة كلمة المرور"
                      : signup
                        ? create
                        : "Connexion|Sign in|Iniciar sesión|Entrar|تسجيل الدخول",
                )}
              </h2>
              {confirmEmail && (
                <p>
                  {t(
                    "Ouvrez le lien du dernier e-mail de confirmation. Vérifiez aussi vos spams et l’adresse ci-dessous.|Open the latest confirmation link. Check spam and your address below.|Abre el último enlace. Revisa el correo no deseado y tu dirección.|Abra o último link. Confira o spam e o endereço.|افتح أحدث رابط وتحقق من البريد غير المرغوب فيه والعنوان.",
                  )}
                </p>
              )}
              {signup && (
                <p>
                  {sessionStorage.getItem("sawda-choice") &&
                    sessionStorage.getItem("sawda-choice") + " · "}
                  {t(trial)}
                </p>
              )}
              <form
                key={view}
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!db || busy || ((confirmEmail || forgot) && wait > 0))
                    return;
                  const f = new FormData(e.currentTarget),
                    email = String(f.get("email")).trim(),
                    password = String(f.get("password"));
                  const redirectTo = location.origin + "/";
                  B(true);
                  E("");
                  try {
                    if (confirmEmail) {
                      const result = await db.auth.resend({
                        type: "signup",
                        email,
                        options: { emailRedirectTo: redirectTo },
                      });
                      if (result.error) E(problem(result.error));
                      else {
                        count(60);
                        E(
                          t(
                            "Si ce compte attend une confirmation, vérifiez votre messagerie.|If confirmation is pending, check your inbox.|Si falta confirmar, revisa tu correo.|Se a confirmação estiver pendente, confira sua caixa de entrada.|تحقق من بريدك إذا كان التأكيد معلقًا.",
                          ),
                        );
                      }
                      return;
                    }
                    const result = forgot
                      ? await db.auth.resetPasswordForEmail(email, {
                          redirectTo,
                        })
                      : signup
                        ? await db.auth.signUp({
                            email,
                            password,
                            options: {
                              emailRedirectTo: redirectTo,
                              data: {
                                full_name: String(f.get("name")).trim(),
                              },
                            },
                          })
                        : await db.auth.signInWithPassword({ email, password });
                    if (result.error) {
                      if (
                        result.error.code === "email_not_confirmed" ||
                        /email not confirmed/i.test(result.error.message)
                      )
                        go("confirm");
                      else E(problem(result.error));
                    } else if (forgot) {
                      count(60);
                      E(
                        t(
                          "Si ce compte existe, vérifiez votre boîte de réception et vos spams. Utilisez le lien le plus récent.|If the account exists, a link has been sent.|Si la cuenta existe, recibirás un enlace.|Se a conta existe, um link foi enviado.|إذا كان الحساب موجودًا، فقد أرسلنا رابطًا.",
                        ),
                      );
                    } else if (
                      signup &&
                      !("session" in result.data && result.data.session)
                    ) {
                      go("confirm");
                      count(60);
                    }
                  } catch {
                    E(
                      t(
                        "Connexion impossible. Réessayez.|Connection failed. Retry.|Conexión fallida.|Falha na conexão.|تعذر الاتصال.",
                      ),
                    );
                  } finally {
                    B(false);
                  }
                }}
              >
                {signup && (
                  <label>
                    {t(
                      "Nom complet|Full name|Nombre completo|Nome completo|الاسم الكامل",
                    )}
                    <input
                      name="name"
                      autoComplete="name"
                      required
                      maxLength={100}
                      pattern=".*\S.*"
                    />
                  </label>
                )}
                <label>
                  E-mail
                  <input
                    type="email"
                    autoComplete="email"
                    name="email"
                    value={address}
                    onChange={(e) => {
                      setAddress(e.target.value);
                      E("");
                    }}
                    required
                    placeholder="alex@example.com"
                  />
                </label>
                {!forgot && !confirmEmail && (
                  <label>
                    {t("Mot de passe|Password|Contraseña|Senha|كلمة المرور")}
                    <div className="password8">
                      <input
                        autoComplete={
                          signup ? "new-password" : "current-password"
                        }
                        type={visible ? "text" : "password"}
                        required
                        name="password"
                        minLength={8}
                        placeholder={t(
                          "8 caractères minimum|8 characters minimum|Mínimo 8 caracteres|Mínimo 8 caracteres|8 أحرف على الأقل",
                        )}
                      />
                      <button
                        type="button"
                        aria-label={t(
                          "Voir le mot de passe|Show password|Ver contraseña|Ver senha|عرض كلمة المرور",
                        )}
                        aria-pressed={visible}
                        onClick={() => S(!visible)}
                      >
                        {visible ? <EyeOff /> : <Eye />}
                      </button>
                    </div>
                  </label>
                )}
                <button
                  className="gold"
                  disabled={busy || ((confirmEmail || forgot) && wait > 0)}
                >
                  {t(
                    confirmEmail
                      ? resend
                      : forgot
                        ? "Envoyer le lien|Send link|Enviar enlace|Enviar link|أرسل الرابط"
                        : signup
                          ? create
                          : login,
                  )}
                  {(confirmEmail || forgot) && wait > 0 ? (
                    " (" + wait + " s)"
                  ) : (
                    <ArrowRight />
                  )}
                </button>
              </form>
              {error && <p role="status">{error}</p>}
              {(view === "login" || signup) && (
                <button disabled={busy} onClick={() => go("confirm")}>
                  {t(
                    "E-mail de confirmation non reçu ?|Missing confirmation email?|¿No recibiste la confirmación?|Não recebeu a confirmação?|لم يصلك بريد التأكيد؟",
                  )}
                </button>
              )}
              {view === "login" && (
                <button disabled={busy} onClick={() => go("forgot")}>
                  {t(
                    "Mot de passe oublié ?|Forgot password?|¿Olvidaste la contraseña?|Esqueceu a senha?|نسيت كلمة المرور؟",
                  )}
                </button>
              )}
              <button
                disabled={busy}
                onClick={() => go(view === "login" ? "signup" : "login")}
              >
                {t(view === "login" ? create : login)}
              </button>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
type Stats = {
  users: number;
  newUsers: number;
  active: number;
  trial: number;
  expired: number;
  monthly: number;
};
type Status = {
  days: number;
  legacy: boolean;
  plan?: string;
  linked?: boolean;
  yearly?: boolean;
  ending?: boolean;
  until?: string;
  stats?: Stats;
  suspended?: boolean;
  gift?: string;
  setup?: boolean;
};
const sample: Status = {
  days: 14,
  legacy: false,
  stats: {
    users: 32,
    newUsers: 12,
    active: 9,
    trial: 20,
    expired: 3,
    monthly: 201,
  },
};
export function Access({
  db,
  children,
}: {
  db: SupabaseClient | null;
  children: (
    open: () => void,
    labels: string[],
    title: string,
    owner?: () => void,
  ) => ReactNode;
}) {
  const l = useLocale(),
    { t, picker, lang, dir, labels } = l;
  const [version, refreshStats] = useState(0),
    [manage, showOwner] = useState(false);
  const [status, A] = useState<Status | null>(db ? null : sample),
    [open, O] = useState(new URLSearchParams(location.search).has("billing")),
    [busy, B] = useState(false),
    [error, E] = useState("");
  async function request(op: string, plan?: string, yearly?: boolean) {
    if (!db) throw Error();
    const { data } = await db.auth.getSession();
    if (!data.session) throw Error();
    const r = await fetch("/api/billing", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + data.session.access_token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ op, plan, yearly }),
    });
    if (!r.ok) throw Error(r.status === 503 ? "setup" : "service");
    return r.json();
  }
  useEffect(() => {
    if (!db) return;
    let valid = true;
    const client = db;
    let nextSync = 0,
      sequence = 0;
    async function refresh() {
      const current = ++sequence;
      const result = await client.rpc("sawda_status");
      if (!valid) return;
      if (result.error) {
        if (result.error.code === "PGRST202" || result.error.code === "42883")
          A({ days: 0, legacy: true, setup: true });
        else E(result.error.message);
        return;
      }
      let next = result.data as Status;
      if (next.linked && !next.suspended && Date.now() >= nextSync) {
        nextSync = Date.now() + 300000;
        try {
          await request("sync");
          const updated = await client.rpc("sawda_status");
          if (updated.data) next = updated.data;
        } catch {
          if (valid) E("Actualisation indisponible.");
        }
      }
      if (valid && current === sequence) A(next);
    }
    void refresh();
    const timer = setInterval(refresh, 60000);
    window.addEventListener("focus", refresh);
    return () => {
      valid = false;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [db, version]);
  useEffect(() => {
    if (!db || !status || status.suspended || status.setup) return;
    const visit = () => {
      if (!document.hidden)
        void db.rpc("sawda_portal", { op: "visit", args: {} }).then(() => {});
    };
    visit();
    document.addEventListener("visibilitychange", visit);
    return () => document.removeEventListener("visibilitychange", visit);
  }, [db, !!status, status?.suspended, status?.setup]);
  if (!status)
    return (
      <div className="launch">
        <div className="shell">
          <p>{error || "sawda CRM…"}</p>
          <button onClick={() => location.reload()}>Réessayer</button>
          <button onClick={() => db?.auth.signOut()}>Déconnexion</button>
        </div>
      </div>
    );
  if (status.suspended)
    return (
      <div className="launch">
        <div className="shell">
          <section>
            <h2>Accès suspendu</h2>
            <p>Contactez le propriétaire de sawda CRM.</p>
            <button onClick={() => location.reload()}>Actualiser</button>
            <button onClick={() => db?.auth.signOut()}>Déconnexion</button>
          </section>
        </div>
      </div>
    );
  if (manage && db && status.stats)
    return (
      <div className="launch">
        <div className="shell">
          <button onClick={() => showOwner(false)}>← Retour au CRM</button>
          <section>
            <h2>Espace propriétaire</h2>
            <Owner db={db} refresh={() => refreshStats((v) => v + 1)} />
          </section>
        </div>
      </div>
    );
  const allowed =
    status.gift || status.legacy || status.plan || status.days > 0;
  const account = t("Abonnement|Subscription|Suscripción|Assinatura|الاشتراك");
  if (!open && allowed)
    return children(
      () => O(true),
      labels,
      account,
      db && status.stats ? () => showOwner(true) : undefined,
    );
  const stats = status.stats;
  async function action(op: string, plan?: string, year?: boolean) {
    if (!db || status?.setup) return E(t(config));
    B(true);
    E("");
    try {
      const result = await request(op, plan, year);
      if (op === "checkout" && result.url) location.assign(result.url);
      else location.reload();
    } catch (e) {
      E(
        e instanceof Error && e.message === "setup"
          ? t(config)
          : t(
              "Paiement indisponible.|Unable to continue. Refresh status before retrying.|Actualiza el estado antes de reintentar.|Atualize o estado antes de tentar novamente.|حدّث الحالة قبل إعادة المحاولة.",
            ),
      );
    } finally {
      B(false);
    }
  }
  return (
    <div className="launch" lang={lang} dir={dir}>
      <div className="shell">
        <div className="launchRow top">
          <Brand
            go={() => {
              if (allowed) {
                if (location.protocol !== "file:")
                  history.replaceState(null, "", location.pathname);
                O(false);
              }
            }}
          />
          <div className="tools8">
            {picker}
            {allowed && (
              <button
                onClick={() => {
                  if (location.protocol !== "file:")
                    history.replaceState(null, "", location.pathname);
                  O(false);
                }}
              >
                {t(back)}
              </button>
            )}
            {db && (
              <button onClick={() => db.auth.signOut()}>
                {t("Déconnexion|Sign out|Salir|Sair|خروج")}
              </button>
            )}
          </div>
        </div>
        <section>
          <small>{t(test)}</small>
          <h2>{account}</h2>
          <p>
            {status.setup
              ? t(config)
              : status.gift && !status.plan
                ? "Accès offert jusqu’au " +
                  new Date(status.gift).toLocaleDateString(lang)
                : status.plan
                  ? status.plan +
                    " · " +
                    t(status.yearly ? annual : monthly) +
                    " · " +
                    new Date(status.until!).toLocaleDateString(lang)
                  : status.legacy
                    ? t(
                        "Accès conservé|Existing access|Acceso conservado|Acesso mantido|الوصول محفوظ",
                      )
                    : status.days
                      ? status.days +
                        " " +
                        t(
                          "jours d’essai restants|trial days left|días de prueba|dias de teste|أيام متبقية",
                        )
                      : t(
                          "Essai terminé|Trial ended|Prueba finalizada|Teste encerrado|انتهت التجربة",
                        )}
          </p>
          {status.plan &&
            (status.ending ? (
              <p>
                {t(
                  "Renouvellement désactivé|Renewal disabled|Renovación desactivada|Renovação desativada|التجديد متوقف",
                )}
              </p>
            ) : (
              <button
                disabled={busy}
                onClick={() => {
                  if (
                    confirm(
                      t(
                        "Arrêter le renouvellement ?|Stop renewal?|¿Cancelar renovación?|Cancelar renovação?|إلغاء التجديد؟",
                      ),
                    )
                  )
                    void action("cancel");
                }}
              >
                {t(
                  "Arrêter le renouvellement|Stop renewal|Cancelar renovación|Cancelar renovação|إلغاء التجديد",
                )}
              </button>
            ))}
          {db && (
            <button onClick={() => location.reload()}>
              {t(
                "Actualiser le statut|Refresh status|Actualizar estado|Atualizar estado|تحديث الحالة",
              )}
            </button>
          )}
          {new URLSearchParams(location.search).get("billing") === "cancel" && (
            <p>
              {t(
                "Paiement annulé.|Checkout canceled.|Pago cancelado.|Pagamento cancelado.|تم إلغاء الدفع.",
              )}
            </p>
          )}
          {new URLSearchParams(location.search).get("billing") === "success" &&
            !status.plan && (
              <p>
                {t(
                  "Confirmation en attente.|Awaiting Stripe confirmation. Refresh status.|Esperando confirmación. Actualiza el estado.|Aguardando confirmação. Atualize o estado.|بانتظار التأكيد. حدّث الحالة.",
                )}
              </p>
            )}
          {error && <p role="alert">{error}</p>}
        </section>
        {stats && (
          <section>
            <h2>
              {t(
                "Espace propriétaire|Owner dashboard|Panel del propietario|Painel do proprietário|لوحة المالك",
              )}{" "}
              {!db && "· Démo"}
            </h2>
            {db && (
              <button onClick={() => showOwner(true)}>
                Gérer les utilisateurs et les retours
              </button>
            )}
            <div className="owner8">
              {[
                ["Comptes|Accounts|Cuentas|Contas|حسابات", stats.users],
                [
                  "Nouveaux · 30 j|New · 30 days|Nuevos · 30 días|Novos · 30 dias|جديد خلال 30 يومًا",
                  stats.newUsers,
                ],
                ["Essais|Trials|Pruebas|Testes|تجارب", stats.trial],
                ["Expirés|Expired|Vencidos|Expirados|منتهية", stats.expired],
                [
                  "Abonnés|Subscribers|Suscriptores|Assinantes|مشتركون",
                  stats.active,
                ],
                [
                  "MRR simulé|Test MRR|MRR simulado|MRR simulado|دخل شهري تجريبي",
                  stats.monthly.toFixed(2) + " €",
                ],
              ].map(([k, v]) => (
                <div key={k}>
                  <small>{t(String(k))}</small>
                  <h2>{v}</h2>
                </div>
              ))}
            </div>
          </section>
        )}
        {db && !allowed && (
          <section>
            <Feedback db={db} />
          </section>
        )}
        {!status.plan && (
          <Prices
            l={l}
            label={t(
              "Tester le paiement|Test checkout|Probar el pago|Testar pagamento|اختبار الدفع",
            )}
            select={(p, y) => action("checkout", p, y)}
            busy={busy || !db || status.setup}
          />
        )}
      </div>
    </div>
  );
}
