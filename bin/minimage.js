#!/usr/bin/env node
"use strict";

import fs from "fs/promises";
import path from "path";
import { program } from "commander";
import sharp from "sharp";
import chalk from "chalk";
import inquirer from "inquirer";
import { createSpinner } from "nanospinner";

const SUPPORTED_INPUTS = [
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".WebP",
  ".PNG",
  ".JPEG",
].map((ext) => ext.toLowerCase());
const SUPPORTED_OUTPUTS = ["WebP", "PNG", "JPEG"];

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
    "Quality 1-100 (default 80)",
    (v) => parseInt(v, 10),
    80
  )
  .option("-r, --recursive", "process subdirectories", false)
  .option("--dry-run", "show actions without writing files", false)
  .parse(process.argv);

const opts = program.opts();
const inputFolder = path.resolve(program.args[0]);

console.log(
  chalk.bold.bgGreenBright.greenBright("\n📷 Minimage - CLI Image Converter\n")
);

// Ask the user what format they want -- inquirer.js
async function askFormat() {
  const answers = await inquirer.prompt([
    {
      type: "list",
      name: "format",
      message: "Choose the output image format (default WebP):",
      choices: [
        { name: "WebP", value: "webp" },
        { name: "PNG", value: "png" },
        { name: "JPEG", value: "jpeg" },
      ],
      default: "webp",
    },
  ]);
  return answers.format;
}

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
      if (SUPPORTED_INPUTS.includes(ext)) results.push(full);
    }
  }
  return results;
}

async function getAllFiles(inputFolder) {
  const spinner = createSpinner("Collecting files...").start();
  const files = await collectFiles(inputFolder);
  spinner.success({ text: `Found ${files.length} image(s)` });
  return files;
}

async function processFile(file, targetFormat) {
  const rel = path.relative(inputFolder, file);
  const base = path.basename(rel, path.extname(rel));
  const outDir = opts.out
    ? path.join(path.resolve(opts.out), path.dirname(rel))
    : path.dirname(file);
  const outFile = path.join(outDir, base + "." + targetFormat);

  if (opts.dryRun) {
    console.log(
      `[DRY] ${file} -> ${outFile} (format ${targetFormat}, quality ${opts.quality})`
    );
    return;
  }

  await fs.mkdir(outDir, { recursive: true });

  try {
    const image = sharp(file);

    const formatMap = {
      webp: () => image.webp({ quality: opts.quality }),
      png: () => image.png({ compressionLevel: 9 }),
      jpeg: () => image.jpeg({ quality: opts.quality }),
    };

    const handler = formatMap[targetFormat];
    if (!handler) throw new Error(`Unsupported format: ${targetFormat}`);

    await handler().toFile(outFile);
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

  const files = await getAllFiles(inputFolder);
  if (files.length === 0) {
    console.log("No images found.");
    return;
  }

  const targetFormat = await askFormat();

  for (const file of files) await processFile(file, targetFormat);

  console.log(chalk.green.bold("\n✅ Done.\n"));
})();
