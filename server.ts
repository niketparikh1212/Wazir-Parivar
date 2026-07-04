import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize Gemini
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// API routes
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

app.post("/api/gemini/suggest", async (req, res) => {
  try {
    const { existingTasks, category } = req.body;
    
    const prompt = `
      You are a helpful operational assistant for an organization called "Wazir".
      "Wazir" is a leading management advisory and consulting firm specializing in Retail, Consumer Goods, Textile & Apparel, Operations, Strategy, and Skill Development.
      
      We are generating operational/project tasks for the "${category || 'General'}" department of our team.
      Our current active tasks in this area are:
      ${existingTasks && existingTasks.length > 0 ? existingTasks.join(', ') : 'None'}

      Generate exactly 5 relevant, professional, high-impact operational or consulting tasks suited for this business division.
      For example:
      - If Category is "Strategy", tasks could be "Analyze market trends in textile sector" or "Formulate market entry plan for retail client".
      - If Category is "Operations", tasks could be "Conduct supply chain efficiency audit" or "Identify bottlenecks in apparel production line".
      - If Category is "Skill Development", tasks could be "Design operator training curriculum" or "Draft leadership workshop syllabus".
      - If Category is "Events", tasks could be "Draft agenda for Retail Leadership Roundtable" or "Coordinate logistics for virtual Webinar".
      - If Category is "General", tasks could be "Review weekly timesheets" or "Prepare monthly progress deck for stakeholders".
      
      Provide a JSON array where each element contains:
      1. title: A short, professional title.
      2. description: A descriptive explanation of what needs to be done.
      3. points: Suggested impact/performance points (10-100) representing complexity and importance.
      4. recurrence: "none", "daily", "weekly", or "monthly".
      5. recurrenceInterval: The interval for recurrence (e.g., 1).
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: {
              title: { type: "STRING" },
              description: { type: "STRING" },
              points: { type: "INTEGER" },
              recurrence: { type: "STRING" },
              recurrenceInterval: { type: "INTEGER" }
            },
            required: ["title", "description", "points", "recurrence", "recurrenceInterval"]
          }
        }
      }
    });

    const suggestions = JSON.parse(response.text.trim());
    res.json(suggestions);
  } catch (error) {
    console.error("Gemini API error in suggest endpoint:", error);
    res.status(500).json({ error: "Failed to generate AI recommendations" });
  }
});

app.post("/api/gemini/insights", async (req, res) => {
  try {
    const { chores, members } = req.body;
    
    const prompt = `
      Analyze the productivity and operations of our consulting firm "Wazir".
      Here are the current tasks (chores):
      ${JSON.stringify(chores)}
      
      Here are our team members:
      ${JSON.stringify(members)}
      
      Provide a brief, high-level, elegant, and professional analysis of our workspace workings.
      Use professional, motivating management consulting language.
      Suggest 2 operational optimization tips.
      Return the response in markdown format. Keep it concise (under 200 words).
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt,
    });

    res.json({ text: response.text });
  } catch (error) {
    console.error("Gemini API error in insights endpoint:", error);
    res.status(500).json({ error: "Failed to generate AI insights" });
  }
});

// Vite middleware setup
async function setupVite() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

setupVite();
