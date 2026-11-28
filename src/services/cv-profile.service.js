'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { app } = require('electron');

const MAX_CV_BYTES = 5 * 1024 * 1024;
const MAX_CV_CHARS = 24000;

function decodeXml(value) {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
}

function extractDocxText(buffer) {
  // DOCX is a ZIP archive. Read only word/document.xml using built-in Node
  // primitives so the Windows installer needs no extra Python or npm packages.
  const eocdSignature = Buffer.from([0x50, 0x4b, 0x05, 0x06]);
  const eocd = buffer.lastIndexOf(eocdSignature);
  if (eocd < 0 || eocd + 22 > buffer.length) throw new Error('The Word file is not a valid DOCX archive.');

  const entryCount = buffer.readUInt16LE(eocd + 10);
  let offset = buffer.readUInt32LE(eocd + 16);
  const target = 'word/document.xml';

  for (let i = 0; i < entryCount; i++) {
    if (offset + 46 > buffer.length || buffer.readUInt32LE(offset) !== 0x02014b50) break;
    const method = buffer.readUInt16LE(offset + 10);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const localOffset = buffer.readUInt32LE(offset + 42);
    const entryName = buffer.toString('utf8', offset + 46, offset + 46 + nameLength);

    if (entryName === target) {
      if (localOffset + 30 > buffer.length || buffer.readUInt32LE(localOffset) !== 0x04034b50) {
        throw new Error('The Word document content could not be read.');
      }
      const localNameLength = buffer.readUInt16LE(localOffset + 26);
      const localExtraLength = buffer.readUInt16LE(localOffset + 28);
      const dataStart = localOffset + 30 + localNameLength + localExtraLength;
      const compressed = buffer.subarray(dataStart, dataStart + compressedSize);
      let xml;
      if (method === 0) xml = compressed.toString('utf8');
      else if (method === 8) xml = zlib.inflateRawSync(compressed).toString('utf8');
      else throw new Error('This DOCX uses an unsupported compression method.');

      return xml
        .replace(/<w:tab\b[^>]*\/>/g, '\t')
        .replace(/<w:br\b[^>]*\/>/g, '\n')
        .replace(/<\/w:p>/g, '\n')
        .replace(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>/g, (_, text) => decodeXml(text))
        .replace(/<[^>]+>/g, '')
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    }

    offset += 46 + nameLength + extraLength + commentLength;
  }
  throw new Error('No readable Word document text was found in this DOCX.');
}

function extractRtfText(value) {
  return value
    .replace(/\\'[\da-f]{2}/gi, (match) => String.fromCharCode(parseInt(match.slice(2), 16)))
    .replace(/\\u(-?\d+)\??/g, (_, n) => String.fromCharCode((Number(n) + 65536) % 65536))
    .replace(/\\par\b|\\line\b/g, '\n')
    .replace(/\\tab\b/g, '\t')
    .replace(/\\[a-zA-Z]+-?\d* ?/g, '')
    .replace(/[{}]/g, '')
    .replace(/\\([{}\\])/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

class CVProfileService {
  constructor() {
    this.filePath = null;
  }

  _getFilePath() {
    if (!this.filePath) this.filePath = path.join(app.getPath('userData'), 'cv-profile.json');
    return this.filePath;
  }

  _extractText(filePath, buffer) {
    const ext = path.extname(filePath).toLowerCase();
    if (ext === '.txt' || ext === '.md') return buffer.toString('utf8');
    if (ext === '.rtf') return extractRtfText(buffer.toString('utf8'));
    if (ext === '.docx') return extractDocxText(buffer);
    if (ext === '.pdf') {
      throw new Error('PDF import is not enabled in this build. Open the PDF in Word and save it as .docx, or export it as .txt, then upload that file.');
    }
    throw new Error('Choose a Word .docx, .txt, .md, or .rtf CV file.');
  }

  async importFile(filePath) {
    const stat = fs.statSync(filePath);
    if (!stat.isFile() || stat.size < 1) throw new Error('The selected CV file is empty.');
    if (stat.size > MAX_CV_BYTES) throw new Error('CV files must be 5 MB or smaller.');

    const buffer = fs.readFileSync(filePath);
    const text = this._extractText(filePath, buffer).replace(/\u0000/g, '').trim().slice(0, MAX_CV_CHARS);
    if (text.length < 40) throw new Error('Not enough readable text was found. Try a DOCX or text export of your CV.');

    const profile = {
      filename: path.basename(filePath),
      importedAt: new Date().toISOString(),
      text,
      characters: text.length
    };
    fs.writeFileSync(this._getFilePath(), JSON.stringify(profile, null, 2), 'utf8');
    return { filename: profile.filename, importedAt: profile.importedAt, characters: profile.characters, text: profile.text };
  }

  load() {
    try {
      const filePath = this._getFilePath();
      if (!fs.existsSync(filePath)) return null;
      const profile = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      if (!profile || typeof profile.text !== 'string' || !profile.text.trim()) return null;
      return profile;
    } catch (_) {
      return null;
    }
  }

  clear() {
    try {
      const filePath = this._getFilePath();
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      return true;
    } catch (_) {
      return false;
    }
  }
}

module.exports = new CVProfileService();
