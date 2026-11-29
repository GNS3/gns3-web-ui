# AI Profile Management

Schema-driven management of LLM model configurations: provider differences are declared by the server and rendered dynamically, so adding or changing a provider never requires a web UI release.

## Architecture Overview

```mermaid
graph TD
    UserTab[User AI Profile Tab<br/>config list + default toggle] --> Shell
    GroupTab[Group AI Profile Tab<br/>group-owned configs] --> Shell
    Shell[AiProfileDialog Component<br/>state shell: loading / ready / unavailable / empty]
    Shell --> SchemaForm[AiProfileSchemaForm Component<br/>schema-driven form]
    SchemaForm --> Service[AiProfilesService<br/>schema cache + config CRUD + model catalog]
    Service --> Http[HttpController]
    Http --> Server[GNS3 Server<br/>/v3/access/llm-model-configs/...]
    SessionReset[SessionResetService] -->|invalidate on session reset| Service
```

The tab components own the configuration list (user configs plus inherited group configs, with a per-user default) and open the shared dialog for create and edit. The dialog shell only manages states: it fetches the provider schema once and delegates the whole form to the schema form component. There is no static fallback form - when the schema endpoint is unavailable the dialog shows an explicit unavailable state with a retry action.

## Flow Description

### Dialog states

```mermaid
flowchart LR
    Open[Dialog opened] --> Fetch[GET provider-schema<br/>cache first, then server]
    Fetch -->|success with providers| Ready[Schema form rendered]
    Fetch -->|empty provider list| Empty[Empty state<br/>no providers installed]
    Fetch -->|error or 404| Unavailable[Unavailable state<br/>retry action]
```

### Model catalog fetch

```mermaid
flowchart TD
    Select[Provider selected] --> Cred{Credential available?}
    Cred -->|typed key| Req[POST provider-models with api_key]
    Cred -->|edit, own provider, empty key field| Req2[POST provider-models with config_id<br/>server reuses the stored key]
    Cred -->|create, or provider switched, no key| Guard[Client-side guard message]
    Req --> List[Model dropdown rendered by id]
    Req2 --> List
    List --> Pick[Model picked]
    Pick --> Ctx[context_limit = max_input_tokens / 1000<br/>schema default when not reported]
    Pick --> Name[Configuration name follows<br/>only for auto-named configs]
    Req -->|failure| Manual[Error caption, free-text model input kept]
    Req2 -->|failure| Manual
```

### Save payload

```mermaid
flowchart TD
    Submit[Submit] --> Envelope[Envelope: name, model_type, provider, is_default]
    Submit --> Fields[Schema fields: typed values<br/>empty omitted, or null on edit when clearing]
    Submit --> Legacy[Edit, provider unchanged: passthrough of stored keys<br/>outside the schema; provider switched: dropped]
    Envelope --> Body[Create / Update request]
    Fields --> Body
    Legacy --> Body
```

## Implementation Logic

- Schema-driven rendering: the form renders exactly the fields declared for the selected provider. Labels, help texts, placeholders, defaults, options and required flags come from the server; field types map to controls (string, int, float, bool, secret, select). Fields flagged `advanced` fold into a collapsible section. Nothing is rendered outside the schema plus the envelope fields (name, provider, model type pinned to `text`, default flag).
- Capability gates: schema capabilities hide whole blocks on the client - `sampling: false` removes temperature, `request_controls: false` removes request_timeout. Gated fields are excluded from rendering and from the submitted payload alike, even if a server version still lists them.
- Presentation order: connection fields (api key, base url, model) are hoisted ahead of the remaining schema fields so the form reads top-down: provider, api key, base url, fetch, model. Unlisted fields keep the schema order.
- Model catalog: options render by model id - what is picked is what is stored, what the list column shows and what the auto name derives from. Models reporting `max_input_tokens` auto-fill the context limit as tokens divided by 1000; models without it fall back to the schema default instead of leaking the previous model's value. Free-text input remains available through an explicit manual-entry option and when a fetch fails - the schema keeps the model field free text on purpose.
- Credential selection for model fetches: a typed key wins. Editing a saved configuration with its own provider and an empty key field sends the configuration id, so the server reuses the stored key. Creating, or editing after a provider switch, requires a newly typed key (the stored key belongs to the old provider). The key is request-scoped: never cached, never logged.
- Name conventions: the configuration name auto-fills from the sanitized model id when empty. A name that still equals the previous auto-filled suggestion keeps following model changes - the same covenant applies when editing a saved configuration whose stored name matches its stored model. A user-entered name is never overwritten, and any manual rename detaches the tracking.
- Payload construction: empty optional values are omitted on create and sent as real JSON null on edit only when a stored value existed (clearing intent). Secrets are never sent empty - an empty secret field means "keep the stored key". Legacy configurations whose provider is unknown to the schema stay editable and saveable: stored keys outside the schema pass through unchanged as long as the provider is not switched.
- Dialog states: the schema is fetched once per controller per login session and cached; session reset drops the cache. Failure, an empty provider list and missing server support lead to distinct explicit states instead of a fallback form.
- Configuration CRUD: the tab components list user and inherited group configurations with a per-user default. Updates use optimistic locking; a 409 conflict reloads the list and warns. The default toggle applies optimistic UI updates with rollback on failure.
- Security: API keys are encrypted server-side and never returned to the client (read payloads carry an empty key); an empty key field always means "keep the stored key". The model catalog fetch forwards the key to the provider for that single request, and only the failure message is logged - request bodies are never logged on either side.

## License

GPLv3
