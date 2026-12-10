
// HQVERSE — chave publishable do Supabase. Nunca coloque a service_role aqui.
const SUPABASE_URL = "https://rdstkquawhztqzqalfqb.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_eSdYfE4dq61ZhL43eofg0g_hjZu8zZZ";
const STORAGE_BUCKET = "hq-pages";

const configured =
  SUPABASE_URL.startsWith("https://") &&
  !SUPABASE_ANON_KEY.startsWith("COLE_");

const db = configured
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

const $ = id => document.getElementById(id);

let activeComic = null;
let activeChapters = [];
let activePages = [];
let pageIndex = 0;
let currentProfile = null;

const ageLabel = n => n === 0 ? "Livre" : `${n} anos`;

function view(name) {
  document.querySelectorAll(".view").forEach(el => el.classList.add("hidden"));
  $(`${name}-view`).classList.remove("hidden");

  document.querySelectorAll(".nav-btn").forEach(b =>
    b.classList.toggle("active", b.dataset.view === name)
  );

  if (name === "library" || name === "home") loadComics();
  if (name === "admin") refreshAdmin();
  if (name === "account") refreshAccount();

  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelectorAll("[data-view]").forEach(el =>
  el.addEventListener("click", e => {
    e.preventDefault();
    view(el.dataset.view);
  })
);

function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.style.display = "block";
  setTimeout(() => t.style.display = "none", 3200);
}

function safeText(v) {
  return String(v ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

function card(comic) {
  const article = document.createElement("article");
  article.className = "comic-card";

  const img = document.createElement("img");
  img.src = comic.cover_url;
  img.alt = `Capa de ${comic.title}`;
  img.loading = "lazy";

  const body = document.createElement("div");
  body.className = "comic-card-body";

  const h = document.createElement("h3");
  h.textContent = comic.title;

  const age = document.createElement("span");
  age.className = "age-tag";
  age.textContent = ageLabel(comic.age_rating ?? 0);

  const p = document.createElement("p");
  p.textContent = comic.description || "Uma história para descobrir.";

  const btn = document.createElement("button");
  btn.className = "comic-button";
  btn.textContent = "LER AGORA →";
  btn.onclick = () => openComic(comic);

  body.append(h, age, p, btn);
  article.append(img, body);

  return article;
}

async function loadComics() {
  if (!db) {
    $("featured-grid").innerHTML =
      '<div class="empty-state">Conecte o projeto Supabase para carregar as histórias.</div>';

    $("library-grid").innerHTML =
      '<div class="empty-state">A biblioteca aparecerá aqui após a conexão.</div>';

    return;
  }

  const { data, error } = await db
    .from("comics")
    .select("id,title,description,cover_url,age_rating,is_published,created_at")
    .eq("is_published", true)
    .order("created_at", { ascending: false });

  if (error) {
    $("featured-grid").textContent = "Não foi possível carregar as histórias.";
    $("library-grid").textContent = error.message;
    return;
  }

  const featured = $("featured-grid");
  const library = $("library-grid");

  featured.replaceChildren();
  library.replaceChildren();

  if (!data?.length) {
    featured.innerHTML =
      '<div class="empty-state">Ainda não há HQs publicados. Volte em breve!</div>';

    library.innerHTML = featured.innerHTML;
    return;
  }

  data.forEach(c => {
    featured.append(card(c));
    library.append(card(c));
  });
}

async function openComic(comic) {
  if (!db) return;

  const { data: { session } } = await db.auth.getSession();

  if (!session) {
    toast("Entre ou crie uma conta para ler os episódios.");
    view("account");
    return;
  }

  const profile = await getProfile();

  if (!profile?.birth_date) {
    toast("Complete seu cadastro para continuar.");
    view("account");
    return;
  }

  const age = calculateAge(profile.birth_date);

  if (age < (comic.age_rating ?? 0)) {
    toast(`Esta HQ tem classificação ${ageLabel(comic.age_rating)}. Seu cadastro não atende à idade mínima.`);
    return;
  }

  activeComic = comic;

  const { data: chapters, error } = await db
    .from("chapters")
    .select("*")
    .eq("comic_id", comic.id)
    .eq("is_published", true)
    .order("chapter_number");

  if (error || !chapters?.length) {
    toast("Esta HQ ainda não tem capítulos publicados.");
    return;
  }

  activeChapters = chapters;

  $("chapter-select").innerHTML = chapters
    .map((c, i) => `<option value="${i}">${safeText(c.title)}</option>`)
    .join("");

  $("chapter-select").onchange = () =>
    loadChapter(Number($("chapter-select").value));

  await loadChapter(0);

  $("reader-series").textContent = comic.title;
  view("reader");
}

function calculateAge(date) {
  const b = new Date(`${date}T00:00:00`);
  const t = new Date();

  let a = t.getFullYear() - b.getFullYear();

  if (
    t.getMonth() < b.getMonth() ||
    (t.getMonth() === b.getMonth() && t.getDate() < b.getDate())
  ) {
    a--;
  }

  return a;
}

async function getProfile() {
  if (!db) return null;

  const { data: { user } } = await db.auth.getUser();

  if (!user) return null;

  const { data, error } = await db
    .from("reader_profiles")
    .select("full_name,birth_date")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    console.error(error);
    return null;
  }

  currentProfile = data;
  return data;
}

async function loadChapter(index) {
  const chapter = activeChapters[index];

  if (!chapter) return;

  const { data, error } = await db
    .from("pages")
    .select("*")
    .eq("chapter_id", chapter.id)
    .order("page_number");

  if (error || !data?.length) {
    toast("Não foi possível carregar as páginas.");
    return;
  }

  activePages = data;
  pageIndex = 0;

  $("reader-title").textContent = chapter.title;
  showPage();
}

function showPage() {
  const p = activePages[pageIndex];

  $("reader-image").src = p.image_url;
  $("reader-image").alt = `Página ${pageIndex + 1}`;

  $("page-counter").textContent =
    `Página ${pageIndex + 1} de ${activePages.length}`;

  $("prev-page").disabled = pageIndex === 0;
  $("next-page").disabled = pageIndex === activePages.length - 1;
}

$("prev-page").onclick = () => {
  if (pageIndex > 0) {
    pageIndex--;
    showPage();
  }
};

$("next-page").onclick = () => {
  if (pageIndex < activePages.length - 1) {
    pageIndex++;
    showPage();
  }
};

$("back-library").onclick = () => view("library");

async function refreshAccount() {
  if (!db) {
    $("account-forms").classList.remove("hidden");
    $("account-session").classList.add("hidden");
    return;
  }

  const { data: { session } } = await db.auth.getSession();

  $("account-forms").classList.toggle("hidden", !!session);
  $("account-session").classList.toggle("hidden", !session);

  if (session) {
    const p = await getProfile();

    $("account-welcome").textContent =
      `Olá, ${p?.full_name || session.user.email}!`;

    $("account-age").textContent = p?.birth_date
      ? `Idade cadastrada: ${calculateAge(p.birth_date)} anos.`
      : "Não foi possível carregar seus dados de perfil.";
  }
}

$("reader-login-form").onsubmit = async e => {
  e.preventDefault();

  $("reader-login-message").textContent = "Entrando...";

  const { error } = await db.auth.signInWithPassword({
    email: $("reader-login-email").value,
    password: $("reader-login-password").value
  });

  $("reader-login-message").textContent =
    error ? error.message : "Login realizado!";

  if (!error) view("account");
};

$("signup-form").onsubmit = async e => {
  e.preventDefault();

  const msg = $("signup-message");

  const name = $("signup-name").value.trim();
  const birth = $("signup-birth").value;
  const email = $("signup-email").value.trim();
  const password = $("signup-password").value;

  if (new Date(`${birth}T00:00:00`) > new Date()) {
    msg.textContent = "Informe uma data de nascimento válida.";
    return;
  }

  if (calculateAge(birth) > 120) {
    msg.textContent = "Confira a data de nascimento informada.";
    return;
  }

  msg.textContent = "Criando sua conta...";

  const { data, error } = await db.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: name,
        birth_date: birth
      }
    }
  });

  if (error) {
    msg.textContent = error.message;
    return;
  }

  if (data.session) {
    msg.textContent = "Conta criada! Você já pode explorar os episódios.";
    e.target.reset();
    view("account");
  } else {
    msg.textContent =
      "Cadastro recebido! Confira seu e-mail para confirmar a conta e depois faça login.";

    e.target.reset();
  }
};

$("reader-logout").onclick = async () => {
  await db.auth.signOut();
  refreshAccount();
  toast("Você saiu da conta.");
};

// VERIFICAÇÃO DE ACESSO DE CRIADOR
async function refreshAdmin() {
  if (!db) {
    $("auth-panel").classList.remove("hidden");
    $("creator-panel").classList.add("hidden");
    return;
  }

  const {
    data: { session },
    error: sessionError
  } = await db.auth.getSession();

  if (sessionError || !session) {
    $("auth-panel").classList.remove("hidden");
    $("creator-panel").classList.add("hidden");

    $("login-message").textContent = sessionError
      ? sessionError.message
      : "Faça login para continuar.";

    return;
  }

  const { data, error } = await db
    .from("creator_accounts")
    .select("user_id")
    .eq("user_id", session.user.id)
    .maybeSingle();

  if (error) {
    $("auth-panel").classList.remove("hidden");
    $("creator-panel").classList.add("hidden");

    $("login-message").textContent =
      "Erro ao verificar permissão: " + error.message;

    console.error("Erro creator_accounts:", error);
    return;
  }

  const allowed = !!data;

  $("auth-panel").classList.toggle("hidden", allowed);
  $("creator-panel").classList.toggle("hidden", !allowed);

  if (!allowed) {
    $("login-message").textContent =
      "Usuário autenticado, mas não encontrado na lista de criadores. ID: " +
      session.user.id;

    return;
  }

  $("login-message").textContent = "Acesso de criador autorizado!";

  await loadAdminComics();
}

$("login-form").onsubmit = async e => {
  e.preventDefault();

  $("login-message").textContent = "Entrando...";

  const { error } = await db.auth.signInWithPassword({
    email: $("login-email").value,
    password: $("login-password").value
  });

  if (error) {
    $("login-message").textContent = error.message;
    return;
  }

  await refreshAdmin();
};

$("logout-button").onclick = async () => {
  await db.auth.signOut();
  refreshAdmin();
};

async function upload(file, path) {
  const { error } = await db.storage
    .from(STORAGE_BUCKET)
    .upload(path, file, {
      upsert: false,
      contentType: file.type
    });

  if (error) throw error;

  const { data } = db.storage
    .from(STORAGE_BUCKET)
    .getPublicUrl(path);

  return data.publicUrl;
}

$("publish-form").onsubmit = async e => {
  e.preventDefault();

  const msg = $("publish-message");

  msg.textContent = "Enviando imagens... isso pode levar um pouco.";

  const cover = $("comic-cover").files[0];
  const pages = [...$("chapter-pages").files];

  if (!cover || !pages.length) {
    msg.textContent = "Escolha uma capa e pelo menos uma página.";
    return;
  }

  try {
    const id = crypto.randomUUID();

    const coverUrl = await upload(
      cover,
      `${id}/cover-${cover.name}`
    );

    const {
      data: comic,
      error: comicErr
    } = await db
      .from("comics")
      .insert({
        title: $("comic-title").value.trim(),
        description: $("comic-description").value.trim(),
        cover_url: coverUrl,
        age_rating: Number($("comic-age").value),
        is_published: $("publish-now").checked
      })
      .select()
      .single();

    if (comicErr) throw comicErr;

    const {
      data: chapter,
      error: chapterErr
    } = await db
      .from("chapters")
      .insert({
        comic_id: comic.id,
        title: $("chapter-title").value.trim(),
        chapter_number: 1,
        is_published: $("publish-now").checked
      })
      .select()
      .single();

    if (chapterErr) throw chapterErr;

    for (let i = 0; i < pages.length; i++) {
      const url = await upload(
        pages[i],
        `${comic.id}/${chapter.id}/${String(i + 1).padStart(3, "0")}-${pages[i].name}`
      );

      const { error } = await db
        .from("pages")
        .insert({
          chapter_id: chapter.id,
          page_number: i + 1,
          image_url: url
        });

      if (error) throw error;
    }

    msg.textContent = "HQ cadastrada com sucesso!";

    e.target.reset();

    await loadAdminComics();
    await loadComics();

  } catch (err) {
    msg.textContent = `Erro: ${err.message || err}`;
  }
};

async function loadAdminComics() {
  const { data, error } = await db
    .from("comics")
    .select("id,title,is_published,age_rating,created_at")
    .order("created_at", { ascending: false });

  const list = $("admin-comics");

  list.replaceChildren();

  if (error) {
    list.textContent = error.message;
    return;
  }

  if (!data?.length) {
    list.textContent = "Você ainda não publicou nenhuma história.";
    return;
  }

  data.forEach(c => {
    const row = document.createElement("div");
    row.className = "admin-item";

    const label = document.createElement("div");
    const title = document.createElement("span");
    const status = document.createElement("small");

    title.textContent = c.title;

    status.textContent =
      `${c.is_published ? "Publicado" : "Rascunho"} · ${ageLabel(c.age_rating ?? 0)}`;

    label.append(title, status);

    const button = document.createElement("button");
    button.className = "outline-button";

    button.textContent = c.is_published
      ? "Tirar do ar"
      : "Publicar";

    button.onclick = async () => {
      const { error } = await db
        .from("comics")
        .update({ is_published: !c.is_published })
        .eq("id", c.id);

      if (error) {
        toast(error.message);
      } else {
        toast("Status atualizado.");
        loadAdminComics();
        loadComics();
      }
    };

    row.append(label, button);
    list.append(row);
  });
}

if (db) {
  db.auth.onAuthStateChange(() => {
    refreshAccount();
    refreshAdmin();
  });
}

loadComics();
