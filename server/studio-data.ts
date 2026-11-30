import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import type { ServerResponse } from "node:http";
import path from "node:path";
import { loadEnv, type Plugin } from "vite";
import { readBody } from "./vite-plugin.ts";

const SAFE_ID = /^[\w-]{1,100}$/;
const MAX_BODY = 50 * 1024 * 1024;

/**
 * Keeps projects and custom parts in a folder on disk (studio-data/, or STUDIO_DATA_DIR), so clearing
 * the browser's storage doesn't lose them. The browser mirrors every change here and reads the folder
 * back when it starts (src/lib/folderSync.ts). Only the dev server has these routes; a static build
 * keeps everything in the browser.
 *
 *   GET    /api/studio-data/info            → { dir, path }: the folder, shown relative and in full
 *   GET    /api/studio-data                 → { dir, projects, customParts }
 *   PUT    /api/studio-data/projects/<id>   → writes projects/<id>.json
 *   DELETE /api/studio-data/projects/<id>   → moves it to .deleted/ (recoverable by hand)
 *   PUT    /api/studio-data/custom-parts    → writes custom-parts.json
 */
export function studioData(): Plugin {
  return {
    name: "studio-data",
    configureServer(server) {
      const { mode, envDir, root } = server.config;
      const env = loadEnv(mode, envDir || root, "");
      const dir = path.resolve(root, env.STUDIO_DATA_DIR || "studio-data");
      const shown = path.relative(root, dir).startsWith("..") ? dir : path.relative(root, dir);
      const projectsDir = path.join(dir, "projects");
      const partsFile = path.join(dir, "custom-parts.json");
      // Saving a project shouldn't look like a source change to Vite.
      server.watcher.unwatch(dir);
      server.config.logger.info(`  data: ${shown}/`);

      server.middlewares.use("/api/studio-data", async (req, res) => {
        const url = (req.url ?? "/").split("?")[0];
        const project = /^\/projects\/([^/]+)$/.exec(url);
        try {
          if (req.method === "GET" && url === "/info") return json(res, 200, { dir: shown, path: dir });
          if (req.method === "GET" && url === "/") {
            return json(res, 200, { dir: shown, projects: await readProjects(projectsDir, server.config.logger.warn), customParts: await readJson(partsFile) });
          }
          if (Number(req.headers["content-length"] ?? 0) > MAX_BODY) return json(res, 413, { error: "Too large." });

          if (project && SAFE_ID.test(project[1])) {
            const id = project[1];
            const file = path.join(projectsDir, `${id}.json`);
            if (req.method === "PUT") {
              const data = JSON.parse(await readBody(req)) as { id?: unknown; parts?: unknown };
              if (!data || data.id !== id || !Array.isArray(data.parts)) return json(res, 400, { error: "Not a project." });
              await writeJsonFile(file, data);
              return json(res, 200, { ok: true });
            }
            if (req.method === "DELETE") {
              await mkdir(path.join(dir, ".deleted"), { recursive: true });
              await rename(file, path.join(dir, ".deleted", `${id}.json`)).catch((e: NodeJS.ErrnoException) => {
                if (e.code !== "ENOENT") throw e;
              });
              return json(res, 200, { ok: true });
            }
          }
          if (url === "/custom-parts" && req.method === "PUT") {
            const data: unknown = JSON.parse(await readBody(req));
            if (!Array.isArray(data)) return json(res, 400, { error: "Not a parts list." });
            await writeJsonFile(partsFile, data);
            return json(res, 200, { ok: true });
          }
          return json(res, 404, { error: "Not found." });
        } catch (e) {
          server.config.logger.error(`[studio-data] ${e instanceof Error ? e.message : String(e)}`);
          return json(res, 500, { error: e instanceof Error ? e.message : "Couldn't save." });
        }
      });
    },
  };
}

function json(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify(body));
}

async function readJson(file: string): Promise<unknown> {
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw e;
  }
}

async function readProjects(dir: string, warn: (msg: string) => void): Promise<unknown[]> {
  let names: string[];
  try {
    names = await readdir(dir);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw e;
  }
  const projects: unknown[] = [];
  for (const name of names.filter((n) => n.endsWith(".json"))) {
    try {
      projects.push(JSON.parse(await readFile(path.join(dir, name), "utf8")));
    } catch (e) {
      warn(`[studio-data] skipped ${name}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  return projects;
}

/** Writes pretty-printed JSON through a temporary file, so a crash mid-write never leaves half a project. */
async function writeJsonFile(file: string, data: unknown) {
  await mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(tmp, `${JSON.stringify(data, null, 2)}\n`);
  await rename(tmp, file);
}
