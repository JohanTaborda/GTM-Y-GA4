export type LabEventDefinition = {
  label: string
  event: string
  description: string
  payload: Record<string, unknown>
}

export type LabEventLog = {
  id: string
  event: string
  createdAt: string
  payload: Record<string, unknown>
  source: "quick" | "custom"
}

export const quickEvents: LabEventDefinition[] = [
  {
    label: "Page view",
    event: "page_view",
    description: "Simula una vista de página con URL, título y hostname actuales.",
    payload: {
      page_section: "landing",
      test_variant: "control",
    },
  },
  {
    label: "Lead",
    event: "generate_lead",
    description: "Ideal para validar conversiones tipo formulario o contacto.",
    payload: {
      form_name: "contacto-principal",
      lead_source: "lab-dashboard",
    },
  },
  {
    label: "Sign up",
    event: "sign_up",
    description: "Útil para probar eventos de registro o alta de usuarios.",
    payload: {
      plan: "starter",
      method: "github-pages-demo",
    },
  },
  {
    label: "Purchase",
    event: "purchase",
    description: "Sirve para revisar ecommerce, moneda y valor.",
    payload: {
      transaction_id: "demo-order-001",
      currency: "USD",
      value: 29.9,
      items: 1,
    },
  },
  {
    label: "Outbound click",
    event: "outbound_click",
    description: "Para medir enlaces externos y validar cross-domain.",
    payload: {
      link_url: "https://example.com",
      link_text: "Ir a ejemplo",
    },
  },
]

export function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("es-CO", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    year: "numeric",
    month: "short",
    day: "2-digit",
  }).format(new Date(value))
}

export function safeParseJson(value: string) {
  if (!value.trim()) {
    return { ok: true as const, data: {} as Record<string, unknown> }
  }

  try {
    const parsed = JSON.parse(value) as unknown

    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {
        ok: false as const,
        error: "El payload debe ser un objeto JSON, por ejemplo { \"value\": 10 }.",
      }
    }

    return {
      ok: true as const,
      data: parsed as Record<string, unknown>,
    }
  } catch {
    return {
      ok: false as const,
      error: "No se pudo leer el JSON. Revisa comillas, comas y llaves.",
    }
  }
}

export function createEventId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}