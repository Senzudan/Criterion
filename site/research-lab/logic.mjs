export const MAX_FILE_BYTES=10*1024*1024;
export const MAX_ROWS=20000;
export const MAX_COMMENT_LENGTH=10000;

function normalizeHeader(value){return String(value??"").replace(/^\uFEFF/u,"").toLowerCase().replace(/[^a-z0-9]+/gu,"");}

export function parseCsv(source){
  const text=String(source??"").replace(/^\uFEFF/u,"");
  const rows=[];let row=[];let cell="";let quoted=false;
  for(let index=0;index<text.length;index++){
    const char=text[index];
    if(quoted){
      if(char==='"'){
        if(text[index+1]==='"'){cell+='"';index++;}
        else quoted=false;
      }else cell+=char;
      continue;
    }
    if(char==='"'&&cell.length===0)quoted=true;
    else if(char===","){row.push(cell);cell="";}
    else if(char==="\n"||char==="\r"){
      if(char==="\r"&&text[index+1]==="\n")index++;
      row.push(cell);cell="";
      if(row.some(value=>value.length>0))rows.push(row);
      row=[];
    }else cell+=char;
  }
  if(quoted)throw new Error("The CSV contains an unclosed quoted field.");
  row.push(cell);if(row.some(value=>value.length>0))rows.push(row);
  if(rows.length<2)throw new Error("The CSV needs a header row and at least one comment row.");
  if(rows.length-1>MAX_ROWS)throw new Error("The file exceeds the 20,000-row workbench limit.");
  const headers=rows[0].map(normalizeHeader);
  const find=(...names)=>headers.findIndex(header=>names.includes(header));
  const textIndex=find("text","comment","commenttext","inputtext","content");
  const groupIndex=find("videoid","videoname","sourcegroup","sourceid","groupid");
  const languageIndex=find("language","lang","iso6391");
  if(textIndex<0)throw new Error("Missing comment-text column. Supported names: text, comment, comment_text, Input_Text.");
  if(groupIndex<0)throw new Error("Missing source-group column. Add video_id, video_name, source_group or source_id so evaluation can split by source.");
  const comments=[];
  for(let index=1;index<rows.length;index++){
    const values=rows[index];const text=String(values[textIndex]??"");const group=String(values[groupIndex]??"").trim();
    if(!text.trim()||!group||text.length>MAX_COMMENT_LENGTH)continue;
    const language=languageIndex>=0?String(values[languageIndex]??"").trim():"";
    const stats=inspectText(text);
    comments.push({rowIndex:index,sourceGroup:group,language,text,label:"",reasons:[],emojiCount:stats.emojiCount,emojiShare:stats.emojiShare,emojiOnly:stats.emojiOnly,duplicateCount:1});
  }
  if(!comments.length)throw new Error("No usable comment rows. Check text, source-group and length fields.");
  const duplicateCounts=new Map();
  for(const item of comments){const key=item.sourceGroup+"\u0000"+normalizeComment(item.text);duplicateCounts.set(key,(duplicateCounts.get(key)??0)+1);}
  for(const item of comments){const key=item.sourceGroup+"\u0000"+normalizeComment(item.text);item.duplicateCount=duplicateCounts.get(key)??1;}
  return comments;
}

export function normalizeComment(value){
  return String(value).normalize("NFKC").toLowerCase().replace(/[\u200B-\u200D\u2060\uFEFF]/gu,"").replace(/\s+/gu," ").trim();
}

export function inspectText(value){
  const text=String(value);
  const segmenter=typeof Intl.Segmenter==="function"?new Intl.Segmenter("und",{granularity:"grapheme"}):null;
  const parts=segmenter?Array.from(segmenter.segment(text),part=>part.segment):Array.from(text);
  const emoji=parts.filter(part=>/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(part));
  const compact=parts.filter(part=>!/^\s+$/u.test(part));
  return {emojiCount:emoji.length,emojiShare:emoji.length/Math.max(1,compact.length),emojiOnly:emoji.length>0&&emoji.length===compact.length};
}

export function exportLabelCsv(comments){
  const rows=[["row_index","source_group","language","label","reasons","comment_text_base64"].join(",")];
  for(const item of comments){
    if(!item.label)continue;
    const bytes=new TextEncoder().encode(item.text);let binary="";
    for(let offset=0;offset<bytes.length;offset+=0x8000)binary+=String.fromCharCode(...bytes.subarray(offset,offset+0x8000));
    const encoded=btoa(binary);
    const fields=[String(item.rowIndex),item.sourceGroup,item.language,item.label,item.reasons.join(";"),encoded];
    rows.push(fields.map(quoteCsv).join(","));
  }
  return rows.join("\r\n")+"\r\n";
}
function quoteCsv(value){
  let text=String(value??"");
  if(/^\s*[=+\-@]/u.test(text))text="'"+text;
  return '"'+text.replace(/"/gu,'""')+'"';
}

export function filterComments(comments,filter,query=""){
  const search=query.trim().toLowerCase();
  return comments.filter(item=>{
    if(filter==="unlabelled"&&item.label)return false;
    if(filter==="emoji"&&item.emojiCount===0)return false;
    if(filter==="emoji-dense"&&item.emojiCount<3&&item.emojiShare<0.15)return false;
    if(filter==="repeated"&&item.duplicateCount<2)return false;
    if(search&&!(item.text+" "+item.sourceGroup+" "+item.language).toLowerCase().includes(search))return false;
    return true;
  });
}
