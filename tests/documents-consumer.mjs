import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--package",
  {
    "@absolutejs/documents": process.env.DOCUMENTS_SPEC ?? "0.3.3",
    "@absolutejs/health": "0.7.0",
    "pdf-lib": "1.17.1",
  },
  ({ root, run }) => {
    writeFileSync(
      join(root, "documents.mjs"),
      `
import assert from "node:assert/strict";
import * as docs from "@absolutejs/documents";
import {audioChunks,validateAudioLimits,prepareAudio} from "@absolutejs/documents/audio";
import {withBoundedPDF} from "@absolutejs/documents/pdf";
import {createDocumentsHealthChecks} from "@absolutejs/documents/health";
import {decodeUploadContent,extractDocuments} from "@absolutejs/documents/helpers";
import {PDFDocument} from "pdf-lib";
const data=Buffer.from("plain");
const mime="Text/Plain; charset=utf-8";
const custom=docs.createFileExtractor({name:"custom",supports:()=>true,extract:()=>({text:"selected"})});
const registry=docs.createExtractorRegistry({includeDefaults:false,registrations:[{contentTypes:["text/plain"],extractor:custom}]});
const selected=await docs.readDocument({data,contentType:mime},{registry});
assert.equal(selected.text,"selected");
assert.equal(selected.metadata.contentType,mime);
assert.equal(selected.metadata.extractorRegistryMatch,"custom");
assert.equal((await extractDocuments({data,name:"file.txt"}))[0].text,"plain");
const upload={name:"file.txt",content:data.toString("base64"),encoding:"base64"};
assert.deepEqual(decodeUploadContent(upload),data);
assert.equal((await docs.readDocumentUploads([upload]))[0].text,"plain");
const local={name:"offline",trust:"local",extractText:()=>({text:"fixture"})};
assert.throws(()=>docs.createImageOCRExtractor({...local,trust:"remote"}));
assert.throws(()=>docs.createMediaFileExtractor({name:"test",transcribe:()=>({text:"test"})}));
const paged=docs.createPagedPDFExtractor({trust:"local",provider:local});
for(const extractor of [docs.createPDFFileExtractor(),paged,docs.createPDFOCRExtractor({trust:"local",provider:local})]){
 assert.equal(await extractor.supports({data,contentType:"Application/PDF; version=1.7"}),true);
 assert.equal(await extractor.supports({data,source:"https://example.test/file.pdf?x=1"}),true);
 assert.equal(await extractor.supports({data,source:"https://example.test/file.txt?x=file.pdf"}),false);
 assert.equal(await extractor.supports({data,contentType:"text/plain; name=application/pdf"}),false);
}
const pdf=await PDFDocument.create();
pdf.addPage().drawText("Offline evidence");
const bytes=await pdf.save();
const limits={maxFileBytes:bytes.length,maxPages:1};
await assert.rejects(withBoundedPDF(bytes,{...limits,maxFileBytes:1},async()=>{}),e=>e.code==="size");
const pcm=new Uint8Array(32000);
const [chunk]=audioChunks(pcm);
assert.equal(chunk.samples,16000);
assert.equal(chunk.endMs,1000);
assert.throws(()=>validateAudioLimits({maxSeconds:601,maxFileBytes:1}));
await assert.rejects(prepareAudio(chunk.wav,{maxFileBytes:1,maxSeconds:1}));
if(process.platform==="linux"&&["pdfinfo","pdfimages","pdftotext","prlimit","ffmpeg"].every(tool=>Bun.which(tool))){
 await withBoundedPDF(bytes,limits,async reader=>{
  assert.equal(reader.pages,1);
  assert.match((await reader.readPage(1)).text,/Offline evidence/);
  await assert.rejects(reader.readPage(2),RangeError);
 });
 assert.equal((await prepareAudio(chunk.wav,{maxFileBytes:chunk.wav.length,maxSeconds:2}))[0].samples,16000);
 console.log("Poppler and ffmpeg fixture checks passed");
}else console.log("Native tool integration skipped on this host");
assert.equal(createDocumentsHealthChecks().length,3);
`,
    );
    console.log(run(root, ["documents.mjs"]).trim());
  },
);
console.log(
  "Documents media routing, registry, trust and bounded PDF/audio checks passed",
);
