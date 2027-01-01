import test from "node:test";
import assert from "node:assert/strict";
import {parseCsv,inspectText,exportLabelCsv,filterComments} from "./logic.mjs";

test("parses quoted commas, escaped quotes and embedded newlines",()=>{
  const rows=parseCsv('video_id,comment\nv1,"Hello, ""world""\nsecond line"\n');
  assert.equal(rows[0].text,'Hello, "world"\nsecond line');
  assert.equal(rows[0].sourceGroup,"v1");
});
test("requires a source group for grouped evaluation",()=>{
  assert.throws(()=>parseCsv("comment\nhello\n"),/source-group column/u);
});
test("counts emoji without turning them into labels",()=>{
  assert.equal(inspectText("Great explanation 😊😂").emojiCount,2);
  assert.equal(inspectText("🔥🔥🔥").emojiOnly,true);
});
test("counts exact repeats within source group only",()=>{
  const rows=parseCsv('video_id,comment\nv1,"Same comment 😊"\nv1,"Same comment 😊"\nv2,"Same comment 😊"\n');
  assert.equal(rows[0].duplicateCount,2);
  assert.equal(rows[2].duplicateCount,1);
});
test("filters emoji and unlabelled examples",()=>{
  const rows=parseCsv("video_id,comment\nv1,First\nv1,Hello 😊\nv1,🔥🔥🔥\n");
  assert.equal(filterComments(rows,"emoji").length,2);
  assert.equal(filterComments(rows,"emoji-dense").length,1);
  assert.equal(filterComments(rows,"unlabelled").length,3);
});
test("exports exact UTF-8 text as Base64 and avoids formula execution",()=>{
  const rows=parseCsv('video_id,comment\nv1,"=2+2 😊"\n');
  rows[0].label="Benign";rows[0].reasons=["emoji_reaction"];
  const csv=exportLabelCsv(rows);
  assert.match(csv,/comment_text_base64/u);
  assert.doesNotMatch(csv,/=2\+2/u);
  const encoded=csv.split("\r\n")[1].split(",")[5].replace(/^"|"$/gu,"");
  const decoded=new TextDecoder().decode(Uint8Array.from(atob(encoded),char=>char.charCodeAt(0)));
  assert.equal(decoded,"=2+2 😊");
});
