import { useState } from "react";

import type { InterpreterSettings } from "../interpreter";
import { Copy } from "./Copy";

interface ModelSettingsProps {
  value: InterpreterSettings;
  onChange: (next: InterpreterSettings) => void;
}

export function ModelSettings({ value, onChange }: ModelSettingsProps) {
  const [showKey, setShowKey] = useState(false);
  const ready = Boolean(value.baseUrl.trim() && value.model.trim() && value.apiKey.trim());

  return (
    <section className="model-settings">
      <div className="model-head">
        <h2>
          模型設定
          <span className="en">Model settings</span>
        </h2>
        <p>
          <Copy
            zh="三項都填了，解讀就會用你的模型。API 位址填到 /v1 即可，不必再加 /chat/completions。金鑰只留在這個瀏覽器，送到 API 時不會寫進資料庫。三項都留空，則使用伺服器預設的解讀。"
            en="Fill in all three and the reading uses your model. The base URL should end at /v1, without /chat/completions. The key stays in this browser and is not stored by the API. Leave them empty to use the server's interpreter."
          />
        </p>
      </div>
      <div className="model-fields">
        <label>
          <span>
            API 位址
            <span className="en">Base URL</span>
          </span>
          <input
            value={value.baseUrl}
            autoComplete="off"
            spellCheck={false}
            placeholder="https://openrouter.ai/api/v1"
            onChange={(event) => onChange({ ...value, baseUrl: event.target.value })}
          />
        </label>
        <label>
          <span>
            模型
            <span className="en">Model</span>
          </span>
          <input
            value={value.model}
            autoComplete="off"
            spellCheck={false}
            placeholder="nvidia/nemotron-3.5-super-vl:free"
            onChange={(event) => onChange({ ...value, model: event.target.value })}
          />
        </label>
        <label>
          <span>
            API key
            <span className="en">API key</span>
          </span>
          <input
            type={showKey ? "text" : "password"}
            value={value.apiKey}
            autoComplete="off"
            spellCheck={false}
            placeholder="sk-or-..."
            onChange={(event) => onChange({ ...value, apiKey: event.target.value })}
          />
        </label>
      </div>
      <label className="reversal-toggle show-key">
        <input
          type="checkbox"
          checked={showKey}
          onChange={(event) => setShowKey(event.target.checked)}
        />
        <span>
          <Copy zh="顯示金鑰" en="Show API key" />
        </span>
      </label>
      <p className="quiet model-status">
        {ready ? (
          <Copy zh="已記在這個瀏覽器，下次解讀會用這組設定。" en="Saved in this browser. The next interpretation uses these settings." />
        ) : (
          <Copy zh="尚未填完。現在的解讀仍使用伺服器預設。" en="Incomplete. Interpretation still uses the server default." />
        )}
      </p>
    </section>
  );
}
