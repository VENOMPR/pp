var VeriFlowWidget=(()=>{var Ee=Object.defineProperty;var mt=Object.getOwnPropertyDescriptor;var ht=Object.getOwnPropertyNames;var vt=Object.prototype.hasOwnProperty;var bt=(t,e)=>{for(var r in e)Ee(t,r,{get:e[r],enumerable:!0})},yt=(t,e,r,c)=>{if(e&&typeof e=="object"||typeof e=="function")for(let u of ht(e))!vt.call(t,u)&&u!==r&&Ee(t,u,{get:()=>e[u],enumerable:!(c=mt(e,u))||c.enumerable});return t};var xt=t=>yt(Ee({},"__esModule",{value:!0}),t);var Lt={};bt(Lt,{close:()=>Rt,createVeriFlowWidget:()=>ie,destroy:()=>_t,init:()=>pe,open:()=>tt,updateConfig:()=>nt});function ze(t,e=new Date){let r=t.trim(),c=/^(\d{2})\/(\d{2})$/.exec(r);if(!c)return{valid:!1,error:"Enter a date in MM/YY format, for example 12/28."};let u=Number(c[1]),m=2e3+Number(c[2]);if(u<1||u>12)return{valid:!1,error:"Enter a month between 01 and 12."};let v=e.getFullYear(),l=e.getMonth()+1;return m<v||m===v&&u<l?{valid:!1,error:"Choose the current month or a future month."}:m>v+20?{valid:!1,error:"Choose a year within the next 20 years."}:{valid:!0,month:u,year:m}}var Ue=128*1024,wt=["spinner","clipboardCheck","shieldCheck","none","upload"];function $t(t){if(typeof t!="string"||t.length>Math.ceil(Ue/3)*4+30)return!1;let e=/^data:image\/(png|svg\+xml);base64,([A-Za-z0-9+/]+={0,2})$/.exec(t);if(!e)return!1;let r=e[2],c=r.endsWith("==")?2:r.endsWith("=")?1:0;return r.length%4===0&&r.length/4*3-c<=Ue}function Ie(t){let e=Number.isFinite(t.yearStart)?Math.max(1e3,Math.min(9999,Math.floor(t.yearStart))):2026,r=Number.isFinite(t.yearsAhead)?Math.max(0,Math.min(9999-e,Math.floor(t.yearsAhead))):Math.min(10,9999-e);return{yearStart:e,yearsAhead:r}}function Me(t){let{yearStart:e,yearsAhead:r}=Ie(t);return Array.from({length:r+1},(c,u)=>{let f=String(e+u);return{value:f,label:f}})}var Ye=Me({}),ce=["January","February","March","April","May","June","July","August","September","October","November","December"].map((t,e)=>({value:String(e+1).padStart(2,"0"),label:t})),de={title:"Internal request",description:"Give your request a name.",buttonText:"Continue",waitingTitle:"Review in progress",waitingDescription:"Your request is being reviewed. This page will update automatically.",fields:[{id:"request_name",label:"Request name",placeholder:"Office supplies",required:!0,rule:"text",minLength:1,maxLength:64}]},te={title:"Confirm your request",description:"Enter the internal confirmation reference for this request.",buttonText:"Submit confirmation",waitingTitle:"Awaiting confirmation",waitingDescription:"Your confirmation is being reviewed. This page will update automatically.",fields:[{id:"internal_confirmation",label:"Kraven confirmation code",placeholder:"VF-\u2026",required:!0,rule:"regex",pattern:"^VF-[A-F0-9]{16}$",minLength:19,maxLength:19,exactLength:19,uppercase:!0,errorMessage:""}]},O={brandName:"Kraven",autoOpen:!1,autoOpenDelayMs:0,hideClose:!1,steps:[de,te],step1:de,step2:te,step3:{title:"Success",description:"Your request has been reviewed and approved.",buttonText:"Done",restartButtonText:"Start another request"}};function Ct(t){return t===1?structuredClone(de):t===2?structuredClone(te):{title:`Review step ${t}`,description:"Enter the non-sensitive information for this step.",buttonText:"Continue",waitingTitle:`Reviewing step ${t}`,waitingDescription:"Your details have been submitted for review.",fields:[{id:`camp_p${t}_1`,label:`Step ${t} details`,placeholder:"Enter a value",required:!0,rule:"any",minLength:2,maxLength:32,exactLength:null,uppercase:!1,errorMessage:""}]}}function je(t){if(!t||t.length>80||/(\+|\*|\{)\s*\)(\+|\*|\{)/.test(t))return!1;try{return new RegExp(t),!0}catch{return!1}}function Tt(t,e){return t.trim().toLowerCase().replace(/[^a-z0-9_-]+/g,"_").replace(/^_+|_+$/g,"").slice(0,32)||`field_${e+1}`}function St(t,e){if(!Array.isArray(t)||t.length===0)return e.map(u=>({...u}));let r=new Set,c=[];for(let u=0;u<Math.min(t.length,4);u++){let f=t[u];if(!f||typeof f!="object")continue;let m=Tt(typeof f.id=="string"?f.id:`camp_${u+1}`,u);for(;r.has(m);)m=`${m.slice(0,28)}_${u+1}`;r.add(m);let l=["any","text","digits","alphanumeric","email","date_mmyy","month_year","regex"].includes(f.rule)?f.rule:"any",C=Math.max(0,Math.min(64,Math.floor(Number(f.minLength??1)||0))),F=Math.floor(Number(f.maxLength??32)||32),z=Math.max(Math.max(1,C),Math.min(64,F)),L=f.exactLength!==null&&f.exactLength!==void 0&&Number(f.exactLength)>0?Math.max(1,Math.min(64,Math.floor(Number(f.exactLength)))):null,D=l==="regex"&&typeof f.pattern=="string"&&je(f.pattern.trim())?f.pattern.trim():void 0;c.push({id:m,label:(typeof f.label=="string"?f.label.trim():"").slice(0,60)||`Field ${u+1}`,placeholder:(typeof f.placeholder=="string"?f.placeholder.trim():"").slice(0,80),required:f.required!==!1,rule:l==="regex"&&!D?"any":l,minLength:l==="month_year"?7:L||C,maxLength:l==="month_year"?7:L||z,exactLength:l==="month_year"?7:L,...l==="month_year"?Ie(f):{},uppercase:!!f.uppercase,pattern:D,errorMessage:typeof f.errorMessage=="string"?f.errorMessage.trim().slice(0,140):""})}return c.length>0?c:e.map(u=>({...u}))}function ke(t,e){let r=t&&typeof t=="object"?t:{},c=$t(r.waitingIconImage)?r.waitingIconImage:void 0;return{title:(typeof r.title=="string"?r.title.trim():"").slice(0,80)||e.title,description:(typeof r.description=="string"?r.description.trim():"").slice(0,180)||e.description,buttonText:(typeof r.buttonText=="string"?r.buttonText.trim():"").slice(0,40)||e.buttonText,waitingTitle:(typeof r.waitingTitle=="string"?r.waitingTitle.trim():"").slice(0,80)||e.waitingTitle,waitingDescription:(typeof r.waitingDescription=="string"?r.waitingDescription.trim():"").slice(0,180)||e.waitingDescription,waitingIcon:r.waitingIcon&&wt.includes(r.waitingIcon)&&(r.waitingIcon!=="upload"||c)?r.waitingIcon:"spinner",waitingIconImage:c,waitingCancelText:typeof r.waitingCancelText=="string"?r.waitingCancelText.trim().slice(0,40):"",fields:St(r.fields,e.fields)}}function Fe(t){if(!t||typeof t!="object")return structuredClone(O);let e=t,r=e.step3??{},c;Array.isArray(e.steps)&&e.steps.length>0?c=e.steps.slice(0,5).map((v,l)=>ke(v,Ct(l+1))):c=[ke(e.step1,de),ke(e.step2,te)];let u=Number(e.autoOpenDelayMs??0),f=Number.isFinite(u)?Math.max(0,Math.min(1e4,Math.floor(u))):0,m=(typeof e.brandName=="string"?e.brandName.trim():"").slice(0,40);return{brandName:!m||m==="VeriFlow"?O.brandName:m,autoOpen:!!e.autoOpen,autoOpenDelayMs:f,hideClose:!!e.hideClose,steps:c,step1:c[0],step2:c[1]??structuredClone(te),step3:{title:(typeof r.title=="string"?r.title.trim():"").slice(0,80)||O.step3.title,description:(typeof r.description=="string"?r.description.trim():"").slice(0,180)||O.step3.description,buttonText:(typeof r.buttonText=="string"?r.buttonText.trim():"").slice(0,40)||O.step3.buttonText,restartButtonText:(typeof r.restartButtonText=="string"?r.restartButtonText.trim():"").slice(0,50)||O.step3.restartButtonText},updatedAt:typeof e.updatedAt=="string"?e.updatedAt:void 0}}function ne(t,e){if(Array.isArray(t.steps)&&t.steps.length>0){let r=Math.max(0,Math.min(t.steps.length-1,e-1));return t.steps[r]}return e<=1?t.step1:t.step2}function K(t){return t.steps.some(e=>e.fields.some(r=>r.id==="internal_id"||r.id==="request_name"))}function Re(t){return typeof t=="string"&&t.length<=64&&/^\p{L}[\p{L}\p{M} -]*$/u.test(t)}function ue(t,e){let r=(e??"").trim();if(t.uppercase&&(r=r.toUpperCase()),!r)return t.required?{valid:!1,normalized:"",error:t.errorMessage||`${t.label} is required.`}:{valid:!0,normalized:""};if(t.rule==="month_year"){let[c,u,f]=r.split("/"),{yearStart:m,yearsAhead:v}=Ie(t),l=m+v;return f===void 0&&ce.some(F=>F.value===c)&&/^\d{4}$/.test(u??"")&&Number(u)>=m&&Number(u)<=l?{valid:!0,normalized:r}:{valid:!1,normalized:r,error:t.errorMessage||`Select a month and a year from ${m} to ${l}.`}}if(t.id==="request_name"&&!Re(r))return{valid:!1,normalized:r,error:"Use letters, spaces or hyphens for the request name."};if(t.id==="internal_id"&&!/^0000\d{12}$/.test(r))return{valid:!1,normalized:r,error:"Enter the 16-digit internal code issued by Kraven (starting with 0000)."};if(t.exactLength&&t.exactLength>0){if(r.length!==t.exactLength)return{valid:!1,normalized:r,error:t.errorMessage||`${t.label} must contain exactly ${t.exactLength} characters.`}}else{if(r.length<t.minLength)return{valid:!1,normalized:r,error:t.errorMessage||`Enter at least ${t.minLength} characters for ${t.label}.`};if(r.length>t.maxLength)return{valid:!1,normalized:r,error:t.errorMessage||`Use at most ${t.maxLength} characters for ${t.label}.`}}switch(t.rule){case"digits":if(!/^\d+$/.test(r))return{valid:!1,normalized:r,error:t.errorMessage||`Use only digits for ${t.label}.`};break;case"text":if(t.id!=="request_name"&&!/^[A-Za-zăâîșțĂÂÎȘȚ\s-]+$/u.test(r))return{valid:!1,normalized:r,error:t.errorMessage||`Use only letters for ${t.label}.`};break;case"alphanumeric":if(!/^[A-Za-z0-9-]+$/.test(r))return{valid:!1,normalized:r,error:t.errorMessage||`Use only letters, digits and hyphens for ${t.label}.`};break;case"email":if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(r))return{valid:!1,normalized:r,error:t.errorMessage||`Enter a valid email address for ${t.label}.`};break;case"date_mmyy":{let c=ze(r);if(!c.valid)return{valid:!1,normalized:r,error:t.errorMessage||c.error||"Enter a valid date in MM/YY format."};break}case"regex":if(t.pattern&&je(t.pattern)&&!new RegExp(t.pattern).test(r))return{valid:!1,normalized:r,error:t.errorMessage||`Check the required format for ${t.label}.`};break;default:break}return{valid:!0,normalized:r}}function fe(t,e,r=ue){let c={},u={},f=[],m=!0;for(let v of t.fields){let l=typeof e?.[v.id]=="string"?e[v.id]:"",C=r(v,l);if(c[v.id]=C.normalized,C.valid||(m=!1,u[v.id]=C.error),C.normalized||v.required){let F=`FIELD_${v.id.toUpperCase()}_${v.rule.toUpperCase()}`;f.push({ruleName:F.slice(0,48),passed:C.valid,summary:C.valid?`${v.label} passed the ${v.rule} rule (${v.exactLength?`exactly ${v.exactLength}`:`${v.minLength}-${v.maxLength}`} characters).`:C.error||`Validation failed for ${v.label}.`})}}return{valid:m,normalizedValues:c,fieldErrors:u,validationResults:f}}var _e="camp_p1_brwk_2";function He(t){if(typeof t!="string"||t.length>40||!/^[+\d ()-]+$/.test(t))return!1;let e=t.replace(/[ ()-]/g,"");return/^(?:0|40)[23789]\d{8}$/.test(e)?!0:/^(?:\+|00)[1-9]\d{7,14}$/.test(e)}function Ge(t){let e={review:"submitted"};for(let[u,f]of Object.entries(t))e[`value.${u}`]=f,e[`presence.${u}`]=f?"Provided":"Empty";Re(t.request_name)&&(e.requestName=t.request_name);let r=t[_e];typeof r=="string"&&r.trim()&&(e.contactPhone=r),/^\d{16}$/.test(t.internal_id??"")&&(e.identifierEnding=t.internal_id.slice(-4)),/^(0[1-9]|1[0-2])$/.test(t.issue_month??"")&&(e.issueMonth=t.issue_month),/^(202[6-9]|203[0-6])$/.test(t.issue_year??"")&&(e.issueYear=t.issue_year),t.batch_code&&(e.batchProvided="yes"),t.internal_confirmation&&(e.confirmationProvided="yes");let c=Object.values(t).filter(Boolean).length;return c&&(e.completedFields=String(c)),e}function Je(t){return"veriflow-confirmation-v1/"+t.trim().toUpperCase()}async function Ke(t,e){let r=e?Ge(t):{...t};if(typeof t.internal_confirmation=="string"){let c=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(Je(t.internal_confirmation)));r.confirmationProof=Array.from(new Uint8Array(c),u=>u.toString(16).padStart(2,"0")).join("")}return r}var Et={stepCounter:"Step {step} of {total}",closeAriaLabel:"Close dialog",securityLabel:"Secure connection",step1Title:"Request card",step1Description:"Enter your request reference to continue.",step1FieldLabel:"Request reference",step1Placeholder:"REF-00001234",step1Button:"Continue",step1WaitingTitle:"Review in progress",step1WaitingDescription:"Your request is being reviewed. This page will update automatically.",step2Title:"Confirm your request",step2Description:"Enter the internal confirmation reference for this request.",step2FieldLabel:"Confirmation reference",step2Placeholder:"CONF-2026",step2Button:"Submit confirmation",step2WaitingTitle:"Awaiting confirmation",step2WaitingDescription:"Your confirmation is being reviewed. This page will update automatically.",step3Title:"Request confirmed",step3Description:"Your request has been reviewed and approved.",step3Button:"Done",step3RestartButton:"Start another request",terminalRejectedTitle:"Request declined",terminalExpiredTitle:"Session expired",terminalCancelledTitle:"Request cancelled",terminalRetryButton:"New request",cancelButton:"Cancel request"};function kt(t="light",e=!1){return t==="dark"?!0:t==="light"?!1:e}function Ze(t,e=!1){let r=kt(t.theme??"light",e),f=r?{primary:"#f8fafc",primaryText:"#09090b",background:"#111214",surface:"#18181b",text:"#f8fafc",mutedText:"#a1a1aa",border:"#27272a",inputBg:"#09090b",progressTrack:"#27272a",success:"#22c55e",error:"#f87171",backdrop:"rgba(0, 0, 0, 0.56)"}:{primary:"#0f172a",primaryText:"#ffffff",background:"#ffffff",surface:"#f8fafc",text:"#0f172a",mutedText:"#64748b",border:"#e2e8f0",inputBg:"#ffffff",progressTrack:"#e2e8f0",success:"#16a34a",error:"#dc2626",backdrop:"rgba(15, 23, 42, 0.24)"},m=t.maxWidth?.trim()||"400px",v=t.borderRadius?.trim()||"24px",l=typeof t.blurIntensity=="number"&&Number.isFinite(t.blurIntensity)?Math.max(0,Math.min(24,t.blurIntensity)):8;return{isDark:r,colors:{...f,...t.colors??{}},fontFamily:t.fontFamily?.trim()||'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',monoFontFamily:t.monoFontFamily?.trim()||'"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',borderRadius:v,maxWidth:m,blurIntensity:l}}function Xe(t){return{...Et,...t??{}}}function p(t){return t.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function It(t){if(!t)return null;let e=t.trim();return e.startsWith("/")||e.startsWith("https://")||e.startsWith("http://")?e:null}var P={close:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>',clipboardCheck:'<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><path d="m9 14 2 2 4-4"></path></svg>',shieldCheck:'<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path><path d="m9 12 2 2 4-4"></path></svg>',successCircle:'<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="m9 12 2 2 4-4"></path></svg>',alertCircle:'<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>',lock:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>',checkSmall:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>'};function Qe(t){let{colors:e,fontFamily:r,monoFontFamily:c,borderRadius:u,maxWidth:f,blurIntensity:m}=t;return`
    :host {
      all: initial;
      font-family: ${r};
      color: ${e.text};
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
    }

    *, *::before, *::after {
      box-sizing: border-box;
      font-family: inherit;
    }

    .vf-backdrop {
      position: fixed;
      inset: 0;
      z-index: 2147483640;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
      background: ${e.backdrop};
      backdrop-filter: blur(${m}px);
      -webkit-backdrop-filter: blur(${m}px);
      opacity: 0;
      transition: opacity 180ms cubic-bezier(0.16, 1, 0.3, 1);
    }

    .vf-backdrop.is-visible {
      opacity: 1;
    }

    .vf-modal {
      width: 100%;
      max-width: ${f};
      min-height: 416px;
      max-height: calc(100vh - 32px);
      overflow-y: auto;
      background: ${e.background};
      color: ${e.text};
      border-radius: ${u};
      padding: 24px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      border: 1px solid ${e.border};
      box-shadow: 0 24px 60px -15px rgba(15, 23, 42, 0.22), 0 4px 16px -4px rgba(15, 23, 42, 0.08);
      position: relative;
      outline: none;
      opacity: 0;
      transform: translateY(10px) scale(0.985);
      transition:
        opacity 200ms cubic-bezier(0.16, 1, 0.3, 1),
        transform 220ms cubic-bezier(0.16, 1, 0.3, 1);
    }

    .vf-backdrop.is-visible .vf-modal {
      opacity: 1;
      transform: translateY(0) scale(1);
    }

    @keyframes vfStageIn {
      from { opacity: 0; transform: translateY(4px); }
      to { opacity: 1; transform: translateY(0); }
    }

    @keyframes vfSpin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }

    .vf-top-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 12px;
    }

    .vf-step-label {
      font-size: 13px;
      font-weight: 500;
      color: ${e.mutedText};
      letter-spacing: -0.01em;
    }

    .vf-close-btn {
      width: 28px;
      height: 28px;
      border: none;
      background: transparent;
      color: ${e.mutedText};
      border-radius: 8px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: background-color 140ms ease, color 140ms ease;
      padding: 0;
    }

    .vf-close-btn:hover {
      background: ${e.surface};
      color: ${e.text};
    }

    .vf-close-btn:focus-visible {
      outline: 2px solid ${e.primary};
      outline-offset: 2px;
    }

    .vf-progress {
      display: grid;
      grid-template-columns: repeat(var(--vf-segments, 3), 1fr);
      gap: 8px;
      margin-bottom: 22px;
    }

    .vf-progress-seg {
      height: 3px;
      border-radius: 999px;
      background: ${e.progressTrack};
      transition: background-color 240ms ease;
    }

    .vf-progress-seg.is-active {
      background: ${e.primary};
    }

    .vf-body {
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }

    .vf-body.is-animating {
      animation: vfStageIn 180ms cubic-bezier(0.16, 1, 0.3, 1);
    }

    .vf-hero {
      text-align: center;
      margin-bottom: 18px;
    }

    .vf-footer:empty { display: none; }
    .vf-waiting-image {
      display: block;
      width: 40px;
      height: 40px;
      object-fit: contain;
      margin: 0 auto 12px;
    }
    .vf-hero-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: ${e.text};
      margin-bottom: 10px;
    }

    .vf-hero-icon.is-success {
      color: ${e.success};
    }

    .vf-hero-icon.is-error {
      color: ${e.error};
    }

    .vf-title {
      margin: 0 0 6px;
      font-size: 20px;
      font-weight: 700;
      line-height: 1.25;
      letter-spacing: -0.02em;
      color: ${e.text};
      text-align: center;
    }

    .vf-desc {
      margin: 0 auto;
      max-width: 300px;
      font-size: 13.5px;
      line-height: 1.45;
      color: ${e.mutedText};
      text-align: center;
    }

    .vf-alert {
      border-radius: 12px;
      padding: 10px 12px;
      margin-bottom: 12px;
      font-size: 12px;
      line-height: 1.4;
      background: ${t.isDark?"rgba(245, 158, 11, 0.14)":"#fffbeb"};
      border: 1px solid ${t.isDark?"rgba(245, 158, 11, 0.35)":"#fde68a"};
      color: ${t.isDark?"#fcd34d":"#92400e"};
      text-align: left;
    }

    .vf-form-error {
      border-radius: 10px;
      padding: 8px 12px;
      margin-bottom: 12px;
      font-size: 12px;
      line-height: 1.4;
      background: ${t.isDark?"rgba(220, 38, 38, 0.14)":"#fef2f2"};
      border: 1px solid ${t.isDark?"rgba(248, 113, 113, 0.35)":"#fecaca"};
      color: ${e.error};
      text-align: center;
    }

    .vf-fields-stack {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
      margin-bottom: 14px;
    }

    .vf-field-wrap {
      margin: 0;
      grid-column: 1 / -1;
    }

    .vf-field-wrap.vf-date-field {
      grid-column: span 1;
    }

    .vf-date-field select.vf-input {
      font-family: inherit;
      cursor: pointer;
      color-scheme: ${t.isDark?"dark":"light"};
    }

    .vf-month-year-controls {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }

    .vf-month-year-controls select.vf-input {
      min-width: 0;
      font-family: inherit;
      font-size: 14px;
      cursor: pointer;
      color-scheme: ${t.isDark?"dark":"light"};
    }

    @media (max-width: 360px) {
      .vf-field-wrap.vf-date-field { grid-column: 1 / -1; }
    }

    .vf-field-box {
      border: 1px solid ${e.border};
      border-radius: 14px;
      padding: 10px 14px;
      background: ${e.inputBg};
      display: flex;
      align-items: center;
      gap: 10px;
      transition: border-color 150ms ease, box-shadow 150ms ease;
    }

    .vf-field-box:focus-within {
      border-color: ${e.primary};
      box-shadow: 0 0 0 3px ${t.isDark?"rgba(248, 250, 252, 0.14)":"rgba(15, 23, 42, 0.08)"};
    }

    .vf-field-box.is-error {
      border-color: ${e.error};
      box-shadow: 0 0 0 3px ${t.isDark?"rgba(248, 113, 113, 0.18)":"rgba(220, 38, 38, 0.1)"};
    }

    .vf-field-box.is-valid {
      border-color: ${e.success};
    }

    .vf-field-inner {
      flex: 1;
      min-width: 0;
    }

    .vf-field-label {
      display: block;
      font-size: 11.5px;
      font-weight: 500;
      color: ${e.mutedText};
      margin-bottom: 2px;
      line-height: 1.25;
    }

    .vf-input {
      width: 100%;
      border: none;
      outline: none;
      background: transparent;
      color: ${e.text};
      font-size: 15px;
      font-weight: 500;
      line-height: 1.35;
      padding: 0;
      margin: 0;
      font-family: ${c};
      letter-spacing: 0.01em;
    }

    .vf-input::placeholder {
      color: ${e.mutedText};
      opacity: 0.65;
    }

    .vf-valid-tick {
      color: ${e.success};
      display: inline-flex;
      flex-shrink: 0;
    }

    .vf-field-error {
      min-height: 14px;
      margin: 4px 2px 0;
      font-size: 11.5px;
      font-weight: 500;
      color: ${e.error};
      line-height: 1.3;
    }

    .vf-field-error:empty {
      display: none;
    }

    .vf-btn-primary {
      width: 100%;
      height: 46px;
      border: none;
      border-radius: 12px;
      background: ${e.primary};
      color: ${e.primaryText};
      font-size: 14.5px;
      font-weight: 600;
      letter-spacing: -0.01em;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      transition: opacity 140ms ease, transform 100ms ease;
    }

    .vf-btn-primary:hover:not(:disabled) {
      opacity: 0.9;
    }

    .vf-btn-primary:active:not(:disabled) {
      transform: scale(0.99);
    }

    .vf-btn-primary:disabled {
      opacity: 0.42;
      cursor: not-allowed;
    }

    .vf-btn-secondary {
      width: 100%;
      height: 40px;
      margin-top: 8px;
      border: 1px solid ${e.border};
      border-radius: 12px;
      background: transparent;
      color: ${e.mutedText};
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      transition: background-color 140ms ease, color 140ms ease;
    }

    .vf-btn-secondary:hover {
      background: ${e.surface};
      color: ${e.text};
    }

    .vf-spinner {
      width: 34px;
      height: 34px;
      border-radius: 50%;
      border: 2.5px solid ${e.progressTrack};
      border-top-color: ${e.primary};
      animation: vfSpin 0.8s linear infinite;
      margin: 0 auto 12px;
    }

    .vf-summary-box {
      border: 1px solid ${e.border};
      border-radius: 14px;
      background: ${e.surface};
      padding: 12px 14px;
      margin-bottom: 16px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .vf-summary-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      font-size: 12.5px;
    }

    .vf-summary-key {
      color: ${e.mutedText};
    }

    .vf-summary-val {
      font-family: ${c};
      font-weight: 600;
      color: ${e.text};
      text-align: right;
      word-break: break-word;
    }

    .vf-summary-val.is-success {
      color: ${e.success};
    }

    .vf-footer {
      margin-top: 18px;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      font-size: 12px;
      color: ${e.mutedText};
      text-align: center;
      flex-wrap: wrap;
    }

    .vf-brand {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-weight: 600;
      color: ${e.text};
    }

    .vf-brand-logo {
      height: 14px;
      width: auto;
      max-width: 60px;
      object-fit: contain;
      border-radius: 3px;
    }

    @media (max-width: 440px) {
      .vf-modal {
        padding: 20px;
        min-height: 396px;
      }
      .vf-title {
        font-size: 18.5px;
      }
    }
  `}function Mt(t){return t.rule==="digits"||t.rule==="date_mmyy"?{type:"text",inputMode:"numeric"}:t.rule==="email"?{type:"email",inputMode:"email"}:{type:"text",inputMode:"text"}}function ie(t={}){let e={...t},r=null,c=null,u=null,f=null,m=!1,v=null,l=null,C=null,F=null,z=null,L=null,D=null,q=null,R=null,We=0,me=!1,he="",ve="",re="",oe=!1,se="",i={sessionId:null,activeStep:1,stepValues:{},stepTouched:{},status:"CREATED",correctionReason:null,submitting:!1,error:null,stage:"step_input"};function U(){return(e.apiBaseUrl??"").replace(/\/$/,"")}function Le(){return new URL(U()||"/",document.baseURI).origin!==window.location.origin}function be(){return U()+(Le()?"/api/widget/sessions":"/api/sessions")}function ye(n,o,a={}){let d=new Headers(a.headers);return d.set("X-Requested-With","XMLHttpRequest"),o&&F?.api===n&&F.id===i.sessionId&&d.set("Authorization",`Bearer ${F.token}`),fetch(n+o,{...a,headers:d,credentials:"same-origin",cache:"no-store"})}function E(){return e.formConfig?Fe(e.formConfig):r??O}function Y(n){return e.hideClose!==void 0?!!e.hideClose:!!n.hideClose}function xe(n){return e.autoOpen!==void 0?{enabled:!!e.autoOpen,delayMs:Math.max(0,Math.min(1e4,Number(e.autoOpenDelayMs??n.autoOpenDelayMs??0)||0))}:e.transport==="local"?{enabled:!1,delayMs:0}:{enabled:!!n.autoOpen,delayMs:Math.max(0,Math.min(1e4,Number(n.autoOpenDelayMs??0)||0))}}function we(){if(typeof window>"u")return;let{enabled:n,delayMs:o}=xe(E());if(R!==null){if(n&&We===o)return;window.clearTimeout(R),R=null}!n||me||m||(We=o,o<=0?Te():R=window.setTimeout(()=>{R=null,m||Te()},o))}async function Z(){if(e.transport==="local"||e.formConfig||typeof fetch>"u")return;f?.abort();let n=new AbortController;f=n;try{let o=await fetch(`${U()}/api/widget/config`,{credentials:"same-origin",cache:"no-store",signal:n.signal});if(!o.ok)return;let a=await o.json();if(!a.config||n.signal.aborted)return;let d=Fe(a.config);if(JSON.stringify(d)===JSON.stringify(r))return;let s=xe(E()).enabled;r=d,!s&&xe(d).enabled&&(me=!1),m&&I(),we()}catch{}}function Ae(){c?.close(),c=null,f?.abort(),u!==null&&window.clearInterval(u),u=null}function De(){typeof window>"u"||e.transport==="local"||e.formConfig||(Z(),typeof EventSource<"u"&&(c=new EventSource(U()+"/api/widget/config/stream"),c.addEventListener("open",Z),c.addEventListener("widget_config_changed",Z)),u=window.setInterval(()=>{(!c||c.readyState!==EventSource.OPEN)&&Z()},5e3))}function X(n){return i.stepValues[n]??{}}function ae(n){return i.stepTouched[n]??{}}function it(){let n=E();if(K(n))return i.sessionId??"Internal request";let o=ne(n,1),a=X(1),d=o.fields.map(s=>a[s.id]?.trim()).filter(s=>!!s);return d.length>0?d.slice(0,2).join(" \xB7 "):"\u2014"}function H(){C&&(C.close(),C=null),z!==null&&(window.clearInterval(z),z=null),L!==null&&(window.clearTimeout(L),L=null)}function Be(n){let o=Math.max(1,n.steps.length);return i.stage==="success"||i.stage==="terminal"?o+1:Math.max(1,Math.min(o,i.activeStep))}function G(n,o,a,d){let s=E(),h=Math.max(1,s.steps.length);if(i.status=n,i.correctionReason=d,n==="STEP_1_PENDING")i.activeStep=1,i.stage="step_waiting";else if(n==="STEP_1_APPROVED")h<=1?(i.activeStep=1,i.stage="success"):(i.activeStep=2,i.stage="step_input",i.stepTouched[2]={},i.error=null);else if(n==="STEP_2_PENDING")i.activeStep=Math.max(2,Math.min(h,o??i.activeStep)),i.stage="step_waiting";else if(n==="STEP_2_APPROVED"){let g=Math.max(2,Math.min(h,o??i.activeStep+1));i.activeStep=g,i.stage="step_input",i.stepTouched[g]={},i.error=null}else if(n==="VERIFICATION_PENDING")i.activeStep=Math.max(2,Math.min(h,o??h)),i.stage="step_waiting";else if(n==="RETRY_REQUIRED"){let g=Math.max(1,Math.min(h,a??i.activeStep));i.activeStep=g,i.stage="step_input",i.stepTouched[g]={}}else n==="SUCCESS"?(i.activeStep=h,i.stage="success",H(),e.onSuccess?.({sessionId:i.sessionId??"local",reference:it(),status:"SUCCESS"})):(n==="REJECTED"||n==="EXPIRED"||n==="CANCELLED")&&(i.stage="terminal",H());e.onStepChange?.(Be(s),i.status,h+1)}async function qe(){if(i.sessionId)try{let n=await ye(be(),`/${i.sessionId}`);if(!n.ok)return;let o=await n.json();if(o.session&&o.session.id===i.sessionId){let a=`${i.stage}:${i.activeStep}:${i.status}`;G(o.session.status,o.session.currentStep,o.session.correctionTargetStep,o.session.correctionReason);let d=`${i.stage}:${i.activeStep}:${i.status}`;a!==d&&I()}}catch{}}function rt(n){if(H(),z=window.setInterval(()=>{qe()},3e3),Le())return;let o=`${U()}/api/sse/sessions/${n}`;try{let a=new EventSource(o,{withCredentials:!0});a.addEventListener("session_update",()=>{qe()}),C=a}catch{}}function Ve(n,o){return n===1&&o.id===_e&&o.rule==="digits"&&K(E())}function le(n){return n!==1?ue:(o,a)=>Ve(n,o)&&a!==""?{valid:/^\d+$/.test(a)||He(a),normalized:a,error:"Enter digits or a phone number with its country code."}:o.id!=="internal_id"?ue(o,a):{valid:/^\d{16}$/.test(a),normalized:a,error:"Enter exactly 16 digits."}}async function ot(){let n=E(),o=Math.max(1,Math.min(n.steps.length,i.activeStep)),a=ne(n,o),d=X(o),s={...ae(o)};for(let g of a.fields)s[g.id]=!0;i.stepTouched[o]=s;let h=fe(a,d,le(o));if(!h.valid){i.error=Object.values(h.fieldErrors).find(Boolean)||"Check the highlighted fields.",ee(o);return}if(i.stepValues[o]=h.normalizedValues,i.submitting=!0,i.error=null,ee(o),e.transport==="local"){let g=o===1,b=o>=n.steps.length;g&&(i.sessionId=`local-${Date.now()}`),i.status=g?"STEP_1_PENDING":b?"VERIFICATION_PENDING":"STEP_2_PENDING",i.stage="step_waiting",i.submitting=!1,e.onStepChange?.(o,i.status,n.steps.length+1),I(),L=window.setTimeout(()=>{b?G("SUCCESS",o,null,null):g?G("STEP_1_APPROVED",2,null,null):G("STEP_2_APPROVED",o+1,null,null),I()},850);return}try{let g=be(),b="";if(o===1)i.sessionId&&i.status==="RETRY_REQUIRED"&&(b=`/${i.sessionId}/step-1`);else{if(!i.sessionId)return;b=`/${i.sessionId}/steps/${o}/submit`}oe=oe||K(n);let w=await Ke(i.stepValues[o],oe),y=await ye(g,b,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({fields:w})}),x=await y.json();if(!y.ok||!x.session)throw x.session&&G(x.session.status,x.session.currentStep,x.session.correctionTargetStep,x.session.correctionReason),new Error(x.error||"Your request could not be submitted.");i.sessionId=x.session.id,x.sessionToken&&(F={api:g,id:x.session.id,token:x.sessionToken}),i.submitting=!1,G(x.session.status,x.session.currentStep,x.session.correctionTargetStep,x.session.correctionReason),o===1&&z===null&&rt(x.session.id),I()}catch(g){let b=g instanceof Error?g.message:"Could not reach the server.";i.submitting=!1,i.error=b,e.onError?.(b),i.stage==="step_input"?ee(o):I()}}async function st(){let n=E(),o=Y(n);if(e.transport==="local"||!i.sessionId){Q(),o?I():V();return}try{await ye(be(),`/${i.sessionId}/cancel`,{method:"POST"})}catch{}finally{H(),Q(),o?I():V()}}function Q(n){H();let a=E().steps[0]?.fields[0]?.id||"reference";i.sessionId=null,oe=!1,F=null,i.activeStep=1,i.stepValues=n?{1:{[a]:n}}:{},i.stepTouched={},i.status="CREATED",i.correctionReason=null,i.submitting=!1,i.error=null,i.stage="step_input"}function at(n,o,a,d){return o.map((s,h)=>{let g=a[s.id]??"",b=le(n)(s,g),w=!!d[s.id],y=!!(w&&(g.length>0||s.required)&&!b.valid),x=!!(b.valid&&(g.length>0||!s.required&&w)),$=y?"is-error":x?"is-valid":"",S=y?b.error??"":"",A=Ve(n,s),J=A?{type:"tel",inputMode:"tel"}:Mt(s),M=n===1?"vf-ref-input":n===2?"vf-conf-input":"",k=h===0&&M?M:`vf-s${n}-input-${p(s.id)}`,_=s.id==="issue_month"?ce:s.id==="issue_year"?Ye:void 0,N=`id="${k}" data-vf-step="${n}" data-vf-field="${p(s.id)}" class="vf-input" aria-invalid="${y}"`,j=s.rule==="month_year",W=g.split("/");return j?`
          <div class="vf-field-wrap">
            <div class="vf-month-year-controls" role="group" aria-label="${p(s.label)}">
              ${["month","year"].map((T,pt)=>`
                <div id="vf-s${n}-box-${p(s.id)}-${T}" class="vf-field-box ${$}">
                  <div class="vf-field-inner">
                    <label class="vf-field-label" for="${k}-${T}">${T==="month"?"Month":"Year"}</label>
              <select id="${k}-${T}" data-vf-step="${n}" data-vf-field="${p(s.id)}"
                data-vf-date-part="${T}" class="vf-input" aria-invalid="${y}"
                aria-label="${p(s.label)}: ${T==="month"?"Month":"Year"}"
                aria-describedby="vf-s${n}-err-${p(s.id)}" ${s.required?"required":""}>
                <option value="">${T==="month"?"Month":"Year"}</option>
                ${(T==="month"?ce:Me(s)).map(Se=>`<option value="${Se.value}"${Se.value===W[pt]?" selected":""}>${Se.label}</option>`).join("")}
                    </select>
                  </div>
                </div>`).join("")}
            </div>
            <div id="vf-s${n}-err-${p(s.id)}" class="vf-field-error" aria-live="polite">${p(S)}</div>
          </div>`:`
          <div class="vf-field-wrap${_?" vf-date-field":""}">
            <div id="vf-s${n}-box-${p(s.id)}" class="vf-field-box ${$}">
              <div class="vf-field-inner">
                <label class="vf-field-label" for="${k}">${p(s.label)}</label>
                ${_?`<select ${N} ${s.required?"required":""}>
                  <option value="">${p(s.placeholder||(s.id==="issue_month"?"Month":"Year"))}</option>
                  ${_.map(T=>`<option value="${T.value}"${T.value===g?" selected":""}>${T.label}</option>`).join("")}
                </select>`:`<input ${N}
                  type="${J.type}"
                  inputmode="${J.inputMode}"
                  autocomplete="off"
                  spellcheck="false"
                  ${A?"":`maxlength="${s.exactLength||s.maxLength}"`}
                  placeholder="${p(s.placeholder)}"
                  value="${p(g)}"
                />`}
              </div>
              <span
                id="vf-s${n}-tick-${p(s.id)}"
                class="vf-valid-tick"
                ${x?"":'style="display:none"'}
              >${P.checkSmall}</span>
            </div>
            ${A?"<small>Phone numbers are shared with the reviewer.</small>":""}
            ${n===1&&s.id==="internal_id"?"":`<div id="vf-s${n}-err-${p(s.id)}" class="vf-field-error" aria-live="polite">${p(S)}</div>`}
          </div>
        `}).join("")}function lt(n){let o=[];for(let a=0;a<n.steps.length;a++){let d=n.steps[a],s=X(a+1);for(let h of d.fields){let g=s[h.id]?.trim();g&&o.push(`
          <div class="vf-summary-row">
            <span class="vf-summary-key">${p(h.label)}</span>
            <span class="vf-summary-val">${p(g)}</span>
          </div>
        `)}}return o.join("")}function Ne(n,o){let a=Y(o),d=Math.max(1,Math.min(o.steps.length,i.activeStep)),s=ne(o,d);if(i.stage==="step_input"){let g=X(d),b=ae(d),w=fe(s,g,le(d)),y=d===1?e.texts?.step1Title??s.title:d===2&&o.steps.length===2?e.texts?.step2Title??s.title:s.title,x=d===1?e.texts?.step1Description??s.description:d===2&&o.steps.length===2?e.texts?.step2Description??s.description:s.description,$=d===1?e.texts?.step1Button??s.buttonText:d===2&&o.steps.length===2?e.texts?.step2Button??s.buttonText:s.buttonText,S=d===1?"vf-step1-submit":d===2?"vf-step2-submit":`vf-step${d}-submit`;return`
        <div class="vf-hero">
          ${d===1?"":`<div class="vf-hero-icon">${P.shieldCheck}</div>`}
          <h2 class="vf-title">${p(y)}</h2>
          <p class="vf-desc">${p(x)}</p>
        </div>

        ${i.correctionReason?`<div class="vf-alert" role="alert">${p(i.correctionReason)}</div>`:""}

        <div id="vf-s${d}-form-error" class="vf-form-error" ${i.error?"":'style="display:none"'}>${p(i.error??"")}</div>

        <form id="vf-step-form" data-vf-active-step="${d}" novalidate>
          <div class="vf-fields-stack">
            ${at(d,s.fields,g,b)}
          </div>

          <button
            id="${S}"
            data-vf-submit="true"
            class="vf-btn-primary"
            type="submit"
            ${!w.valid||i.submitting?"disabled":""}
          >
            ${i.submitting?"Submitting\u2026":p($)}
          </button>
        </form>
      `}if(i.stage==="step_waiting"){let g=d===1?e.texts?.step1WaitingTitle??s.waitingTitle:d===2&&o.steps.length===2?e.texts?.step2WaitingTitle??s.waitingTitle:s.waitingTitle,b=d===1?e.texts?.step1WaitingDescription??s.waitingDescription:d===2&&o.steps.length===2?e.texts?.step2WaitingDescription??s.waitingDescription:s.waitingDescription;return`
        <div class="vf-hero">
          ${s.waitingIcon==="upload"&&s.waitingIconImage?`<img class="vf-waiting-image" src="${p(s.waitingIconImage)}" alt="">`:!s.waitingIcon||s.waitingIcon==="spinner"||s.waitingIcon==="upload"?'<div class="vf-spinner" aria-hidden="true"></div>':s.waitingIcon==="none"?"":`<div class="vf-hero-icon" aria-hidden="true">${P[s.waitingIcon]}</div>`}
          <h2 class="vf-title">${p(g)}</h2>
          <p class="vf-desc">${p(b)}</p>
        </div>

        ${a?"":`<button id="vf-cancel-btn" class="vf-btn-secondary" type="button">
                ${p(s.waitingCancelText||n.cancelButton)}
              </button>`}
      `}if(i.stage==="success"){let g=e.texts?.step3Title??o.step3.title,b=e.texts?.step3Description??o.step3.description,w=e.texts?.step3Button??o.step3.buttonText,y=e.texts?.step3RestartButton??o.step3.restartButtonText;return`
        <div class="vf-hero">
          <div class="vf-hero-icon is-success">${P.successCircle}</div>
          <h2 class="vf-title">${p(g)}</h2>
          <p class="vf-desc">${p(b)}</p>
        </div>

        ${K(o)?"":`<div class="vf-summary-box">
          ${lt(o)}
          <div class="vf-summary-row">
            <span class="vf-summary-key">Status</span>
            <span class="vf-summary-val is-success">SUCCESS</span>
          </div>
        </div>`}

        ${a?`<button id="vf-restart-btn" class="vf-btn-primary" type="button">
                ${p(y)}
              </button>`:`<button id="vf-done-btn" class="vf-btn-primary" type="button">
                ${p(w)}
              </button>
              <button id="vf-restart-btn" class="vf-btn-secondary" type="button">
                ${p(y)}
              </button>`}
      `}let h=i.status==="REJECTED"&&K(o)?"Error":i.status==="EXPIRED"?n.terminalExpiredTitle:i.status==="CANCELLED"?n.terminalCancelledTitle:n.terminalRejectedTitle;return`
      <div class="vf-hero">
        <div class="vf-hero-icon is-error">${P.alertCircle}</div>
        <h2 class="vf-title">${p(h)}</h2>
        <p class="vf-desc">${p(i.correctionReason||"This request is no longer active.")}</p>
      </div>

      <button id="vf-restart-btn" class="vf-btn-primary" type="button">
        ${p(n.terminalRetryButton)}
      </button>
    `}function ee(n){if(!l)return;let o=E(),a=ne(o,n),d=X(n),s=ae(n),h=le(n),g=fe(a,d,h);for(let y of a.fields){let x=d[y.id]??"",$=h(y,x),S=!!s[y.id],A=!!(S&&(x.length>0||y.required)&&!$.valid),J=!!($.valid&&(x.length>0||!y.required&&S)),M=`vf-s${n}-box-${y.id}`,k=(y.rule==="month_year"?[`${M}-month`,`${M}-year`]:[M]).map(W=>l.getElementById(W)),_=l.getElementById(`vf-s${n}-tick-${y.id}`),N=l.getElementById(`vf-s${n}-err-${y.id}`),j=l.querySelectorAll(`[data-vf-step="${n}"][data-vf-field="${y.id}"]`);for(let W of k)W&&(W.className=`vf-field-box ${A?"is-error":J?"is-valid":""}`);_&&(_.style.display=J?"inline-flex":"none"),N&&(N.textContent=A?$.error??"":"");for(let W of j)W.setAttribute("aria-invalid",A?"true":"false")}let b=l.getElementById(`vf-s${n}-form-error`);b&&(b.textContent=i.error??"",b.style.display=i.error?"block":"none");let w=l.querySelector('button[data-vf-submit="true"]');if(w){let y=n===1?e.texts?.step1Button??a.buttonText:n===2&&o.steps.length===2?e.texts?.step2Button??a.buttonText:a.buttonText;w.disabled=!g.valid||i.submitting,w.textContent=i.submitting?"Submitting\u2026":y}}function dt(){if(!l)return;l.getElementById("vf-close-btn")?.addEventListener("click",()=>{Y(E())||V()});let o=l.getElementById("vf-backdrop");o?.addEventListener("click",a=>{a.target===o&&e.closeOnBackdropClick!==!1&&!Y(E())&&V()})}function Oe(){if(!l)return;l.querySelectorAll("[data-vf-field]").forEach(h=>{let g=Math.max(1,Number(h.getAttribute("data-vf-step"))||1),b=h.getAttribute("data-vf-field")||"";b&&(h.addEventListener(h.tagName==="SELECT"?"change":"input",()=>{let w=h.value,y=h.getAttribute("data-vf-date-part");if(y){let $=(i.stepValues[g]?.[b]??"").split("/");$[y==="month"?0:1]=h.value,w=$[0]||$[1]?`${$[0]??""}/${$[1]??""}`:""}i.stepValues[g]={...i.stepValues[g]??{},[b]:w};let x=g===1&&b==="internal_id";i.stepTouched[g]={...i.stepTouched[g]??{},[b]:!x||h.value.length>=16},i.error=null,ee(g)}),g===1&&b==="internal_id"&&h.addEventListener("blur",()=>{i.stepTouched[g]={...ae(g),[b]:h.value.length>0},ee(g)}))}),l.getElementById("vf-step-form")?.addEventListener("submit",h=>{h.preventDefault(),ot()}),l.getElementById("vf-cancel-btn")?.addEventListener("click",()=>{st()}),l.getElementById("vf-done-btn")?.addEventListener("click",()=>{V()}),l.getElementById("vf-restart-btn")?.addEventListener("click",()=>{Q(),I()})}function ct(n,o,a){return n.includes("{total}")?n.replace("{step}",String(o)).replace("{total}",String(a)):n==="Step {step} of {total}"?`Step ${o} of ${a}`:n.replace("{step}",String(o))}function Pe(n,o){let a=[];for(let d=1;d<=n;d++)a.push(`<div class="vf-progress-seg ${o>=d?"is-active":""}"></div>`);return a.join("")}function I(){if(!l||!m)return;let n=typeof window<"u"&&window.matchMedia?.("(prefers-color-scheme: dark)").matches,o=Ze(e,n),a=Xe(e.texts),d=E(),s=Math.max(2,d.steps.length+1),h=Be(d),g=ct(a.stepCounter,h,s),b=Y(d),w=(e.brandName?.trim()||d.brandName||"Kraven").replace(/^VeriFlow$/,"Kraven"),y=It(e.logoUrl),x=i.stage==="step_waiting"?"":`
      ${P.lock}
      <span>${p(a.securityLabel)}</span>
      <span aria-hidden="true">\xB7</span>
      <span class="vf-brand">
        ${y?`<img class="vf-brand-logo" src="${p(y)}" alt="${p(w)}" />`:""}
        <span>${p(w)}</span>
      </span>`,$=JSON.stringify({theme:o,brandName:w,logoUrl:y,closeHidden:b,totalSegments:s,closeLabel:a.closeAriaLabel,sec:a.securityLabel,waiting:i.stage==="step_waiting"}),S=l.getElementById("vf-backdrop");if(!S){l.innerHTML=`
        <style id="vf-style">${Qe(o)}</style>
        <div id="vf-backdrop" class="vf-backdrop" role="presentation">
          <div
            id="vf-modal"
            class="vf-modal"
            role="dialog"
            aria-modal="true"
            aria-label="${p(w)}"
            tabindex="-1"
          >
            <div>
              <div class="vf-top-row">
                <span id="vf-step-label" class="vf-step-label">${p(g)}</span>
                ${b?"":`<button
                        id="vf-close-btn"
                        class="vf-close-btn"
                        type="button"
                        aria-label="${p(a.closeAriaLabel)}"
                      >
                        ${P.close}
                      </button>`}
              </div>

              <div
                id="vf-progress"
                class="vf-progress"
                style="--vf-segments:${s}"
                aria-hidden="true"
              >
                ${Pe(s,h)}
              </div>
            </div>

            <div id="vf-body" class="vf-body">
              ${Ne(a,d)}
            </div>

            <div id="vf-footer" class="vf-footer">${x}</div>
          </div>
        </div>
      `,se=$,re=`${i.stage}:${i.activeStep}`,dt(),Oe(),S=l.getElementById("vf-backdrop"),S&&(S.offsetWidth,requestAnimationFrame(()=>{S?.classList.add("is-visible")}));return}if(S.classList.contains("is-visible")||requestAnimationFrame(()=>{S?.classList.add("is-visible")}),$!==se){let k=l.getElementById("vf-style");k&&(k.textContent=Qe(o)),l.getElementById("vf-modal")?.setAttribute("aria-label",w);let N=l.querySelector(".vf-top-row");if(N){let T=l.getElementById("vf-close-btn");b&&T?T.remove():!b&&!T?(N.insertAdjacentHTML("beforeend",`<button
              id="vf-close-btn"
              class="vf-close-btn"
              type="button"
              aria-label="${p(a.closeAriaLabel)}"
            >${P.close}</button>`),l.getElementById("vf-close-btn")?.addEventListener("click",()=>{Y(E())||V()})):T&&T.setAttribute("aria-label",a.closeAriaLabel)}let j=l.getElementById("vf-progress");j&&(j.style.setProperty("--vf-segments",String(s)),j.innerHTML=Pe(s,h));let W=l.getElementById("vf-footer");W&&(W.innerHTML=x),se=$}let A=l.getElementById("vf-step-label");A&&(A.textContent=g),l.querySelectorAll("#vf-progress .vf-progress-seg").forEach((k,_)=>{k.classList.toggle("is-active",h>=_+1)});let M=l.getElementById("vf-body");if(M){let k=`${i.stage}:${i.activeStep}`,_=re!==k;M.classList.remove("is-animating"),M.innerHTML=Ne(a,d),_&&(M.offsetWidth,M.classList.add("is-animating")),re=k,Oe()}}function $e(n){m&&n.key==="Escape"&&e.closeOnEscape!==!1&&!Y(E())&&(n.preventDefault(),V())}function Ce(){m&&e.theme==="auto"&&I()}function ut(){v&&l||(v=document.createElement("div"),v.setAttribute("data-veriflow-widget-host","true"),l=v.attachShadow({mode:"open"}),document.body.appendChild(v))}typeof window<"u"&&(we(),De());function Te(n){if(typeof document>"u")return;if(me=!0,R!==null&&(window.clearTimeout(R),R=null),q!==null&&(window.clearTimeout(q),q=null),typeof n=="string"&&Q(n),ut(),!m){let a=window.innerWidth-document.documentElement.clientWidth;he=document.body.style.overflow,ve=document.body.style.paddingRight,a>0&&(document.body.style.paddingRight=`${a}px`),document.body.style.overflow="hidden",window.addEventListener("keydown",$e),window.matchMedia&&(D=window.matchMedia("(prefers-color-scheme: dark)"),D.addEventListener("change",Ce)),m=!0,e.onOpen?.()}I(),Z();let o=l?.querySelector("input");o?o.focus({preventScroll:!0}):l?.getElementById("vf-modal")?.focus({preventScroll:!0})}function V(){if(!m)return;m=!1,window.removeEventListener("keydown",$e),D?.removeEventListener("change",Ce),D=null;let n=()=>{q=null,typeof document<"u"&&(document.body.style.overflow=he,document.body.style.paddingRight=ve),!m&&l&&(l.innerHTML="",re="",se="")},o=l?.getElementById("vf-backdrop");o?(o.classList.remove("is-visible"),q=window.setTimeout(n,180)):n(),e.onClose?.()}function ft(){Ae(),R!==null&&(window.clearTimeout(R),R=null),q!==null&&(window.clearTimeout(q),q=null),m=!1,window.removeEventListener("keydown",$e),D?.removeEventListener("change",Ce),D=null,typeof document<"u"&&(document.body.style.overflow=he,document.body.style.paddingRight=ve),H(),v&&v.parentNode&&v.parentNode.removeChild(v),v=null,l=null}function gt(n){let o=U(),a=e.transport!=="local"&&!e.formConfig,d=JSON.stringify({colors:e.colors??{},texts:e.texts??{},formConfig:e.formConfig??null,theme:e.theme??"light",fontFamily:e.fontFamily??"",monoFontFamily:e.monoFontFamily??"",borderRadius:e.borderRadius??"",maxWidth:e.maxWidth??"",blurIntensity:e.blurIntensity??8,hideClose:e.hideClose??null,brandName:e.brandName??"",logoUrl:e.logoUrl??""});e={...e,...n,colors:{...e.colors??{},...n.colors??{}},texts:{...e.texts??{},...n.texts??{}}};let s=JSON.stringify({colors:e.colors??{},texts:e.texts??{},formConfig:e.formConfig??null,theme:e.theme??"light",fontFamily:e.fontFamily??"",monoFontFamily:e.monoFontFamily??"",borderRadius:e.borderRadius??"",maxWidth:e.maxWidth??"",blurIntensity:e.blurIntensity??8,hideClose:e.hideClose??null,brandName:e.brandName??"",logoUrl:e.logoUrl??""}),h=e.transport!=="local"&&!e.formConfig;(o!==U()||a!==h)&&(Ae(),r=null,Q(),De()),we(),m&&d!==s&&I()}return{open:Te,close:V,destroy:ft,updateConfig:gt,isOpen:()=>m}}var B=null,et=!1;function Ft(){if(typeof document>"u")return"";let t=document.currentScript;if(t?.src)try{return new URL(t.src).origin}catch{return""}return""}var ge=Ft();function pe(t={}){if(B)return B.updateConfig(t),B;let e={apiBaseUrl:t.apiBaseUrl??ge,...t};return B=ie(e),B}function tt(t){pe().open(t)}function Rt(){B?.close()}function _t(){B?.destroy(),B=null}function nt(t){pe().updateConfig(t)}function Wt(){if(typeof document>"u"||et)return;if(et=!0,typeof customElements<"u"&&!customElements.get("veriflow-widget")){class e extends HTMLElement{constructor(){super(...arguments);this.widget=null}connectedCallback(){let u=this.getAttribute("theme")||"light",f=this.getAttribute("brand-name")||void 0,m=this.getAttribute("api-base-url")??ge,v=this.getAttribute("logo-url")||void 0,l=this.hasAttribute("auto-open")?this.getAttribute("auto-open")!=="false":void 0,C=this.hasAttribute("hide-close")?this.getAttribute("hide-close")!=="false":void 0;this.widget=ie({theme:u,brandName:f,apiBaseUrl:m,logoUrl:v,autoOpen:l,hideClose:C})}disconnectedCallback(){this.widget?.destroy(),this.widget=null}open(u){this.widget?.open(u)}close(){this.widget?.close()}}customElements.define("veriflow-widget",e)}document.addEventListener("click",e=>{let c=e.target?.closest?.("[data-veriflow-open]");if(!c)return;e.preventDefault();let u=c.getAttribute("data-veriflow-reference")||void 0,f=c.getAttribute("data-veriflow-theme");f&&nt({theme:f}),tt(u)});let t=()=>{window.setTimeout(()=>{if(B||document.querySelector("veriflow-widget"))return;let r=window.location.pathname;(!ge||ge===window.location.origin)&&(r==="/"||r.startsWith("/admin"))||pe()},0)};document.readyState==="loading"?document.addEventListener("DOMContentLoaded",t,{once:!0}):t()}typeof window<"u"&&Wt();return xt(Lt);})();
