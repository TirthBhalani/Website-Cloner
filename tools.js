import { exec } from "child_process";
import { promisify } from "util";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "fs";
import path from "path";

const execPromise = promisify(exec);

const executeCommand = async (commandString = "") => {
  try {
    const { stdout, stderr } = await execPromise(commandString);
    if (stderr && stderr.trim() !== "") {
      console.warn(`[Command Warning]: ${stderr}`);
    }
    return stdout ? stdout : `Execution successful: ${commandString}`;
  } catch (error) {
    return `Execution error: ${error.message}`;
  }
};

const createFile = async (targetPath = "", fileContent = "") => {
  try {
    const dir = path.dirname(targetPath);
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }
    writeFileSync(targetPath, fileContent, "utf8");
    return `File successfully created/updated at: ${targetPath}`;
  } catch (error) {
    return `Failed to write file: ${error.message}`;
  }
};

const readFile = async (targetPath = "") => {
  try {
    return readFileSync(targetPath, "utf8");
  } catch (error) {
    return `Failed to read file: ${error.message}`;
  }
};

const listDirectoryContents = async (directoryPath = ".") => {
  try {
    const contents = readdirSync(directoryPath);
    return `Directory contents for ${directoryPath}:\n${contents.join("\n")}`;
  } catch (error) {
    return `Failed to list directory contents: ${error.message}`;
  }
};

const createFolder = async (folderPath = "") => {
  try {
    if (!existsSync(folderPath)) {
      mkdirSync(folderPath, { recursive: true });
      return `Folder created: ${folderPath}`;
    }
    return `Folder already exists: ${folderPath}`;
  } catch (error) {
    return `Failed to create folder: ${error.message}`;
  }
};

export const tool_map = {
  executeCommand,
  createFile,
  readFile,
  listDirectoryContents,
  createFolder,
};

export default tool_map;
