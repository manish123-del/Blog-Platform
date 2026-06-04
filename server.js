require("dotenv").config();
const express = require("express");
const cors = require("cors");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const db = require("./db");
const auth = require("./middleware/auth");

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static("public"));

const JWT_SECRET = process.env.JWT_SECRET || "secret";

// Register
app.post("/api/auth/register", async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password)
    return res.status(400).json({ error: "username and password required" });
  try {
    const existing = await db.get(`SELECT id FROM users WHERE username = ?`, [
      username,
    ]);
    if (existing)
      return res.status(400).json({ error: "username already taken" });
    const hash = await bcrypt.hash(password, 10);
    const result = await db.run(
      `INSERT INTO users (username, password_hash) VALUES (?, ?)`,
      [username, hash],
    );
    const userId = result.lastID;
    const token = jwt.sign({ id: userId, username }, JWT_SECRET);
    res.json({ token });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

// Login
app.post("/api/auth/login", async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password)
    return res.status(400).json({ error: "username and password required" });
  try {
    const user = await db.get(`SELECT * FROM users WHERE username = ?`, [
      username,
    ]);
    if (!user) return res.status(400).json({ error: "invalid credentials" });
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return res.status(400).json({ error: "invalid credentials" });
    const token = jwt.sign(
      { id: user.id, username: user.username },
      JWT_SECRET,
    );
    res.json({ token });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

// Get current user
app.get("/api/me", auth, async (req, res) => {
  res.json({ id: req.user.id, username: req.user.username });
});

// Create post
app.post("/api/posts", auth, async (req, res) => {
  const { title, content } = req.body;
  if (!title || !content)
    return res.status(400).json({ error: "title and content required" });
  try {
    const result = await db.run(
      `INSERT INTO posts (author_id, title, content, created_at) VALUES (?, ?, ?, datetime('now'))`,
      [req.user.id, title, content],
    );
    const post = await db.get(
      `SELECT p.*, u.username as author FROM posts p JOIN users u ON u.id = p.author_id WHERE p.id = ?`,
      [result.lastID],
    );
    res.json(post);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

// List posts
app.get("/api/posts", async (req, res) => {
  try {
    const posts =
      await db.all(`SELECT p.id, p.title, p.content, p.created_at, u.username as author,
      (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) as comments_count
      FROM posts p JOIN users u ON u.id = p.author_id ORDER BY p.created_at DESC`);
    res.json(posts);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

// Get single post with comments
app.get("/api/posts/:id", async (req, res) => {
  const id = req.params.id;
  try {
    const post = await db.get(
      `SELECT p.*, u.username as author FROM posts p JOIN users u ON u.id = p.author_id WHERE p.id = ?`,
      [id],
    );
    if (!post) return res.status(404).json({ error: "not found" });
    const comments = await db.all(
      `SELECT c.id, c.content, c.created_at, u.username as author FROM comments c JOIN users u ON u.id = c.author_id WHERE c.post_id = ? ORDER BY c.created_at ASC`,
      [id],
    );
    res.json({ post, comments });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

// Edit post
app.put("/api/posts/:id", auth, async (req, res) => {
  const id = req.params.id;
  const { title, content } = req.body;
  try {
    const post = await db.get(`SELECT * FROM posts WHERE id = ?`, [id]);
    if (!post) return res.status(404).json({ error: "not found" });
    if (post.author_id !== req.user.id)
      return res.status(403).json({ error: "not allowed" });
    await db.run(`UPDATE posts SET title = ?, content = ? WHERE id = ?`, [
      title || post.title,
      content || post.content,
      id,
    ]);
    const updated = await db.get(
      `SELECT p.*, u.username as author FROM posts p JOIN users u ON u.id = p.author_id WHERE p.id = ?`,
      [id],
    );
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

// Delete post
app.delete("/api/posts/:id", auth, async (req, res) => {
  const id = req.params.id;
  try {
    const post = await db.get(`SELECT * FROM posts WHERE id = ?`, [id]);
    if (!post) return res.status(404).json({ error: "not found" });
    if (post.author_id !== req.user.id)
      return res.status(403).json({ error: "not allowed" });
    await db.run(`DELETE FROM comments WHERE post_id = ?`, [id]);
    await db.run(`DELETE FROM posts WHERE id = ?`, [id]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

// Add comment
app.post("/api/posts/:id/comments", auth, async (req, res) => {
  const postId = req.params.id;
  const { content } = req.body;
  if (!content) return res.status(400).json({ error: "content required" });
  try {
    const post = await db.get(`SELECT id FROM posts WHERE id = ?`, [postId]);
    if (!post) return res.status(404).json({ error: "post not found" });
    const result = await db.run(
      `INSERT INTO comments (post_id, author_id, content, created_at) VALUES (?, ?, ?, datetime('now'))`,
      [postId, req.user.id, content],
    );
    const comment = await db.get(
      `SELECT c.id, c.content, c.created_at, u.username as author FROM comments c JOIN users u ON u.id = c.author_id WHERE c.id = ?`,
      [result.lastID],
    );
    res.json(comment);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

// List comments for post
app.get("/api/posts/:id/comments", async (req, res) => {
  const postId = req.params.id;
  try {
    const comments = await db.all(
      `SELECT c.id, c.content, c.created_at, u.username as author FROM comments c JOIN users u ON u.id = c.author_id WHERE c.post_id = ? ORDER BY c.created_at ASC`,
      [postId],
    );
    res.json(comments);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
