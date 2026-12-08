const KEY = "tarot.interpreter";

export interface InterpreterSettings {
  baseUrl: string;
  model: string;
  apiKey: string;
}

export interface InterpreterRequest {
  base_url: string;
  model: string;
  api_key: string;
}

export function emptyInterpreter(): InterpreterSettings {
  return { baseUrl: "", model: "", apiKey: "" };
}

export function loadInterpreter(): InterpreterSettings {
  const raw = localStorage.getItem(KEY);
  if (!raw) {
    return emptyInterpreter();
  }
  try {
    const parsed = JSON.parse(raw) as Partial<InterpreterSettings>;
    return {
      baseUrl: typeof parsed.baseUrl === "string" ? parsed.baseUrl : "",
      model: typeof parsed.model === "string" ? parsed.model : "",
      apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey : "",
    };
  } catch {
    return emptyInterpreter();
  }
}

export function saveInterpreter(settings: InterpreterSettings): void {
  localStorage.setItem(KEY, JSON.stringify(settings));
}

export function interpreterReady(settings: InterpreterSettings): boolean {
  return Boolean(settings.baseUrl.trim() && settings.model.trim() && settings.apiKey.trim());
}

export function interpreterRequest(settings: InterpreterSettings): InterpreterRequest | null {
  const base_url = settings.baseUrl.trim();
  const model = settings.model.trim();
  const api_key = settings.apiKey.trim();
  const filled = [base_url, model, api_key].filter((item) => item.length > 0).length;
  if (filled === 0) {
    return null;
  }
  if (filled < 3) {
    throw new Error(
      "模型位址、模型名稱和 API key 要一起填。 Fill in the base URL, model, and API key together.",
    );
  }
  return { base_url, model, api_key };
}
