// Outils communs aux tests navigateur : Playwright, serveur local ou BASE_URL, fichiers du lot.
import { createRequire } from "module";
import fs from "fs";
import { startServer } from "./server.mjs";
const require = createRequire("/home/box/.npm/_npx/9833c18b2d85bc59/node_modules/");
export const { chromium } = require("playwright");
export async function base() { if (process.env.BASE_URL) return { BASE: process.env.BASE_URL, srv: null }; const srv = await startServer(0); return { BASE: `http://127.0.0.1:${srv.address().port}`, srv }; }
export const DIR = new URL("./lot/fichiers/", import.meta.url).pathname;
export const V = (suf = "") => JSON.parse(fs.readFileSync(new URL(`./lot/verite${suf}.json`, import.meta.url)));
const MIME = { pdf: "application/pdf", csv: "text/csv", zip: "application/zip", jpg: "image/jpeg", png: "image/png" };
export const fichiersLot = (dir = DIR) => fs.readdirSync(dir).sort().map((f) => ({ name: f, type: MIME[f.split(".").pop()] || "", b64: fs.readFileSync(dir + f).toString("base64") }));
