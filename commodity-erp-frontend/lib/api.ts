const FIELD_LABELS: Record<string, string> = {
  detail: "",
  invoice_party: "Invoice party",
  non_field_errors: "",
  quantity_mt: "Lifting quantity",
  receiver_schedule: "Receiver",
  receiver_schedules: "Receiver schedules",
  seller_rate: "Seller rate",
  total_qty: "Total quantity",
};

const formatFieldLabel = (key: string) => {
  if (FIELD_LABELS[key] !== undefined) {
    return FIELD_LABELS[key];
  }

  const normalized = key.replace(/_/g, " ").trim();
  if (!normalized) {
    return "";
  }

  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
};

const collectErrorMessages = (value: unknown, field?: string): string[] => {
  if (value === null || value === undefined) {
    return [];
  }

  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    const message = String(value).trim();
    if (!message) {
      return [];
    }

    const label = field ? formatFieldLabel(field) : "";
    return label ? [`${label}: ${message}`] : [message];
  }

  if (Array.isArray(value)) {
    return value.flatMap((item) => collectErrorMessages(item, field));
  }

  if (typeof value === "object") {
    return Object.entries(value as Record<string, unknown>).flatMap(([key, nestedValue]) =>
      collectErrorMessages(nestedValue, key),
    );
  }

  return [];
};

export async function readErrorPayload(response: Response): Promise<string> {
  const contentType = response.headers.get("content-type") ?? "";

  try {
    if (contentType.includes("application/json")) {
      const data = await response.json();
      const messages = collectErrorMessages(data);
      return messages.join(" ") || `${response.status} ${response.statusText}`;
    }

    const text = await response.text();
    return text.slice(0, 1000) || `${response.status} ${response.statusText}`;
  } catch {
    return `${response.status} ${response.statusText}`;
  }
}
