import { useState, useEffect, useRef } from "react";

async function callClaude(messages, systemPrompt = "") {
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 1000,
        system: systemPrompt,
        messages,
      }),
    });
    
    if (!res.ok) {
      throw new Error(`API error: ${res.status} ${res.statusText}`);
    }
    
    const data = await res.json();
    if (!data.content || !data.content[0]) {
      throw new Error("Invalid response structure from Claude API");
    }
    return data.content[0].text || "";
  } catch (error) {
    console.error("Claude API error:", error);
    throw error; // Re-throw to be caught by caller
  }
}

const SEED_USERS = [
  { id: 1, username: "rosie", password: "rose123", avatar: "R", bio: "Lover of words & petals 🌸" },
  { id: 2, username: "nova", password: "nova123", avatar: "N", bio: "Digital dreamer ✨" },
];
const SEED_POSTS = [
  { id: 1, authorId: 2, title: "The Art of Slow Mornings", body: "There's something sacred about the first hour of the day — before the noise, before the obligations. I've been practicing slow mornings for three months now: no phone for the first 30 minutes, a proper cup of tea, a few pages of whatever book is on my nightstand. The change has been subtle but profound. You start to notice things you'd otherwise scroll past — the way light moves across your kitchen floor, the particular silence of 6am, the smallness of your worries before the day's demands arrive. It's not productivity; it's presence.", tags: ["lifestyle", "mindfulness"], createdAt: "2026-05-20T08:00:00Z", likes: 14, featured: false },
  { id: 2, authorId: 1, title: "Why Pink Is the Color of Power", body: "Pink has been misread for decades — dismissed as soft, as passive, as feminine in the diminutive sense. But look closer: flamingos, peonies, neon signs cutting through urban fog, the horizon at dusk. Pink is bold. Pink endures. This post is my love letter to the bravest color in the spectrum. From Schiaparelli's shocking pink that scandalized Paris to the Barbiecore phenomenon that took over global fashion, pink has never not been a statement. It just depends on who's wearing it and why.", tags: ["culture", "design"], createdAt: "2026-05-22T10:30:00Z", likes: 27, featured: true },
  { id: 3, authorId: 2, title: "Building in Public: Six Months Later", body: "Six months ago I made a decision that terrified me: I would share everything — the wins, the failures, the revenue numbers, the days I considered quitting. Building in public felt like standing in a glass house. What I didn't anticipate was the warmth. People wanted to see the process, not just the polished outcome. My most vulnerable posts got the most engagement. Strangers became collaborators. Transparency turned out to be a growth strategy, not just a philosophy.", tags: ["startup", "makers"], createdAt: "2026-05-18T14:20:00Z", likes: 41, featured: true },
  { id: 4, authorId: 1, title: "On Reading Slowly in a Fast World", body: "We've been trained to skim. Headlines, summaries, TLDRs — our attention has been shredded into seconds. But I've been doing something radical this year: reading slowly. One book at a time. No highlights. No note-taking apps. Just reading. The strangeness of it took weeks to fade. Now I find I remember more, feel more, understand more. Speed reading is a skill. Slow reading is a practice.", tags: ["books", "mindfulness"], createdAt: "2026-05-15T09:00:00Z", likes: 19, featured: false },
];
const SEED_COMMENTS = [
  { id: 1, postId: 2, authorId: 2, body: "This perfectly captures how I feel about pink! Saved forever.", createdAt: "2026-05-22T11:00:00Z" },
  { id: 2, postId: 1, authorId: 1, body: "Started doing this last week — honestly a game changer 💕", createdAt: "2026-05-21T09:15:00Z" },
  { id: 3, postId: 3, authorId: 1, body: "This inspired me to finally share my own project publicly. Thank you!", createdAt: "2026-05-19T10:00:00Z" },
];

const fmt = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const genId = (arr) => Math.max(0, ...arr.map((x) => x.id)) + 1;
const readTime = (body) => `${Math.max(1, Math.ceil(body.split(" ").length / 200))} min read`;

export default function BlogPlatform() {
  const [dark, setDark] = useState(false);
  const [users, setUsers] = useState(SEED_USERS);
  const [posts, setPosts] = useState(SEED_POSTS);
  const [comments, setComments] = useState(SEED_COMMENTS);
  const [bookmarks, setBookmarks] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [view, setView] = useState("feed");
  const [activePostId, setActivePostId] = useState(null);
  const [authMode, setAuthMode] = useState("login");
  const [notification, setNotification] = useState(null);
  const [readProgress, setReadProgress] = useState(0);
  const [trendingIdx, setTrendingIdx] = useState(0);
  const articleRef = useRef(null);
  const titleInputRef = useRef(null); // Focus management for write view

  // forms
  const [authUsername, setAuthUsername] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authBio, setAuthBio] = useState("");
  const [authError, setAuthError] = useState("");
  const [postTitle, setPostTitle] = useState("");
  const [postBody, setPostBody] = useState("");
  const [postTags, setPostTags] = useState("");
  const [editingPost, setEditingPost] = useState(null);
  const [commentText, setCommentText] = useState("");
  const [aiLoading, setAiLoading] = useState(false);

  const d = dark;
  const th = themes(d);

  const notify = (msg, type = "success") => {
    setNotification({ msg, type });
    setTimeout(() => setNotification(null), 3000);
  };

  // Reading progress
  useEffect(() => {
    if (view !== "post") { setReadProgress(0); return; }
    const onScroll = () => {
      const el = articleRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const total = el.offsetHeight - window.innerHeight;
      const scrolled = -rect.top;
      setReadProgress(Math.min(100, Math.max(0, (scrolled / total) * 100)));
    };
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, [view]);

  // Trending auto-scroll
  const trending = [...posts].sort((a, b) => b.likes - a.likes);
  useEffect(() => {
    const intervalId = setInterval(() => setTrendingIdx((i) => (i + 1) % trending.length), 3500);
    return () => clearInterval(intervalId);
  }, [trending.length]);

  // Focus management for write view
  useEffect(() => {
    if (view === "write" && titleInputRef.current) {
      titleInputRef.current.focus();
    }
  }, [view]);

  // Auth
  const handleAuth = () => {
    setAuthError("");
    if (authMode === "login") {
      const u = users.find((x) => x.username === authUsername && x.password === authPassword);
      if (!u) { setAuthError("Invalid credentials"); return; }
      setCurrentUser(u); setView("feed"); notify(`Welcome back, ${u.username}! 🌸`);
    } else {
      if (!authUsername || !authPassword) { setAuthError("Fill all fields!"); return; }
      const nu = { id: genId(users), username: authUsername, password: authPassword, avatar: authUsername[0].toUpperCase(), bio: authBio || "New here 🌸" };
      setUsers((prev) => [...prev, nu]);
      setCurrentUser(nu); setView("feed"); notify(`Welcome, ${nu.username}! 🌸`);
    }
    setAuthUsername(""); setAuthPassword(""); setAuthBio("");
  };
  
  const logout = () => { 
    setCurrentUser(null); 
    setView("feed"); 
    setEditingPost(null); // Clear editing state on logout
    notify("See you soon! 💕"); 
  };

  // Posts
  const savePost = () => {
    if (!postTitle.trim() || !postBody.trim()) { notify("Title & body required", "error"); return; }
    // Validate and filter empty tags
    const tags = postTags
      .split(",")
      .map((tg) => tg.trim())
      .filter((tg) => tg.length > 0);
    
    if (editingPost) {
      setPosts((p) => p.map((x) => x.id === editingPost.id ? { ...x, title: postTitle, body: postBody, tags } : x));
      notify("Post updated ✨");
    } else {
      const np = { id: genId(posts), authorId: currentUser.id, title: postTitle, body: postBody, tags, createdAt: new Date().toISOString(), likes: 0, featured: false };
      setPosts((p) => [np, ...p]);
      notify("Post published 🌸");
    }
    setPostTitle(""); setPostBody(""); setPostTags(""); setEditingPost(null); setView("feed");
  };
  const deletePost = (pid) => {
    setPosts((p) => p.filter((x) => x.id !== pid));
    setComments((c) => c.filter((x) => x.postId !== pid));
    setActivePostId(null);
    setView("feed");
    notify("Post deleted");
  };
  const likePost = (pid) => { setPosts((p) => p.map((x) => x.id === pid ? { ...x, likes: x.likes + 1 } : x)); notify("Liked! ♥"); };

  const toggleBookmark = (pid) => {
    setBookmarks((prev) => {
      const isBookmarked = prev.includes(pid);
      notify(isBookmarked ? "Bookmark removed" : "Bookmarked! 🔖");
      return isBookmarked ? prev.filter((x) => x !== pid) : [...prev, pid];
    });
  };
  const startEdit = (post) => { setEditingPost(post); setPostTitle(post.title); setPostBody(post.body); setPostTags(post.tags.join(", ")); setView("write"); };

  // Comments
  const addComment = (postId) => {
    if (!commentText.trim()) return;
    setComments((prev) => [
      ...prev,
      { id: genId(prev), postId, authorId: currentUser.id, body: commentText, createdAt: new Date().toISOString() },
    ]);
    setCommentText(""); notify("Comment posted 💬");
  };
  const deleteComment = (cid) => setComments((c) => c.filter((x) => x.id !== cid));

  // AI
  const aiImprove = async () => {
    if (!postBody.trim()) { notify("Write something first!", "error"); return; }
    setAiLoading(true);
    try { 
      const r = await callClaude(
        [{ role: "user", content: `Improve this blog post. Keep the message but make it more engaging and vivid. Return only the improved text:\n\n${postBody}` }], 
        "You are a creative writing assistant."
      ); 
      setPostBody(r); 
      notify("✨ AI improved your post!"); 
    }
    catch (error) { 
      console.error("AI improve error:", error);
      notify("Failed to improve post. Check your API key.", "error"); 
    }
    finally {
      setAiLoading(false);
    }
  };
  
  const aiSuggestTitle = async () => {
    if (!postBody.trim()) { notify("Write body first!", "error"); return; }
    setAiLoading(true);
    try { 
      const r = await callClaude(
        [{ role: "user", content: `Suggest a compelling blog title. Return only the title:\n\n${postBody}` }], 
        "You are a creative copywriter."
      ); 
      setPostTitle(r.replace(/["']/g, "").trim()); 
      notify("✨ Title suggested!"); 
    }
    catch (error) { 
      console.error("AI title error:", error);
      notify("Failed to suggest title. Check your API key.", "error"); 
    }
    finally {
      setAiLoading(false);
    }
  };

  const getUser = (id) => users.find((u) => u.id === id) || { username: "Unknown", avatar: "?" };
  const getPostComments = (pid) => comments.filter((c) => c.postId === pid);
  const featuredPosts = posts.filter((p) => p.featured);

  const activePost = posts.find((p) => p.id === activePostId) || null;

  return (
    <div style={{ ...th.root, minHeight: "100vh", transition: "background 0.3s, color 0.3s" }}>

      {/* ── Reading Progress Bar ── */}
      {view === "post" && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, height: 3, zIndex: 1000, background: d ? "#2a1520" : "#ffd6e7" }}>
          <div style={{ height: "100%", width: `${readProgress}%`, background: "linear-gradient(90deg,#ff6bac,#ff2d78,#ff85a1)", transition: "width 0.1s linear", borderRadius: "0 2px 2px 0" }} />
        </div>
      )}

      {/* ── Toast ── */}
      {notification && (
        <div style={{ position: "fixed", top: 24, right: 24, padding: "12px 22px", borderRadius: 30, color: "#fff", fontFamily: "sans-serif", fontSize: 14, fontWeight: 600, zIndex: 9999, background: notification.type === "error" ? "#ff4d6d" : "linear-gradient(135deg,#ff6bac,#ff2d78)", boxShadow: "0 8px 30px rgba(255,45,120,0.4)" }}>
          {notification.msg}
        </div>
      )}

      {/* ══ GLASSMORPHISM NAVBAR ══ */}
      <nav style={th.nav}>
        <button style={th.logo} onClick={() => setView("feed")}>
          <span style={{ fontSize: 22 }}>✿</span> Petal
        </button>

        {/* Trending Ticker */}
        <div style={th.ticker}>
          <span style={th.tickerLabel}>🔥 Trending</span>
          <div style={{ overflow: "hidden", flex: 1 }}>
            <div key={trendingIdx}>
              <button style={th.tickerItem} onClick={() => { setActivePostId(trending[trendingIdx]?.id); setView("post"); }}>
                {trending[trendingIdx]?.title}
              </button>
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button onClick={() => setDark(!d)} style={th.toggleBtn} title="Toggle theme">
            {d ? "☀️" : "🌙"}
          </button>
          {currentUser ? (
            <>
              <button style={th.navBtn} onClick={() => { setEditingPost(null); setPostTitle(""); setPostBody(""); setPostTags(""); setView("write"); }}>+ Write</button>
              <button style={th.navAvatar} onClick={() => setView("profile")}>{currentUser.avatar}</button>
              <button style={{ ...th.navBtn, opacity: 0.7 }} onClick={logout}>Out</button>
            </>
          ) : (
            <>
              <button style={th.navBtn} onClick={() => { setAuthMode("login"); setView("auth"); }}>Log in</button>
              <button style={th.navBtnFill} onClick={() => { setAuthMode("register"); setView("auth"); }}>Join</button>
            </>
          )}
        </div>
      </nav>

      {/* ══ MAIN ══ */}
      <main style={{ maxWidth: 980, margin: "0 auto", padding: "80px 20px 100px", position: "relative", zIndex: 1 }}>

        {/* ── FEED ── */}
        {view === "feed" && (
          <div>
            {/* Hero */}
            <div style={th.hero}>
              <div style={th.heroTag}>A place for real stories</div>
              <h1 style={th.heroTitle}>Stories Worth<br /><em>Reading</em></h1>
              <p style={th.heroSub}>A cozy corner for thinkers, creators & dreamers.</p>
            </div>

            {/* ── FEATURED SECTION ── */}
            {featuredPosts.length > 0 && (
              <section style={{ marginBottom: 52 }}>
                <div style={th.sectionHeader}>
                  <span style={th.sectionBadge}>✦ Featured</span>
                  <div style={th.sectionLine} />
                </div>
                <div style={th.featuredGrid}>
                  {featuredPosts.map((p, i) => {
                    const author = getUser(p.authorId);
                    return (
                      <div
                        key={p.id}
                        style={{ ...th.featuredCard, ...(i === 0 ? th.featuredCardLarge : {}) }}
                        onClick={() => { setActivePostId(p.id); setView("post"); }}
                        className="hovercard"
                      >
                        <div style={th.featuredAccent} />
                        <div style={{ padding: "28px 28px 20px" }}>
                          <div style={th.featuredBadge}>⭐ Featured</div>
                          <div style={th.cardTags}>{p.tags.map((tg) => <span key={tg} style={th.tag}>{tg}</span>)}</div>
                          <h2 style={i === 0 ? th.featuredTitleLarge : th.featuredTitle}>{p.title}</h2>
                          <p style={th.cardExcerpt}>{p.body.slice(0, i === 0 ? 180 : 120)}…</p>
                          <div style={th.cardMeta}>
                            <div style={th.avatarSmall}>{author.avatar}</div>
                            <span style={th.metaText}>{author.username} · {fmt(p.createdAt)} · {readTime(p.body)}</span>
                            <span style={th.metaRight}>♥ {p.likes}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* ── TRENDING SLIDER ── */}
            <section style={{ marginBottom: 48 }}>
              <div style={th.sectionHeader}>
                <span style={th.sectionBadge}>🔥 Trending Now</span>
                <div style={th.sectionLine} />
              </div>
              <div style={th.trendingRow}>
                {trending.map((p, i) => {
                  const author = getUser(p.authorId);
                  return (
                    <div
                      key={p.id}
                      style={{ ...th.trendingCard, ...(i === trendingIdx ? th.trendingCardActive : {}) }}
                      onClick={() => { setActivePostId(p.id); setView("post"); }}
                    >
                      <div style={th.trendingRank}>#{i + 1}</div>
                      <p style={th.trendingTitle}>{p.title}</p>
                      <div style={th.trendingMeta}>
                        <span style={th.metaText}>{author.username}</span>
                        <span style={th.trendingLike}>♥ {p.likes}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* ── ALL POSTS ── */}
            <div style={th.sectionHeader}>
              <span style={th.sectionBadge}>✦ Latest Posts</span>
              <div style={th.sectionLine} />
            </div>
            <div style={th.grid}>
              {posts.map((p) => {
                const author = getUser(p.authorId);
                const cCount = getPostComments(p.id).length;
                const isBookmarked = bookmarks.includes(p.id);
                return (
                  <div
                    key={p.id}
                    style={th.card}
                    className="hovercard"
                    onClick={() => { setActivePostId(p.id); setView("post"); }}
                  >
                    <div style={th.cardTopBar} />
                    <div style={{ padding: "24px 22px 18px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                        <div style={th.cardTags}>{p.tags.map((tg) => <span key={tg} style={th.tag}>{tg}</span>)}</div>
                        <button style={th.bookmarkBtn} onClick={(e) => { e.stopPropagation(); if (currentUser) toggleBookmark(p.id); else { setAuthMode("login"); setView("auth"); } }}>
                          {isBookmarked ? "🔖" : "🏷️"}
                        </button>
                      </div>
                      <h2 style={th.cardTitle}>{p.title}</h2>
                      <p style={th.cardExcerpt}>{p.body.slice(0, 110)}…</p>
                      <div style={th.cardMeta}>
                        <div style={th.avatarSmall}>{author.avatar}</div>
                        <span style={th.metaText}>{author.username} · {readTime(p.body)}</span>
                        <span style={th.metaRight}>♥ {p.likes} · 💬 {cCount}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── SINGLE POST ── */}
        {view === "post" && activePost && (() => {
          const post = activePost;
          const author = getUser(post.authorId);
          const postCmts = getPostComments(post.id);
          const isOwner = currentUser?.id === post.authorId;
          const isBookmarked = bookmarks.includes(post.id);
          return (
            <div ref={articleRef} style={{ maxWidth: 700, margin: "0 auto" }}>
              <button style={th.backBtn} onClick={() => setView("feed")}>← Back to feed</button>
              <div style={th.cardTags}>{post.tags.map((tg) => <span key={tg} style={th.tag}>{tg}</span>)}</div>
              <h1 style={th.articleTitle}>{post.title}</h1>
              <div style={th.articleMeta}>
                <div style={th.avatarMed}>{author.avatar}</div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 15, fontFamily: "sans-serif", color: d ? "#ffd6e7" : "#1a0d14" }}>{author.username}</div>
                  <div style={{ fontSize: 12, color: d ? "#d4a0b8" : "#b07888", fontFamily: "sans-serif" }}>{fmt(post.createdAt)} · {readTime(post.body)}</div>
                </div>
                {isOwner && (
                  <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
                    <button style={th.editBtn} onClick={() => startEdit(post)}>Edit</button>
                    <button style={th.deleteBtn} onClick={() => deletePost(post.id)}>Delete</button>
                  </div>
                )}
              </div>
              <div style={{ height: 2, background: `linear-gradient(90deg,#ff6bac,transparent)`, margin: "20px 0 28px" }} />
              <p style={th.articleBody}>{post.body}</p>

              {/* Like + Bookmark actions */}
              <div style={{ display: "flex", gap: 12, marginTop: 32 }}>
                <button style={th.likeBtn} onClick={() => likePost(post.id)}>♥ {post.likes} Likes</button>
                <button style={{ ...th.likeBtn, background: isBookmarked ? (d ? "#3d1a2e" : "#ffe0ec") : "transparent" }}
                  onClick={() => { if (currentUser) toggleBookmark(post.id); else { setAuthMode("login"); setView("auth"); } }}>
                  {isBookmarked ? "🔖 Saved" : "🏷️ Save"}
                </button>
              </div>

              {/* Comments */}
              <div style={{ marginTop: 52 }}>
                <h3 style={{ fontSize: 20, fontWeight: 700, marginBottom: 24, color: d ? "#ffd6e7" : "#1a0d14" }}>Conversation ({postCmts.length})</h3>
                {postCmts.map((c) => {
                  const cu = getUser(c.authorId);
                  return (
                    <div key={c.id} style={th.comment}>
                      <div style={th.avatarSmall}>{cu.avatar}</div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 12, color: d ? "#d4a0b8" : "#b07888", fontFamily: "sans-serif", marginBottom: 4 }}>{cu.username} · {fmt(c.createdAt)}</div>
                        <p style={{ fontSize: 15, lineHeight: 1.65, color: d ? "#f5d0e0" : "#2d1a24", fontFamily: "sans-serif", margin: 0 }}>{c.body}</p>
                      </div>
                      {currentUser?.id === c.authorId && <button style={{ background: "none", border: "none", cursor: "pointer", color: "#d0a0b0", fontSize: 13 }} onClick={() => deleteComment(c.id)}>✕</button>}
                    </div>
                  );
                })}
                {currentUser ? (
                  <div style={th.commentForm}>
                    <textarea style={th.commentInput} placeholder="Share your thoughts… 🌸" value={commentText} onChange={(e) => setCommentText(e.target.value)} rows={3} />
                    <button style={th.commentSubmit} onClick={() => addComment(post.id)}>Post Comment</button>
                  </div>
                ) : (
                  <p style={{ fontFamily: "sans-serif", fontSize: 14, color: d ? "#c090a8" : "#a07080", fontStyle: "italic", marginTop: 24 }}>
                    <button style={{ background: "none", border: "none", cursor: "pointer", color: "#ff6bac", fontWeight: 700, textDecoration: "underline", fontFamily: "sans-serif", fontSize: 14 }} onClick={() => { setAuthMode("login"); setView("auth"); }}>Log in</button> to join the conversation 💕
                  </p>
                )}
              </div>
            </div>
          );
        })()}

        {/* ── WRITE ── */}
        {view === "write" && currentUser && (
          <div style={{ maxWidth: 680, margin: "0 auto" }}>
            <h2 style={{ fontSize: 28, fontWeight: 700, marginBottom: 28, color: d ? "#ffd6e7" : "#1a0d14" }}>{editingPost ? "Edit Post ✏️" : "New Story ✿"}</h2>
            <div style={{ marginBottom: 20, display: "flex", flexDirection: "column" }}>
              <label style={th.label}>Title</label>
              <div style={{ display: "flex", gap: 8 }}>
                <input 
                  ref={titleInputRef}
                  style={th.input} 
                  placeholder="Give it a great title…" 
                  value={postTitle} 
                  onChange={(e) => setPostTitle(e.target.value)} 
                />
                <button style={th.aiBtn} onClick={aiSuggestTitle} disabled={aiLoading}>{aiLoading ? "…" : "✨ AI"}</button>
              </div>
            </div>
            <div style={{ marginBottom: 20, display: "flex", flexDirection: "column" }}>
              <label style={th.label}>Body</label>
              <textarea style={{ ...th.input, minHeight: 260, resize: "vertical", lineHeight: 1.7 }} placeholder="Pour your thoughts here…" value={postBody} onChange={(e) => setPostBody(e.target.value)} rows={12} />
              <button style={{ ...th.aiBtn, marginTop: 8, alignSelf: "flex-end" }} onClick={aiImprove} disabled={aiLoading}>{aiLoading ? "Improving…" : "✨ AI Improve"}</button>
            </div>
            <div style={{ marginBottom: 20, display: "flex", flexDirection: "column" }}>
              <label style={th.label}>Tags (comma separated)</label>
              <input style={th.input} placeholder="e.g. lifestyle, design" value={postTags} onChange={(e) => setPostTags(e.target.value)} />
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 12, marginTop: 8 }}>
              <button style={th.cancelBtn} onClick={() => { setView("feed"); setEditingPost(null); }}>Cancel</button>
              <button style={th.publishBtn} onClick={savePost}>{editingPost ? "Save Changes" : "Publish"}</button>
            </div>
          </div>
        )}

        {/* ── AUTH ── */}
        {view === "auth" && (
          <div style={{ display: "flex", justifyContent: "center", paddingTop: 40 }}>
            <div style={th.authCard}>
              <div style={{ textAlign: "center", fontSize: 40, marginBottom: 8 }}>✿</div>
              <h2 style={{ textAlign: "center", fontSize: 22, fontWeight: 700, margin: "0 0 24px", color: d ? "#ffd6e7" : "#1a0d14" }}>{authMode === "login" ? "Welcome back" : "Join Petal"}</h2>
              {authError && <p style={{ color: "#ff4d8d", fontFamily: "sans-serif", fontSize: 13, marginBottom: 12, textAlign: "center" }}>{authError}</p>}
              <input style={th.input} placeholder="Username" value={authUsername} onChange={(e) => setAuthUsername(e.target.value)} />
              <input style={{ ...th.input, marginTop: 12 }} type="password" placeholder="Password" value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} />
              {authMode === "register" && <input style={{ ...th.input, marginTop: 12 }} placeholder="Short bio (optional)" value={authBio} onChange={(e) => setAuthBio(e.target.value)} />}
              <button style={{ ...th.publishBtn, width: "100%", marginTop: 20 }} onClick={handleAuth}>{authMode === "login" ? "Log in" : "Create account"}</button>
              <p style={{ textAlign: "center", fontFamily: "sans-serif", fontSize: 14, color: d ? "#c090a8" : "#a07080", marginTop: 16 }}>
                {authMode === "login" ? "No account? " : "Already have one? "}
                <button style={{ background: "none", border: "none", cursor: "pointer", color: "#ff6bac", fontWeight: 700, textDecoration: "underline", fontFamily: "sans-serif", fontSize: 14 }} onClick={() => { setAuthMode(authMode === "login" ? "register" : "login"); setAuthError(""); }}>
                  {authMode === "login" ? "Join now" : "Log in"}
                </button>
              </p>
              <p style={{ textAlign: "center", fontFamily: "sans-serif", fontSize: 12, color: d ? "#a07090" : "#c0a0b0", marginTop: 10 }}>Demo: <b>rosie</b> / <b>rose123</b></p>
            </div>
          </div>
        )}

        {/* ── PROFILE ── */}
        {view === "profile" && currentUser && (
          <div>
            <div style={th.profileCard}>
              <div style={{ width: 80, height: 80, borderRadius: "50%", background: "linear-gradient(135deg,#ffb3d1,#ff2d78)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 32, fontWeight: 700, margin: "0 auto 16px" }}>{currentUser.avatar}</div>
              <h2 style={{ fontSize: 26, fontWeight: 700, margin: "0 0 8px", textAlign: "center", color: d ? "#ffd6e7" : "#1a0d14" }}>{currentUser.username}</h2>
              <p style={{ color: d ? "#d4a0b8" : "#a07080", fontStyle: "italic", fontFamily: "sans-serif", textAlign: "center", margin: "0 0 24px" }}>{currentUser.bio}</p>
              <div style={{ display: "flex", justifyContent: "center", gap: 40 }}>
                {[["Posts", posts.filter((p) => p.authorId === currentUser.id).length], ["Comments", comments.filter((c) => c.authorId === currentUser.id).length], ["Likes", posts.filter((p) => p.authorId === currentUser.id).reduce((a, p) => a + p.likes, 0)], ["Saved", bookmarks.length]].map(([label, num]) => (
                  <div key={label} style={{ textAlign: "center" }}>
                    <div style={{ fontSize: 26, fontWeight: 700, color: "#ff6bac" }}>{num}</div>
                    <div style={{ fontSize: 12, color: d ? "#c090a8" : "#a07080", fontFamily: "sans-serif", textTransform: "uppercase", letterSpacing: "0.05em" }}>{label}</div>
                  </div>
                ))}
              </div>
            </div>
            <h3 style={{ fontSize: 20, fontWeight: 700, margin: "32px 0 20px", color: d ? "#ffd6e7" : "#1a0d14" }}>Your Posts</h3>
            <div style={th.grid}>
              {posts.filter((p) => p.authorId === currentUser.id).map((p) => (
                <div key={p.id} style={th.card} className="hovercard" onClick={() => { setActivePostId(p.id); setView("post"); }}>
                  <div style={th.cardTopBar} />
                  <div style={{ padding: "24px 22px 18px" }}>
                    <div style={th.cardTags}>{p.tags.map((tg) => <span key={tg} style={th.tag}>{tg}</span>)}</div>
                    <h2 style={th.cardTitle}>{p.title}</h2>
                    <p style={th.cardExcerpt}>{p.body.slice(0, 100)}…</p>
                    <div style={th.cardMeta}><span style={th.metaText}>{fmt(p.createdAt)}</span><span style={th.metaRight}>♥ {p.likes}</span></div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* ── FLOATING WRITE BUTTON ── */}
      {currentUser && view !== "write" && (
        <button
          style={th.fab}
          onClick={() => { setEditingPost(null); setPostTitle(""); setPostBody(""); setPostTags(""); setView("write"); }}
          title="Write a new post"
        >
          <span style={{ fontSize: 24, lineHeight: 1 }}>✍️</span>
        </button>
      )}

      {/* ── FOOTER ── */}
      <footer style={th.footer}>
        <span style={{ fontWeight: 700, color: "#ff6bac", fontSize: 18 }}>✿ Petal</span>
        <span style={{ fontFamily: "sans-serif", color: d ? "#a07090" : "#c0a0b0", fontSize: 13, fontStyle: "italic" }}>A blogging platform with heart</span>
      </footer>

      <style>{`
        .hovercard { transition: transform 0.22s cubic-bezier(.34,1.56,.64,1), box-shadow 0.22s ease !important; }
        .hovercard:hover { transform: translateY(-6px) scale(1.012) !important; box-shadow: 0 16px 48px rgba(255,45,120,0.18) !important; }
        * { box-sizing: border-box; }
      `}</style>
    </div>
  );
}

function themes(d) {
  const pink = { main: "#ff4d8d", dark: "#d63870", light: "#ffb3d1", 50: "#fff0f5", 100: "#ffe0ec", 200: "#ffc0d9", 300: "#ff94bc" };
  const surface = d ? "#1e0e18" : "#ffffff";
  const surfaceAlt = d ? "#2a1520" : "#fff5f8";
  const border = d ? "#3d1f30" : "#ffd6e7";
  const text = d ? "#ffd6e7" : "#1a0d14";
  const textMuted = d ? "#c090a8" : "#b07888";

  return {
    root: { background: d ? "#130810" : "linear-gradient(135deg,#fff0f5 0%,#fff5f8 50%,#fce4ec 100%)", color: text },
    nav: {
      position: "fixed", top: 0, left: 0, right: 0, display: "flex", alignItems: "center", gap: 16,
      padding: "12px 28px", zIndex: 500,
      background: d ? "rgba(19,8,16,0.72)" : "rgba(255,248,251,0.72)",
      backdropFilter: "blur(20px) saturate(180%)",
      WebkitBackdropFilter: "blur(20px) saturate(180%)",
      borderBottom: `1px solid ${d ? "rgba(255,100,160,0.15)" : "rgba(255,180,210,0.5)"}`,
      boxShadow: d ? "0 2px 32px rgba(0,0,0,0.5)" : "0 2px 32px rgba(255,100,160,0.1)",
    },
    logo: { background: "none", border: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: 8, fontSize: 20, fontWeight: 700, color: "#ff4d8d", letterSpacing: "-0.5px", flexShrink: 0 },
    ticker: { flex: 1, display: "flex", alignItems: "center", gap: 8, overflow: "hidden", background: d ? "rgba(255,100,160,0.08)" : "rgba(255,200,220,0.3)", borderRadius: 20, padding: "6px 14px", maxWidth: 340 },
    tickerLabel: { fontSize: 11, fontWeight: 700, color: "#ff6bac", fontFamily: "sans-serif", whiteSpace: "nowrap" },
    tickerItem: { background: "none", border: "none", cursor: "pointer", fontSize: 12, fontFamily: "sans-serif", color: d ? "#f5d0e0" : "#7a3050", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 220, textAlign: "left" },
    toggleBtn: { background: d ? "rgba(255,100,160,0.12)" : "rgba(255,200,220,0.4)", border: `1px solid ${border}`, borderRadius: 20, padding: "7px 12px", cursor: "pointer", fontSize: 16 },
    navBtn: { background: "none", border: `1.5px solid ${d ? "#4a2035" : pink[300]}`, borderRadius: 20, padding: "7px 16px", cursor: "pointer", fontSize: 13, color: d ? "#f5d0e0" : "#d63870", fontFamily: "sans-serif" },
    navBtnFill: { background: "#ff4d8d", border: "none", borderRadius: 20, padding: "7px 16px", cursor: "pointer", fontSize: 13, color: "#fff", fontWeight: 700, fontFamily: "sans-serif" },
    navAvatar: { width: 34, height: 34, borderRadius: "50%", background: "linear-gradient(135deg,#ff94bc,#ff2d78)", border: "none", cursor: "pointer", fontSize: 14, fontWeight: 700, color: "#fff" },
    hero: { textAlign: "center", padding: "32px 0 40px" },
    heroTag: { display: "inline-block", background: d ? "rgba(255,100,160,0.15)" : pink[100], color: "#ff6bac", borderRadius: 20, padding: "4px 16px", fontSize: 12, fontFamily: "sans-serif", fontWeight: 600, marginBottom: 16, letterSpacing: "0.06em" },
    heroTitle: { fontSize: "clamp(2.2rem,6vw,3.8rem)", fontWeight: 800, color: d ? "#ffd6e7" : "#1a0d14", margin: "0 0 14px", letterSpacing: "-1.5px", lineHeight: 1.1 },
    heroSub: { fontSize: 17, color: d ? "#d4a0b8" : "#c0607a", fontStyle: "italic", margin: 0 },
    sectionHeader: { display: "flex", alignItems: "center", gap: 14, marginBottom: 22 },
    sectionBadge: { fontSize: 13, fontWeight: 700, color: "#ff6bac", fontFamily: "sans-serif", whiteSpace: "nowrap" },
    sectionLine: { flex: 1, height: 1, background: d ? "rgba(255,100,160,0.2)" : "rgba(255,150,190,0.4)" },
    featuredGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))", gap: 20 },
    featuredCard: { background: surface, borderRadius: 20, border: `1px solid ${border}`, cursor: "pointer", position: "relative", overflow: "hidden" },
    featuredCardLarge: { gridColumn: "span 2" },
    featuredAccent: { height: 4, background: "linear-gradient(90deg,#ff94bc,#ff2d78,#ff85a1)" },
    featuredBadge: { display: "inline-block", background: d ? "rgba(255,100,160,0.18)" : "#ffe0ec", color: "#ff6bac", borderRadius: 20, padding: "3px 12px", fontSize: 11, fontFamily: "sans-serif", fontWeight: 600, marginBottom: 10 },
    featuredTitle: { fontSize: 18, fontWeight: 700, margin: "8px 0 10px", lineHeight: 1.3, color: d ? "#ffd6e7" : "#1a0d14" },
    featuredTitleLarge: { fontSize: 24, fontWeight: 700, margin: "8px 0 12px", lineHeight: 1.25, color: d ? "#ffd6e7" : "#1a0d14" },
    trendingRow: { display: "flex", gap: 14, overflowX: "auto", paddingBottom: 8, scrollbarWidth: "none" },
    trendingCard: { flexShrink: 0, width: 220, background: surface, borderRadius: 16, border: `1px solid ${border}`, padding: "16px 18px", cursor: "pointer", transition: "all 0.3s ease" },
    trendingCardActive: { border: `1.5px solid #ff6bac`, background: d ? "#2a1020" : "#fff0f5", transform: "translateY(-3px)", boxShadow: "0 8px 24px rgba(255,45,120,0.2)" },
    trendingRank: { fontSize: 22, fontWeight: 800, color: d ? "rgba(255,107,172,0.5)" : "rgba(255,107,172,0.35)", marginBottom: 6, fontFamily: "sans-serif" },
    trendingTitle: { fontSize: 13, fontWeight: 600, lineHeight: 1.45, color: d ? "#ffd6e7" : "#1a0d14", margin: "0 0 10px", fontFamily: "sans-serif" },
    trendingMeta: { display: "flex", justifyContent: "space-between" },
    trendingLike: { fontSize: 12, color: "#ff6bac", fontFamily: "sans-serif" },
    grid: { display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(280px,1fr))", gap: 22 },
    card: { background: surface, borderRadius: 20, border: `1px solid ${border}`, cursor: "pointer", position: "relative", overflow: "hidden" },
    cardTopBar: { height: 4, background: "linear-gradient(90deg,#ffb3d1,#ff4d8d,#ff85a1)" },
    cardTags: { display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 },
    tag: { background: d ? "rgba(255,100,160,0.15)" : pink[100], color: d ? "#ff94bc" : "#d63870", borderRadius: 20, padding: "2px 10px", fontSize: 11, fontFamily: "sans-serif", fontWeight: 600 },
    cardTitle: { fontSize: 17, fontWeight: 700, margin: "0 0 9px", lineHeight: 1.3, color: d ? "#ffd6e7" : "#1a0d14" },
    cardExcerpt: { fontSize: 13, color: d ? "#c090a8" : "#7a4a5a", lineHeight: 1.6, margin: "0 0 14px", fontFamily: "sans-serif" },
    cardMeta: { display: "flex", alignItems: "center", gap: 8 },
    metaText: { fontSize: 12, color: textMuted, fontFamily: "sans-serif", flex: 1 },
    metaRight: { fontSize: 12, color: textMuted, fontFamily: "sans-serif" },
    bookmarkBtn: { background: "none", border: "none", cursor: "pointer", fontSize: 16, padding: 0 },
    avatarSmall: { width: 28, height: 28, borderRadius: "50%", background: "linear-gradient(135deg,#ffb3d1,#ff2d78)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, flexShrink: 0 },
    avatarMed: { width: 44, height: 44, borderRadius: "50%", background: "linear-gradient(135deg,#ffb3d1,#ff2d78)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, fontWeight: 700, flexShrink: 0 },
    backBtn: { background: "none", border: "none", color: "#ff6bac", cursor: "pointer", fontSize: 14, fontFamily: "sans-serif", padding: "0 0 20px", marginBottom: 8 },
    articleTitle: { fontSize: "clamp(1.8rem,4vw,2.8rem)", fontWeight: 800, margin: "10px 0 20px", lineHeight: 1.15, color: d ? "#ffd6e7" : "#1a0d14", letterSpacing: "-1px" },
    articleMeta: { display: "flex", alignItems: "center", gap: 14, marginBottom: 20, flexWrap: "wrap" },
    articleBody: { fontSize: 17, lineHeight: 1.9, color: d ? "#f0c8dc" : "#2d1a24", fontFamily: "sans-serif", marginBottom: 28 },
    editBtn: { background: d ? "rgba(255,100,160,0.15)" : pink[100], border: "none", borderRadius: 16, padding: "6px 14px", cursor: "pointer", fontSize: 13, color: d ? "#ff94bc" : "#d63870", fontFamily: "sans-serif" },
    deleteBtn: { background: d ? "rgba(255,0,60,0.12)" : "#ffe0e8", border: "none", borderRadius: 16, padding: "6px 14px", cursor: "pointer", fontSize: 13, color: "#e00050", fontFamily: "sans-serif" },
    likeBtn: { background: d ? "rgba(255,100,160,0.1)" : pink[100], border: `1.5px solid ${d ? "#4a2035" : pink[300]}`, borderRadius: 30, padding: "10px 24px", cursor: "pointer", fontSize: 15, color: d ? "#ff94bc" : "#d63870", fontWeight: 600, fontFamily: "sans-serif" },
    comment: { display: "flex", gap: 12, marginBottom: 20, alignItems: "flex-start" },
    commentForm: { display: "flex", flexDirection: "column", gap: 10, marginTop: 24, background: surfaceAlt, borderRadius: 16, padding: 20, border: `1px solid ${border}` },
    commentInput: { border: `1.5px solid ${border}`, borderRadius: 10, padding: 12, fontFamily: "sans-serif", fontSize: 14, color: text, background: surface, resize: "vertical", outline: "none" },
    commentSubmit: { alignSelf: "flex-end", background: "#ff4d8d", border: "none", borderRadius: 20, padding: "9px 22px", cursor: "pointer", fontSize: 14, color: "#fff", fontWeight: 700, fontFamily: "sans-serif" },
    label: { fontSize: 11, fontWeight: 700, color: textMuted, fontFamily: "sans-serif", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.07em" },
    input: { border: `1.5px solid ${border}`, borderRadius: 12, padding: "12px 16px", fontFamily: "sans-serif", fontSize: 15, color: text, background: surface, outline: "none" },
    aiBtn: { background: d ? "rgba(255,100,160,0.15)" : "linear-gradient(135deg,#ffc0d9,#ff94bc)", border: "none", borderRadius: 12, padding: "10px 16px", cursor: "pointer", fontSize: 13, color: d ? "#ff94bc" : "#a0004a", fontWeight: 700, fontFamily: "sans-serif", whiteSpace: "nowrap" },
    cancelBtn: { background: "none", border: `1.5px solid ${border}`, borderRadius: 20, padding: "10px 22px", cursor: "pointer", fontSize: 15, color: textMuted, fontFamily: "sans-serif" },
    publishBtn: { background: "linear-gradient(135deg,#ff4d8d,#d63870)", border: "none", borderRadius: 20, padding: "10px 28px", cursor: "pointer", fontSize: 15, color: "#fff", fontWeight: 700, fontFamily: "sans-serif", boxShadow: "0 4px 20px rgba(255,45,120,0.4)" },
    authCard: { background: surface, borderRadius: 24, padding: "40px 36px", boxShadow: d ? "0 8px 60px rgba(0,0,0,0.6)" : "0 8px 40px rgba(255,100,160,0.2)", border: `1px solid ${border}`, width: "100%", maxWidth: 400, display: "flex", flexDirection: "column" },
    profileCard: { background: surface, borderRadius: 24, padding: "36px", boxShadow: d ? "0 4px 32px rgba(0,0,0,0.5)" : `0 4px 24px rgba(255,100,160,0.1)`, border: `1px solid ${border}`, marginBottom: 36 },
    fab: { position: "fixed", bottom: 36, right: 36, width: 60, height: 60, borderRadius: "50%", background: "linear-gradient(135deg,#ff6bac,#ff2d78)", border: "none", cursor: "pointer", boxShadow: "0 8px 32px rgba(255,45,120,0.5)", fontSize: 24, display: "flex", alignItems: "center", justifyContent: "center", zIndex: 400, transition: "transform 0.2s, box-shadow 0.2s" },
    footer: { borderTop: `1px solid ${border}`, padding: "22px 32px", display: "flex", alignItems: "center", justifyContent: "space-between", background: d ? "rgba(19,8,16,0.8)" : "rgba(255,248,251,0.8)", backdropFilter: "blur(8px)", position: "relative", zIndex: 1 },
  };
}