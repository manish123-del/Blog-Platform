const api = {
  token: null,
  headers() {
    const h = { "Content-Type": "application/json" };
    if (this.token) h["Authorization"] = "Bearer " + this.token;
    return h;
  },
};

function el(id) {
  return document.getElementById(id);
}

async function register() {
  const username = el("username").value;
  const password = el("password").value;
  const res = await fetch("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  const data = await res.json();
  if (data.token) {
    api.token = data.token;
    onLogin();
  } else alert(data.error || "Register failed");
}

async function login() {
  const username = el("username").value;
  const password = el("password").value;
  const res = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  const data = await res.json();
  if (data.token) {
    api.token = data.token;
    onLogin();
  } else alert(data.error || "Login failed");
}

function logout() {
  api.token = null;
  onLogout();
}

async function onLogin() {
  el("registerBtn").style.display = "none";
  el("loginBtn").style.display = "none";
  el("logoutBtn").style.display = "inline-block";
  el("createPost").style.display = "block";
  el("username").value = "";
  el("password").value = "";
}
function onLogout() {
  el("registerBtn").style.display = "inline-block";
  el("loginBtn").style.display = "inline-block";
  el("logoutBtn").style.display = "none";
  el("createPost").style.display = "none";
}

async function createPost() {
  const title = el("postTitle").value;
  const content = el("postContent").value;
  const res = await fetch("/api/posts", {
    method: "POST",
    headers: api.headers(),
    body: JSON.stringify({ title, content }),
  });
  if (res.ok) {
    el("postTitle").value = "";
    el("postContent").value = "";
    loadPosts();
  } else {
    const e = await res.json();
    alert(e.error || "Error");
  }
}

async function loadPosts() {
  const res = await fetch("/api/posts");
  const posts = await res.json();
  const list = el("postsList");
  list.innerHTML = "";
  posts.forEach((p) => {
    const d = document.createElement("div");
    d.className = "postPreview";
    d.innerHTML = `<h3>${escapeHTML(p.title)}</h3><p class="meta">by ${escapeHTML(p.author)} • ${p.created_at} • ${p.comments_count} comments</p><p>${escapeHTML(p.content).slice(0, 200)}</p><button data-id="${p.id}" class="viewBtn">View</button>`;
    list.appendChild(d);
  });
  document
    .querySelectorAll(".viewBtn")
    .forEach((b) => b.addEventListener("click", () => viewPost(b.dataset.id)));
}

async function viewPost(id) {
  const res = await fetch(`/api/posts/${id}`);
  if (!res.ok) return alert("Failed to load");
  const data = await res.json();
  el("viewTitle").textContent = data.post.title;
  el("viewMeta").textContent =
    `by ${data.post.author} • ${data.post.created_at}`;
  el("viewContent").textContent = data.post.content;
  const comments = el("comments");
  comments.innerHTML = "";
  data.comments.forEach((c) => {
    const div = document.createElement("div");
    div.className = "comment";
    div.innerHTML = `<p class="meta">${escapeHTML(c.author)} • ${c.created_at}</p><p>${escapeHTML(c.content)}</p>`;
    comments.appendChild(div);
  });
  el("commentForm").style.display = api.token ? "block" : "none";
  el("viewPost").style.display = "block";
  el("posts").style.display = "none";
  el("createPost").style.display = "none";
  el("backBtn").onclick = () => {
    el("viewPost").style.display = "none";
    el("posts").style.display = "block";
    if (api.token) el("createPost").style.display = "block";
  };
  el("addCommentBtn").onclick = async () => {
    const content = el("commentContent").value;
    const r = await fetch(`/api/posts/${id}/comments`, {
      method: "POST",
      headers: api.headers(),
      body: JSON.stringify({ content }),
    });
    if (r.ok) {
      el("commentContent").value = "";
      viewPost(id);
    } else {
      const e = await r.json();
      alert(e.error || "Error");
    }
  };
}

function escapeHTML(str) {
  if (!str) return "";
  return str.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
}

// Bind
el("registerBtn").addEventListener("click", register);
el("loginBtn").addEventListener("click", login);
el("logoutBtn").addEventListener("click", logout);
el("createPostBtn").addEventListener("click", createPost);

loadPosts();
