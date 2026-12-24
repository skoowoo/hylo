// Onboarding talks to the local server on the page's behalf: the page never
// holds the API key, and model probing and runs live in the server.
use std::sync::Mutex;
use std::time::Duration;

use reqwest::{Client, Method, RequestBuilder};
use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tauri::{AppHandle, Emitter, Manager};

use crate::commands::ShellState;
use crate::config::LOCAL_ID;
use crate::locale::lang_signals;
use crate::remote::ServerError;
use crate::servers::local_key;

const HELLO_WAIT: Duration = Duration::from_secs(90);
const HELLO_EVENT: &str = "onboarding-hello";

struct Local {
    base: String,
    key: Option<String>,
}

impl Local {
    fn req(&self, client: &Client, method: Method, path: &str) -> RequestBuilder {
        let req = client.request(method, format!("{}{path}", self.base));
        match &self.key {
            Some(k) => req.header("X-Hylo-API-Key", k),
            None => req,
        }
    }
}

fn client(timeout: Option<Duration>) -> Result<Client, String> {
    let mut b = Client::builder()
        .no_proxy()
        .connect_timeout(Duration::from_secs(3));
    if let Some(t) = timeout {
        b = b.timeout(t);
    }
    b.build().map_err(|e| e.to_string())
}

async fn fetch_json<T: DeserializeOwned>(req: RequestBuilder) -> Result<T, String> {
    let resp = req.send().await.map_err(|e| e.to_string())?;
    let status = resp.status();
    if !status.is_success() {
        let text = resp.text().await.unwrap_or_default();
        if let Ok(v) = serde_json::from_str::<Value>(&text) {
            if let Some(msg) = v["error"].as_str().filter(|s| !s.is_empty()) {
                return Err(msg.to_string());
            }
        }
        return Err(if text.trim().is_empty() {
            format!("HTTP {status}")
        } else {
            text.trim().to_string()
        });
    }
    resp.json().await.map_err(|e| e.to_string())
}

/// The local server, started if needed, and a key it accepts.
async fn ready(app: &AppHandle) -> Result<Local, String> {
    crate::local::ensure(app, true)
        .await
        .map_err(|e| e.message())?;
    let base = app
        .state::<ShellState>()
        .read_config(|cfg| cfg.find(LOCAL_ID).map(|s| s.url.clone()))?
        .ok_or("no local server")?;
    let key = local_key(app, &base).await.map_err(|e| match e {
        ServerError::BadKey => {
            "Hylo's local service is running but refused this app's key.".to_string()
        }
        e => format!("Hylo's local service stopped answering: {}", e.message()),
    })?;
    Ok(Local { base, key })
}

/// Starts the local server if it isn't up, and waits until it answers.
#[tauri::command]
pub async fn onboarding_ready(app: AppHandle) -> Result<(), String> {
    ready(&app).await.map(|_| ())
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProviderStatus {
    id: String,
    label: String,
    configured: bool,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ModelOption {
    id: String,
    label: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    provider: String,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ModelsState {
    #[serde(default)]
    available: bool,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    default_model: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    version: String,
    #[serde(default)]
    providers: Vec<ProviderStatus>,
    #[serde(default)]
    models: Vec<ModelOption>,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    error: String,
}

#[tauri::command]
pub async fn onboarding_models(app: AppHandle) -> Result<ModelsState, String> {
    let local = ready(&app).await?;
    let http = client(Some(Duration::from_secs(15)))?;
    fetch_json(local.req(&http, Method::GET, "/api/models?force=true"))
        .await
        .map_err(|e| format!("Couldn't check model providers: {e}"))
}

#[tauri::command]
pub async fn onboarding_save_provider(
    app: AppHandle,
    patch: Value,
) -> Result<ModelsState, String> {
    let local = ready(&app).await?;
    let http = client(Some(Duration::from_secs(15)))?;
    let _: Value = fetch_json(
        local
            .req(&http, Method::PATCH, "/api/config")
            .json(&json!({ "patch": patch })),
    )
    .await
    .map_err(|e| format!("Couldn't save provider settings: {e}"))?;
    fetch_json(local.req(&http, Method::GET, "/api/models?force=true"))
        .await
        .map_err(|e| format!("Couldn't refresh models: {e}"))
}

#[derive(Debug, Default, Serialize, PartialEq)]
pub struct Hello {
    ok: bool,
    text: String,
    #[serde(skip_serializing_if = "String::is_empty")]
    error: String,
    /// The language the server picked, for the intro chat to keep.
    #[serde(skip_serializing_if = "String::is_empty")]
    lang: String,
}

/// Folds one SSE frame of a run into `hello`; true once the run has ended.
fn apply_frame(frame: &str, hello: &mut Hello, on_delta: &mut impl FnMut(&str)) -> bool {
    let mut event = "";
    let mut data = String::new();
    for line in frame.lines() {
        if let Some(v) = line.strip_prefix("event:") {
            event = v.trim();
        } else if let Some(v) = line.strip_prefix("data:") {
            data.push_str(v.trim_start());
        }
    }
    let Ok(v) = serde_json::from_str::<Value>(&data) else {
        return false;
    };
    match event {
        "agent" if v["type"] == "text_delta" => {
            if let Some(d) = v["delta"].as_str() {
                hello.text.push_str(d);
                on_delta(d);
            }
        }
        "error" => {
            if let Some(m) = v["message"].as_str() {
                hello.error = m.to_string();
            }
        }
        "end" => {
            hello.ok = v["status"] == "succeeded" && !hello.text.trim().is_empty();
            return true;
        }
        _ => {}
    }
    false
}

#[derive(Debug, Default, Deserialize)]
pub struct HelloContext {
    #[serde(default)]
    lang: String,
    #[serde(default)]
    now: String,
}

/// The hello run still going, if any: a new hello cancels it rather than
/// leaving two runs active.
static HELLO_RUN: Mutex<Option<String>> = Mutex::new(None);

/// Asks Hylo to say hello using the selected model and streams its words to
/// the page, which is both the proof that it works and the first thing it ever says.
#[tauri::command]
pub async fn onboarding_hello(
    app: AppHandle,
    model: Option<String>,
    token: u64,
    context: Option<HelloContext>,
) -> Result<Hello, String> {
    let local = ready(&app).await?;
    let http = client(Some(Duration::from_secs(10)))?;
    let previous = HELLO_RUN.lock().ok().and_then(|mut r| r.take());
    if let Some(run) = previous {
        let _ = local
            .req(&http, Method::POST, &format!("/api/runs/{run}/cancel"))
            .send()
            .await;
    }
    let ctx = context.unwrap_or_default();
    let signals = lang_signals(&app).await;
    let started: Value = fetch_json(local.req(&http, Method::POST, "/api/setup/hello").json(
        &json!({
            "model": model.unwrap_or_default(),
            "lang": ctx.lang,
            "langSignals": signals,
            "now": ctx.now,
            "obsidianVaults": crate::vault_setup::other_obsidian_vaults(),
            "noteApps": crate::vault_setup::note_apps(),
        }),
    ))
    .await?;
    let run = started["runId"].as_str().ok_or("no run id")?.to_string();
    if let Ok(mut slot) = HELLO_RUN.lock() {
        *slot = Some(run.clone());
    }

    let stream = client(None)?;
    let mut hello = Hello {
        lang: started["lang"].as_str().unwrap_or_default().to_string(),
        ..Hello::default()
    };
    let read = async {
        let mut resp = local
            .req(&stream, Method::GET, &format!("/api/runs/{run}/events"))
            .send()
            .await
            .map_err(|e| e.to_string())?;
        let mut buf = String::new();
        let mut emit = |d: &str| {
            let _ = app.emit(HELLO_EVENT, json!({ "token": token, "delta": d }));
        };
        while let Some(chunk) = resp.chunk().await.map_err(|e| e.to_string())? {
            buf.push_str(&String::from_utf8_lossy(&chunk));
            while let Some(end) = buf.find("\n\n") {
                let frame: String = buf.drain(..end + 2).collect();
                if apply_frame(&frame, &mut hello, &mut emit) {
                    return Ok::<(), String>(());
                }
            }
        }
        Ok(())
    };
    let outcome = tokio::time::timeout(HELLO_WAIT, read).await;
    if let Ok(mut slot) = HELLO_RUN.lock() {
        if slot.as_deref() == Some(run.as_str()) {
            *slot = None;
        }
    }
    match outcome {
        Ok(r) => r?,
        Err(_) => {
            let _ = local
                .req(&http, Method::POST, &format!("/api/runs/{run}/cancel"))
                .send()
                .await;
            hello.error = "It didn't answer in time.".into();
        }
    }
    Ok(hello)
}

/// Gives the chat a bot to talk to; without one the sidebar is empty. Its
/// chat opens with `greeting`, the hello the user just read.
/// Returns the new bot's id, or None when the vault already had bots.
#[tauri::command]
pub async fn onboarding_create_bot(
    app: AppHandle,
    model: Option<String>,
    greeting: Option<String>,
) -> Result<Option<String>, String> {
    let local = ready(&app).await?;
    let http = client(Some(Duration::from_secs(10)))?;
    let created: Value = fetch_json(
        local
            .req(&http, Method::POST, "/api/setup/bot")
            .json(&json!({
                "model": model.unwrap_or_default(),
                "greeting": greeting.unwrap_or_default(),
            })),
    )
    .await?;
    Ok(created["mateId"]
        .as_str()
        .filter(|id| !id.is_empty())
        .map(str::to_string))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn run(frames: &[&str]) -> (Hello, String, bool) {
        let mut hello = Hello::default();
        let mut streamed = String::new();
        let mut ended = false;
        for f in frames {
            ended = apply_frame(f, &mut hello, &mut |d| streamed.push_str(d));
        }
        (hello, streamed, ended)
    }

    #[test]
    fn streams_text_until_end() {
        let (hello, streamed, ended) = run(&[
            "id: 1\nevent: start\ndata: {}\n\n",
            "id: 2\nevent: agent\ndata: {\"type\":\"text_delta\",\"delta\":\"Hi \"}\n\n",
            "id: 3\nevent: agent\ndata: {\"type\":\"tool_use\"}\n\n",
            "id: 4\nevent: agent\ndata: {\"type\":\"text_delta\",\"delta\":\"there\"}\n\n",
            "id: 5\nevent: end\ndata: {\"status\":\"succeeded\"}\n\n",
        ]);
        assert!(ended && hello.ok);
        assert_eq!(hello.text, "Hi there");
        assert_eq!(streamed, "Hi there");
    }

    #[test]
    fn failed_run_keeps_its_error() {
        let (hello, _, ended) = run(&[
            "event: error\ndata: {\"message\":\"invalid api key\"}\n\n",
            "event: end\ndata: {\"status\":\"failed\"}\n\n",
        ]);
        assert!(ended && !hello.ok);
        assert_eq!(hello.error, "invalid api key");
    }

    #[test]
    fn success_without_words_is_not_a_hello() {
        let (hello, _, _) = run(&["event: end\ndata: {\"status\":\"succeeded\"}\n\n"]);
        assert!(!hello.ok);
    }

    #[test]
    fn models_state_matches_api() {
        let raw = r#"{
            "available": true,
            "defaultModel": "deepseek/deepseek-flash",
            "version": "dev",
            "providers": [{"id":"deepseek","label":"DeepSeek","configured":true}],
            "models": [{"id":"default","label":"Default"},{"id":"deepseek/deepseek-flash","label":"deepseek-flash (deepseek)","provider":"deepseek"}]
        }"#;
        let st: ModelsState = serde_json::from_str(raw).unwrap();
        assert!(st.available);
        assert_eq!(st.default_model, "deepseek/deepseek-flash");
        assert_eq!(st.providers[0].label, "DeepSeek");
        assert_eq!(st.models[1].id, "deepseek/deepseek-flash");
    }
}
