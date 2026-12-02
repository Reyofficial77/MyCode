import { cpp } from "@codemirror/lang-cpp";
import { css } from "@codemirror/lang-css";
import { html } from "@codemirror/lang-html";
import { javascript } from "@codemirror/lang-javascript";
import { json } from "@codemirror/lang-json";
import { markdown } from "@codemirror/lang-markdown";
import { python } from "@codemirror/lang-python";
import { rust } from "@codemirror/lang-rust";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import type { Extension } from "@codemirror/state";
import { tags } from "@lezer/highlight";
import * as prettier from "prettier/standalone";
import babelPlugin from "prettier/plugins/babel";
import estreePlugin from "prettier/plugins/estree";
import htmlPlugin from "prettier/plugins/html";
import markdownPlugin from "prettier/plugins/markdown";
import postcssPlugin from "prettier/plugins/postcss";
import tsPlugin from "prettier/plugins/typescript";
import yamlPlugin from "prettier/plugins/yaml";

export function detectLanguageName(filePath: string): string {
  const ext = filePath.split(".").pop()?.toLowerCase() ?? "";
  switch (ext) {
    case "rs":
      return "Rust";
    case "ts":
      return "TypeScript";
    case "tsx":
      return "TypeScript React";
    case "js":
    case "mjs":
    case "cjs":
      return "JavaScript";
    case "jsx":
      return "JavaScript React";
    case "py":
      return "Python";
    case "html":
    case "htm":
      return "HTML";
    case "css":
    case "scss":
      return "CSS";
    case "json":
      return "JSON";
    case "md":
    case "markdown":
      return "Markdown";
    case "c":
    case "cpp":
    case "h":
    case "hpp":
      return "C/C++";
    case "ps1":
      return "PowerShell";
    case "toml":
      return "TOML";
    case "yaml":
    case "yml":
      return "YAML";
    default:
      return "Plain Text";
  }
}

export function getLanguageExtension(filePath: string): Extension[] {
  const ext = filePath.split(".").pop()?.toLowerCase() ?? "";
  switch (ext) {
    case "rs":
      return [rust()];
    case "ts":
      return [javascript({ typescript: true })];
    case "tsx":
      return [javascript({ typescript: true, jsx: true })];
    case "js":
    case "mjs":
    case "cjs":
      return [javascript()];
    case "jsx":
      return [javascript({ jsx: true })];
    case "py":
      return [python()];
    case "html":
    case "htm":
      return [html()];
    case "css":
    case "scss":
      return [css()];
    case "json":
      return [json()];
    case "md":
    case "markdown":
      return [markdown()];
    case "c":
    case "cpp":
    case "h":
    case "hpp":
      return [cpp()];
    default:
      return [];
  }
}

// VS Code Dark+ Calm Syntax Highlighting from DESIGN.md
export const vsCodeDarkHighlight = syntaxHighlighting(
  HighlightStyle.define([
    { tag: [tags.keyword, tags.definitionKeyword, tags.typeOperator], color: "#569CD6" },
    { tag: [tags.controlKeyword, tags.moduleKeyword, tags.operatorKeyword], color: "#C586C0" },
    { tag: [tags.string, tags.special(tags.string)], color: "#CE9178" },
    { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: "#DCDCAA" },
    { tag: [tags.typeName, tags.className, tags.namespace], color: "#4EC9B0" },
    { tag: [tags.number, tags.bool, tags.null], color: "#B5CEA8" },
    { tag: [tags.comment, tags.lineComment, tags.blockComment], color: "#6A9955" },
    { tag: [tags.propertyName, tags.attributeName], color: "#9CDCFE" },
    { tag: [tags.tagName], color: "#569CD6" },
    { tag: [tags.punctuation, tags.bracket], color: "#CCCCCC" },
  ])
);

export function getPrettierParser(filePath: string): string | null {
  const ext = filePath.split(".").pop()?.toLowerCase() ?? "";
  switch (ext) {
    case "js":
    case "jsx":
    case "mjs":
    case "cjs":
      return "babel";
    case "ts":
    case "tsx":
      return "typescript";
    case "json":
      return "json";
    case "html":
    case "htm":
      return "html";
    case "css":
      return "css";
    case "scss":
      return "scss";
    case "md":
    case "markdown":
      return "markdown";
    case "yaml":
    case "yml":
      return "yaml";
    default:
      return null;
  }
}

export async function formatWithBundledPrettier(
  filePath: string,
  content: string,
  tabSize = 2
): Promise<string> {
  const parser = getPrettierParser(filePath);
  if (!parser) {
    throw new Error(
      `Prettier tidak mendukung ekstensi file '${filePath.split(".").pop() ?? ""}'.`
    );
  }
  return prettier.format(content, {
    parser,
    tabWidth: tabSize,
    plugins: [
      babelPlugin,
      estreePlugin,
      tsPlugin,
      htmlPlugin,
      postcssPlugin,
      markdownPlugin,
      yamlPlugin,
    ],
  });
}
