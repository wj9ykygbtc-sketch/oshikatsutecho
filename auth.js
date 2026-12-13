const projectUrl = "https://gkdlnpaqowpsazylhrxl.supabase.co";
const publishableKey = "sb_publishable_5Ox5VJiWNTJpAvtBp0VX2g_kpddQYw6";

const accountButton = document.querySelector("#account-button");
const dialog = document.querySelector("#account-dialog");
const title = document.querySelector("#account-title");
const form = document.querySelector("#login-form");
const sendButton = form.querySelector("button");
const emailLabel = document.querySelector("#account-email");
const message = document.querySelector("#account-message");
const signOut = document.querySelector("#sign-out");
const pageUrl = new URL(window.location.href);
const fragmentParams = new URLSearchParams(pageUrl.hash.slice(1));
const isCallback = pageUrl.searchParams.has("code") ||
  pageUrl.searchParams.has("error_code") || fragmentParams.has("error_code");
const callbackFailed = pageUrl.searchParams.has("error_code") || fragmentParams.has("error_code");
let clientPromise;

function renderAccount(session) {
  const email = session?.user?.email;
  accountButton.textContent = email ? "アカウント" : "ログイン";
  title.textContent = email ? "アカウント" : "メールでログイン";
  emailLabel.textContent = email ?? "";
  emailLabel.hidden = !email;
  form.hidden = Boolean(email);
  signOut.hidden = !email;
}

function getClient() {
  clientPromise ??= import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm")
    .then(({ createClient }) => {
      const client = createClient(projectUrl, publishableKey, {
        auth: { flowType: "pkce" },
      });
      client.auth.onAuthStateChange((_event, session) => renderAccount(session));
      return client;
    })
    .catch(error => {
      clientPromise = undefined;
      throw error;
    });
  return clientPromise;
}

function showCallbackResult(success) {
  message.textContent = success
    ? "ログインしました。"
    : "ログインリンクを確認できませんでした。このブラウザから新しいリンクを送ってください。";
  const url = new URL(window.location.href);
  for (const name of ["code", "error", "error_code", "error_description"]) {
    url.searchParams.delete(name);
  }
  if (fragmentParams.has("error_code")) url.hash = "";
  history.replaceState(null, "", url);
  if (!dialog.open) dialog.showModal();
}

accountButton.hidden = false;
accountButton.addEventListener("click", () => {
  if (!dialog.open) dialog.showModal();
});
document.querySelector("#close-account").addEventListener("click", () => dialog.close());

function linkErrorMessage(error) {
  const code = error.code;
  switch (code) {
    case "email_address_not_authorized":
      return "この宛先には送信できません。Supabaseのチームに登録しているメールアドレスでお試しください。";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "送信回数の上限に達しました。時間をおいてからお試しください。";
    case "email_address_invalid":
      return "メールアドレスを確認して、もう一度入力してください。";
    case "email_provider_disabled":
      return "メールログインが無効です。Supabaseの認証設定でEmailを有効にしてください。";
    case "signup_disabled":
      return "新規登録が無効です。登録済みのアカウントでお試しください。";
    default: {
      if (error.status === 429) return "送信回数の上限に達しました。時間をおいてからお試しください。";
      if (error.status === 0) return "ログインサービスに接続できませんでした。時間をおいてお試しください。";
      const reference = /^[a-z][a-z0-9_]{0,63}$/.test(code ?? "") ? `（${code}）` : "";
      return `リンクを送れませんでした。Supabaseの認証ログで送信結果を確認してください。${reference}`;
    }
  }
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  sendButton.disabled = true;
  message.textContent = "送信中…";
  try {
    const client = await getClient();
    const { error } = await client.auth.signInWithOtp({
      email: form.elements.email.value.trim(),
      options: { emailRedirectTo: pageUrl.origin + pageUrl.pathname },
    });
    message.textContent = error
      ? linkErrorMessage(error)
      : "メールを確認してください。届いたリンクを、この操作をしたブラウザで開いてください。";
  } catch {
    message.textContent = "ログインサービスに接続できませんでした。時間をおいてお試しください。";
  } finally {
    sendButton.disabled = false;
  }
});

signOut.addEventListener("click", async () => {
  signOut.disabled = true;
  try {
    const client = await getClient();
    const { error } = await client.auth.signOut({ scope: "local" });
    message.textContent = error ? "ログアウトできませんでした。もう一度お試しください。" : "ログアウトしました。";
  } catch {
    message.textContent = "ログアウトできませんでした。もう一度お試しください。";
  } finally {
    signOut.disabled = false;
  }
});

getClient()
  .then(client => client.auth.getSession())
  .then(({ data, error }) => {
    if (isCallback) showCallbackResult(!error && !callbackFailed && Boolean(data.session));
  })
  .catch(() => {
    if (isCallback) {
      message.textContent = "ログインサービスに接続できませんでした。ページを再読み込みしてください。";
      if (!dialog.open) dialog.showModal();
    }
  });
