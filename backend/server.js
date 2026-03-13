const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const sqlite3 = require("sqlite3").verbose();
const multer = require("multer");

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "../frontend")));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

if (!fs.existsSync(path.join(__dirname, "uploads"))) {
  fs.mkdirSync(path.join(__dirname, "uploads"), { recursive: true });
}

if (!fs.existsSync(path.join(__dirname, "../database"))) {
  fs.mkdirSync(path.join(__dirname, "../database"), { recursive: true });
}

const db = new sqlite3.Database(path.join(__dirname, "../database/university_professional.db"));

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT,
    password TEXT,
    role TEXT,
    name TEXT,
    regno TEXT,
    department TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS issues (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    regno TEXT,
    name TEXT,
    department TEXT,
    title TEXT,
    place_name TEXT,
    category TEXT,
    priority TEXT,
    description TEXT,
    image TEXT,
    status TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`);

  db.get("SELECT COUNT(*) AS count FROM users", (err, row) => {
    if (!row || row.count === 0) {
      db.run("INSERT INTO users(username,password,role,name,regno,department) VALUES('student1','1234','student','Student User','22CS001','Computer Science')");
      db.run("INSERT INTO users(username,password,role,name,regno,department) VALUES('admin1','admin123','admin','Admin User','ADMIN001','Administration')");
    }
  });
});

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, "uploads")),
  filename: (req, file, cb) => cb(null, Date.now() + "_" + file.originalname.replace(/\s+/g, "_"))
});
const upload = multer({ storage });

app.post("/api/login", (req, res) => {
  const { username, password, role } = req.body;

  db.get(
    "SELECT * FROM users WHERE username=? AND password=? AND role=?",
    [username, password, role],
    (err, row) => {
      if (err) return res.status(500).json({ success: false, message: "Database error" });
      if (row) return res.json({ success: true, user: row });
      return res.json({ success: false, message: "Invalid login" });
    }
  );
});

app.post("/api/report", upload.single("image"), (req, res) => {
  const { regno, name, department, title, place, category, priority, description } = req.body;
  const image = req.file ? req.file.filename : "";

  db.run(
    "INSERT INTO issues(regno,name,department,title,place_name,category,priority,description,image,status) VALUES(?,?,?,?,?,?,?,?,?,?)",
    [regno, name, department, title, place, category, priority, description, image, "Open"],
    (err) => {
      if (err) return res.status(500).json({ success: false, message: "Issue submit failed" });
      return res.json({ success: true, message: "Issue submitted successfully" });
    }
  );
});

app.get("/api/issues", (req, res) => {
  db.all("SELECT * FROM issues ORDER BY id DESC", (err, rows) => {
    if (err) return res.status(500).json([]);
    res.json(rows);
  });
});

app.get("/api/issues/student/:regno", (req, res) => {
  db.all("SELECT * FROM issues WHERE regno=? ORDER BY id DESC", [req.params.regno], (err, rows) => {
    if (err) return res.status(500).json([]);
    res.json(rows);
  });
});

app.post("/api/status", (req, res) => {
  const { id, status } = req.body;
  db.run("UPDATE issues SET status=? WHERE id=?", [status, id], (err) => {
    if (err) return res.status(500).json({ success: false });
    res.json({ success: true });
  });
});

app.get("/api/analytics", (req, res) => {
  const result = {};
  db.get("SELECT COUNT(*) AS total FROM issues", (e1, total) => {
    result.total = total ? total.total : 0;
    db.get("SELECT COUNT(*) AS open FROM issues WHERE status='Open'", (e2, open) => {
      result.open = open ? open.open : 0;
      db.get("SELECT COUNT(*) AS progress FROM issues WHERE status='In Progress'", (e3, prog) => {
        result.progress = prog ? prog.progress : 0;
        db.get("SELECT COUNT(*) AS resolved FROM issues WHERE status='Resolved'", (e4, resv) => {
          result.resolved = resv ? resv.resolved : 0;
          db.all("SELECT category, COUNT(*) AS total FROM issues GROUP BY category", (e5, cats) => {
            result.categories = cats || [];
            res.json(result);
          });
        });
      });
    });
  });
});

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "../frontend/index.html"));
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Professional University Issue Reporting running on port ${PORT}`);
});