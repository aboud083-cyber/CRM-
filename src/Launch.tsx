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
  "Today|Contacts|Organizations|Deals|Tasks|Settings|Calendar|Performance|Assistant|Notifications|Teams|Messages|Finance|Prospecting|Insights|Activity".split(
    "|",
  ),
  "Hoy|Contactos|Organizaciones|Negocios|Tareas|Ajustes|Calendario|Rendimiento|Asistente|Notificaciones|Equipos|Mensajes|Finanzas|Prospección|Análisis|Actividad".split(
    "|",
  ),
  "Hoje|Contatos|Organizações|Negócios|Tarefas|Configurações|Calendário|Desempenho|Assistente|Notificações|Equipes|Mensagens|Finanças|Prospecção|Análise|Atividade".split(
    "|",
  ),
  "اليوم|جهات الاتصال|المؤسسات|الصفقات|المهام|الإعدادات|التقويم|الأداء|المساعد|الإشعارات|الفرق|الرسائل|المالية|العملاء المحتملون|التحليلات|النشاط".split(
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
  "Bêta · Paiements de test uniquement|Beta · Test payments only|Beta · Solo pagos de prueba|Beta · Apenas pagamentos de teste|نسخة تجريبية · مدفوعات اختبارية فقط";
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
      <p>
        {t(test)} ·{" "}
        {t(
          "Toutes les fonctions sont disponibles pendant la bêta.|All features included in beta.|Todas las funciones incluidas en la beta.|Todas as funções incluídas na beta.|جميع الميزات متاحة خلال الفترة التجريبية.",
        )}
      </p>
    </div>
  );
}
export function Launch({
  db,
  enter,
}: {
  db: SupabaseClient | null;
  enter: () => void;
}) {
  const l = useLocale(),
    { t, picker, lang, dir } = l;
  const [view, V] = useState("home"),
    [busy, B] = useState(false),
    [error, E] = useState(""),
    [visible, S] = useState(false);
  const signup = view === "signup",
    forgot = view === "forgot";
  function go(v: string) {
    V(v);
    E("");
    S(false);
    window.scrollTo(0, 0);
  }
  const start = () => (db ? go("signup") : enter());
  const demo =
    "Explorer la démo|Explore demo|Ver demo|Ver demonstração|استكشف العرض";
  const features = [
    "Centralisez vos contacts|Organize your contacts|Organiza tus contactos|Organize seus contatos|نظّم جهات الاتصال",
    "Planifiez vos relances|Plan follow-ups|Programa seguimientos|Agende retornos|خطط للمتابعة",
    "Suivez vos ventes|Track sales|Controla tus ventas|Acompanhe suas vendas|تابع المبيعات",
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
              <button onClick={() => go("home")}>{t(back)}</button>
            )}
          </div>
        </div>
        {view === "home" ? (
          <>
            <div className="pitch">
              <div>
                <small>
                  01 /{" "}
                  {t(
                    "RELATION CLIENT|CUSTOMER RELATIONS|RELACIONES CON CLIENTES|RELAÇÕES COM CLIENTES|علاقات العملاء",
                  )}
                </small>
                <h1>
                  {t(
                    "Chaque contact|Every contact|Cada contacto|Cada contato|كل عميل",
                  )}
                  <br />
                  <i>
                    {t(
                      "a une suite.|has a next step.|tiene un futuro.|tem um futuro.|له خطوة تالية.",
                    )}
                  </i>
                </h1>
                <p>
                  {t(
                    "Du premier échange à la facture réglée, retrouvez vos clients, vos rendez-vous et vos ventes au même endroit.|From first contact to paid invoice, manage customers, meetings and sales in one place.|Desde el primer contacto hasta el cobro, gestiona clientes, citas y ventas en un solo lugar.|Do primeiro contato ao pagamento, gerencie clientes, reuniões e vendas em um só lugar.|من التواصل الأول حتى سداد الفاتورة، أدر عملاءك ومواعيدك ومبيعاتك في مكان واحد.",
                  )}
                </p>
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
              <small>sawda CRM / {t(signup ? create : login)}</small>
              <h2>
                {t(
                  forgot
                    ? "Mot de passe oublié|Reset password|Recuperar contraseña|Recuperar senha|استعادة كلمة المرور"
                    : signup
                      ? create
                      : "Bon retour|Welcome back|Te damos la bienvenida|Boas-vindas|مرحبًا بعودتك",
                )}
              </h2>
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
                  if (!db || busy) return;
                  const f = new FormData(e.currentTarget),
                    email = String(f.get("email")).trim(),
                    password = String(f.get("password"));
                  const redirectTo = location.origin + "/";
                  B(true);
                  E("");
                  try {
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
                              data: { full_name: String(f.get("name")).trim() },
                            },
                          })
                        : await db.auth.signInWithPassword({ email, password });
                    if (result.error) E(result.error.message);
                    else if (forgot)
                      E(
                        t(
                          "Si ce compte existe, un lien a été envoyé.|If the account exists, a link has been sent.|Si la cuenta existe, recibirás un enlace.|Se a conta existe, um link foi enviado.|إذا كان الحساب موجودًا، فقد أرسلنا رابطًا.",
                        ),
                      );
                    else if (signup)
                      E(
                        t(
                          "Vérifie tes e-mails pour confirmer ton compte.|Check your email to confirm.|Consulta tu correo para confirmar.|Confira seu e-mail para confirmar.|تحقق من بريدك لتأكيد الحساب.",
                        ),
                      );
                  } catch {
                    E(t(config));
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
                    required
                    placeholder="alex@example.com"
                  />
                </label>
                {!forgot && (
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
                <button className="gold" disabled={busy}>
                  {t(
                    forgot
                      ? "Envoyer le lien|Send link|Enviar enlace|Enviar link|أرسل الرابط"
                      : signup
                        ? create
                        : login,
                  )}
                  <ArrowRight />
                </button>
              </form>
              {error && <p role="status">{error}</p>}
              {view === "login" && (
                <button onClick={() => go("forgot")}>
                  {t(
                    "Mot de passe oublié ?|Forgot password?|¿Olvidaste la contraseña?|Esqueceu a senha?|نسيت كلمة المرور؟",
                  )}
                </button>
              )}
              <button onClick={() => go(view === "login" ? "signup" : "login")}>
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
  children: (open: () => void, labels: string[], title: string) => ReactNode;
}) {
  const l = useLocale(),
    { t, picker, lang, dir, labels } = l;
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
    async function refresh() {
      const result = await client.rpc("sawda_status");
      if (!valid) return;
      if (result.error) {
        if (result.error.code === "PGRST202" || result.error.code === "42883")
          A({ days: 0, legacy: true, setup: true });
        else E(result.error.message);
        return;
      }
      let next = result.data as Status;
      if (next.linked) {
        try {
          await request("sync");
          const updated = await client.rpc("sawda_status");
          if (updated.data) next = updated.data;
        } catch {
          if (valid) E("Synchronisation Stripe indisponible.");
        }
      }
      if (valid) A(next);
    }
    void refresh();
    const timer = setInterval(refresh, 300000);
    return () => {
      valid = false;
      clearInterval(timer);
    };
  }, [db]);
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
  const allowed = status.legacy || status.plan || status.days > 0;
  const account = t("Abonnement|Subscription|Suscripción|Assinatura|الاشتراك");
  if (!open && allowed) return children(() => O(true), labels, account);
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
              "Opération impossible. Actualise le statut avant de réessayer.|Unable to continue. Refresh status before retrying.|Actualiza el estado antes de reintentar.|Atualize o estado antes de tentar novamente.|حدّث الحالة قبل إعادة المحاولة.",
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
              ? "Bêta · Appliquer 004_launch.sql dans Supabase."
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
                  "En attente de confirmation Stripe. Actualise le statut.|Awaiting Stripe confirmation. Refresh status.|Esperando confirmación. Actualiza el estado.|Aguardando confirmação. Atualize o estado.|بانتظار التأكيد. حدّث الحالة.",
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
        {!status.plan && (
          <Prices
            l={l}
            label={t(
              "Tester Stripe|Test Stripe|Probar Stripe|Testar Stripe|اختبار Stripe",
            )}
            select={(p, y) => action("checkout", p, y)}
            busy={busy || !db || status.setup}
          />
        )}
      </div>
    </div>
  );
}
