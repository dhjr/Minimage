#!/usr/bin/env node

import { program } from "commander";
import chalk from "chalk";

const sharp = require("sharp");
const fs = require("fs");
const path = require("path");

program
  .name("minimage")
  .description("CLI to minify images")
  .version("1.0.0");

  