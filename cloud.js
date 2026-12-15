/* Jotdown cloud sync — Supabase Auth + private notes */
(() => {
  const cfg = window.JOTDOWN_CONFIG || {};
  const sdk = window.supabase;
  if (!sdk || !cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) {
    console.error("Jotdown cloud setup is incomplete. Check config.js and the Supabase JS library.");
    return;
  }

  const client = sdk.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
  window.jotdownSupabase = client;
  let currentUser = null;
  let cloudReady = false;
  let syncing = false;

  const toRow = (n) => ({
    id: String(n.id),
    user_id: currentUser.id,
    title: n.title || "",
    body: n.body || "",
    tags: Array.isArray(n.tags) ? n.tags : [],
    color: n.color || "default",
    type: n.type || "note",
    items: Array.isArray(n.items) ? n.items : [],
    url: n.url || null,
    reminder: n.reminder ? new Date(n.reminder).toISOString() : null,
    pinned: !!n.pinned,
    created_at: new Date(n.created || Date.now()).toISOString(),
    updated_at: new Date().toISOString()
  });

  const fromRow = (r) => ({
    id: r.id,
    title: r.title || "",
    body: r.body || "",
    tags: Array.isArray(r.tags) ? r.tags : [],
    color: r.color || "default",
    type: r.type || "note",
    items: Array.isArray(r.items) ? r.items : [],
    url: r.url || "",
    reminder: r.reminder || null,
    pinned: !!r.pinned,
    created: r.created_at ? new Date(r.created_at).getTime() : Date.now()
  });

  async function loadCloudNotes() {
    if (!currentUser) return;
    const { data, error } = await client
      .from("notes")
      .select("*")
      .eq("user_id", currentUser.id)
      .order("created_at", { ascending: false });
    if (error) {
      console.error("Jotdown could not load cloud notes:", error);
      toast("Cloud load error: " + error.message);
      return;
    }
    const cloudNotes = (data || []).map(fromRow);
    const localNotes = Array.isArray(notes) ? notes : [];

    // Keep a dated recovery copy before cloud data can replace the browser copy.
    if (localNotes.length) {
      try {
        localStorage.setItem("jotdown_recovery_backup_v1", JSON.stringify({
          savedAt: new Date().toISOString(),
          userId: currentUser.id,
          notes: localNotes
        }));
      } catch (backupError) {
        console.error("Jotdown recovery backup could not be saved:", backupError);
      }
    }

    // Never silently replace existing browser notes with an empty cloud result.
    if (cloudNotes.length === 0 && localNotes.length > 0) {
      cloudReady = false;
      toast("Cloud is empty. Your browser notes are protected; nothing was overwritten.");
      console.warn("Jotdown stopped an empty-cloud overwrite. Local notes remain in this browser.");
      return;
    }

    notes = cloudNotes;
    localStorage.setItem(KEY, JSON.stringify(notes));
    cloudReady = true;
    render();
    toast("Your private Jotdown notes are synced. A recovery backup was saved.");
  }

  async function syncCloudNotes() {
    if (!currentUser || !cloudReady || syncing) return;
    if (!notes.length) return;
    syncing = true;
    const rows = notes.map(toRow);
    const { error } = await client.from("notes").upsert(rows, { onConflict: "user_id,id" });
    syncing = false;
    if (error) {
      console.error("Jotdown cloud save failed:", error);
      toast("Cloud save failed. Your browser copy is still here.");
    }
  }

  // Keep a local browser copy, and sync authenticated users to their private account.
  window.saveAll = function () {
    localStorage.setItem(KEY, JSON.stringify(notes));
    syncCloudNotes();
  };

  window.accountInfo = async function () {
    if (currentUser) {
      const email = currentUser.email || "your Google account";
      const signOut = confirm("Signed in as " + email + ". Choose OK to sign out, or Cancel to stay signed in.");
      if (!signOut) return;
      const { error } = await client.auth.signOut();
      if (error) toast("Sign out failed. Please try again.");
      else {
        currentUser = null;
        cloudReady = false;
        toast("Signed out. This browser's saved copy remains available.");
      }
      return;
    }
    const { error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: "https://killzone41751-debug.github.io/jotdown/" }
    });
    if (error) {
      console.error("Google sign-in failed:", error);
      toast("Google sign-in couldn't start. Check Supabase URL settings.");
    }
  };

  window.deleteCurrent = async function () {
    const id = document.getElementById("noteId").value;
    if (!confirm("Delete this note?")) return;
    if (currentUser && cloudReady) {
      const { error } = await client.from("notes").delete().eq("user_id", currentUser.id).eq("id", id);
      if (error) {
        console.error("Jotdown cloud delete failed:", error);
        toast("Couldn't delete the cloud note. Please try again.");
        return;
      }
    }
    notes = notes.filter(n => n.id !== id);
    localStorage.setItem(KEY, JSON.stringify(notes));
    closeModal("editorModal");
    render();
    toast("Note deleted");
  };

  client.auth.onAuthStateChange((event, session) => {
    currentUser = session?.user || null;
    if (currentUser && (event === "SIGNED_IN" || event === "INITIAL_SESSION" || event === "TOKEN_REFRESHED")) {
      cloudReady = false;
      // Defer database work out of the auth callback.
      setTimeout(() => loadCloudNotes(), 0);
    }
    if (!currentUser) cloudReady = false;
  });

  client.auth.getSession().then(({ data, error }) => {
    if (error) console.error("Jotdown session check failed:", error);
    currentUser = data?.session?.user || null;
    if (currentUser) loadCloudNotes();
  });
})();