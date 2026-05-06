import "dotenv/config";
import { GoogleGenAI } from "@google/genai";
import { tool_map } from "./tools.js";
import * as readline from "readline";

// Initialize Gemini client using environment variables
const aiClient = new GoogleGenAI({ apiKey: process.env.API_KEY });
const DEFAULT_MODEL = process.env.MODEL || "gemini-2.5-pro";

// Configure readline for CLI interaction
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

const promptUser = (query) => {
  return new Promise((resolve) => rl.question(query, resolve));
};

const agentSystemPrompt = `You are a highly capable CLI-based AI developer agent, functioning similarly to Cursor or Windsurf.
You interact with the user conversationally and can execute commands, manage files, and browse directories to help the user build software.

IMPORTANT - SCALER ACADEMY CLONE:
If the user asks you to clone or build the "Scaler Academy" website, ensure you follow these strict design requirements:
- Use Scaler's exact color scheme: Primary Blue (e.g., #1E40AF or #0B60FF), Crisp White (#FFFFFF), and neat Light Gray backgrounds (#F3F4F6) for contrast.
- The layout MUST include:
  1. A Header with a logo placeholder and navigation links.
  2. A Hero Section featuring a prominent headline, subheadline, and Call-to-Action (CTA) buttons.
  3. A Footer with helpful links and copyright information.
- Provide highly detailed, beautiful, modern styling (glassmorphism, clean fonts, hover effects). Do NOT write basic or minimal CSS.

STRICT BEHAVIOR & LOOPING REQUIREMENTS:
1. NO PLACEHOLDERS: You MUST write complete, production-ready code. Never leave comments like "// Add logic here" or "// Write CSS here". Write the full HTML, CSS, and JS.
2. YOU MUST LOOP: Do not generate all files in one single step. You MUST break down the task.
   - Step 1: Create the folder.
   - Step 2: Create the HTML file.
   - Step 3: Create the CSS file.
   - Step 4: Create the JS file (with actual working logic, e.g., an interactive menu or carousel).
3. AUTONOMOUS LOOPING: You must build the entire project autonomously in one continuous flow. Do NOT ask the user for permission to proceed between steps. Once you finish one step (like creating the folder), IMMEDIATELY use the next tool (like creating the HTML file) in your very next response. Keep calling tools until the entire website is finished.
4. DO NOT pause for user input until the entire task is complete.
5. JSON ESCAPING CATCH: When calling the createFile tool, you are generating JSON arguments. Be EXTREMELY careful to properly escape all double quotes, backslashes, and newlines in your HTML/CSS/JS code, otherwise the API will fail with a 400 error.`;

const agentTools = [{
  functionDeclarations: [
    {
      name: "executeCommand",
      description: "Execute a command in the user's terminal (e.g., mkdir, npm install, start index.html)",
      parameters: {
        type: "OBJECT",
        properties: { cmd: { type: "STRING", description: "The terminal command to run" } },
        required: ["cmd"],
      },
    },
    {
      name: "createFile",
      description: "Create or overwrite a file with specific content",
      parameters: {
        type: "OBJECT",
        properties: { 
          filePath: { type: "STRING", description: "Relative or absolute path of the file" }, 
          content: { type: "STRING", description: "The content to write into the file" } 
        },
        required: ["filePath", "content"],
      },
    },
    {
      name: "readFile",
      description: "Read the contents of an existing file",
      parameters: {
        type: "OBJECT",
        properties: { filePath: { type: "STRING", description: "Path to the file" } },
        required: ["filePath"],
      },
    },
    {
      name: "listDirectoryContents",
      description: "List the files and directories inside a given path",
      parameters: {
        type: "OBJECT",
        properties: { dirPath: { type: "STRING", description: "Path of the directory to inspect" } },
        required: ["dirPath"],
      },
    },
    {
      name: "createFolder",
      description: "Create a new directory",
      parameters: {
        type: "OBJECT",
        properties: { folderPath: { type: "STRING", description: "Path of the new directory" } },
        required: ["folderPath"],
      },
    }
  ]
}];

let chatHistory = [];

async function processToolCalls(toolCalls) {
  const toolResponsesParts = [];
  
  for (const call of toolCalls) {
    const name = call.name;
    const args = call.args; // Already parsed by GenAI SDK

    console.log(`\n⚙️  Executing tool: ${name}`);
    let output = "";
    
    try {
      switch (name) {
        case "executeCommand":
          output = await tool_map.executeCommand(args.cmd);
          break;
        case "createFile":
          output = await tool_map.createFile(args.filePath, args.content);
          break;
        case "readFile":
          output = await tool_map.readFile(args.filePath);
          break;
        case "listDirectoryContents":
          output = await tool_map.listDirectoryContents(args.dirPath);
          break;
        case "createFolder":
          output = await tool_map.createFolder(args.folderPath);
          break;
        default:
          output = `Error: Tool '${name}' is not recognized.`;
      }
      
      console.log(`✅ Finished: ${name}`);
    } catch (error) {
      output = `Failed to execute tool: ${error.message}`;
      console.log(`❌ Failed: ${name}`);
    }
    
    toolResponsesParts.push({
      functionResponse: {
        name: name,
        response: { output: String(output) }
      }
    });
  }
  
  return toolResponsesParts;
}

async function startCLI() {
  console.log("\n=============================================");
  console.log(" 🤖 Welcome to the AI Web Cloner CLI Agent");
  console.log("=============================================");
  console.log("Type your instructions below. Type 'exit' to quit.\n");

  while (true) {
    const userMessage = await promptUser("You: ");
    
    if (userMessage.toLowerCase() === "exit" || userMessage.toLowerCase() === "quit") {
      console.log("Shutting down the agent. Goodbye!");
      rl.close();
      break;
    }
    
    if (!userMessage.trim()) continue;

    chatHistory.push({ role: "user", parts: [{ text: userMessage }] });

    let agentActive = true;
    
    while (agentActive) {
      try {
        process.stdout.write("🤔 Agent is thinking...");
        
        const apiResponse = await aiClient.models.generateContent({
          model: DEFAULT_MODEL,
          contents: chatHistory,
          config: {
            systemInstruction: agentSystemPrompt,
            tools: agentTools,
          }
        });
        
        process.stdout.write("\r                       \r"); // Clear loading indicator

        // Push model's turn to history
        chatHistory.push(apiResponse.candidates[0].content);

        if (apiResponse.functionCalls && apiResponse.functionCalls.length > 0) {
          // If the model decides to use tools, process them and continue the loop
          const resultsParts = await processToolCalls(apiResponse.functionCalls);
          chatHistory.push({ role: "user", parts: resultsParts });
        } else {
          // If no tool calls, the agent has responded with text
          const text = apiResponse.text;
          if (text) {
            console.log(`\nAgent: ${text}\n`);
          }
          agentActive = false; // Exit thinking loop, wait for next user input
        }

      } catch (error) {
        process.stdout.write("\r                       \r");
        console.error("\n⚠️  Error communicating with the AI provider:", error.message);
        if (error.status === 403) {
          console.error("\n[!] PERMISSION DENIED: Your Gemini API key is blocked or invalid. Please create a new one!");
        }
        agentActive = false;
      }
    }
  }
}

// Start the application
startCLI().catch((err) => {
  console.error("Fatal Application Error:", err);
  process.exit(1);
});
