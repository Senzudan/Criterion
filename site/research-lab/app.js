import {MAX_FILE_BYTES,parseCsv,exportLabelCsv,filterComments} from "./logic.mjs";
const REASONS=[
["repeated_copy","Repeated copy"],["self_promotion","Unrelated self-promotion"],["financial_solicitation","Financial / coin solicitation"],
["off_platform_contact","Off-platform contact invitation"],["impersonation","Creator / brand impersonation"],
["engagement_bait","Engagement bait"],["emoji_reaction","Normal emoji reaction"],
["meme_or_community_phrase","Meme / community phrase"],["ordinary_discussion","Ordinary discussion"],
["useful_link","Relevant / useful link"],["legitimate_promotion","Legitimate promotion"],
["language_uncertain","Language / context uncertain"],["other","Other"]];
const fileInput=document.getElementById("file"),status=document.getElementById("status"),workspace=document.getElementById("workspace");
const filterInput=document.getElementById("filter"),searchInput=document.getElementById("search");
const rowNumber=document.getElementById("row-number"),sourceGroup=document.getElementById("source-group"),language=document.getElementById("language");
const commentText=document.getElementById("comment-text"),evidence=document.getElementById("evidence"),reasonList=document.getElementById("reason-list");
const labelProgress=document.getElementById("label-progress"),count=document.getElementById("count"),exportStatus=document.getElementById("export-status");
const labelButtons=Array.from(document.querySelectorAll("[data-label]"));
let comments=[],visible=[],currentIndex=0;
function makeTag(value){const tag=document.createElement("span");tag.textContent=value;return tag;}
function setStatus(message,isError=false){status.textContent=message;status.style.color=isError?"#8c3b32":"#315f4b";}
function updateProgress(){
 const labelled=comments.filter(item=>item.label).length;
 labelProgress.textContent=labelled+" labelled · "+(comments.length-labelled)+" remaining";
 exportStatus.textContent=labelled?labelled+" labels are held in this tab's memory. Export them before closing.":"No labels yet. Labels stay in memory until you export them.";
}
function rebuildVisible(){
 visible=filterComments(comments,filterInput.value,searchInput.value);
 visible.sort((left,right)=>{
  if(filterInput.value==="unlabelled"&&Boolean(left.label)!==Boolean(right.label))return left.label?1:-1;
  return left.rowIndex-right.rowIndex;
 });
 currentIndex=Math.min(currentIndex,Math.max(0,visible.length-1));
 count.textContent=visible.length+" matching comments · "+comments.length+" loaded";
 renderCurrent();
}
function renderReasons(item){
 reasonList.replaceChildren();
 for(const [code,title] of REASONS){
  const button=document.createElement("button");button.type="button";button.className="reason-button";button.textContent=title;
  button.setAttribute("aria-pressed",String(item.reasons.includes(code)));
  button.addEventListener("click",()=>{
   item.reasons=item.reasons.includes(code)?item.reasons.filter(value=>value!==code):[...item.reasons,code];
   renderReasons(item);updateProgress();
  });
  reasonList.append(button);
 }
}
function renderCurrent(){
 const item=visible[currentIndex];
 if(!item){
  rowNumber.textContent="No matching comments";sourceGroup.textContent="";language.textContent="";
  commentText.textContent="Change the filter or search query to see another group.";
  evidence.replaceChildren();reasonList.replaceChildren();labelButtons.forEach(button=>button.setAttribute("aria-pressed","false"));
  document.getElementById("previous").disabled=true;document.getElementById("next").disabled=true;return;
 }
 rowNumber.textContent="Imported row "+item.rowIndex;sourceGroup.textContent="Source group: "+item.sourceGroup;
 language.textContent=item.language?"Language: "+item.language:"Language: not supplied";commentText.textContent=item.text;
 evidence.replaceChildren(makeTag(item.emojiCount+" emoji"),makeTag(item.emojiOnly?"emoji-only":"text + emoji"),
 makeTag(Math.round(item.emojiShare*100)+"% emoji share"),
 makeTag(item.duplicateCount>1?item.duplicateCount+" identical copies in this source group":"no exact copy in this file"));
 labelButtons.forEach(button=>button.setAttribute("aria-pressed",String(item.label===button.dataset.label)));
 renderReasons(item);document.getElementById("previous").disabled=currentIndex<=0;
 document.getElementById("next").disabled=currentIndex>=visible.length-1;updateProgress();
}
async function loadFile(file){
 if(!file)return;
 if(file.size>MAX_FILE_BYTES){setStatus("File exceeds the 10 MB limit. Create a smaller, rights-cleared sample.",true);fileInput.value="";return;}
 try{
  comments=parseCsv(await file.text());currentIndex=0;workspace.hidden=false;
  setStatus("Loaded "+comments.length+" comments into this tab. No file was uploaded or saved.");rebuildVisible();
 }catch(error){comments=[];workspace.hidden=true;setStatus(error instanceof Error?error.message:"Could not parse the CSV.",true);}
}
fileInput.addEventListener("change",()=>void loadFile(fileInput.files?.[0]));
filterInput.addEventListener("change",()=>{currentIndex=0;rebuildVisible();});
searchInput.addEventListener("input",()=>{currentIndex=0;rebuildVisible();});
document.getElementById("previous").addEventListener("click",()=>{currentIndex=Math.max(0,currentIndex-1);renderCurrent();});
document.getElementById("next").addEventListener("click",()=>{currentIndex=Math.min(visible.length-1,currentIndex+1);renderCurrent();});
labelButtons.forEach(button=>button.addEventListener("click",()=>{
 const item=visible[currentIndex];if(!item)return;item.label=button.dataset.label;renderCurrent();
}));
document.getElementById("export").addEventListener("click",()=>{
 const labelled=comments.filter(item=>item.label);
 if(!labelled.length){exportStatus.textContent="Label at least one comment before exporting.";return;}
 const blob=new Blob([exportLabelCsv(labelled)],{type:"text/csv;charset=utf-8"});
 const url=URL.createObjectURL(blob),anchor=document.createElement("a");
 anchor.href=url;anchor.download="criterion-labelled-comments.csv";document.body.append(anchor);anchor.click();anchor.remove();URL.revokeObjectURL(url);
 exportStatus.textContent="Downloaded "+labelled.length+" labelled rows. Comment text is UTF-8 Base64 encoded to avoid spreadsheet formula execution.";
});
document.getElementById("clear").addEventListener("click",()=>{
 comments=[];visible=[];currentIndex=0;fileInput.value="";workspace.hidden=true;
 filterInput.value="unlabelled";searchInput.value="";setStatus("Workspace cleared. No comments or labels were saved.");
});
