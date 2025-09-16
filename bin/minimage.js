#!/usr/bin/env node
"use strict";

const fs = require("fs/promises");
const path = require("path");
const { program } = require("commander");
const sharp = require("sharp");

const SUPPORTED_EXTS = [".jpg", ".jpeg", ".png"];

program
  .name("minimage")
  .description("Convert all images in a folder to WebP")
  .argument("<folder>", "folder containing images")
  .option(
    "-o, --out <folder>",
    "output folder (default: overwrite originals)",
    null
  )
  .option(
    "-q, --quality <n>",
    "WebP quality 1-100 (default 80)",
    (v) => parseInt(v, 10),
    80
  )
  .option("-r, --recursive", "process subdirectories", false)
  .option("--dry-run", "show actions without writing files", false)
  .parse(process.argv);

const opts = program.opts();
const inputFolder = path.resolve(program.args[0]);

async function collectFiles(dir) {
  let results = [];
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const ent of entries) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory() && opts.recursive) {
      const sub = await collectFiles(full);
      results.push(...sub);
    } else {
      const ext = path.extname(ent.name).toLowerCase();
      if (SUPPORTED_EXTS.includes(ext)) results.push(full);
    }
  }
  return results;
}

async function processFile(file) {
  const rel = path.relative(inputFolder, file);
  const base = path.basename(rel, path.extname(rel));
  const outDir = opts.out
    ? path.join(path.resolve(opts.out), path.dirname(rel))
    : path.dirname(file);
  const outFile = path.join(outDir, base + ".webp");

  if (opts.dryRun) {
    console.log(`[DRY] ${file} -> ${outFile} (quality ${opts.quality})`);
    return;
  }

  await fs.mkdir(outDir, { recursive: true });

  try {
    await sharp(file).webp({ quality: opts.quality }).toFile(outFile);
    console.log(`Converted: ${file} -> ${outFile}`);
  } catch (err) {
    console.error(`Error processing ${file}: ${err.message}`);
  }
}

(async () => {
  const stat = await fs.stat(inputFolder);
  if (!stat.isDirectory()) {
    console.error("Input must be a directory.");
    process.exit(1);
  }

  const files = await collectFiles(inputFolder);
  if (files.length === 0) {
    console.log("No images found.");
    return;
  }

  for (const file of files) await processFile(file);

  console.log("Done.");
})();
