#!/usr/bin/env node
"use strict";

import fs from "fs/promises";
import path from "path";
import { program } from "commander";
import sharp from "sharp";
import chalk from "chalk";

const SUPPORTED_EXTS = [".jpg", ".jpeg", ".png"];
const SUPPORTED_FORMATS = ["webp", "jpeg", "png", "avif", "tiff"]; // NEW

program
  .name("minimage")
  .description("Convert all images in a folder to your chosen format")
  .argument("<folder>", "folder containing images")
  .option(
    "-o, --out <folder>",
    "output folder (default: overwrite originals)",
    null
  )
  .option(
    "-q, --quality <n>",
    "Image quality 1-100 (default 80)",
    (v) => parseInt(v, 10),
    80
  )
  .option("-f, --format <type>", "Output format (default: webp)", "webp") // NEW
  .option("-r, --recursive", "process subdirectories", false)
  .option("--dry-run", "show actions without writing files", false)
  .parse(process.argv);

const opts = program.opts();
const inputFolder = path.resolve(program.args[0]);

// Validate format // NEW
if (!SUPPORTED_FORMATS.includes(opts.format)) {
  console.error(
    chalk.red(
      `\n❌ Invalid format "${
        opts.format
      }". Supported formats: ${SUPPORTED_FORMATS.join(", ")}\n`
    )
  );
  process.exit(1);
}

console.log(
  chalk.bold.bgGreenBright.greenBright(
    `\n📷 Minimage - CLI Image Converter (format: ${opts.format})\n`
  )
);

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
  const outFile = path.join(outDir, base + `.${opts.format}`);

  if (opts.dryRun) {
    console.log(
      chalk.yellow(`[DRY] ${file} -> ${outFile} (quality ${opts.quality})`)
    );
    return;
  }

  await fs.mkdir(outDir, { recursive: true });

  try {
    // NEW: dynamic format
    let transformer = sharp(file);
    if (opts.format === "webp")
      transformer = transformer.webp({ quality: opts.quality });
    else if (opts.format === "jpeg")
      transformer = transformer.jpeg({ quality: opts.quality });
    else if (opts.format === "png")
      transformer = transformer.png({ quality: opts.quality });
    else if (opts.format === "avif")
      transformer = transformer.avif({ quality: opts.quality });
    else if (opts.format === "tiff")
      transformer = transformer.tiff({ quality: opts.quality });

    await transformer.toFile(outFile);
    console.log(chalk.green(`✔ Converted: ${file} -> ${outFile}`));
  } catch (err) {
    console.error(chalk.red(`❌ Error processing ${file}: ${err.message}`));
  }
}

(async () => {
  const stat = await fs.stat(inputFolder);
  if (!stat.isDirectory()) {
    console.error(chalk.red("❌ Input must be a directory."));
    process.exit(1);
  }

  const files = await collectFiles(inputFolder);
  if (files.length === 0) {
    console.log(chalk.yellow("⚠ No images found."));
    return;
  }

  for (const file of files) await processFile(file);

  console.log(chalk.cyan("\n✨ Done.\n"));
})();
