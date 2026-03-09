import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("markmate.db");

// Initialize Database Tables
db.exec(`
  CREATE TABLE IF NOT EXISTS rubrics (
    id TEXT PRIMARY KEY,
    name TEXT,
    subject TEXT,
    classLevel TEXT,
    examType TEXT,
    totalMarks INTEGER,
    criteria TEXT, -- JSON string
    createdAt TEXT
  );

  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    question TEXT,
    rubricId TEXT,
    className TEXT,
    subject TEXT,
    term TEXT,
    year TEXT,
    markingMode TEXT,
    createdAt TEXT
  );

  CREATE TABLE IF NOT EXISTS student_entries (
    id TEXT PRIMARY KEY,
    sessionId TEXT,
    studentNumber INTEGER,
    answer TEXT,
    status TEXT,
    result TEXT, -- JSON string
    photoUrl TEXT,
    FOREIGN KEY(sessionId) REFERENCES sessions(id)
  );

  CREATE TABLE IF NOT EXISTS model_answers (
    id TEXT PRIMARY KEY,
    subject TEXT,
    classLevel TEXT,
    examType TEXT,
    question TEXT,
    marks INTEGER,
    modelAnswer TEXT,
    markingPoints TEXT, -- JSON string array
    commonMistakes TEXT, -- JSON string array
    simplifiedVersion TEXT,
    createdAt TEXT
  );

  CREATE TABLE IF NOT EXISTS teacher_profile (
    id TEXT PRIMARY KEY,
    fullName TEXT,
    schoolName TEXT,
    state TEXT,
    email TEXT,
    photoUrl TEXT,
    subjects TEXT, -- JSON string array
    classLevels TEXT, -- JSON string array
    examTypePreference TEXT,
    aiLanguage TEXT,
    markingStrictness TEXT,
    showModelAnswerByDefault INTEGER
  );
`);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  
  // Rubrics
  app.get("/api/rubrics", (req, res) => {
    const rubrics = db.prepare("SELECT * FROM rubrics ORDER BY createdAt DESC").all();
    res.json(rubrics.map((r: any) => ({ ...r, criteria: JSON.parse(r.criteria) })));
  });

  app.post("/api/rubrics", (req, res) => {
    const rubric = req.body;
    const stmt = db.prepare(`
      INSERT INTO rubrics (id, name, subject, classLevel, examType, totalMarks, criteria, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      rubric.id,
      rubric.name,
      rubric.subject,
      rubric.classLevel,
      rubric.examType,
      rubric.totalMarks,
      JSON.stringify(rubric.criteria),
      rubric.createdAt
    );
    res.json({ success: true });
  });

  app.put("/api/rubrics", (req, res) => {
    const rubric = req.body;
    const stmt = db.prepare(`
      UPDATE rubrics 
      SET name = ?, subject = ?, classLevel = ?, examType = ?, totalMarks = ?, criteria = ?
      WHERE id = ?
    `);
    stmt.run(
      rubric.name,
      rubric.subject,
      rubric.classLevel,
      rubric.examType,
      rubric.totalMarks,
      JSON.stringify(rubric.criteria),
      rubric.id
    );
    res.json({ success: true });
  });

  // Sessions
  app.post("/api/sessions", (req, res) => {
    const { session, students } = req.body;
    
    const sessionStmt = db.prepare(`
      INSERT INTO sessions (id, question, rubricId, className, subject, term, year, markingMode, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    sessionStmt.run(
      session.id,
      session.question,
      session.rubricId,
      session.className,
      session.subject,
      session.term,
      session.year,
      session.markingMode,
      session.createdAt
    );

    const studentStmt = db.prepare(`
      INSERT INTO student_entries (id, sessionId, studentNumber, answer, status, result, photoUrl)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    for (const student of students) {
      studentStmt.run(
        student.id,
        session.id,
        student.studentNumber,
        student.answer,
        student.status,
        JSON.stringify(student.result || null),
        student.photoUrl || null
      );
    }

    res.json({ success: true });
  });

  app.get("/api/sessions", (req, res) => {
    const sessions = db.prepare("SELECT * FROM sessions ORDER BY createdAt DESC").all();
    const sessionsWithEntries = sessions.map((session: any) => {
      const entries = db.prepare("SELECT * FROM student_entries WHERE sessionId = ?").all(session.id);
      return {
        ...session,
        entries: entries.map((e: any) => ({ ...e, result: JSON.parse(e.result) }))
      };
    });
    res.json(sessionsWithEntries);
  });

  // Stats
  app.get("/api/stats", (req, res) => {
    const rubricsCount = db.prepare("SELECT COUNT(*) as count FROM rubrics").get() as any;
    const sessionsCount = db.prepare("SELECT COUNT(*) as count FROM sessions").get() as any;
    const markedToday = db.prepare("SELECT COUNT(*) as count FROM student_entries WHERE status = 'marked'").get() as any;
    
    res.json({
      rubricsCount: rubricsCount.count,
      sessionsCount: sessionsCount.count,
      markedToday: markedToday.count,
      avgScore: "68%", // Placeholder for now
      timeSaved: "4.5 hrs" // Placeholder for now
    });
  });

  app.get("/api/recent-sessions", (req, res) => {
    const sessions = db.prepare(`
      SELECT s.*, (SELECT COUNT(*) FROM student_entries WHERE sessionId = s.id) as scriptCount
      FROM sessions s
      ORDER BY createdAt DESC
      LIMIT 5
    `).all();
    res.json(sessions);
  });

  // Model Answers
  app.get("/api/model-answers", (req, res) => {
    const answers = db.prepare("SELECT * FROM model_answers ORDER BY createdAt DESC").all();
    res.json(answers.map((a: any) => ({
      ...a,
      markingPoints: JSON.parse(a.markingPoints),
      commonMistakes: JSON.parse(a.commonMistakes)
    })));
  });

  // Teacher Profile
  app.get("/api/profile", (req, res) => {
    const profile = db.prepare("SELECT * FROM teacher_profile LIMIT 1").get() as any;
    if (profile) {
      res.json({
        ...profile,
        subjects: JSON.parse(profile.subjects),
        classLevels: JSON.parse(profile.classLevels),
        showModelAnswerByDefault: !!profile.showModelAnswerByDefault
      });
    } else {
      res.json(null);
    }
  });

  app.post("/api/profile", (req, res) => {
    const profile = req.body;
    const existing = db.prepare("SELECT id FROM teacher_profile LIMIT 1").get() as any;
    
    if (existing) {
      const stmt = db.prepare(`
        UPDATE teacher_profile 
        SET fullName = ?, schoolName = ?, state = ?, email = ?, photoUrl = ?, 
            subjects = ?, classLevels = ?, examTypePreference = ?, 
            aiLanguage = ?, markingStrictness = ?, showModelAnswerByDefault = ?
        WHERE id = ?
      `);
      stmt.run(
        profile.fullName,
        profile.schoolName,
        profile.state,
        profile.email,
        profile.photoUrl || null,
        JSON.stringify(profile.subjects),
        JSON.stringify(profile.classLevels),
        profile.examTypePreference,
        profile.aiLanguage,
        profile.markingStrictness,
        profile.showModelAnswerByDefault ? 1 : 0,
        existing.id
      );
    } else {
      const stmt = db.prepare(`
        INSERT INTO teacher_profile (id, fullName, schoolName, state, email, photoUrl, subjects, classLevels, examTypePreference, aiLanguage, markingStrictness, showModelAnswerByDefault)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      stmt.run(
        profile.id || 'default',
        profile.fullName,
        profile.schoolName,
        profile.state,
        profile.email,
        profile.photoUrl || null,
        JSON.stringify(profile.subjects),
        JSON.stringify(profile.classLevels),
        profile.examTypePreference,
        profile.aiLanguage,
        profile.markingStrictness,
        profile.showModelAnswerByDefault ? 1 : 0
      );
    }
    res.json({ success: true });
  });

  app.post("/api/clear-data", (req, res) => {
    db.prepare("DELETE FROM student_entries").run();
    db.prepare("DELETE FROM sessions").run();
    db.prepare("DELETE FROM rubrics").run();
    db.prepare("DELETE FROM model_answers").run();
    res.json({ success: true });
  });

  app.post("/api/model-answers", (req, res) => {
    const answer = req.body;
    const stmt = db.prepare(`
      INSERT INTO model_answers (id, subject, classLevel, examType, question, marks, modelAnswer, markingPoints, commonMistakes, simplifiedVersion, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      answer.id,
      answer.subject,
      answer.classLevel,
      answer.examType,
      answer.question,
      answer.marks,
      answer.modelAnswer,
      JSON.stringify(answer.markingPoints),
      JSON.stringify(answer.commonMistakes),
      answer.simplifiedVersion,
      answer.createdAt
    );
    res.json({ success: true });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
