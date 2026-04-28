import { useEffect, useMemo, useState } from "react"
import {
  Activity,
  CheckCircle2,
  Copy,
  ExternalLink,
  Gauge,
  Globe,
  Layers3,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  createEventId,
  formatDateTime,
  quickEvents,
  safeParseJson,
  type LabEventLog,
} from "@/lib/gtm-lab"
import { cn } from "@/lib/utils"

type EnvironmentState = {
  currentUrl: string
  hostname: string
  pathname: string
  search: string
  hash: string
  referrer: string
  language: string
  timezone: string
  gtmDetected: boolean
  gtagDetected: boolean
  dataLayerDetected: boolean
  analyticsScriptCount: number
}

const defaultPayload = `{
  "page_section": "hero",
  "cta_label": "probar-tag",
  "value": 1
}`

const defaultExpectedDomain = ""

function getInitialEnvironment(): EnvironmentState {
  if (typeof window === "undefined") {
    return {
      currentUrl: "",
      hostname: "",
      pathname: "",
      search: "",
      hash: "",
      referrer: "",
      language: "",
      timezone: "",
      gtmDetected: false,
      gtagDetected: false,
      dataLayerDetected: false,
      analyticsScriptCount: 0,
    }
  }

  const analyticsScripts = Array.from(document.querySelectorAll("script[src]"))
    .map((script) => (script as HTMLScriptElement).src)
    .filter((src) =>
      /googletagmanager\.com|google-analytics\.com|gtag\.js/i.test(src)
    )

  return {
    currentUrl: window.location.href,
    hostname: window.location.hostname,
    pathname: window.location.pathname,
    search: window.location.search,
    hash: window.location.hash,
    referrer: document.referrer || "Directo",
    language: navigator.language,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    gtmDetected: analyticsScripts.some((src) => src.includes("googletagmanager.com/gtm.js")),
    gtagDetected: analyticsScripts.some((src) => src.includes("gtag/js")),
    dataLayerDetected: Array.isArray((window as typeof window & { dataLayer?: unknown[] }).dataLayer),
    analyticsScriptCount: analyticsScripts.length,
  }
}

function SectionCard({
  title,
  icon,
  children,
  className,
}: {
  title: string
  icon: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <section
      className={cn(
        "rounded-3xl border border-white/10 bg-slate-950/70 p-5 shadow-2xl shadow-slate-950/30 backdrop-blur-xl",
        className
      )}
    >
      <div className="mb-4 flex items-center gap-3">
        <div className="flex size-10 items-center justify-center rounded-2xl bg-cyan-400/10 text-cyan-300 ring-1 ring-inset ring-cyan-400/20">
          {icon}
        </div>
        <div>
          <h2 className="text-base font-semibold text-white">{title}</h2>
          <p className="text-sm text-slate-400">Preparado para validar señales y conversiones.</p>
        </div>
      </div>
      {children}
    </section>
  )
}

function StatCard({
  label,
  value,
  detail,
  tone = "default",
}: {
  label: string
  value: string
  detail: string
  tone?: "default" | "good" | "warn"
}) {
  const toneClasses =
    tone === "good"
      ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-200"
      : tone === "warn"
        ? "border-amber-400/20 bg-amber-400/10 text-amber-100"
        : "border-white/10 bg-white/5 text-slate-100"

  return (
    <div className={cn("rounded-2xl border p-4", toneClasses)}>
      <p className="text-xs uppercase tracking-[0.24em] text-current/70">{label}</p>
      <p className="mt-2 text-2xl font-semibold">{value}</p>
      <p className="mt-1 text-sm text-current/70">{detail}</p>
    </div>
  )
}

function StatusBadge({ active, children }: { active: boolean; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium",
        active
          ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-200"
          : "border-white/10 bg-white/5 text-slate-300"
      )}
    >
      <span
        className={cn("size-1.5 rounded-full", active ? "bg-emerald-300" : "bg-slate-500")}
      />
      {children}
    </span>
  )
}

export function GtmGa4Lab() {
  const [environment, setEnvironment] = useState<EnvironmentState>(getInitialEnvironment)
  const [expectedDomain, setExpectedDomain] = useState(defaultExpectedDomain)
  const [customEventName, setCustomEventName] = useState("custom_lab_event")
  const [customPayload, setCustomPayload] = useState(defaultPayload)
  const [eventLogs, setEventLogs] = useState<LabEventLog[]>([])
  const [copyMessage, setCopyMessage] = useState("")
  const [payloadError, setPayloadError] = useState("")
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    setEnvironment(getInitialEnvironment())

    const savedDomain = window.localStorage.getItem("gtm-ga4-lab-expected-domain")
    if (savedDomain) {
      setExpectedDomain(savedDomain)
    }
  }, [])

  useEffect(() => {
    if (!mounted) {
      return
    }

    window.localStorage.setItem("gtm-ga4-lab-expected-domain", expectedDomain)
  }, [expectedDomain, mounted])

  const domainMatches = useMemo(() => {
    if (!expectedDomain.trim()) {
      return null
    }

    return environment.hostname.toLowerCase() === expectedDomain.trim().toLowerCase()
  }, [environment.hostname, expectedDomain])

  const pushDataLayerEvent = (
    eventName: string,
    payload: Record<string, unknown>,
    source: LabEventLog["source"]
  ) => {
    if (typeof window === "undefined") {
      return
    }

    const currentWindow = window as typeof window & {
      dataLayer?: Record<string, unknown>[]
    }

    const basePayload = {
      event: eventName,
      page_location: window.location.href,
      page_path: window.location.pathname,
      page_hostname: window.location.hostname,
      page_title: document.title,
      ...payload,
    }

    currentWindow.dataLayer = currentWindow.dataLayer || []
    currentWindow.dataLayer.push(basePayload)

    setEnvironment(getInitialEnvironment())
    setEventLogs((current) => [
      {
        id: createEventId(),
        event: eventName,
        createdAt: new Date().toISOString(),
        payload: basePayload,
        source,
      },
      ...current,
    ].slice(0, 12))
  }

  const handleQuickEvent = (eventName: string, payload: Record<string, unknown>) => {
    pushDataLayerEvent(eventName, payload, "quick")
  }

  const handleCustomEvent = () => {
    const result = safeParseJson(customPayload)

    if (!result.ok) {
      setPayloadError(result.error)
      return
    }

    setPayloadError("")
    pushDataLayerEvent(customEventName.trim() || "custom_lab_event", result.data, "custom")
  }

  const resetLogs = () => {
    setEventLogs([])
    setCopyMessage("")
  }

  const copyLatestEvent = async () => {
    const latest = eventLogs[0]

    if (!latest) {
      setCopyMessage("No hay eventos para copiar todavía.")
      return
    }

    await navigator.clipboard.writeText(JSON.stringify(latest.payload, null, 2))
    setCopyMessage("Evento copiado al portapapeles.")
  }

  const checklistItems = [
    {
      label: "Dominio esperado",
      active: domainMatches === true,
      note: expectedDomain.trim()
        ? domainMatches
          ? "Coincide con el host actual."
          : "Todavía no coincide con el dominio actual."
        : "Define un dominio para validarlo.",
    },
    {
      label: "dataLayer disponible",
      active: environment.dataLayerDetected,
      note: environment.dataLayerDetected
        ? "La capa de datos existe en la ventana actual."
        : "Aún no se detecta window.dataLayer.",
    },
    {
      label: "GTM detectado",
      active: environment.gtmDetected,
      note: environment.gtmDetected
        ? "Se encontró el script de Google Tag Manager."
        : "No se ve todavía el contenedor de GTM.",
    },
    {
      label: "gtag / GA4 detectado",
      active: environment.gtagDetected,
      note: environment.gtagDetected
        ? "Se detectó el script de Google Analytics o gtag.js."
        : "Aún no aparece la librería de GA4.",
    },
  ]

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(34,211,238,0.18),_transparent_34%),radial-gradient(circle_at_bottom_right,_rgba(15,23,42,0.95),_rgba(2,6,23,1))] text-slate-100">
      <main className="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <header className="overflow-hidden rounded-[2rem] border border-white/10 bg-slate-950/70 p-6 shadow-2xl shadow-slate-950/40 backdrop-blur-xl sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <StatusBadge active>{mounted ? "Lab activo" : "Inicializando"}</StatusBadge>
                <StatusBadge active={domainMatches === true}>
                  {expectedDomain.trim() ? "Chequeo de dominio" : "Sin dominio objetivo"}
                </StatusBadge>
                <StatusBadge active={environment.dataLayerDetected}>dataLayer</StatusBadge>
              </div>

              <div className="space-y-3">
                <p className="inline-flex items-center gap-2 text-sm font-medium uppercase tracking-[0.28em] text-cyan-300/90">
                  <Sparkles className="size-4" />
                  GTM + GA4 test lab
                </p>
                <h1 className="max-w-4xl text-4xl font-semibold tracking-tight text-white sm:text-5xl lg:text-6xl">
                  Interfaz pensada para probar dominio, eventos y carga de tags con precisión.
                </h1>
                <p className="max-w-3xl text-base leading-7 text-slate-300 sm:text-lg">
                  Esta pantalla te deja validar si GTM y GA4 están presentes, enviar eventos a
                  dataLayer, revisar el contexto de la página y confirmar que el dominio
                  desplegado en GitHub Pages responde como esperas.
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 lg:min-w-[24rem] lg:grid-cols-1 xl:grid-cols-3">
              <StatCard
                label="Eventos enviados"
                value={String(eventLogs.length).padStart(2, "0")}
                detail="Historial local de pruebas"
                tone="good"
              />
              <StatCard
                label="Scripts detectados"
                value={String(environment.analyticsScriptCount).padStart(2, "0")}
                detail="GTM, gtag o GA4"
                tone="warn"
              />
              <StatCard
                label="Host actual"
                value={environment.hostname || "--"}
                detail={environment.pathname || "/"}
              />
            </div>
          </div>
        </header>

        <section className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
          <div className="space-y-6">
            <SectionCard title="Acciones rápidas" icon={<Play className="size-5" />}>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {quickEvents.map((item) => (
                  <button
                    key={item.event}
                    type="button"
                    onClick={() => handleQuickEvent(item.event, item.payload)}
                    className="group rounded-2xl border border-white/10 bg-white/5 p-4 text-left transition hover:-translate-y-0.5 hover:border-cyan-400/30 hover:bg-cyan-400/10"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-white">{item.label}</p>
                        <p className="mt-1 text-sm text-slate-400">{item.description}</p>
                      </div>
                      <Play className="size-4 shrink-0 text-cyan-300 transition group-hover:translate-x-0.5" />
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <span className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-2.5 py-1 text-xs font-medium text-cyan-200">
                        {item.event}
                      </span>
                      <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-300">
                        Envía payload listo para GTM
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </SectionCard>

            <SectionCard title="Evento personalizado" icon={<Gauge className="size-5" />}>
              <div className="grid gap-4 lg:grid-cols-[0.5fr_1fr]">
                <label className="space-y-2">
                  <span className="text-sm font-medium text-slate-200">Nombre del evento</span>
                  <input
                    value={customEventName}
                    onChange={(event) => setCustomEventName(event.target.value)}
                    className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-400/40 focus:ring-2 focus:ring-cyan-400/20"
                    placeholder="custom_lab_event"
                  />
                </label>

                <label className="space-y-2">
                  <span className="text-sm font-medium text-slate-200">Payload JSON</span>
                  <textarea
                    value={customPayload}
                    onChange={(event) => setCustomPayload(event.target.value)}
                    rows={8}
                    className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 font-mono text-sm text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-cyan-400/40 focus:ring-2 focus:ring-cyan-400/20"
                  />
                </label>
              </div>

              <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="space-y-1">
                  <p className="text-sm text-slate-400">
                    Puedes enviar cualquier objeto JSON válido. Se agregan automáticamente
                    event, page_location, page_path, page_hostname y page_title.
                  </p>
                  {payloadError ? <p className="text-sm text-rose-300">{payloadError}</p> : null}
                </div>

                <Button size="lg" onClick={handleCustomEvent} className="gap-2">
                  <Layers3 className="size-4" />
                  Enviar evento
                </Button>
              </div>
            </SectionCard>

            <SectionCard title="Historial en vivo" icon={<Activity className="size-5" />}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-slate-400">
                  Mantiene los últimos eventos emitidos en esta sesión para copiar el payload y
                  depurar rápidamente.
                </p>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={copyLatestEvent} className="gap-2">
                    <Copy className="size-4" />
                    Copiar último
                  </Button>
                  <Button variant="secondary" size="sm" onClick={resetLogs} className="gap-2">
                    <RotateCcw className="size-4" />
                    Limpiar
                  </Button>
                </div>
              </div>

              {copyMessage ? (
                <p className="mt-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-slate-200">
                  {copyMessage}
                </p>
              ) : null}

              <div className="mt-4 space-y-3">
                {eventLogs.length > 0 ? (
                  eventLogs.map((item) => (
                    <article
                      key={item.id}
                      className="rounded-2xl border border-white/10 bg-slate-950/70 p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-white">{item.event}</p>
                            <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] uppercase tracking-[0.22em] text-slate-300">
                              {item.source}
                            </span>
                          </div>
                          <p className="mt-1 text-sm text-slate-400">{formatDateTime(item.createdAt)}</p>
                        </div>
                        <StatusBadge active>{item.payload.event as string}</StatusBadge>
                      </div>

                      <pre className="mt-3 overflow-x-auto rounded-2xl bg-slate-900/80 p-4 text-xs leading-6 text-slate-200">
{JSON.stringify(item.payload, null, 2)}
</pre>
                    </article>
                  ))
                ) : (
                  <div className="rounded-2xl border border-dashed border-white/10 bg-white/5 p-6 text-sm text-slate-400">
                    Todavía no hay eventos. Usa una acción rápida o envía un JSON personalizado.
                  </div>
                )}
              </div>
            </SectionCard>
          </div>

          <div className="space-y-6">
            <SectionCard title="Estado del entorno" icon={<Globe className="size-5" />}>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
                {checklistItems.map((item) => (
                  <div
                    key={item.label}
                    className="rounded-2xl border border-white/10 bg-white/5 p-4"
                  >
                    <div className="flex items-start gap-3">
                      <CheckCircle2
                        className={cn(
                          "mt-0.5 size-5 shrink-0",
                          item.active ? "text-emerald-300" : "text-slate-500"
                        )}
                      />
                      <div>
                        <p className="text-sm font-semibold text-white">{item.label}</p>
                        <p className="mt-1 text-sm text-slate-400">{item.note}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 space-y-3 rounded-2xl border border-white/10 bg-slate-950/70 p-4 text-sm text-slate-300">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-400">URL actual</span>
                  <span className="truncate text-right text-white">{environment.currentUrl || "--"}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-400">Referrer</span>
                  <span className="truncate text-right text-white">{environment.referrer}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-400">Idioma</span>
                  <span className="text-white">{environment.language}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-400">Zona horaria</span>
                  <span className="text-white">{environment.timezone}</span>
                </div>
              </div>

              <a
                href={environment.currentUrl || "#"}
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-white transition hover:border-cyan-400/30 hover:bg-cyan-400/10"
              >
                <ExternalLink className="size-4" />
                Abrir URL en nueva pestaña
              </a>
            </SectionCard>

            <SectionCard title="Checklist de pruebas" icon={<ShieldCheck className="size-5" />}>
              <div className="space-y-3">
                <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-sm text-slate-300">
                  <p className="font-semibold text-white">Dominio objetivo</p>
                  <p className="mt-1 text-slate-400">
                    Guarda aquí el host que quieres validar en GA4 o GTM.
                  </p>
                  <div className="mt-3 flex flex-col gap-3 sm:flex-row">
                    <input
                      value={expectedDomain}
                      onChange={(event) => setExpectedDomain(event.target.value)}
                      placeholder="www.tudominio.com"
                      className="flex-1 rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-400/40 focus:ring-2 focus:ring-cyan-400/20"
                    />
                    <Button
                      variant="outline"
                      size="lg"
                      onClick={() => setExpectedDomain(window.location.hostname)}
                      className="gap-2"
                    >
                      <Globe className="size-4" />
                      Usar host actual
                    </Button>
                  </div>
                </div>

                <div className="grid gap-3">
                  <div className="rounded-2xl border border-white/10 bg-slate-950/70 p-4">
                    <p className="text-sm font-semibold text-white">Antes de publicar</p>
                    <ul className="mt-3 space-y-2 text-sm text-slate-400">
                      <li>• Verifica que el script de GTM/GA4 esté cargando en el dominio final.</li>
                      <li>• Revisa que los eventos rápidos lleguen a dataLayer sin errores.</li>
                      <li>• Usa el historial para copiar payloads y comparar nombres de eventos.</li>
                    </ul>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-slate-950/70 p-4">
                    <p className="text-sm font-semibold text-white">Lo que ya puedes probar</p>
                    <ul className="mt-3 space-y-2 text-sm text-slate-400">
                      <li>• Validación de dominio con hostname real.</li>
                      <li>• Eventos de ecommerce y generación de leads.</li>
                      <li>• Evento personalizado con JSON editable.</li>
                    </ul>
                  </div>
                </div>
              </div>
            </SectionCard>
          </div>
        </section>
      </main>
    </div>
  )
}