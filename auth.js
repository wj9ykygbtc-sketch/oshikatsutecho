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
      ? "リンクを送れませんでした。メールアドレスやメール送信設定を確認し、少し待ってからお試しください。"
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
