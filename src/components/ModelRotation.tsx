"use client";

import { type FormEvent, useState } from "react";

import { api, type Schemas } from "@/api/client";
import { percent, plural } from "@/lib/format";
import { useRefresh } from "@/lib/refresh";

import styles from "./ModelRotation.module.css";
import { TableCaption } from "@/components/DataSource";
import { type Repair, useFormFeedback } from "./FormFeedback";
import { TableScroll } from "./TableScroll";

type Model = Schemas["ModelConfigOut"];
type Provider = Schemas["Provider"];

const PROVIDERS: { value: Provider; label: string; modelHint: string }[] = [
  {
    value: "mock",
    label: "Mock (canned test answers)",
    modelHint: "careful or brief",
  },
  {
    value: "anthropic",
    label: "Anthropic",
    modelHint: "The model ID from the provider",
  },
  {
    value: "openai",
    label: "OpenAI",
    modelHint: "The model ID from the provider",
  },
  {
    value: "google",
    label: "Google",
    modelHint: "The model ID from the provider",
  },
  {
    value: "openai_compatible",
    label: "OpenAI-compatible (Ollama, vLLM, OpenRouter)",
    modelHint: "The model name that the server expects",
  },
];

function providerLabel(provider: Provider): string {
  return PROVIDERS.find((item) => item.value === provider)?.label ?? provider;
}

/* What stops the model from being drawn, in the words of the admin page. */
function status(model: Model): string {
  if (model.unusable_reason !== null) {
    return model.unusable_reason;
  }
  if (!model.is_active) {
    return "Off";
  }
  if (model.weight === 0) {
    return "On, but a weight of 0 gives it no conversations";
  }
  return "In the draw";
}

/*
 * The rotation table and the form that adds a model. The backend draws the
 * model, computes each share and refuses to switch on a model that it cannot
 * call. This component shows those answers and sends the changes.
 */
export function ModelRotation({ models }: { models: Model[] }) {
  const refresh = useRefresh();
  const [weights, setWeights] = useState<Record<number, string>>({});
  const feedback = useFormFeedback();
  const [busy, setBusy] = useState(false);

  async function change(model: Model, body: Schemas["ModelConfigPatch"], failure: string) {
    feedback.clear();
    setBusy(true);
    try {
      const result = await api.PATCH("/api/v1/admin/models/{model_id}", {
        params: { path: { model_id: model.id } },
        body,
      });
      if (result.data === undefined) {
        feedback.refused(result, failure, {
          weight: [`weight-${model.id}`, `Check the weight of ${model.label}.`],
        });
        return;
      }
      setWeights((current) => {
        const next = { ...current };
        delete next[model.id];
        return next;
      });
      refresh();
    } catch {
      feedback.report(`${failure} The backend cannot be reached. Try again later.`);
    } finally {
      setBusy(false);
    }
  }

  function saveWeight(event: FormEvent<HTMLFormElement>, model: Model) {
    event.preventDefault();
    const weight = Number(weights[model.id]);
    if (Number.isNaN(weight)) {
      feedback.report(`The weight of ${model.label} was not saved.`, [
        `weight-${model.id}`, "Enter a number for the weight, for example 1 or 2.5.",
      ]);
      return;
    }
    void change(model, { weight }, `The weight of ${model.label} was not saved.`);
  }

  const drawn = models.filter((model) => model.share > 0);

  return (
    <div className="stack">
      {drawn.length === 0 && (
        <p className="notice" role="status">
          No model is in the draw. A tester cannot start a conversation until one model is switched
          on and can be called.
        </p>
      )}
      {feedback.summary}
      <TableScroll label="Models in the rotation" wide>
        <table className="table table-medium">
          <TableCaption>
            {models.length} {plural(models.length, "model", "models")}, {drawn.length} in the draw.
            A share is the weight of a model divided by the sum of the weights of the models in the
            draw. A conversation that has started keeps its model.
          </TableCaption>
          <thead>
            <tr>
              <th scope="col">Model</th>
              <th scope="col">Status</th>
              <th scope="col">Weight</th>
              <th scope="col" className="num">
                Share of new conversations
              </th>
              <th scope="col" className="num">
                Conversations so far
              </th>
              <th scope="col">
                <span className="visually-hidden">Switch on or off</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {models.map((model) => {
              const draft = weights[model.id];
              const changed =
                draft !== undefined && draft.trim() !== "" && Number(draft) !== model.weight;
              return (
                <tr key={model.id}>
                  <th scope="row" className={styles.model}>
                    {model.label}
                    <span className={styles.detail}>
                      {providerLabel(model.provider)}, {model.model_name}
                    </span>
                  </th>
                  <td className={styles.status}>{status(model)}</td>
                  <td>
                    {feedback.note(`weight-${model.id}`)}
                    <form className={styles.weight} onSubmit={(event) => saveWeight(event, model)}>
                      <label className="visually-hidden" htmlFor={`weight-${model.id}`}>
                        Weight of {model.label}
                      </label>
                      <input
                        id={`weight-${model.id}`}
                        {...feedback.field(`weight-${model.id}`)}
                        className={`input ${styles.weightInput}`}
                        inputMode="decimal"
                        value={draft ?? String(model.weight)}
                        onChange={(event) =>
                          setWeights((current) => ({
                            ...current,
                            [model.id]: event.target.value,
                          }))
                        }
                      />
                      {changed && (
                        <button className="button button-secondary" type="submit" disabled={busy}>
                          Save
                        </button>
                      )}
                    </form>
                  </td>
                  <td className="num">{percent(model.share)}</td>
                  <td className="num">{model.conversation_count}</td>
                  <td className={styles.action}>
                    <button
                      type="button"
                      className="button button-secondary"
                      disabled={busy}
                      onClick={() =>
                        change(
                          model,
                          { is_active: !model.is_active },
                          model.is_active
                            ? `${model.label} was not switched off.`
                            : `${model.label} was not switched on.`,
                        )
                      }
                    >
                      {model.is_active ? "Switch off" : "Switch on"}
                      <span className="visually-hidden"> {model.label}</span>
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableScroll>
    </div>
  );
}

/* The form that adds a model. A key is never typed here, only the name of its variable. */
export function AddModelForm() {
  const refresh = useRefresh();
  const [provider, setProvider] = useState<Provider>("mock");
  const [label, setLabel] = useState("");
  const [modelName, setModelName] = useState("");
  const [keyEnv, setKeyEnv] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [weight, setWeight] = useState("1");
  const [active, setActive] = useState(false);
  const feedback = useFormFeedback();
  const [added, setAdded] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const hint = PROVIDERS.find((item) => item.value === provider)?.modelHint ?? "";
  const takesKey = provider !== "mock";
  const takesUrl = provider === "openai_compatible";

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    feedback.clear();
    setAdded(null);
    setBusy(true);
    try {
      const result = await api.POST("/api/v1/admin/models", {
        body: {
          label: label.trim(),
          provider,
          model_name: modelName.trim(),
          api_key_env: takesKey && keyEnv.trim() !== "" ? keyEnv.trim() : null,
          base_url: takesUrl && baseUrl.trim() !== "" ? baseUrl.trim() : null,
          weight: Number(weight),
          is_active: active,
        },
      });
      if (result.data === undefined) {
        const fields: Record<string, Repair> = {
          provider: ["model-provider", "Check the provider."],
          label: ["model-label", "Check the name on this page."],
          model_name: ["model-name", "Check the model."],
          weight: ["model-weight", "Check the weight."],
        };
        if (takesKey) fields.api_key_env = ["model-key-env", "Check the variable name."];
        if (takesUrl) fields.base_url = ["model-base-url", "Check the base URL."];
        feedback.refused(result, "The model was not added.", fields,
          (message) => /already named/i.test(message)
            ? [["model-label", "Choose a name that is not in use."]] : []);
        return;
      }
      setAdded(result.data.label);
      setLabel("");
      setModelName("");
      setKeyEnv("");
      setBaseUrl("");
      setWeight("1");
      setActive(false);
      refresh();
    } catch {
      feedback.report("The model was not added because the backend cannot be reached. Try again later.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={styles.add} onSubmit={onSubmit} onInvalid={feedback.invalid}>
      {feedback.summary}
      <div className="field">
        <label className="label" htmlFor="model-provider">
          Provider
        </label>
        {feedback.note("model-provider")}
        <select
          id="model-provider"
          {...feedback.field("model-provider")}
          className="select"
          value={provider}
          disabled={busy}
          onChange={(event) => {
            feedback.clear();
            setProvider(event.target.value as Provider);
          }}
        >
          {PROVIDERS.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label className="label" htmlFor="model-label">
          Name on this page
        </label>
        <span className="hint" id="model-label-hint">
          Only admins see this name.
        </span>
        {feedback.note("model-label")}
        <input
          id="model-label"
          {...feedback.field("model-label", "model-label-hint")}
          className="input"
          required
          maxLength={120}
          value={label}
          onChange={(event) => setLabel(event.target.value)}
        />
      </div>
      <div className="field">
        <label className="label" htmlFor="model-name">
          Model
        </label>
        <span className="hint" id="model-name-hint">
          {hint}
        </span>
        {feedback.note("model-name")}
        <input
          id="model-name"
          {...feedback.field("model-name", "model-name-hint")}
          className="input"
          required
          maxLength={200}
          value={modelName}
          onChange={(event) => setModelName(event.target.value)}
        />
      </div>
      {takesKey && (
        <div className="field">
          <label className="label" htmlFor="model-key-env">
            Environment variable that holds the API key
          </label>
          <span className="hint" id="model-key-env-hint">
            Enter the name of the variable on the server, for example ANTHROPIC_API_KEY. Do not
            enter the key itself.
          </span>
          {feedback.note("model-key-env")}
          <input
            id="model-key-env"
            {...feedback.field("model-key-env", "model-key-env-hint")}
            className="input"
            pattern="[A-Z][A-Z0-9_]*"
            maxLength={100}
            autoComplete="off"
            value={keyEnv}
            onChange={(event) => setKeyEnv(event.target.value)}
          />
        </div>
      )}
      {takesUrl && (
        <div className="field">
          <label className="label" htmlFor="model-base-url">
            Base URL
          </label>
          <span className="hint" id="model-base-url-hint">
            For example http://localhost:11434/v1 for Ollama.
          </span>
          {feedback.note("model-base-url")}
          <input
            id="model-base-url"
            {...feedback.field("model-base-url", "model-base-url-hint")}
            className="input"
            type="url"
            maxLength={500}
            value={baseUrl}
            onChange={(event) => setBaseUrl(event.target.value)}
          />
        </div>
      )}
      <div className="field">
        <label className="label" htmlFor="model-weight">
          Weight
        </label>
        {feedback.note("model-weight")}
        <input
          id="model-weight"
          {...feedback.field("model-weight")}
          className={`input ${styles.weightInput}`}
          inputMode="decimal"
          required
          value={weight}
          onChange={(event) => setWeight(event.target.value)}
        />
      </div>
      <label className="choice">
        <input
          type="checkbox"
          checked={active}
          onChange={(event) => setActive(event.target.checked)}
        />
        <span>Switch it on now</span>
      </label>
      {added !== null && (
        <p className="notice notice-success" role="status">
          <span className="notice-title">Added.</span> {added} was added.
        </p>
      )}
      <div>
        <button className="button" type="submit" disabled={busy}>
          Add the model
        </button>
      </div>
    </form>
  );
}
