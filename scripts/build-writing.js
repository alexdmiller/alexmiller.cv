// Configuration
const fs = require("fs");
const path = require("path");
const { promisify } = require("util");
const { exec } = require("child_process");
const marked = require("marked"); // For markdown parsing
const sharp = require("sharp"); // For image processing
const yaml = require("js-yaml"); // For parsing YAML files

const readdir = promisify(fs.readdir);
const stat = promisify(fs.stat);
const readFile = promisify(fs.readFile);
const writeFile = promisify(fs.writeFile);
const mkdir = promisify(fs.mkdir);
const access = promisify(fs.access);
const unlink = promisify(fs.unlink); // For deleting files
const rmdir = promisify(fs.rmdir); // For deleting directories
const execPromise = promisify(exec);

const templateFile = "src/template.html";
const indexFile = "src/index.html"; // Index content; {posts} becomes the list of posts

// Returns the date for sorting plus how to display it: "Dec 26, 2026", or just "2021"
function parseDate(value, inputFile) {
  if (!value) return { date: null, dateText: null };
  // YAML gives a Date for 2026-12-26, a number for 2021 and a string for the rest.
  // Everything is kept in UTC so the day never shifts with the local timezone.
  const isYear = /^\d{4}$/.test(String(value));
  let date = value instanceof Date ? value : new Date(isYear ? String(value) : `${value} UTC`);
  if (isNaN(date)) date = new Date(value);
  if (isNaN(date)) {
    throw new Error(`Can't understand date "${value}" in ${inputFile}`);
  }
  const dateText = isYear
    ? String(value)
    : date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
  return { date, dateText };
}

// Split optional front matter off the top of a post:
//
//   ---
//   title: My post
//   date: 2026-12-26
//   draft: true
//   ---
function readPost(inputFile) {
  const source = fs.readFileSync(inputFile, "utf8");
  const match = source.match(/^\uFEFF?---[ \t]*\r?\n([\s\S]*?)^---[ \t]*(?:\r?\n|$)/m);
  if (!match || match.index !== 0) return { content: source, title: null, date: null, dateText: null, draft: false };

  const data = yaml.load(match[1], { filename: inputFile }) || {};
  const { date, dateText } = parseDate(data.date, inputFile);
  const title = data.title ? marked.parseInline(String(data.title)) : null;
  return { content: source.slice(match[0].length), title, date, dateText, draft: Boolean(data.draft) };
}

async function buildPost(inputFile, outputFile) {
  try {
    // Read the page content
    let pageContent;
    try {
      const post = readPost(inputFile);
      pageContent = marked.parse(post.content);
      if (post.title) {
        pageContent = `<h1>${post.title}</h1>\n${pageContent}`;
      }
      if (post.dateText) {
        // Below the title if the page starts with one, otherwise at the top
        pageContent = pageContent.replace(/^(\s*<h1[^>]*>[\s\S]*?<\/h1>\n?)?/, (h1) => `${h1}<p><em>${post.dateText}</em></p>\n`);
      }
    } catch (error) {
      console.error(`Error reading page file ${inputFile}: ${error.message}`);
      return false;
    }

    // Read the template file
    let templateHtml;
    try {
      templateHtml = fs.readFileSync(templateFile, "utf8");
    } catch (error) {
      console.error(`Error reading template file: ${error.message}`);
      return false;
    }

    // Replace content placeholder with page content
    const finalHtml = templateHtml.replace("{content}", pageContent);
    console.log(finalHtml);

    // Ensure output directory exists
    const outputDir = path.dirname(outputFile);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    await writeFile(outputFile, finalHtml);
    console.log(`Page generated: ${inputFile} -> ${outputFile}`);
    return true;
  } catch (error) {
    console.error(`Error processing page ${inputFile}: ${error.message}`);
    return false;
  }
}

// Use the page's <title> or first <h1>, falling back to the filename
function getTitle(html, baseName) {
  const match =
    html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) ||
    html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const title = match && match[1].replace(/<[^>]+>/g, "").trim();
  return title || baseName.replace(/-/g, " ");
}

async function buildIndex(pages) {
  // Newest first; posts without a date go last, by title
  pages.sort((a, b) => (b.date || 0) - (a.date || 0) || a.title.localeCompare(b.title));
  const items = pages.map(({ title, url, dateText }) => {
    const date = dateText ? ` <span class="post-date">${dateText}</span>` : "";
    return `<li><a href="${url}">${title}</a>${date}</li>`;
  });
  const templateHtml = await readFile(templateFile, "utf8");
  const list = `<ul class="post-list">\n${items.join("\n")}\n</ul>`;
  const indexHtml = (await readFile(indexFile, "utf8")).replace("{posts}", () => list);
  await writeFile("output/index.html", templateHtml.replace("{content}", () => indexHtml));
  console.log(`Index generated: output/index.html (${pages.length} pages)`);
}

async function main() {
  const posts = await readdir("src/writing");
  const pages = [];
  await mkdir("output/writing", { recursive: true });
  
  for (const inputFile of posts) {
    const fileStats = await stat(`src/writing/${inputFile}`);
    const ext = path.extname(inputFile).toLowerCase();
    const baseName = path.basename(inputFile, ext);
    const htmlFileName = `${baseName}.html`;

    // A directory is a post if it has an index.html. The page is used as is; its
    // front matter (title, date, draft) can live next to it in index.md
    const isDirectory = fileStats.isDirectory();
    const postFile = isDirectory ? `src/writing/${inputFile}/index.html` : `src/writing/${inputFile}`;
    const isPost = isDirectory ? fs.existsSync(postFile) : [".html", ".md"].includes(ext);
    const post = isPost ? readPost(postFile) : null;
    const metaFile = `src/writing/${inputFile}/index.md`;
    if (isDirectory && post && fs.existsSync(metaFile)) {
      const { title, date, dateText, draft } = readPost(metaFile);
      Object.assign(post, { title, date, dateText, draft });
    }

    if (post && post.draft) {
      console.log(`${baseName} is a draft, skipping`);
      // Remove any copy built before it became a draft
      const oldOutput = isDirectory ? inputFile : htmlFileName;
      fs.rmSync(`output/writing/${oldOutput}`, { recursive: true, force: true });
      continue;
    }

    if (isDirectory) {
      console.log(`${baseName} is directory`);
      fs.cpSync(`src/writing/${inputFile}`, `output/writing/${inputFile}`, {
        recursive: true,
        filter: (file) => path.basename(file) !== ".DS_Store" && path.normalize(file) !== path.normalize(metaFile),
      });
      if (post) {
        await writeFile(`output/writing/${inputFile}/index.html`, post.content);
        pages.push({ title: post.title || getTitle(post.content, baseName), date: post.date, dateText: post.dateText, url: `writing/${inputFile}/index.html` });
      }
    } else if (ext == '.html') {
      console.log(`${baseName} is html`);
      await writeFile(`output/writing/${inputFile}`, post.content);
      pages.push({ title: post.title || getTitle(post.content, baseName), date: post.date, dateText: post.dateText, url: `writing/${inputFile}` });
    } else if (ext == '.md') {
      console.log(`${baseName} is markdown`);
      await buildPost(postFile, `output/writing/${htmlFileName}`);
      pages.push({ title: post.title || getTitle(marked.parse(post.content), baseName), date: post.date, dateText: post.dateText, url: `writing/${htmlFileName}` });
    }
  }

  await buildIndex(pages);
}

// path.extname(file)

main();